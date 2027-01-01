# Setta sportsbook provider integration plan

This branch is a UI-first demo. It intentionally does not call a sportsbook API yet.

## Provider capabilities required

The selected licensed provider must document and contractually enable the following for Setta:

1. Pre-match fixtures and event schedules.
2. Live event feeds, scores, clocks, incidents and event status.
3. Sport, competition, participant and event identifiers.
4. Market catalogues and price/odds updates.
5. Market suspension, reopening, price changes and event cancellation.
6. Bet validation and placement.
7. Bet acceptance/rejection responses and provider bet references.
8. Settlement, voiding, cash-out availability if supported, and correction handling.
9. Virtual sports or simulator products, if those are in the commercial package.
10. Test credentials, sandbox environment, rate limits, webhook signing and operational support.

A scores-only feed is not a sportsbook engine. It cannot validate or settle a bet. Provider selection must be based on documented rights, commercial onboarding and API access, not an endpoint discovered in a browser.

## UI surfaces already prepared

- Sports overview and sport filters.
- Live event list and live match centre.
- Upcoming fixtures.
- Virtual sports catalogue.
- Match details with popular, result, goals, half-time and player-market categories.
- Singles and multiple bet slip.
- Demo bet history.
- Results, promotions, account and How to play screens.

All visible fixtures, scores, event times and odds in the current demo are sample data. They must be replaced by provider data before being presented as live.

## Integration boundary

Keep provider credentials server-side. The browser should call Setta server routes, never the provider directly.

Suggested server-side modules:

- `lib/sportsbook/types.ts`: normalized Setta event, market, outcome, price and bet types.
- `lib/sportsbook/provider.ts`: provider adapter interface.
- `lib/sportsbook/adapters/<provider>.ts`: provider-specific mapping and API calls.
- `app/api/sports/events/route.ts`: pre-match and live event list.
- `app/api/sports/events/[eventId]/route.ts`: event detail, markets and current prices.
- `app/api/sports/bets/route.ts`: demo bet validation and recording, later provider placement only after explicitly approved.
- `app/api/sports/webhooks/[provider]/route.ts`: signed provider event and settlement updates.

The provider adapter should normalize vendor-specific identifiers and statuses into Setta's internal model. Never trust odds or potential-return values supplied by the browser.

## Live screen behaviour

The UI should distinguish these states:

- Scheduled: kickoff time and pre-match prices.
- Live: score, match clock, in-play markets and live commentary/statistics when supplied.
- Suspended: disable selection and show that the market is temporarily unavailable.
- Price changed: require the user to accept the updated price before placing.
- Finished: show final score and wait for authoritative settlement.
- Delayed, postponed, abandoned or cancelled: show the provider status and follow its documented void/settlement rules.
- Feed unavailable: show a clear stale/offline state, never leave old odds looking current.

## Demo mode boundary

Until a provider is contracted and integrated, the current experience remains virtual-credit-only. Demo credits have no cash value. No deposit, withdrawal, real-money wager, or payout flow is enabled.

## Next implementation stage

1. Shortlist licensed providers that serve the intended operating jurisdiction and offer the required sportsbook, live-data and virtual-sports APIs.
2. Obtain written API documentation and sandbox credentials.
3. Map provider coverage against the screens and market types above.
4. Implement the adapter and test against sandbox fixtures, including price changes, suspended markets, rejected bets and settlement callbacks.
