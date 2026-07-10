-- REVIEW DRAFT ONLY. Do not apply until schema is approved.
-- Phase 1 dry-run endpoints log these row shapes but intentionally do not write.

create table public.users (
  id uuid primary key default gen_random_uuid(),
  solana_pubkey text not null unique,
  created_at timestamptz not null default now()
);

create table public.launches (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id),
  token_name text not null,
  token_symbol text not null,
  status text not null default 'pending',
  idempotency_key text not null unique,
  evm_tx_hash text,
  network text not null default 'testnet',
  created_at timestamptz not null default now(),

  constraint launches_status_check
    check (status in ('pending', 'completed', 'failed')),

  -- Phase 1 is testnet-only in app code. Keep mainnet listed here only if approved
  -- for forward-compatible Phase 5 schema; otherwise tighten this to network = 'testnet'.
  constraint launches_network_check
    check (network in ('testnet', 'mainnet'))
);

create index launches_status_network_created_at_idx
  on public.launches (status, network, created_at);
