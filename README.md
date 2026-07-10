# Hoodshot

Cross-chain token launcher prototype.

## Safety defaults

- `DEPLOY_ENABLED` defaults to `false`.
- `RELAYER_ENABLED` defaults to `false`.
- `NETWORK` defaults to `testnet`.
- Mainnet requires an explicit environment override.
- Private keys, RPC keys, and signer secrets must never use `NEXT_PUBLIC_`.
- Relayer and treasury wallet actions must be audited before broadcasting.

## Phase status

Phase 1 is limited to Solana wallet authentication and a dry-run launch request flow.
