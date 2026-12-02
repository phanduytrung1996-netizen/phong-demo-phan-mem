create or replace function public.seed_demo_industry(p_industry text)
returns boolean
language plpgsql
security invoker
set search_path = ''
as $$
declare
  sid uuid := public.current_demo_session();
  already_exists boolean;
begin
  if sid is null then
    raise exception 'Missing or invalid x-demo-session UUID header';
  end if;

  if p_industry not in ('spa','ban-hang','truy-xuat','nhan-su','san-xuat','phan-bon','quan-an') then
    raise exception 'Unsupported industry: %', p_industry;
  end if;

  perform pg_advisory_xact_lock(hashtext(sid::text || ':' || p_industry));

  select exists(
    select 1 from public.demo_sessions
    where session_id = sid and industry = p_industry
  ) into already_exists;

  if already_exists then
    return false;
  end if;

  if p_industry = 'spa' then
    insert into public.spa_appointments (session_id, appt_time, customer_name, service, staff, status) values
      (sid, '09:00', 'Nguyễn Thu H.', 'Chăm sóc da cơ bản', 'Lan', 2),
      (sid, '10:00', 'Trần Minh A.', 'Massage body 60 phút', 'Hoa', 2),
      (sid, '11:00', 'Lê Bích N.', 'Trị mụn', 'Lan', 1),
      (sid, '13:30', 'Phạm Thảo V.', 'Gội đầu dưỡng sinh', 'Mai', 1),
      (sid, '14:30', 'Hoàng Yến T.', 'Massage body 90 phút', 'Hoa', 0),
      (sid, '15:30', 'Đỗ Kim L.', 'Chăm sóc da cơ bản', 'Lan', 0),
      (sid, '16:30', 'Vũ Ngọc B.', 'Tắm trắng', 'Mai', 0);

    insert into public.spa_packages (session_id, sort_order, customer_name, service, total_sessions, left_sessions) values
      (sid, 0, 'Lê Bích N.', 'Trị mụn', 10, 2),
      (sid, 1, 'Ngô Mai P.', 'Massage body', 12, 1),
      (sid, 2, 'Đinh Hà K.', 'Chăm sóc da', 8, 2),
      (sid, 3, 'Bùi Thu S.', 'Gội đầu dưỡng sinh', 10, 3);

  elsif p_industry = 'ban-hang' then
    insert into public.shop_products (session_id, product_idx, name, price, stock) values
      (sid, 0, 'Nước suối 500ml', 6000, 253),
      (sid, 1, 'Trà xanh chai', 9000, 120),
      (sid, 2, 'Bánh quy hộp', 25000, 80),
      (sid, 3, 'Mì gói', 5000, 150),
      (sid, 4, 'Sữa tươi hộp', 28000, 60),
      (sid, 5, 'Dầu gội 180ml', 65000, 9),
      (sid, 6, 'Khăn giấy', 22000, 90),
      (sid, 7, 'Nước rửa chén', 27000, 35)
    on conflict (session_id, product_idx) do nothing;

    insert into public.shop_orders (session_id, order_seq, order_code, order_time, total_amount, item_count) values
      (sid, 1001, '#DH1001', '08:42', 550000, 9),
      (sid, 1002, '#DH1002', '09:40', 150000, 4),
      (sid, 1003, '#DH1003', '10:21', 320000, 6);

  elsif p_industry = 'truy-xuat' then
    insert into public.trace_lots (session_id, sort_order, code, product, made_date, qty_label, steps) values
      (sid, 0, 'NPK-2612-A', 'NPK 16-16-8 (mẫu)', '01/12/2026', '1.200 bao', '["29/11 08:10","30/11 14:00","01/12 07:30","01/12 13:15","01/12 15:40","02/12 09:00"]'::jsonb),
      (sid, 1, 'NPK-2612-B', 'NPK 16-16-8 (mẫu)', '02/12/2026', '800 bao', '["30/11 09:00","01/12 10:30","02/12 06:50","02/12 11:20",null,null]'::jsonb),
      (sid, 2, 'HC-2612-C', 'Phân hữu cơ vi sinh (mẫu)', '02/12/2026', '600 bao', '["01/12 08:00","02/12 07:15",null,null,null,null]'::jsonb)
    on conflict (session_id, code) do nothing;

  elsif p_industry = 'nhan-su' then
    insert into public.hr_employees (session_id, emp_code, name, role, dept, contract_type, contract_end, docs) values
      (sid, 'NV001', 'Nguyễn Văn An', 'Kế toán trưởng', 'Kế toán', 'Không thời hạn', null, '{"cccd":1,"syll":1,"ksk":1,"anh":1}'::jsonb),
      (sid, 'NV002', 'Trần Thị Bình', 'Nhân viên kinh doanh', 'Kinh doanh', 'HĐ 12 tháng', '2027-03-31', '{"cccd":1,"syll":1,"ksk":1,"anh":1}'::jsonb),
      (sid, 'NV003', 'Lê Minh Cường', 'Quản đốc', 'Sản xuất', 'HĐ 12 tháng', '2027-01-09', '{"cccd":0,"syll":1,"ksk":1,"anh":1}'::jsonb),
      (sid, 'NV004', 'Phạm Thu Dung', 'Nhân viên hành chính', 'Hành chính', 'Thử việc', '2026-12-14', '{"cccd":1,"syll":0,"ksk":1,"anh":1}'::jsonb),
      (sid, 'NV005', 'Hoàng Văn Em', 'Nhân viên kỹ thuật', 'Kỹ thuật', 'HĐ 12 tháng', '2026-11-27', '{"cccd":1,"syll":1,"ksk":1,"anh":1}'::jsonb),
      (sid, 'NV006', 'Nguyễn Thị Hà', 'Trưởng nhóm', 'Kinh doanh', 'Không thời hạn', null, '{"cccd":1,"syll":1,"ksk":1,"anh":1}'::jsonb),
      (sid, 'NV007', 'Đỗ Quang Huy', 'Nhân viên sản xuất', 'Sản xuất', 'HĐ 12 tháng', '2027-06-30', '{"cccd":1,"syll":1,"ksk":0,"anh":1}'::jsonb),
      (sid, 'NV008', 'Vũ Thị Lan', 'Kế toán viên', 'Kế toán', 'Thử việc', '2027-01-20', '{"cccd":1,"syll":1,"ksk":1,"anh":1}'::jsonb)
    on conflict (session_id, emp_code) do nothing;

  elsif p_industry = 'san-xuat' then
    insert into public.prod_materials (session_id, sort_order, mat_code, name, stock, min_stock, unit, need_per_batch) values
      (sid, 0, 'ure', 'Urê', 6200, 2000, 'kg', 280),
      (sid, 1, 'dap', 'DAP', 7400, 2500, 'kg', 330),
      (sid, 2, 'kcl', 'Kali clorua', 3100, 1500, 'kg', 135),
      (sid, 3, 'don', 'Phụ gia độn', 5200, 2000, 'kg', 255),
      (sid, 4, 'bao', 'Bao 50kg', 900, 300, 'cái', 20)
    on conflict (session_id, mat_code) do nothing;

    insert into public.prod_inventory (session_id, fg_tons, lot_seq)
    values (sid, 18, 2)
    on conflict (session_id) do nothing;

    insert into public.prod_logs (session_id, lot_seq, lot_code, log_time, batches) values
      (sid, 1, 'NPK-0212-1', '07:10', 1),
      (sid, 2, 'NPK-0212-2', '08:30', 2);

  elsif p_industry = 'phan-bon' then
    insert into public.fert_products (session_id, product_idx, name, price, stock) values
      (sid, 0, 'NPK 16-16-8 (bao 50kg)', 620000, 40),
      (sid, 1, 'Urê (bao 50kg)', 540000, 25),
      (sid, 2, 'DAP (bao 50kg)', 890000, 8),
      (sid, 3, 'Kali (bao 50kg)', 610000, 30),
      (sid, 4, 'Hữu cơ vi sinh (bao 25kg)', 180000, 60),
      (sid, 5, 'Thuốc BVTV sinh học (chai)', 95000, 22)
    on conflict (session_id, product_idx) do nothing;

    insert into public.fert_customers (session_id, sort_order, cust_code, name, debt) values
      (sid, 0, 'kl', 'Khách lẻ', 0),
      (sid, 1, 'ba', 'Ông Ba (vườn sầu riêng)', 3200000),
      (sid, 2, 'hai', 'Cô Hai (vườn cà phê)', 0),
      (sid, 3, 'tu', 'Chú Tư (vườn tiêu)', 1850000)
    on conflict (session_id, cust_code) do nothing;

    insert into public.fert_summary (session_id, paid_today, collected_today, orders_today)
    values (sid, 2150000, 0, 2)
    on conflict (session_id) do nothing;

  elsif p_industry = 'quan-an' then
    insert into public.cafe_tickets (session_id, ticket_seq, table_name, ticket_time, items, status, paid) values
      (sid, 1, 'Bàn 2', '10:05', '[[1,2],[4,1]]'::jsonb, 2, false),
      (sid, 2, 'Bàn 3', '10:12', '[[3,1],[5,1]]'::jsonb, 1, false),
      (sid, 3, 'Bàn 5', '10:20', '[[1,1]]'::jsonb, 0, false)
    on conflict (session_id, ticket_seq) do nothing;

    insert into public.cafe_payments (session_id, table_name, total_amount, payment_method, pay_time) values
      (sid, 'Bàn 4', 112000, 'cash', '09:48'),
      (sid, 'Mang đi', 58000, 'wallet', '10:02');
  end if;

  insert into public.demo_sessions (session_id, industry, initialized_at)
  values (sid, p_industry, now())
  on conflict (session_id, industry) do update set initialized_at = excluded.initialized_at;

  return true;
end;
$$;

grant execute on function public.seed_demo_industry(text) to anon, authenticated;
