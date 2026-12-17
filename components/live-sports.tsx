"use client";

import { useCallback, useEffect, useState } from "react";
import { CircleDot, Clock3, RefreshCw, Radio, WifiOff } from "lucide-react";
import { readJsonResponse } from "@/lib/client/read-json-response";

type Fixture = {
  id: string;
  home: string;
  away: string;
  homeScore: number;
  awayScore: number;
  league: string;
  status: string;
  minute: number | null;
  startingAt: string | null;
};
type Feed = { connected: boolean; reason?: string; provider: string; updatedAt?: string; fixtures: Fixture[] };

const sports = ["Football", "Basketball", "Tennis", "Cricket", "Rugby", "Boxing", "MMA", "Volleyball", "Table tennis"];

export function LiveSports() {
  const [sport, setSport] = useState("Football");
  const [feed, setFeed] = useState<Feed | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const refresh = useCallback(async () => {
    if (sport !== "Football") return;
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/sports/live", { cache: "no-store", headers: { Accept: "application/json" } });
      const payload = await readJsonResponse<Feed>(response);
      if (!response.ok && !payload.reason) throw new Error("The football feed is temporarily unavailable.");
      setFeed(payload);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Live scores are temporarily unavailable.");
    } finally {
      setLoading(false);
    }
  }, [sport]);

  useEffect(() => {
    void refresh();
    if (sport !== "Football") return;
    const interval = window.setInterval(() => void refresh(), 45_000);
    return () => window.clearInterval(interval);
  }, [refresh, sport]);

  const lastUpdated = feed?.updatedAt
    ? new Date(feed.updatedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
    : null;

  return (
    <section className="section-block live-sports-section" id="live-sports">
      <div className="section-heading live-sports-heading">
        <div><div className="eyebrow">MATCH CENTRE</div><h2>Live sports</h2><p className="creator-section-intro">Live match data from connected sports feeds. Scores refresh automatically.</p></div>
        <button className="live-refresh" type="button" onClick={() => void refresh()} disabled={loading || sport !== "Football"}><RefreshCw size={14} className={loading ? "is-refreshing" : ""}/> Refresh</button>
      </div>
      <div className="live-sport-tabs" role="tablist" aria-label="Sports">
        {sports.map((item) => <button key={item} type="button" role="tab" aria-selected={sport === item} className={sport === item ? "is-active" : ""} onClick={() => { setSport(item); setError(""); }}>{item}</button>)}
      </div>
      {sport !== "Football" ? (
        <div className="live-feed-state"><WifiOff size={18}/><strong>{sport} feed not connected yet</strong><p>There are no placeholder fixtures here. This sport will appear when its live data provider is configured.</p></div>
      ) : loading && !feed ? (
        <div className="live-feed-state"><RefreshCw size={18} className="is-refreshing"/><strong>Connecting to live scores</strong><p>Checking the football feed…</p></div>
      ) : error ? (
        <div className="live-feed-state"><WifiOff size={18}/><strong>Live scores unavailable</strong><p>{error}</p><button className="live-refresh" type="button" onClick={() => void refresh()} disabled={loading}>Try again</button></div>
      ) : !feed?.connected ? (
        <div className="live-feed-state"><WifiOff size={18}/><strong>Live football feed needs a provider token</strong><p>{feed?.reason || "Configure SPORTMONKS_API_TOKEN on the server to show verified live fixtures."}</p></div>
      ) : feed.fixtures.length === 0 ? (
        <div className="live-feed-state"><Radio size={18}/><strong>No football matches are live right now</strong><p>The feed is connected. Refresh later to check for live fixtures.</p></div>
      ) : (
        <div className="live-fixture-list">
          {feed.fixtures.map((fixture) => <article className="live-fixture-row" key={fixture.id}>
            <div className="live-fixture-league"><span><CircleDot size={11}/>{fixture.league}</span><b>{fixture.status}{fixture.minute !== null ? ` · ${fixture.minute}'` : ""}</b></div>
            <div className="live-fixture-teams"><div><strong>{fixture.home}</strong><b>{fixture.homeScore}</b></div><div><strong>{fixture.away}</strong><b>{fixture.awayScore}</b></div></div>
            <div className="live-fixture-status"><span className="live-dot"/>LIVE</div>
          </article>)}
        </div>
      )}
      <div className="live-feed-foot"><span>{feed?.connected ? `SOURCE: ${feed.provider.toUpperCase()}` : "LIVE DATA ONLY · NO FIXTURES ARE SIMULATED"}</span>{lastUpdated && <small>Updated {lastUpdated}</small>}<span className="live-auto-refresh"><Clock3 size={11}/> Auto refresh · 45 sec</span></div>
    </section>
  );
}
