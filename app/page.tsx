"use client";

import { WalletMultiButton } from "@solana/wallet-adapter-react-ui";
import { useWallet } from "@solana/wallet-adapter-react";
import bs58 from "bs58";
import { CheckCircle2, ClipboardList, Loader2, ShieldCheck } from "lucide-react";
import { FormEvent, useMemo, useState } from "react";

type VerifyState = "idle" | "signing" | "verified" | "error";
type DryRunResult = {
  dryRun: true;
  wouldStore: {
    user: {
      solana_pubkey: string;
      created_at: string;
    };
    launch: {
      user_id: string;
      token_name: string;
      token_symbol: string;
      status: "pending";
      idempotency_key: string;
      evm_tx_hash: null;
      network: "testnet";
      created_at: string;
    };
  };
};

export default function Home() {
  const { publicKey, signMessage, connected } = useWallet();
  const [verifyState, setVerifyState] = useState<VerifyState>("idle");
  const [status, setStatus] = useState("");
  const [tokenName, setTokenName] = useState("");
  const [tokenSymbol, setTokenSymbol] = useState("");
  const [dryRun, setDryRun] = useState<DryRunResult | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const publicKeyText = useMemo(() => publicKey?.toBase58() ?? "", [publicKey]);
  const canSign = connected && publicKey && signMessage;
  const isVerified = verifyState === "verified";

  async function verifyWallet() {
    if (!publicKey || !signMessage) {
      setStatus("Connect a wallet that supports message signing.");
      return;
    }

    setVerifyState("signing");
    setStatus("Requesting a Hoodshot nonce...");
    setDryRun(null);

    try {
      const nonceResponse = await fetch("/api/auth/nonce", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ publicKey: publicKeyText })
      });

      if (!nonceResponse.ok) {
        throw new Error(await nonceResponse.text());
      }

      const { message } = (await nonceResponse.json()) as { message: string };
      const encodedMessage = new TextEncoder().encode(message);
      const signature = await signMessage(encodedMessage);

      setStatus("Verifying Solana signature server-side...");

      const verifyResponse = await fetch("/api/auth/verify", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          publicKey: publicKeyText,
          message,
          signature: bs58.encode(signature)
        })
      });

      if (!verifyResponse.ok) {
        throw new Error(await verifyResponse.text());
      }

      setVerifyState("verified");
      setStatus("Wallet ownership verified.");
    } catch (error) {
      setVerifyState("error");
      setStatus(error instanceof Error ? error.message : "Verification failed.");
    }
  }

  async function submitDryRun(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);
    setDryRun(null);
    setStatus("Preparing dry-run launch request...");

    try {
      const response = await fetch("/api/launches/dry-run", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          publicKey: publicKeyText,
          tokenName,
          tokenSymbol
        })
      });

      if (!response.ok) {
        throw new Error(await response.text());
      }

      const result = (await response.json()) as DryRunResult;
      setDryRun(result);
      setStatus("Dry-run complete. No Supabase rows were written.");
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Dry-run failed.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="shell">
      <section className="hero" aria-labelledby="title">
        <div className="topline">
          <span>Hoodshot</span>
          <span>Robinhood Chain testnet only</span>
        </div>

        <div className="copy">
          <p className="eyebrow">Solana wallet auth for cross-chain launches</p>
          <h1 id="title">Connect Solana Wallet</h1>
          <p className="intro">
            Prove wallet ownership, stage a token launch request, and keep every
            EVM deployment path locked until later phases.
          </p>
        </div>

        <div className="panel">
          <div className="panelHeader">
            <ShieldCheck aria-hidden="true" />
            <div>
              <h2>Phase 1 gate</h2>
              <p>Signature verification plus Supabase dry-run logging.</p>
            </div>
          </div>

          <div className="walletRow">
            <WalletMultiButton />
            <button className="secondary" onClick={verifyWallet} disabled={!canSign || verifyState === "signing"}>
              {verifyState === "signing" ? <Loader2 className="spin" aria-hidden="true" /> : <CheckCircle2 aria-hidden="true" />}
              Verify
            </button>
          </div>

          <div className="pubkey" title={publicKeyText}>
            {publicKeyText || "No Solana wallet connected"}
          </div>

          <form className="launchForm" onSubmit={submitDryRun}>
            <label>
              Token name
              <input
                value={tokenName}
                onChange={(event) => setTokenName(event.target.value)}
                placeholder="Hoodshot Test"
                minLength={2}
                maxLength={64}
                required
              />
            </label>

            <label>
              Token symbol
              <input
                value={tokenSymbol}
                onChange={(event) => setTokenSymbol(event.target.value.toUpperCase())}
                placeholder="HOOD"
                minLength={2}
                maxLength={12}
                required
              />
            </label>

            <button className="primary" type="submit" disabled={!isVerified || submitting}>
              {submitting ? <Loader2 className="spin" aria-hidden="true" /> : <ClipboardList aria-hidden="true" />}
              Dry-run launch request
            </button>
          </form>

          <p className="status" role="status">{status || "Connect, sign, then stage a pending testnet launch."}</p>
        </div>
      </section>

      {dryRun ? (
        <section className="result" aria-label="Dry-run rows">
          <h2>Would store</h2>
          <pre>{JSON.stringify(dryRun.wouldStore, null, 2)}</pre>
        </section>
      ) : null}
    </main>
  );
}
