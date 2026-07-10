import { NextResponse } from "next/server";
import { z } from "zod";
import { verifySignedChallenge } from "@/lib/server/auth";
import { assertPhaseOneSafety } from "@/lib/server/env";

const verifySchema = z.object({
  publicKey: z.string().min(32).max(64),
  message: z.string().min(20).max(1000),
  signature: z.string().min(64).max(256)
});

export async function POST(request: Request) {
  try {
    assertPhaseOneSafety();
    const body = verifySchema.parse(await request.json());
    const session = await verifySignedChallenge(body);

    return NextResponse.json({
      verified: true,
      publicKey: session.publicKey,
      network: "testnet"
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Verification failed.";
    return new NextResponse(message, { status: 400 });
  }
}
