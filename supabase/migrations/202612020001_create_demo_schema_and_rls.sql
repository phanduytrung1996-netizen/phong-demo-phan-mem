-- Helper: extract validated UUID from x-demo-session request header
create or replace function public.current_demo_session()
returns uuid
language sql
stable
security invoker
set search_path = ''
as $$
  select case
    when nullif(current_setting('request.headers', true)::jsonb ->> 'x-demo-session', '')
         ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    then (current_setting('request.headers', true)::jsonb ->> 'x-demo-session')::uuid
    else null
  end;
$$;

-- 0. Track initialized industries per demo session
create table public.demo_sessions (
  session_id uuid not null default public.current_demo_session(),
  industry text not null check (industry in ('spa','ban-hang','truy-xuat','nhan-su','san-xuat','phan-bon','quan-an')),
  initialized_at timestamptz not null default now(),
  primary key (session_id, industry)
);

-- 1. Spa và dịch vụ
create table public.spa_appointments (
  id bigint generated always as identity primary key,
  session_id uuid not null default public.current_demo_session(),
  appt_time text not null,
  customer_name text not null,
  service text not null,
  staff text not null,
  status smallint not null default 0 check (status between 0 and 2),
  created_at timestamptz not null default now()
);
create index spa_appointments_session_time_idx on public.spa_appointments (session_id, appt_time, id);

create table public.spa_packages (
  id bigint generated always as identity primary key,
  session_id uuid not null default public.current_demo_session(),
  sort_order smallint not null default 0,
  customer_name text not null,
  service text not null,
  total_sessions integer not null check (total_sessions > 0),
  left_sessions integer not null check (left_sessions >= 0)
);
create index spa_packages_session_order_idx on public.spa_packages (session_id, sort_order);

-- 2. Bán hàng và kho
create table public.shop_products (
  id bigint generated always as identity primary key,
  session_id uuid not null default public.current_demo_session(),
  product_idx smallint not null,
  name text not null,
  price integer not null check (price >= 0),
  stock integer not null check (stock >= 0),
  unique (session_id, product_idx)
);

create table public.shop_orders (
  id bigint generated always as identity primary key,
  session_id uuid not null default public.current_demo_session(),
  order_seq integer not null,
  order_code text not null,
  order_time text not null,
  total_amount integer not null check (total_amount >= 0),
  item_count integer not null check (item_count > 0),
  created_at timestamptz not null default now()
);
create index shop_orders_session_seq_idx on public.shop_orders (session_id, order_seq desc);

-- 3. Truy xuất nguồn gốc
create table public.trace_lots (
  id bigint generated always as identity primary key,
  session_id uuid not null default public.current_demo_session(),
  sort_order smallint not null default 0,
  code text not null,
  product text not null,
  made_date text not null,
  qty_label text not null,
  steps jsonb not null default '[null,null,null,null,null,null]'::jsonb,
  unique (session_id, code)
);

-- 4. Nhân sự và hợp đồng
create table public.hr_employees (
  id bigint generated always as identity primary key,
  session_id uuid not null default public.current_demo_session(),
  emp_code text not null,
  name text not null,
  role text not null,
  dept text not null,
  contract_type text not null,
  contract_end date,
  docs jsonb not null default '{"cccd":1,"syll":1,"ksk":1,"anh":1}'::jsonb,
  unique (session_id, emp_code)
);

-- 5. Sản xuất và kho nguyên liệu
create table public.prod_materials (
  id bigint generated always as identity primary key,
  session_id uuid not null default public.current_demo_session(),
  sort_order smallint not null default 0,
  mat_code text not null,
  name text not null,
  stock integer not null check (stock >= 0),
  min_stock integer not null check (min_stock >= 0),
  unit text not null,
  need_per_batch integer not null check (need_per_batch > 0),
  unique (session_id, mat_code)
);

create table public.prod_inventory (
  session_id uuid primary key default public.current_demo_session(),
  fg_tons integer not null default 18 check (fg_tons >= 0),
  lot_seq integer not null default 2
);

create table public.prod_logs (
  id bigint generated always as identity primary key,
  session_id uuid not null default public.current_demo_session(),
  lot_seq integer not null,
  lot_code text not null,
  log_time text not null,
  batches integer not null check (batches > 0),
  created_at timestamptz not null default now()
);
create index prod_logs_session_seq_idx on public.prod_logs (session_id, lot_seq desc);

-- 6. Tiệm phân bón và vật tư
create table public.fert_products (
  id bigint generated always as identity primary key,
  session_id uuid not null default public.current_demo_session(),
  product_idx smallint not null,
  name text not null,
  price integer not null check (price >= 0),
  stock integer not null check (stock >= 0),
  unique (session_id, product_idx)
);

create table public.fert_customers (
  id bigint generated always as identity primary key,
  session_id uuid not null default public.current_demo_session(),
  sort_order smallint not null default 0,
  cust_code text not null,
  name text not null,
  debt integer not null default 0 check (debt >= 0),
  unique (session_id, cust_code)
);

create table public.fert_summary (
  session_id uuid primary key default public.current_demo_session(),
  paid_today integer not null default 2150000 check (paid_today >= 0),
  collected_today integer not null default 0 check (collected_today >= 0),
  orders_today integer not null default 2 check (orders_today >= 0)
);

-- 7. Quán ăn và cà phê
create table public.cafe_tickets (
  id bigint generated always as identity primary key,
  session_id uuid not null default public.current_demo_session(),
  ticket_seq integer not null,
  table_name text not null,
  ticket_time text not null,
  items jsonb not null,
  status smallint not null default 0 check (status between 0 and 2),
  paid boolean not null default false,
  created_at timestamptz not null default now(),
  unique (session_id, ticket_seq)
);

create table public.cafe_payments (
  id bigint generated always as identity primary key,
  session_id uuid not null default public.current_demo_session(),
  table_name text not null,
  total_amount integer not null check (total_amount >= 0),
  payment_method text not null check (payment_method in ('cash','qr','wallet')),
  pay_time text not null,
  created_at timestamptz not null default now()
);
create index cafe_payments_session_created_idx on public.cafe_payments (session_id, created_at desc);

-- 8. Liên hệ / Yêu cầu báo giá (insert-only cho khách truy cập)
create table public.contact_leads (
  id bigint generated always as identity primary key,
  session_id uuid not null default public.current_demo_session(),
  name text not null,
  phone text not null,
  industry text,
  company_size text,
  note text,
  created_at timestamptz not null default now()
);
create index contact_leads_created_idx on public.contact_leads (created_at desc);

-- Explicit Data API grants
grant usage on schema public to anon, authenticated;
grant execute on function public.current_demo_session() to anon, authenticated;

do $$
declare
  t text;
  demo_tables text[] := array[
    'demo_sessions',
    'spa_appointments', 'spa_packages',
    'shop_products', 'shop_orders',
    'trace_lots',
    'hr_employees',
    'prod_materials', 'prod_inventory', 'prod_logs',
    'fert_products', 'fert_customers', 'fert_summary',
    'cafe_tickets', 'cafe_payments'
  ];
begin
  foreach t in array demo_tables loop
    execute format('alter table public.%I enable row level security', t);
    execute format('grant select, insert, update, delete on table public.%I to anon, authenticated', t);

    execute format(
      'create policy %I on public.%I for select to anon, authenticated using (session_id = (select public.current_demo_session()))',
      t || '_select_own', t
    );
    execute format(
      'create policy %I on public.%I for insert to anon, authenticated with check (session_id = (select public.current_demo_session()))',
      t || '_insert_own', t
    );
    execute format(
      'create policy %I on public.%I for update to anon, authenticated using (session_id = (select public.current_demo_session())) with check (session_id = (select public.current_demo_session()))',
      t || '_update_own', t
    );
    execute format(
      'create policy %I on public.%I for delete to anon, authenticated using (session_id = (select public.current_demo_session()))',
      t || '_delete_own', t
    );
  end loop;
end $$;

-- Contact leads: insert-only for anon/authenticated (admin views in Supabase Dashboard)
alter table public.contact_leads enable row level security;
grant insert on table public.contact_leads to anon, authenticated;
create policy contact_leads_insert_own on public.contact_leads
  for insert to anon, authenticated
  with check (session_id = (select public.current_demo_session()));
