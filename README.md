# Setta

A mobile-first social competition platform for live creator battles and interactive mini-games.

## Stack

- Next.js App Router + TypeScript
- Tailwind CSS 4 (with bespoke interface styling)
- Lucide icons

## Getting started

```bash
npm install
npm run dev
```

## Current build

The first frontend foundation includes a responsive overview dashboard, creator battle cards, mini-game entry interactions, a demo token wallet, and battle creation UI. These are frontend demonstrations only: authentication, payment processing, persistent balances, real-time matches, and game outcomes are not connected to a backend yet.

## Product guardrails

- Do not process real-money wagers until the launch jurisdiction, licensing, and payment-provider requirements are confirmed.
- Keep playable tokens separate from creator earnings.
- Treat the server-side ledger as the financial source of truth once backend services are introduced.
- Enforce match deadlines and settlement on the server, never in the browser.
