const DEFAULT_NETWORK = "testnet";

const secretPublicNamePattern =
  /(PRIVATE|SECRET|SIGNER|TREASURY|SERVICE_ROLE|RPC|ALCHEMY|KEY)/i;

export const serverEnv = {
  NETWORK: process.env.NETWORK ?? DEFAULT_NETWORK,
  DEPLOY_ENABLED: process.env.DEPLOY_ENABLED === "true",
  RELAYER_ENABLED: process.env.RELAYER_ENABLED === "true",
  AUTH_SECRET: process.env.HOODSHOT_AUTH_SECRET ?? ""
};

export function assertPhaseOneSafety() {
  if (serverEnv.NETWORK !== "testnet") {
    throw new Error("Phase 1 only supports NETWORK=testnet.");
  }

  if (serverEnv.DEPLOY_ENABLED) {
    throw new Error("DEPLOY_ENABLED must remain false during Phase 1.");
  }

  if (serverEnv.RELAYER_ENABLED) {
    throw new Error("RELAYER_ENABLED must remain false during Phase 1.");
  }

  const leakedPublicSecret = Object.keys(process.env).find(
    (key) => key.startsWith("NEXT_PUBLIC_") && secretPublicNamePattern.test(key)
  );

  if (leakedPublicSecret) {
    throw new Error(
      `${leakedPublicSecret} must not use NEXT_PUBLIC_; secrets stay server-only.`
    );
  }
}

export function requireAuthSecret() {
  if (serverEnv.AUTH_SECRET) {
    return serverEnv.AUTH_SECRET;
  }

  if (process.env.NODE_ENV === "production") {
    throw new Error("HOODSHOT_AUTH_SECRET is required in production.");
  }

  return "hoodshot-local-dev-auth-secret";
}
