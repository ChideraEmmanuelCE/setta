import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

type SportmonksParticipant = { id?: number; name?: string; meta?: { location?: string } };
type SportmonksScore = { score?: { goals?: number; score?: number }; description?: string; participant_id?: number };
type SportmonksFixture = {
  id?: number;
  name?: string;
  starting_at?: string;
  participants?: { data?: SportmonksParticipant[] } | SportmonksParticipant[];
  scores?: { data?: SportmonksScore[] } | SportmonksScore[];
  state?: { name?: string; short_name?: string };
  league?: { name?: string };
  periods?: { data?: { minutes?: number; seconds?: number; ticking?: boolean; time_added?: number | null }[] } | { minutes?: number; seconds?: number; ticking?: boolean; time_added?: number | null }[];
};

function rows<T>(value: { data?: T[] } | T[] | undefined): T[] {
  if (Array.isArray(value)) return value;
  return value?.data ?? [];
}

export async function GET() {
  const token = process.env.SPORTMONKS_API_TOKEN;
  if (!token) {
    return NextResponse.json({
      connected: false,
      reason: "SPORTMONKS_API_TOKEN is not configured.",
      fixtures: [],
      provider: "Sportmonks",
    }, { headers: { "Cache-Control": "no-store" } });
  }

  try {
    const url = new URL("https://api.sportmonks.com/v3/football/livescores/inplay");
    url.searchParams.set("api_token", token);
    url.searchParams.set("include", "participants;scores;state;league;periods");
    const response = await fetch(url, {
      headers: { Accept: "application/json" },
      next: { revalidate: 20 },
    });
    if (!response.ok) {
      return NextResponse.json({
        connected: false,
        reason: response.status === 401 || response.status === 403
          ? "The Sportmonks token was rejected. Check the token and enabled competitions."
          : `The live score provider returned HTTP ${response.status}.`,
        fixtures: [],
        provider: "Sportmonks",
      }, { status: 502, headers: { "Cache-Control": "no-store" } });
    }

    const payload = await response.json() as { data?: SportmonksFixture[] };
    const fixtures = (payload.data ?? []).map((fixture) => {
      const participants = rows(fixture.participants);
      const scores = rows(fixture.scores);
      const home = participants.find((team) => team.meta?.location === "home") ?? participants[0];
      const away = participants.find((team) => team.meta?.location === "away") ?? participants[1];
      const activePeriod = rows(fixture.periods).find((period) => period.ticking) ?? rows(fixture.periods).slice(-1)[0];
      const currentScore = (participant: SportmonksParticipant | undefined) => {
        if (!participant) return 0;
        const matching = scores.filter((item) => item.participant_id === participant.id);
        const current = matching.find((item) => item.description?.toUpperCase() === "CURRENT") ?? matching[matching.length - 1];
        return Number(current?.score?.goals ?? current?.score?.score ?? 0);
      };
      return {
        id: String(fixture.id ?? ""),
        home: home?.name ?? "Home team",
        away: away?.name ?? "Away team",
        homeScore: currentScore(home),
        awayScore: currentScore(away),
        league: fixture.league?.name ?? "Football",
        status: fixture.state?.short_name ?? fixture.state?.name ?? "LIVE",
        minute: activePeriod?.minutes ?? null,
        startingAt: fixture.starting_at ?? null,
      };
    }).filter((fixture) => fixture.id && fixture.home && fixture.away);

    return NextResponse.json({
      connected: true,
      provider: "Sportmonks",
      updatedAt: new Date().toISOString(),
      fixtures,
    }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({
      connected: false,
      reason: "The live score provider could not be reached. Try refreshing shortly.",
      fixtures: [],
      provider: "Sportmonks",
    }, { status: 502, headers: { "Cache-Control": "no-store" } });
  }
}
