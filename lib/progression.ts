export type ProgressionAchievement = {
  id: string;
  title: string;
  description: string;
  requirement: string;
  unlocked: boolean;
};

export type CreatorProgression = {
  totalXp: number;
  roundsPlayed: number;
  bestRound: number;
  level: number;
  levelProgress: number;
  xpToNextLevel: number;
  achievements: ProgressionAchievement[];
};

export function calculateProgression(input: {
  totalXp: number | string | null;
  roundsPlayed: number | string | null;
  bestRound: number | string | null;
}): CreatorProgression {
  const totalXp = Math.max(0, Number(input.totalXp ?? 0));
  const roundsPlayed = Math.max(0, Number(input.roundsPlayed ?? 0));
  const bestRound = Math.max(0, Number(input.bestRound ?? 0));
  const levelProgress = totalXp % 100;

  return {
    totalXp,
    roundsPlayed,
    bestRound,
    level: Math.floor(totalXp / 100) + 1,
    levelProgress,
    xpToNextLevel: 100 - levelProgress,
    achievements: [
      {
        id: "first-round",
        title: "First round",
        description: "Complete your first saved mini-game round.",
        requirement: "1 saved round",
        unlocked: roundsPlayed >= 1,
      },
      {
        id: "getting-warmed-up",
        title: "Getting warmed up",
        description: "Play ten saved mini-game rounds.",
        requirement: "10 saved rounds",
        unlocked: roundsPlayed >= 10,
      },
      {
        id: "setta-regular",
        title: "Setta regular",
        description: "Complete twenty-five saved mini-game rounds.",
        requirement: "25 saved rounds",
        unlocked: roundsPlayed >= 25,
      },
      {
        id: "century",
        title: "Century",
        description: "Earn 100 experience points from mini-games.",
        requirement: "100 lifetime game XP",
        unlocked: totalXp >= 100,
      },
    ],
  };
}
