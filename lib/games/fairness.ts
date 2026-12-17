import { createHash, createHmac } from "node:crypto";

export type LaunchGame = "Even or Odd" | "Spin the Bottle" | "Lucky Spin";

const socialPrompts = [
  "Give someone in the room a genuine compliment.",
  "Name a song that matches your mood right now.",
  "Tell the group about a small win from this week.",
  "Describe your dream weekend in ten seconds.",
  "Share one skill you wish you could master instantly.",
  "Give your best sports commentator introduction.",
  "Name a film you think everyone should watch.",
  "Tell a short story about an unexpected good moment.",
];

const wheel = [
  { label: "No points this time", points: 0 },
  { label: "5 experience points", points: 5 },
  { label: "10 experience points", points: 10 },
  { label: "15 experience points", points: 15 },
  { label: "25 experience points", points: 25 },
];

export function hashServerSeed(serverSeed: string): string {
  return createHash("sha256").update(serverSeed, "utf8").digest("hex");
}

export function resolveCommittedRound(input: {
  game: LaunchGame;
  selection?: "EVEN" | "ODD";
  serverSeed: string;
  clientSeed: string;
  nonce: number;
}) {
  const digest = createHmac("sha256", input.serverSeed)
    .update(`${input.clientSeed}:${input.nonce}:${input.game}`, "utf8")
    .digest("hex");
  const randomValue = BigInt("0x" + digest.slice(0, 16));

  if (input.game === "Even or Odd") {
    const number = Number(randomValue % 100n) + 1;
    const actual = number % 2 === 0 ? "EVEN" : "ODD";
    const correct = actual === input.selection;
    return {
      digest,
      selection: input.selection ?? null,
      outcome: `The number was ${number} (${actual}). ${correct ? "Correct call — 10 experience points." : "Not this round — try again."}`,
      points: correct ? 10 : 0,
    };
  }

  if (input.game === "Lucky Spin") {
    const prize = wheel[Number(randomValue % BigInt(wheel.length))];
    return { digest, selection: null, outcome: `The wheel landed on: ${prize.label}.`, points: prize.points };
  }

  const prompt = socialPrompts[Number(randomValue % BigInt(socialPrompts.length))];
  return { digest, selection: null, outcome: prompt, points: 0 };
}
