-- Applied 14 Dec 2026 through the Supabase connector (migration 004_amazon_fba_pincode_checks in project hjjovblqvzpcpijtrmer).
create table public.amazon_fba_pincode_checks (
  check_date date not null, asin text not null, pincode text not null,
  seller_sku text, fba_shown boolean not null, delivery_date text,
  price numeric, offers jsonb, checked_at timestamptz not null default now(),
  primary key (check_date, asin, pincode));
alter table public.amazon_fba_pincode_checks enable row level security;
