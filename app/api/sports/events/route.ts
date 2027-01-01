import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const revalidate = 60;

type ProviderFixture = {
  fixture: {
    id: number;
    date: string;
    status: { short: string; elapsed: number | null };
  };
  league: { name: string; country: string };
  teams: {
    home: { name: string; code: string | null; logo: string | null };
    away: { name: string; code: string | null; logo: string | null };
  };
  goals: { home: number | null; away: number | null };
};

const LIVE_STATUSES = new Set(["1H", "HT", "2H", "ET", "P", "LIVE", "INT"]);
const FINISHED_STATUSES = new Set(["FT", "AET", "PEN", "CANC", "ABD", "AWD", "WO"]);

function lagosDate(offsetDays = 0) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Africa/Lagos",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  const date = new Date(Date.UTC(
    Number(values.year),
    Number(values.month) - 1,
    Number(values.day) + offsetDays,
  ));
  return date.toISOString().slice(0, 10);
}

function shortCode(name: string, code: string | null) {
  return (code || name.split(/\\s+/).map((part) => part[0]).join("")).slice(0, 3).toUpperCase();
}

function mapFixture(item: ProviderFixture) {
  const live = LIVE_STATUSES.has(item.fixture.status.short);
  const kickoff = new Date(item.fixture.date);
  const score = item.goals.home !== null && item.goals.away !== null
    ? `${item.goals.home} : ${item.goals.away}`
    : undefined;

  return {
    id: `api-football-${item.fixture.id}`,
    sport: "Football",
    league: item.league.name,
    country: item.league.country || "International",
    home: item.teams.home.name,
    away: item.teams.away.name,
    homeCode: shortCode(item.teams.home.name, item.teams.home.code),
    awayCode: shortCode(item.teams.away.name, item.teams.away.code),
    homeLogo: item.teams.home.logo || undefined,
    awayLogo: item.teams.away.logo || undefined,
    start: live
      ? (item.fixture.status.elapsed !== null ? `${item.fixture.status.elapsed}'` : "Live")
      : kickoff.toLocaleString("en-GB", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Africa/Lagos" }) + " WAT",
    state: live ? "LIVE" as const : "UPCOMING" as const,
    score,
    minute: live && item.fixture.status.elapsed !== null ? `${item.fixture.status.elapsed}'` : undefined,
    markets: [],
    source: "provider" as const,
  };
}

async function fetchFixtures(key: string, params: string, revalidateSeconds: number) {
  const response = await fetch(`https://v3.football.api-sports.io/fixtures?${params}`, {
    headers: { "x-apisports-key": key },
    next: { revalidate: revalidateSeconds },
    signal: AbortSignal.timeout(10000),
  });

  if (!response.ok) {
    throw new Error(`Sports data provider returned HTTP ${response.status}`);
  }

  const payload = await response.json();
  if (payload.errors && Object.keys(payload.errors).length > 0) {
    const details = Object.entries(payload.errors as Record<string, unknown>)
      .map(([field, value]) => `${field}: ${String(value)}`)
      .join("; ");
    const safeDetails = details.split(key).join("[redacted]");
    throw new Error(`API-Sports rejected the request: ${safeDetails || "No error details supplied"}`);
  }

  return (Array.isArray(payload.response) ? payload.response : []) as ProviderFixture[];
}

export async function GET() {
  const key = process.env.API_SPORTS_KEY;
  if (!key) {
    return NextResponse.json(
      { ok: false, error: "API_SPORTS_KEY is not configured for this deployment.", events: [] },
      { status: 503 },
    );
  }

  try {
    // The API-Sports Free plan only permits a rolling three-day date window.
    // Request yesterday, today, and tomorrow in Lagos time to avoid rejected future dates.
    const [live, ...scheduledByDate] = await Promise.all([
      fetchFixtures(key, "live=all", 1200),
      ...[-1, 0, 1].map((offset) =>
        fetchFixtures(key, `date=${lagosDate(offset)}`, 86400),
      ),
    ]);

    const uniqueFixtures = new Map<number, ProviderFixture>();
    for (const fixture of [...live, ...scheduledByDate.flat()]) {
      if (!FINISHED_STATUSES.has(fixture.fixture.status.short)) {
        uniqueFixtures.set(fixture.fixture.id, fixture);
      }
    }

    const events = [...uniqueFixtures.values()].map(mapFixture);

    return NextResponse.json(
      { ok: true, provider: "API-Sports", updatedAt: new Date().toISOString(), events },
      { headers: { "Cache-Control": "s-maxage=60, stale-while-revalidate=120" } },
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : "Sports data is temporarily unavailable.";
    return NextResponse.json({ ok: false, error: message, events: [] }, { status: 502 });
  }
}
