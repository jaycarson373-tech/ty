import { NextResponse } from "next/server";
import { z } from "zod";
import {
  assertValidSolanaPublicKey,
  createNonce
} from "@/lib/server/auth";
import { assertPhaseOneSafety } from "@/lib/server/env";

const nonceSchema = z.object({
  publicKey: z.string().min(32).max(64)
});

export async function POST(request: Request) {
  try {
    assertPhaseOneSafety();
    const body = nonceSchema.parse(await request.json());
    assertValidSolanaPublicKey(body.publicKey);
    const message = await createNonce(body.publicKey);

    return NextResponse.json({ message });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Nonce failed.";
    return new NextResponse(message, { status: 400 });
  }
}
