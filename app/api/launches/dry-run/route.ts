import { randomUUID } from "crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import {
  assertValidSolanaPublicKey,
  requireVerifiedSession
} from "@/lib/server/auth";
import { assertPhaseOneSafety, serverEnv } from "@/lib/server/env";

const launchSchema = z.object({
  publicKey: z.string().min(32).max(64),
  tokenName: z.string().trim().min(2).max(64),
  tokenSymbol: z
    .string()
    .trim()
    .min(2)
    .max(12)
    .regex(/^[A-Z0-9]+$/, "Token symbol must use A-Z and 0-9 only.")
});

export async function POST(request: Request) {
  try {
    assertPhaseOneSafety();
    const body = launchSchema.parse(await request.json());
    assertValidSolanaPublicKey(body.publicKey);
    await requireVerifiedSession(body.publicKey);

    const createdAt = new Date().toISOString();
    const wouldStore = {
      user: {
        solana_pubkey: body.publicKey,
        created_at: createdAt
      },
      launch: {
        user_id: "<resolved-after-users-upsert>",
        token_name: body.tokenName,
        token_symbol: body.tokenSymbol,
        status: "pending" as const,
        idempotency_key: randomUUID(),
        evm_tx_hash: null,
        network: serverEnv.NETWORK as "testnet",
        created_at: createdAt
      }
    };

    console.info("[dry-run] Supabase rows that WOULD be stored", wouldStore);

    return NextResponse.json({
      dryRun: true,
      writesEnabled: false,
      wouldStore
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Dry-run failed.";
    return new NextResponse(message, { status: 400 });
  }
}
