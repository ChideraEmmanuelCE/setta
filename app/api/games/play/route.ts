import { NextResponse } from "next/server";
import { and, count, desc, eq, gte } from "drizzle-orm";
import { z } from "zod";
import { auth } from "@/auth";
import { db } from "@/lib/db";
import { gamePlays, gameRoundCommitments } from "@/lib/db/schema";
import { decryptServerSeed, launchGames, resolveCommittedRound, type LaunchGame } from "@/lib/games/fairness";

const playSchema = z.object({
  game: z.enum(launchGames),
  selection: z.string().trim().min(1).max(24).optional(),
  commitmentId: z.string().uuid(),
  requestId: z.string().uuid(),
});
