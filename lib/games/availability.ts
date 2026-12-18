// Client-safe release gate shared by the game launcher and API routes.
const phaseOneGames = ["Even or Odd", "Spin the Bottle", "Lucky Spin"] as const;

export function isLaunchGameEnabled(game: string): boolean {
  return (phaseOneGames as readonly string[]).includes(game);
}
