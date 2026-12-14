# Setta

A mobile-first social competition platform for live creator battles and interactive mini-games.

## Stack

- Next.js 15 App Router + TypeScript
- Tailwind CSS 4 with bespoke interface styling
- Lucide icons

## Getting started

```bash
npm install
npm run dev
```

## Current build

The frontend includes a responsive workspace, creator battle cards, mini-game previews, a demo token wallet, battle creation with game/format/duration selection, a demo token wallet, creator discovery/follow states, mini-game previews, a local admin control room, and a shareable invitation landing page at `/battle/[id]`.

This is still a frontend prototype. Authentication, payment processing, persistent balances, server-side invitation records, real-time matches, and game outcomes are not connected to a backend yet.

## Product guardrails

- Do not process real-money wagers until the launch jurisdiction, licensing, and payment-provider requirements are confirmed.
- Keep playable tokens separate from creator earnings.
- Treat the server-side ledger as the financial source of truth once backend services are introduced.
- Enforce match deadlines and settlement on the server, never in the browser.
- Invitation pages must not imply that a match has been joined or synchronized until a server confirms it.
