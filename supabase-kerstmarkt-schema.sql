-- Bulldog Kerstmarkt 2026
-- Uitgevoerd op productie op 1 december 2026.

create table if not exists public.kerstmarkt_settings (
  id boolean primary key default true check (id),
  enabled boolean not null default true,
  closes_at timestamptz not null default '2026-12-20 19:00:00+00',
  shipping_nl numeric(10,2) not null default 6.95,
  shipping_be numeric(10,2) not null default 10.00,
  reservation_hours integer not null default 48 check (reservation_hours between 1 and 168),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.kerstmarkt_orders (
  id uuid primary key default gen_random_uuid(),
  order_number bigint generated always as identity unique,
  customer_name text not null,
  email text not null,
  country text not null check (country in ('NL','BE')),
  subtotal numeric(10,2) not null check (subtotal >= 0),
  shipping_cost numeric(10,2) not null check (shipping_cost >= 0),
  total numeric(10,2) not null check (total >= 0),
  status text not null default 'reserved' check (status in ('reserved','address_received','tikkie_sent','paid','shipped','cancelled','expired')),
  reserved_until timestamptz not null,
  confirmation_sent_at timestamptz,
  confirmation_error text,
  address_name text,
  address_street text,
  address_postcode text,
  address_city text,
  address_country text,
  payment_sent_at timestamptz,
  paid_at timestamptz,
  shipped_at timestamptz,
  tracking_code text,
  admin_notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.kerstmarkt_order_items (
  id bigint generated always as identity primary key,
  order_id uuid not null references public.kerstmarkt_orders(id) on delete cascade,
  lot_id bigint not null references public.veiling_test_lots(id),
  lot_number integer not null,
  title text not null,
  unit_price numeric(10,2) not null check (unit_price >= 0),
  status text not null default 'reserved' check (status in ('reserved','address_received','tikkie_sent','paid','shipped','cancelled','expired')),
  created_at timestamptz not null default now(),
  unique(order_id,lot_id)
);

create unique index if not exists kerstmarkt_one_active_reservation_per_lot
on public.kerstmarkt_order_items(lot_id)
where status in ('reserved','address_received','tikkie_sent','paid','shipped');

alter table public.kerstmarkt_settings enable row level security;
alter table public.kerstmarkt_orders enable row level security;
alter table public.kerstmarkt_order_items enable row level security;
revoke all on public.kerstmarkt_settings from anon, authenticated;
revoke all on public.kerstmarkt_orders from anon, authenticated;
revoke all on public.kerstmarkt_order_items from anon, authenticated;


-- Alleen kerstmarkt-specifieke wijzigingen; de veilingkavels blijven intact.
create table if not exists public.kerstmarkt_products (
  lot_id bigint primary key references public.veiling_test_lots(id) on delete cascade,
  title_override text,
  price_override numeric(10,2) check (price_override is null or price_override >= 0),
  enabled boolean not null default true,
  updated_at timestamptz not null default now()
);

alter table public.kerstmarkt_products enable row level security;
revoke all on public.kerstmarkt_products from anon, authenticated;
