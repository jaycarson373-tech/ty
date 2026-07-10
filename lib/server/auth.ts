import { createHmac, randomUUID, timingSafeEqual } from "crypto";
import { cookies } from "next/headers";
import { PublicKey } from "@solana/web3.js";
import bs58 from "bs58";
import nacl from "tweetnacl";
import { requireAuthSecret, serverEnv } from "./env";

const NONCE_COOKIE = "hoodshot_nonce";
const SESSION_COOKIE = "hoodshot_session";
const NONCE_MAX_AGE_SECONDS = 5 * 60;
const SESSION_MAX_AGE_SECONDS = 60 * 60;

type NoncePayload = {
  publicKey: string;
  nonce: string;
  issuedAt: string;
};

type SessionPayload = {
  publicKey: string;
  verifiedAt: string;
};

function signPayload(payload: string) {
  return createHmac("sha256", requireAuthSecret()).update(payload).digest("base64url");
}

function encodeSignedPayload(payload: object) {
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
  return `${body}.${signPayload(body)}`;
}

function decodeSignedPayload<T>(value: string | undefined): T | null {
  if (!value) {
    return null;
  }

  const [body, signature] = value.split(".");
  if (!body || !signature) {
    return null;
  }

  const expected = signPayload(body);
  const receivedBuffer = Buffer.from(signature);
  const expectedBuffer = Buffer.from(expected);

  if (
    receivedBuffer.length !== expectedBuffer.length ||
    !timingSafeEqual(receivedBuffer, expectedBuffer)
  ) {
    return null;
  }

  return JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as T;
}

function cookieOptions(maxAge: number) {
  return {
    httpOnly: true,
    sameSite: "strict" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge
  };
}

export function assertValidSolanaPublicKey(publicKey: string) {
  try {
    return new PublicKey(publicKey);
  } catch {
    throw new Error("Invalid Solana public key.");
  }
}

export function buildChallenge(payload: NoncePayload) {
  return [
    "Hoodshot wallet verification",
    `Wallet: ${payload.publicKey}`,
    `Nonce: ${payload.nonce}`,
    `Network: ${serverEnv.NETWORK}`,
    `Issued At: ${payload.issuedAt}`
  ].join("\n");
}

export async function createNonce(publicKey: string) {
  const payload: NoncePayload = {
    publicKey,
    nonce: randomUUID(),
    issuedAt: new Date().toISOString()
  };

  const cookieStore = await cookies();
  cookieStore.set(
    NONCE_COOKIE,
    encodeSignedPayload(payload),
    cookieOptions(NONCE_MAX_AGE_SECONDS)
  );

  return buildChallenge(payload);
}

export async function verifySignedChallenge(params: {
  publicKey: string;
  message: string;
  signature: string;
}) {
  const cookieStore = await cookies();
  const noncePayload = decodeSignedPayload<NoncePayload>(
    cookieStore.get(NONCE_COOKIE)?.value
  );

  if (!noncePayload) {
    throw new Error("Nonce expired or missing. Request a new signature.");
  }

  if (noncePayload.publicKey !== params.publicKey) {
    throw new Error("Signed wallet does not match nonce wallet.");
  }

  if (buildChallenge(noncePayload) !== params.message) {
    throw new Error("Signed message does not match active challenge.");
  }

  const publicKey = assertValidSolanaPublicKey(params.publicKey);
  const verified = nacl.sign.detached.verify(
    new TextEncoder().encode(params.message),
    bs58.decode(params.signature),
    publicKey.toBytes()
  );

  if (!verified) {
    throw new Error("Solana signature verification failed.");
  }

  const session: SessionPayload = {
    publicKey: params.publicKey,
    verifiedAt: new Date().toISOString()
  };

  cookieStore.delete(NONCE_COOKIE);
  cookieStore.set(
    SESSION_COOKIE,
    encodeSignedPayload(session),
    cookieOptions(SESSION_MAX_AGE_SECONDS)
  );

  return session;
}

export async function requireVerifiedSession(publicKey: string) {
  const cookieStore = await cookies();
  const session = decodeSignedPayload<SessionPayload>(
    cookieStore.get(SESSION_COOKIE)?.value
  );

  if (!session || session.publicKey !== publicKey) {
    throw new Error("Verify Solana wallet ownership before staging a launch.");
  }

  return session;
}
