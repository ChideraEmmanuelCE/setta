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

The frontend includes a responsive workspace, creator discovery with creator detail previews and follow states, editable creator profiles, configurable battle drafts with shareable invitation pages, three mini-game previews, a demo token wallet, an account preferences centre, and a local admin control room for economy and competition settings.

This is still a frontend prototype. Production authentication, payment processing, persistent balances, server-side invitation records, real-time matches, and game outcomes are not connected to a backend yet.

## Product guardrails

- Do not process real-money wagers until the launch jurisdiction, licensing, and payment-provider requirements are confirmed.
- Keep playable tokens separate from creator earnings.
- Treat the server-side ledger as the financial source of truth once backend services are introduced.
- Enforce match deadlines and settlement on the server, never in the browser.
- Invitation pages must not imply that a match has been joined or synchronized until a server confirms it.
