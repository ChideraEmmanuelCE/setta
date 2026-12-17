export type AccountReadiness = {
  ready: boolean;
  message: string | null;
};

export function getAccountReadiness(): AccountReadiness {
  const databaseReady = Boolean(process.env.DATABASE_URL);
  const demoReady = process.env.NODE_ENV !== "production" &&
    process.env.SETTA_DEMO_MODE === "true" && !databaseReady;
  const secretReady = Boolean(process.env.AUTH_SECRET || process.env.NEXTAUTH_SECRET || demoReady);

  if (!databaseReady && !demoReady) {
    return {
      ready: false,
      message: "Account creation and sign-in are temporarily unavailable because the Setta database has not been connected.",
    };
  }

  if (!secretReady) {
    return {
      ready: false,
      message: "Account sign-in is not configured yet. The Setta authentication secret must be added to the deployment environment.",
    };
  }

  return { ready: true, message: null };
}
