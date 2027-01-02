import { NextResponse } from "next/server";
import { auth } from "@/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type OddsRelayOutcome = {
  name?: string;
  price?: number;
  side?: string;
  point?: number;
  unit?: string;
};

type OddsRelayMarket = {
  key?: string;
  last_update?: string;
  outcomes?: OddsRelayOutcome[];
};

type OddsRelayBookmaker = {
  key?: string;
  title?: string;
  last_update?: string;
  markets?: OddsRelayMarket[];
};

type OddsRelayEvent = {
  id?: string;
  sport_title?: string;
  competition_key?: string;
  commence_time?: string;
  home_team?: string;
  away_team?: string;
  bookmakers?: OddsRelayBookmaker[];
};

function safeError(payload: unknown, key: string) {
  if (!payload || typeof payload !== "object") return "Odds provider returned an unexpected response.";
  const body = payload as { error?: { message?: string; code?: string }; message?: string };
  const message = body.error?.message || body.message || body.error?.code || "Odds provider request failed.";
  return message.split(key).join("[redacted]").slice(0, 240);
}

export async function GET() {
  const session = await auth();
  const email = session?.user?.email?.trim().toLowerCase();
  const allowedEmail = process.env.ODDSRELAY_TEST_EMAIL?.trim().toLowerCase();

  // The free OddsRelay plan is for personal testing. Keep this endpoint private
  // to one explicitly allow-listed, authenticated account.
  if (!allowedEmail || !email || email !== allowedEmail) {
    return NextResponse.json(
      { ok: false, error: "This private odds test is not enabled for this account." },
      { status: 403, headers: { "Cache-Control": "private, no-store" } },
    );
  }

  const key = process.env.ODDSRELAY_KEY;
  if (!key) {
    return NextResponse.json(
      { ok: false, error: "ODDSRELAY_KEY is not configured for this deployment." },
      { status: 503, headers: { "Cache-Control": "private, no-store" } },
    );
  }

  const params = new URLSearchParams({
    region: "ng",
    sports: "soccer",
    markets: "h2h",
    bookmakers: "sportybet,betway,nairabet",
    includeReadTimes: "true",
  });

  try {
    const response = await fetch(`https://api.oddsrelay.io/v2/odds/raw?${params.toString()}`, {
      headers: {
        Authorization: `Bearer ${key}`,
        Accept: "application/json",
      },
      cache: "no-store",
      signal: AbortSignal.timeout(12000),
    });

    const payload: unknown = await response.json().catch(() => null);
    if (!response.ok) {
      return NextResponse.json(
        { ok: false, error: safeError(payload, key), providerStatus: response.status },
        { status: response.status === 401 ? 502 : 503, headers: { "Cache-Control": "private, no-store" } },
      );
    }

    const body = payload as { data?: OddsRelayEvent[]; meta?: { region?: string; processed_at?: string; next_cursor?: string | null } };
    const events = Array.isArray(body.data) ? body.data : [];
    return NextResponse.json(
      {
        ok: true,
        provider: "OddsRelay",
        region: body.meta?.region || "ng",
        updatedAt: body.meta?.processed_at || new Date().toISOString(),
        events: events.map((event) => ({
          id: event.id,
          sport: event.sport_title || "Football",
          competition: event.competition_key,
          kickoff: event.commence_time,
          home: event.home_team,
          away: event.away_team,
          bookmakers: (event.bookmakers || []).map((bookmaker) => ({
            key: bookmaker.key,
            name: bookmaker.title || bookmaker.key,
            updatedAt: bookmaker.last_update,
            markets: (bookmaker.markets || []).map((market) => ({
              key: market.key,
              updatedAt: market.last_update,
              outcomes: (market.outcomes || []).map((outcome) => ({
                name: outcome.name,
                price: outcome.price,
                side: outcome.side,
              })),
            })),
          })),
        })),
        nextCursor: body.meta?.next_cursor || null,
      },
      { headers: { "Cache-Control": "private, no-store", Vary: "Cookie" } },
    );
  } catch {
    return NextResponse.json(
      { ok: false, error: "Odds provider is temporarily unavailable. Try again shortly." },
      { status: 502, headers: { "Cache-Control": "private, no-store" } },
    );
  }
}
