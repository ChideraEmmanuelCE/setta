// Client-safe release gate shared by the game launcher and API routes.
// Keep this module free of Node.js imports so client components can use it safely.
export const phaseOneGames = ["Even or Odd", "Spin the Bottle", "Lucky Spin"] as const;

export function isLaunchGameEnabled(game: string): boolean {
  return (phaseOneGames as readonly string[]).includes(game);
}
