(() => {
  'use strict';

  const $ = s => document.querySelector(s);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const vnd = n => Number(n || 0).toLocaleString('vi-VN') + ' đ';
  const num = n => Number(n || 0).toLocaleString('vi-VN');
  const hm = () => new Date().toTimeString().slice(0, 5);
  const kpis = a => '<div class="kpis">' + a.map(([l, v]) => '<div class="kpi"><span>' + l + '</span><strong>' + v + '</strong></div>').join('') + '</div>';
  const chip = (t, c) => '<span class="chip ' + c + '">' + t + '</span>';
  const msgBox = s => s.msg ? '<div class="msg' + (s.err ? ' err' : '') + '" role="status">' + esc(s.msg) + '</div>' : '';

  /* ---------- Supabase Session & Client ---------- */
  const SESSION_KEY = 'trungphan_demo_session_id';
  const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

  function makeUuid() {
    if (window.crypto && typeof window.crypto.randomUUID === 'function') {
      return window.crypto.randomUUID();
    }
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, ch => {
      const r = (Math.random() * 16) | 0;
      const v = ch === 'x' ? r : (r & 0x3) | 0x8;
      return v.toString(16);
    });
  }

  function getSessionId() {
    try {
      let sid = localStorage.getItem(SESSION_KEY);
      if (!sid || !UUID_RE.test(sid)) {
        sid = makeUuid();
        localStorage.setItem(SESSION_KEY, sid);
      }
      return sid;
    } catch (_) {
      return makeUuid();
    }
  }

  const SESSION_ID = getSessionId();
  const cfg = window.APP_CONFIG || {};
  const sb = (window.supabase && cfg.SUPABASE_URL && cfg.SUPABASE_PUBLISHABLE_KEY)
    ? window.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_PUBLISHABLE_KEY, {
        auth: { persistSession: false, autoRefreshToken: false },
        global: { headers: { 'x-demo-session': SESSION_ID } }
      })
    : null;

  let syncState = sb ? 'ok' : 'err'; // 'ok' | 'syncing' | 'err'
  let syncText = sb ? 'Đã đồng bộ Supabase' : 'Chưa cấu hình Supabase';

  function setSync(state, text) {
    syncState = state;
    syncText = text;
    const pill = document.querySelector('.sync-pill');
    if (pill) {
      pill.className = 'sync-pill' + (state === 'syncing' ? ' syncing' : state === 'err' ? ' err' : '');
      pill.innerHTML = '<i class="sdot" aria-hidden="true"></i>' + esc(text);
    }
  }

  function mustOk(res, label) {
    if (res && res.error) {
      throw new Error((label ? label + ': ' : '') + (res.error.message || 'Lỗi Supabase'));
    }
    return res ? res.data : null;
  }

  /* ---------- Industry definitions ---------- */
  const INDS = {
    'spa': { name: 'Spa và dịch vụ', cls: 'i-spa', mark: 'S', blurb: 'Đặt lịch hẹn, theo dõi liệu trình, tính hoa hồng nhân viên.', tabs: [['lich', 'Lịch hẹn'], ['lt', 'Liệu trình'], ['dt', 'Doanh thu']] },
    'ban-hang': { name: 'Bán hàng và kho', cls: 'i-shop', mark: 'B', blurb: 'Bán tại quầy, theo dõi đơn hàng, cảnh báo hàng sắp hết.', tabs: [['pos', 'Bán hàng'], ['don', 'Đơn hàng'], ['kho', 'Tồn kho']] },
    'truy-xuat': { name: 'Truy xuất nguồn gốc', cls: 'i-trace', mark: 'T', blurb: 'Mã lô, mã QR, hành trình sản xuất và trang cho khách quét.', tabs: [['lo', 'Quản lý lô'], ['kh', 'Khách quét mã']] },
    'nhan-su': { name: 'Nhân sự và hợp đồng', cls: 'i-hr', mark: 'N', blurb: 'Hồ sơ nhân viên, hợp đồng sắp hết hạn, việc cần xử lý.', tabs: [['ds', 'Danh sách'], ['vc', 'Việc cần xử lý']] },
    'san-xuat': { name: 'Sản xuất và kho nguyên liệu', cls: 'i-prod', mark: 'X', blurb: 'Kho nguyên liệu, chạy mẻ phối trộn theo công thức, thành phẩm.', tabs: [['kho', 'Kho nguyên liệu'], ['tron', 'Phối trộn'], ['tp', 'Thành phẩm']] },
    'phan-bon': { name: 'Tiệm phân bón và vật tư', cls: 'i-fert', mark: 'P', blurb: 'Bán hàng theo bao, ghi nợ theo mùa vụ, thu nợ và cảnh báo hàng sắp hết.', tabs: [['ban', 'Bán hàng'], ['no', 'Công nợ'], ['kho', 'Tồn kho']] },
    'quan-an': { name: 'Quán ăn và cà phê', cls: 'i-cafe', mark: 'Q', blurb: 'Gọi món theo bàn, gửi bếp hoặc pha chế, thanh toán tiền mặt, QR hoặc ví.', tabs: [['goi', 'Gọi món'], ['bep', 'Bếp / Pha chế'], ['tt', 'Thanh toán']] }
  };
  const ROUTES = ['home', 'spa', 'ban-hang', 'truy-xuat', 'nhan-su', 'san-xuat', 'phan-bon', 'quan-an', 'lien-he'];
  const RESET_TABLES = {
    'spa': ['spa_appointments', 'spa_packages'],
    'ban-hang': ['shop_orders', 'shop_products'],
    'truy-xuat': ['trace_lots'],
    'nhan-su': ['hr_employees'],
    'san-xuat': ['prod_logs', 'prod_materials', 'prod_inventory'],
    'phan-bon': ['fert_products', 'fert_customers', 'fert_summary'],
    'quan-an': ['cafe_tickets', 'cafe_payments']
  };

  let lastInd = '';
  const ST = {};
  const LOADING = {};
  let busy = false;

  const route = () => {
    const r = (location.hash || '#home').slice(1);
    return ROUTES.includes(r) ? r : 'home';
  };

  /* ---------- Constants ---------- */
  const SERV = {
    'Chăm sóc da cơ bản': 350000,
    'Massage body 60 phút': 400000,
    'Massage body 90 phút': 550000,
    'Gội đầu dưỡng sinh': 200000,
    'Trị mụn': 450000,
    'Tắm trắng': 600000
  };
  const STAFF = ['Lan', 'Hoa', 'Mai'];
  const SPA_ST = [['Đã xác nhận', 'warn'], ['Đang làm', 'info'], ['Hoàn thành', 'good']];

  const TSTEPS = ['Nhập nguyên liệu', 'Phối trộn', 'Tạo hạt và sấy', 'Kiểm tra chất lượng', 'Đóng bao, dán mã QR', 'Xuất kho'];
  const TNOTE = [
    'Đối chiếu phiếu nhập với nhà cung cấp',
    'Theo công thức đã duyệt, ghi người phụ trách ca',
    'Ghi nhận thông số quá trình theo ca',
    'Đủ chỉ tiêu, đính kèm phiếu kết quả',
    'Mỗi bao một mã gắn với lô',
    'Giao đại lý theo phiếu xuất'
  ];

  const TODAY = new Date(2026, 11, 2);
  const iso = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const fmtD = s => s.split('-').reverse().join('/');
  const dleft = e => e.end ? Math.round((new Date(e.end + 'T00:00:00') - TODAY) / 864e5) : null;
  const DOCS = [['cccd', 'CCCD'], ['syll', 'Sơ yếu lý lịch'], ['ksk', 'Giấy khám sức khỏe'], ['anh', 'Ảnh 3x4']];
  const miss = e => DOCS.filter(([k]) => !e.docs[k]).map(([, n]) => n);

  const MENU = [
    ['Cà phê đen', 25000, 'd'],
    ['Cà phê sữa', 29000, 'd'],
    ['Bạc xỉu', 32000, 'd'],
    ['Trà đào cam sả', 45000, 'd'],
    ['Bánh mì ốp la', 35000, 'f'],
    ['Mì xào bò', 55000, 'f'],
    ['Cơm gà xối mỡ', 60000, 'f'],
    ['Trà sữa trân châu', 42000, 'd']
  ];
  const TABLES = ['Bàn 1', 'Bàn 2', 'Bàn 3', 'Bàn 4', 'Bàn 5', 'Mang đi'];
  const PAYM = [['cash', 'Tiền mặt'], ['qr', 'Chuyển khoản QR'], ['wallet', 'Ví điện tử']];
  const TK_ST = [['Mới', 'warn'], ['Đang làm', 'info'], ['Đã ra món', 'good']];

  /* ---------- Supabase Loaders per Industry ---------- */
  async function loadIndustry(k, preserveUi = false) {
    if (!sb) throw new Error('Không thể khởi tạo kết nối Supabase.');
    const prev = preserveUi && ST[k] ? ST[k] : null;
    LOADING[k] = true;
    setSync('syncing', 'Đang tải từ Supabase...');
    render();

    try {
      mustOk(await sb.rpc('seed_demo_industry', { p_industry: k }), 'Khởi tạo dữ liệu mẫu');

      if (k === 'spa') {
        const [aRes, pRes] = await Promise.all([
          sb.from('spa_appointments').select('*').order('appt_time', { ascending: true }).order('id', { ascending: true }),
          sb.from('spa_packages').select('*').order('sort_order', { ascending: true }).order('id', { ascending: true })
        ]);
        const appts = mustOk(aRes, 'Tải lịch hẹn').map(r => ({
          id: r.id, time: r.appt_time, name: r.customer_name, service: r.service, staff: r.staff, st: r.status
        }));
        const packs = mustOk(pRes, 'Tải liệu trình').map(r => ({
          id: r.id, name: r.customer_name, service: r.service, total: r.total_sessions, left: r.left_sessions
        }));
        ST[k] = { tab: prev ? prev.tab : 'lich', msg: prev ? prev.msg : '', err: false, appts, packs };
      } else if (k === 'ban-hang') {
        const [pRes, oRes] = await Promise.all([
          sb.from('shop_products').select('*').order('product_idx', { ascending: true }),
          sb.from('shop_orders').select('*').order('order_seq', { ascending: false })
        ]);
        const products = mustOk(pRes, 'Tải sản phẩm').map(r => ({
          dbId: r.id, id: r.product_idx, name: r.name, price: r.price, stock: r.stock
        }));
        const orders = mustOk(oRes, 'Tải đơn hàng').map(r => ({
          dbId: r.id, seq: r.order_seq, id: r.order_code, time: r.order_time, total: r.total_amount, items: r.item_count
        }));
        const seq = orders.length ? Math.max(...orders.map(o => o.seq)) : 1000;
        ST[k] = { tab: prev ? prev.tab : 'pos', msg: prev ? prev.msg : '', err: false, seq, cart: prev ? prev.cart : {}, products, orders };
      } else if (k === 'truy-xuat') {
        const lRes = await sb.from('trace_lots').select('*').order('sort_order', { ascending: true });
        const lots = mustOk(lRes, 'Tải danh sách lô').map(r => ({
          dbId: r.id, code: r.code, product: r.product, made: r.made_date, qty: r.qty_label, st: Array.isArray(r.steps) ? r.steps : [null, null, null, null, null, null]
        }));
        const sel = prev && lots.some(l => l.code === prev.sel) ? prev.sel : (lots[0] ? lots[0].code : '');
        ST[k] = { tab: prev ? prev.tab : 'lo', msg: prev ? prev.msg : '', err: false, sel, lots };
      } else if (k === 'nhan-su') {
        const eRes = await sb.from('hr_employees').select('*').order('emp_code', { ascending: true });
        const emps = mustOk(eRes, 'Tải nhân sự').map(r => ({
          dbId: r.id, id: r.emp_code, name: r.name, role: r.role, dept: r.dept,
          type: r.contract_type, end: r.contract_end, docs: Object.assign({ cccd: 0, syll: 0, ksk: 0, anh: 0 }, r.docs || {})
        }));
        const sel = prev && emps.some(x => x.id === prev.sel) ? prev.sel : (emps.find(x => x.id === 'NV003')?.id || emps[0]?.id || '');
        ST[k] = { tab: prev ? prev.tab : 'ds', msg: prev ? prev.msg : '', err: false, filter: prev ? prev.filter : 'all', sel, emps };
      } else if (k === 'san-xuat') {
        const [mRes, iRes, lRes] = await Promise.all([
          sb.from('prod_materials').select('*').order('sort_order', { ascending: true }),
          sb.from('prod_inventory').select('*').maybeSingle(),
          sb.from('prod_logs').select('*').order('lot_seq', { ascending: false })
        ]);
        const mats = mustOk(mRes, 'Tải nguyên liệu').map(r => ({
          dbId: r.id, id: r.mat_code, name: r.name, stock: r.stock, min: r.min_stock, unit: r.unit, need: r.need_per_batch
        }));
        const inv = mustOk(iRes, 'Tải tồn thành phẩm') || { fg_tons: 18, lot_seq: 2 };
        const logs = mustOk(lRes, 'Tải nhật ký phối trộn').map(r => ({
          dbId: r.id, seq: r.lot_seq, lot: r.lot_code, time: r.log_time, m: r.batches
        }));
        ST[k] = { tab: prev ? prev.tab : 'kho', msg: prev ? prev.msg : '', err: false, lot: inv.lot_seq, fg: inv.fg_tons, mats, logs };
      } else if (k === 'phan-bon') {
        const [pRes, cRes, sRes] = await Promise.all([
          sb.from('fert_products').select('*').order('product_idx', { ascending: true }),
          sb.from('fert_customers').select('*').order('sort_order', { ascending: true }),
          sb.from('fert_summary').select('*').maybeSingle()
        ]);
        const products = mustOk(pRes, 'Tải vật tư').map(r => ({
          dbId: r.id, id: r.product_idx, name: r.name, price: r.price, stock: r.stock
        }));
        const custs = mustOk(cRes, 'Tải khách hàng').map(r => ({
          dbId: r.id, id: r.cust_code, name: r.name, debt: r.debt
        }));
        const sum = mustOk(sRes, 'Tải tổng hợp doanh thu') || { paid_today: 2150000, collected_today: 0, orders_today: 2 };
        ST[k] = {
          tab: prev ? prev.tab : 'ban', msg: prev ? prev.msg : '', err: false,
          cust: prev ? prev.cust : 'kl', cart: prev ? prev.cart : {},
          paid: sum.paid_today, collected: sum.collected_today, orders: sum.orders_today,
          products, custs
        };
      } else if (k === 'quan-an') {
        const [tRes, pRes] = await Promise.all([
          sb.from('cafe_tickets').select('*').order('ticket_seq', { ascending: true }),
          sb.from('cafe_payments').select('*').order('created_at', { ascending: false }).order('id', { ascending: false })
        ]);
        const tickets = mustOk(tRes, 'Tải phiếu gọi món').map(r => ({
          dbId: r.id, id: r.ticket_seq, table: r.table_name, time: r.ticket_time,
          items: Array.isArray(r.items) ? r.items : [], st: r.status, paid: r.paid
        }));
        const log = mustOk(pRes, 'Tải lịch sử thanh toán').map(r => ({
          dbId: r.id, table: r.table_name, total: r.total_amount, pm: r.payment_method, time: r.pay_time
        }));
        const seq = tickets.length ? Math.max(...tickets.map(t => t.id)) : 0;
        ST[k] = {
          tab: prev ? prev.tab : 'goi', msg: prev ? prev.msg : '', err: false,
          table: prev ? prev.table : 'Bàn 1', cart: prev ? prev.cart : {},
          pt: prev ? prev.pt : '', pm: prev ? prev.pm : 'cash',
          seq, tickets, log
        };
      }

      setSync('ok', 'Đã đồng bộ Supabase');
    } catch (err) {
      setSync('err', 'Lỗi kết nối Supabase');
      ST[k] = ST[k] || { tab: INDS[k].tabs[0][0], loadError: err.message || 'Không tải được dữ liệu.' };
      ST[k].msg = 'Không thể đồng bộ Supabase: ' + (err.message || err);
      ST[k].err = true;
    } finally {
      delete LOADING[k];
      render();
    }
  }

  async function resetIndustry(k) {
    if (!sb) return;
    setSync('syncing', 'Đang đặt lại trên Supabase...');
    const tables = RESET_TABLES[k] || [];
    for (const t of tables) {
      mustOk(await sb.from(t).delete().eq('session_id', SESSION_ID), 'Xóa ' + t);
    }
    mustOk(await sb.from('demo_sessions').delete().eq('session_id', SESSION_ID).eq('industry', k), 'Xóa phiên');
    delete ST[k];
    await loadIndustry(k, false);
    if (ST[k]) {
      ST[k].msg = 'Đã đặt lại dữ liệu mẫu ban đầu trên Supabase.';
      ST[k].err = false;
      render();
    }
  }

  /* ---------- Renderers ---------- */
  function spaRender(s) {
    const done = s.appts.filter(a => a.st === 2), rev = done.reduce((t, a) => t + (SERV[a.service] || 0), 0);
    let h = kpis([
      ['Lịch hẹn hôm nay', s.appts.length],
      ['Đang phục vụ', s.appts.filter(a => a.st === 1).length],
      ['Đã hoàn thành', done.length],
      ['Doanh thu hôm nay', vnd(rev)]
    ]) + msgBox(s);
    if (s.tab === 'lich') {
      h += '<div class="panel"><h3>Danh sách lịch hẹn</h3><div class="scroll"><table class="tbl"><thead><tr><th>Giờ</th><th>Khách hàng</th><th>Dịch vụ</th><th>Kỹ thuật viên</th><th>Trạng thái</th><th></th></tr></thead><tbody>' +
        s.appts.map(a => '<tr><td><b>' + esc(a.time) + '</b></td><td>' + esc(a.name) + '</td><td>' + esc(a.service) + '</td><td>' + esc(a.staff) + '</td><td>' + chip(SPA_ST[a.st][0], SPA_ST[a.st][1]) + '</td><td>' +
          (a.st < 2 ? '<button class="btn sm" data-a="spa:next" data-id="' + a.id + '">' + (a.st === 0 ? 'Bắt đầu' : 'Hoàn thành') + '</button>' : '') + '</td></tr>').join('') +
        '</tbody></table></div></div>' +
        '<div class="panel"><h3>Thêm lịch hẹn mới</h3><form class="row-form" data-form="spa-add"><label>Giờ<input id="sp-time" type="time" name="time" required value="17:00"></label><label>Khách hàng<input id="sp-name" name="name" required maxlength="40" placeholder="Họ tên khách"></label><label>Dịch vụ<select id="sp-serv" name="service">' + Object.keys(SERV).map(x => '<option>' + x + '</option>').join('') + '</select></label><label>Kỹ thuật viên<select id="sp-staff" name="staff">' + STAFF.map(x => '<option>' + x + '</option>').join('') + '</select></label><button class="btn">Thêm lịch hẹn</button></form></div>';
    } else if (s.tab === 'lt') {
      h += '<div class="panel"><h3>Liệu trình của khách</h3>' + s.packs.map((p, i) => '<div class="rowb"><div class="top"><span><b>' + esc(p.name) + '</b> · ' + esc(p.service) + '</span><span class="muted">còn ' + p.left + '/' + p.total + ' buổi</span></div><div class="bar"><i style="width:' + Math.round((p.total - p.left) / p.total * 100) + '%"></i></div><div>' + (p.left > 0 ? '<button class="btn sm" data-a="spa:use" data-id="' + i + '">Trừ 1 buổi</button>' : chip('Hết buổi, gợi ý bán gói mới', 'warn')) + '</div></div>').join('') + '</div>';
    } else {
      if (!done.length) h += '<div class="panel empty">Chưa có lịch hoàn thành. Vào Lịch hẹn và bấm Hoàn thành để xem doanh thu và hoa hồng.</div>';
      else {
        const by = {}; done.forEach(a => by[a.service] = (by[a.service] || 0) + (SERV[a.service] || 0)); const mx = Math.max(...Object.values(by));
        const com = {}; done.forEach(a => com[a.staff] = (com[a.staff] || 0) + (SERV[a.service] || 0) * 0.1);
        h += '<div class="split"><div class="panel"><h3>Doanh thu theo dịch vụ</h3>' + Object.entries(by).map(([k, v]) => '<div class="rowb"><div class="top"><span>' + esc(k) + '</span><b>' + vnd(v) + '</b></div><div class="bar"><i style="width:' + Math.round(v / mx * 100) + '%"></i></div></div>').join('') + '</div>' +
          '<div class="panel"><h3>Hoa hồng nhân viên</h3><p>Ví dụ tính 10% giá trị dịch vụ đã hoàn thành.</p>' + Object.entries(com).map(([k, v]) => '<div class="line"><span>' + esc(k) + '</span><b>' + vnd(Math.round(v)) + '</b></div>').join('') + '</div></div>';
      }
    }
    return h;
  }

  function shopRender(s) {
    const rev = s.orders.reduce((t, o) => t + o.total, 0), low = s.products.filter(p => p.stock <= 10).length;
    let h = kpis([['Doanh thu hôm nay', vnd(rev)], ['Số đơn hàng', s.orders.length], ['Sắp hết hàng', low]]) + msgBox(s);
    if (s.tab === 'pos') {
      const ids = Object.keys(s.cart), tot = ids.reduce((t, i) => t + s.cart[i] * s.products[i].price, 0);
      h += '<div class="split"><div class="panel"><h3>Chọn sản phẩm</h3><div class="pgrid">' + s.products.map(p => '<button class="prod" data-a="shop:add" data-id="' + p.id + '"' + (p.stock - (s.cart[p.id] || 0) <= 0 ? ' disabled' : '') + '><b>' + esc(p.name) + '</b><span>' + vnd(p.price) + '</span><span>Còn ' + (p.stock - (s.cart[p.id] || 0)) + '</span></button>').join('') + '</div></div>' +
        '<div class="panel"><h3>Đơn hiện tại</h3>' + (ids.length ? ids.map(i => '<div class="line"><span>' + esc(s.products[i].name) + '</span><div class="qty"><button aria-label="Giảm" data-a="shop:dec" data-id="' + i + '">−</button><span>' + s.cart[i] + '</span><button aria-label="Tăng" data-a="shop:add" data-id="' + i + '"' + (s.cart[i] >= s.products[i].stock ? ' disabled' : '') + '>+</button></div></div>').join('') + '<div class="total"><span>Tổng</span><span>' + vnd(tot) + '</span></div><button class="btn" style="width:100%" data-a="shop:pay">Thanh toán</button>' : '<div class="empty">Chưa có sản phẩm. Bấm vào sản phẩm bên trái để thêm.</div>') + '</div></div>';
    } else if (s.tab === 'don') {
      h += '<div class="panel"><h3>Đơn hàng hôm nay</h3><div class="scroll"><table class="tbl"><thead><tr><th>Mã đơn</th><th>Giờ</th><th class="num">Số món</th><th class="num">Tổng tiền</th><th>Trạng thái</th></tr></thead><tbody>' + s.orders.map(o => '<tr><td><b>' + esc(o.id) + '</b></td><td>' + esc(o.time) + '</td><td class="num">' + o.items + '</td><td class="num">' + vnd(o.total) + '</td><td>' + chip('Hoàn thành', 'good') + '</td></tr>').join('') + '</tbody></table></div></div>';
    } else {
      h += '<div class="panel"><h3>Tồn kho</h3><div class="scroll"><table class="tbl"><thead><tr><th>Sản phẩm</th><th class="num">Tồn</th><th>Tình trạng</th><th></th></tr></thead><tbody>' + s.products.map(p => '<tr><td>' + esc(p.name) + '</td><td class="num">' + p.stock + '</td><td>' + (p.stock <= 10 ? chip('Sắp hết', 'warn') : chip('Bình thường', 'good')) + '</td><td><button class="btn sm ghost" data-a="shop:restock" data-id="' + p.id + '">Nhập +20</button></td></tr>').join('') + '</tbody></table></div></div>';
    }
    return h;
  }

  function qrSvg(code) {
    let seed = 0; for (const c of code) seed = (seed * 31 + c.charCodeAt(0)) >>> 0;
    const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
    const N = 21, fin = (r, c) => (r < 7 && c < 7) || (r < 7 && c > 13) || (r > 13 && c < 7);
    let rects = '';
    for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
      let on;
      if (fin(r, c)) { const rr = r > 13 ? r - 14 : r, cc = c > 13 ? c - 14 : c; on = rr === 0 || rr === 6 || cc === 0 || cc === 6 || (rr >= 2 && rr <= 4 && cc >= 2 && cc <= 4); }
      else if ((r === 7 && (c < 8 || c > 12)) || (c === 7 && (r < 8 || r > 12)) || (r === 13 && c < 8) || (c === 13 && r < 8)) on = false;
      else on = rnd() < 0.5;
      if (on) rects += '<rect x="' + c + '" y="' + r + '" width="1" height="1"/>';
    }
    return '<svg class="qr" viewBox="0 0 21 21" shape-rendering="crispEdges" role="img" aria-label="Hình QR minh họa"><g fill="#111">' + rects + '</g></svg>';
  }

  function traceRender(s) {
    const lot = s.lots.find(l => l.code === s.sel) || s.lots[0];
    if (!lot) return msgBox(s) + '<div class="panel empty">Chưa có dữ liệu lô.</div>';
    const dn = lot.st.filter(Boolean).length, fin = dn === 6;
    let h = kpis([
      ['Lô đang theo dõi', s.lots.length],
      ['Lô đã xuất kho', s.lots.filter(l => l.st.every(Boolean)).length],
      ['Lô đang sản xuất', s.lots.filter(l => !l.st.every(Boolean)).length]
    ]) + msgBox(s);
    if (s.tab === 'lo') {
      h += '<div class="split"><div class="panel"><div class="top" style="display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap"><div><h3>' + esc(lot.code) + '</h3><p>' + esc(lot.product) + ' · SX ' + esc(lot.made) + ' · ' + esc(lot.qty) + '</p></div>' + (fin ? chip('Đã xuất kho', 'good') : chip('Đang sản xuất · ' + dn + '/6 bước', 'info')) + '</div><ul class="tl" style="margin-top:16px">' +
        TSTEPS.map((n, i) => '<li class="' + (lot.st[i] ? 'done' : '') + '"><span class="dot">' + (i + 1) + '</span><div><div class="t"><span>' + n + '</span><small>' + (lot.st[i] ? esc(lot.st[i]) : 'Chưa thực hiện') + '</small></div>' + (lot.st[i] ? '<div class="d">' + TNOTE[i] + '</div>' : '') + '</div></li>').join('') + '</ul>' +
        (fin ? '' : '<button class="btn" data-a="tr:adv" data-id="' + esc(lot.code) + '">Ghi nhận: ' + TSTEPS[dn] + '</button>') + '</div>' +
        '<div style="display:flex;flex-direction:column;gap:14px"><div class="panel"><h3>Chọn lô</h3><div style="display:flex;flex-direction:column;gap:6px">' + s.lots.map(l => '<button class="fchip" style="text-align:left;border-radius:10px;min-height:44px" aria-pressed="' + (l.code === lot.code) + '" data-a="tr:sel" data-id="' + esc(l.code) + '">' + esc(l.code) + '</button>').join('') + '</div>' +
        '<form class="row-form" style="margin-top:12px" data-form="tr-find"><label style="flex:1">Tra cứu mã lô<input id="tr-code" name="code" placeholder="Ví dụ NPK-2612-A" maxlength="30"></label><button class="btn sm">Tra</button></form></div>' +
        '<div class="panel" style="display:flex;flex-direction:column;align-items:center;gap:8px"><h3 style="align-self:flex-start">Mã QR dán lên bao</h3>' + qrSvg(lot.code) + '<p style="text-align:center">Hình QR minh họa. Khi triển khai, mỗi mã trỏ tới trang tra cứu của lô.</p></div></div></div>';
    } else {
      h += '<div class="panel"><p style="margin-bottom:12px">Đây là trang khách nhìn thấy sau khi quét mã trên bao. Chọn lô khác để thử.</p><div class="chips" style="margin-bottom:16px">' + s.lots.map(l => '<button class="fchip" aria-pressed="' + (l.code === lot.code) + '" data-a="tr:sel" data-id="' + esc(l.code) + '">' + esc(l.code) + '</button>').join('') + '</div>' +
        '<div class="phone"><span class="eyebrow">Nguồn gốc sản phẩm</span><h3>' + esc(lot.product) + '</h3><div class="line"><span class="muted">Mã lô</span><b>' + esc(lot.code) + '</b></div><div class="line"><span class="muted">Ngày sản xuất</span><b>' + esc(lot.made) + '</b></div><div class="line"><span class="muted">Chất lượng</span>' + (lot.st[3] ? chip('Đạt', 'good') : chip('Đang kiểm tra', 'warn')) + '</div>' +
        '<div><b>Hành trình</b><ul class="tl" style="margin-top:8px">' + TSTEPS.map((n, i) => lot.st[i] ? '<li class="done"><span class="dot">' + (i + 1) + '</span><div><div class="t"><span>' + n + '</span></div><div class="d">' + esc(lot.st[i]) + '</div></div></li>' : '').join('') + '</ul></div></div></div>';
    }
    return h;
  }

  function cstat(e) {
    const d = dleft(e);
    if (d === null) return chip('Không thời hạn', 'good');
    if (d < 0) return chip('Đã hết hạn ' + (-d) + ' ngày', 'bad');
    if (d <= 45) return chip('Còn ' + d + ' ngày', 'warn');
    return chip('Còn ' + d + ' ngày', 'good');
  }

  function hrAlerts(s) {
    const a = [];
    s.emps.forEach(e => {
      const d = dleft(e);
      if (d !== null && d < 0) a.push({ sev: 0, c: 'bad', e, t: e.name + ': hợp đồng đã hết hạn ' + (-d) + ' ngày', s: 'Chưa ký mới. Cần lập hợp đồng mới.', act: 'hr:renew', lbl: 'Gia hạn 12 tháng' });
      else if (d !== null && d <= 45 && e.type === 'Thử việc') a.push({ sev: 1, c: 'warn', e, t: e.name + ': sắp hết thử việc (còn ' + d + ' ngày)', s: 'Cần đánh giá và ký hợp đồng chính thức.', act: 'hr:probation', lbl: 'Ký HĐ 12 tháng' });
      else if (d !== null && d <= 45) a.push({ sev: 1, c: 'warn', e, t: e.name + ': hợp đồng sắp hết hạn (còn ' + d + ' ngày)', s: 'Gợi ý chuẩn bị hợp đồng tiếp theo.', act: 'hr:renew', lbl: 'Gia hạn 12 tháng' });
      const m = miss(e);
      if (m.length) a.push({ sev: 2, c: 'info', e, t: e.name + ': thiếu ' + m.join(', '), s: 'Cập nhật trong hồ sơ nhân viên.', act: 'hr:open', lbl: 'Mở hồ sơ' });
    });
    return a.sort((x, y) => x.sev - y.sev);
  }

  function hrRender(s) {
    const al = hrAlerts(s), exp = s.emps.filter(e => { const d = dleft(e); return d !== null && d <= 45; }).length, mi = s.emps.filter(e => miss(e).length).length;
    let h = kpis([
      ['Tổng nhân viên', s.emps.length],
      ['Đang thử việc', s.emps.filter(e => e.type === 'Thử việc').length],
      ['HĐ sắp hết hạn', exp],
      ['Hồ sơ còn thiếu', mi]
    ]) + msgBox(s);
    if (s.tab === 'ds') {
      const F = [['all', 'Tất cả'], ['exp', 'Sắp hết hạn'], ['pro', 'Thử việc'], ['mis', 'Thiếu hồ sơ']];
      const list = s.emps.filter(e => s.filter === 'all' || (s.filter === 'exp' && dleft(e) !== null && dleft(e) <= 45) || (s.filter === 'pro' && e.type === 'Thử việc') || (s.filter === 'mis' && miss(e).length));
      const e = s.emps.find(x => x.id === s.sel) || s.emps[0];
      h += '<div class="chips">' + F.map(([k, l]) => '<button class="fchip" aria-pressed="' + (s.filter === k) + '" data-a="hr:filter" data-id="' + k + '">' + l + '</button>').join('') + '</div>' +
        '<div class="split"><div class="panel"><div class="scroll"><table class="tbl"><thead><tr><th>Mã</th><th>Họ và tên</th><th>Bộ phận</th><th>Hợp đồng</th><th>Hồ sơ</th></tr></thead><tbody>' +
        (list.length ? list.map(x => '<tr class="' + (e && x.id === e.id ? 'sel' : '') + '"><td>' + esc(x.id) + '</td><td><button class="fchip" style="border-radius:8px;text-align:left" data-a="hr:sel" data-id="' + esc(x.id) + '"><b>' + esc(x.name) + '</b></button><div class="muted" style="font-size:13px">' + esc(x.role) + '</div></td><td>' + esc(x.dept) + '</td><td>' + cstat(x) + '</td><td>' + (miss(x).length ? chip('Thiếu ' + miss(x).length, 'bad') : chip('Đủ', 'good')) + '</td></tr>').join('') : '<tr><td colspan="5" class="empty">Không có nhân viên phù hợp bộ lọc.</td></tr>') + '</tbody></table></div></div>' +
        (e ? '<div class="panel"><h3>' + esc(e.name) + '</h3><p>' + esc(e.id) + ' · ' + esc(e.role) + ' · ' + esc(e.dept) + '</p><div class="line"><span class="muted">Loại hợp đồng</span><b>' + esc(e.type) + '</b></div><div class="line"><span class="muted">Hết hạn</span><b>' + (e.end ? fmtD(e.end) : 'Không có') + '</b></div><h3 style="margin-top:14px">Giấy tờ</h3><div class="docs">' + DOCS.map(([k, n]) => '<label><input type="checkbox" data-a="hr:doc" data-id="' + esc(e.id) + '" data-k="' + k + '"' + (e.docs[k] ? ' checked' : '') + '>' + n + '</label>').join('') + '</div></div>' : '') + '</div>';
    } else {
      h += al.length ? al.map(a => '<div class="alert ' + a.c + '"><div><b>' + esc(a.t) + '</b><span>' + a.s + '</span></div><button class="btn sm" data-a="' + a.act + '" data-id="' + esc(a.e.id) + '">' + a.lbl + '</button></div>').join('') : '<div class="panel empty"><b>Không còn việc cần xử lý.</b><br>Bấm Đặt lại demo để thử lại từ đầu.</div>';
    }
    return h;
  }

  function prodRender(s) {
    const low = s.mats.filter(m => m.stock <= m.min).length, batches = s.logs.reduce((t, l) => t + l.m, 0);
    let h = kpis([['Nguyên liệu sắp hết', low], ['Thành phẩm trong kho', s.fg + ' tấn'], ['Mẻ đã chạy hôm nay', batches]]) + msgBox(s);
    if (s.tab === 'kho') {
      h += '<div class="panel"><h3>Kho nguyên liệu</h3><div class="scroll"><table class="tbl"><thead><tr><th>Nguyên liệu</th><th class="num">Tồn</th><th class="num">Mức tối thiểu</th><th>Tình trạng</th><th></th></tr></thead><tbody>' + s.mats.map(m => '<tr><td>' + esc(m.name) + '</td><td class="num">' + num(m.stock) + ' ' + esc(m.unit) + '</td><td class="num">' + num(m.min) + ' ' + esc(m.unit) + '</td><td>' + (m.stock <= m.min ? chip('Cần nhập', 'warn') : chip('Đủ dùng', 'good')) + '</td><td><button class="btn sm ghost" data-a="pr:buy" data-id="' + esc(m.id) + '">Nhập +' + (m.unit === 'kg' ? '2.000 kg' : '200 cái') + '</button></td></tr>').join('') + '</tbody></table></div></div>';
    } else if (s.tab === 'tron') {
      const can = s.mats.length ? Math.min(...s.mats.map(m => Math.floor(m.stock / m.need))) : 0;
      h += '<div class="panel"><h3>Phối trộn NPK 16-16-8 (công thức mẫu)</h3><p>Mỗi mẻ 1 tấn. Kho hiện đủ nguyên liệu cho ' + can + ' mẻ.</p><div class="scroll"><table class="tbl" style="margin-top:8px"><thead><tr><th>Nguyên liệu</th><th class="num">Cần mỗi mẻ</th><th class="num">Hiện có</th></tr></thead><tbody>' + s.mats.map(m => '<tr><td>' + esc(m.name) + '</td><td class="num">' + m.need + ' ' + esc(m.unit) + '</td><td class="num">' + num(m.stock) + ' ' + esc(m.unit) + '</td></tr>').join('') + '</tbody></table></div>' +
        '<form class="row-form" style="margin-top:12px" data-form="pr-mix"><label>Số mẻ<select id="pr-m" name="m">' + [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(n => '<option>' + n + '</option>').join('') + '</select></label><button class="btn">Chạy phối trộn</button></form></div>';
    } else {
      h += '<div class="panel"><div style="display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap;align-items:center"><h3>Thành phẩm: ' + s.fg + ' tấn</h3><button class="btn sm" data-a="pr:ship"' + (s.fg < 1 ? ' disabled' : '') + '>Xuất kho 1 tấn</button></div><div class="scroll"><table class="tbl" style="margin-top:8px"><thead><tr><th>Mã lô</th><th>Giờ</th><th class="num">Sản lượng</th></tr></thead><tbody>' + s.logs.map(l => '<tr><td><b>' + esc(l.lot) + '</b></td><td>' + esc(l.time) + '</td><td class="num">' + l.m + ' tấn</td></tr>').join('') + '</tbody></table></div></div>';
    }
    return h;
  }

  function fertRender(s) {
    const debt = s.custs.reduce((t, c) => t + c.debt, 0), low = s.products.filter(p => p.stock <= 10).length;
    let h = kpis([
      ['Tiền đã thu hôm nay', vnd(s.paid + s.collected)],
      ['Công nợ phải thu', vnd(debt)],
      ['Đơn hôm nay', s.orders],
      ['Hàng sắp hết', low]
    ]) + msgBox(s);
    if (s.tab === 'ban') {
      const ids = Object.keys(s.cart), tot = ids.reduce((t, i) => t + s.cart[i] * s.products[i].price, 0), c = s.custs.find(x => x.id === s.cust) || s.custs[0];
      h += '<div class="split"><div class="panel"><h3>Chọn hàng</h3><p style="margin-bottom:8px">Giá trong demo là giá mẫu.</p><div class="pgrid">' + s.products.map(p => { const left = p.stock - (s.cart[p.id] || 0); return '<button class="prod" data-a="fe:add" data-id="' + p.id + '"' + (left <= 0 ? ' disabled' : '') + '><b>' + esc(p.name) + '</b><span>' + vnd(p.price) + '</span><span>Còn ' + left + '</span></button>'; }).join('') + '</div></div>' +
        '<div class="panel"><h3>Đơn hiện tại</h3><p style="margin:4px 0 8px">Khách mua:</p><div class="chips" style="margin-bottom:12px">' + s.custs.map(x => '<button class="fchip" aria-pressed="' + (x.id === s.cust) + '" data-a="fe:cust" data-id="' + esc(x.id) + '">' + esc(x.name) + '</button>').join('') + '</div>' +
        (ids.length ? ids.map(i => '<div class="line"><span>' + esc(s.products[i].name) + '</span><div class="qty"><button aria-label="Giảm" data-a="fe:dec" data-id="' + i + '">−</button><span>' + s.cart[i] + '</span><button aria-label="Tăng" data-a="fe:add" data-id="' + i + '"' + (s.cart[i] >= s.products[i].stock ? ' disabled' : '') + '>+</button></div></div>').join('') + '<div class="total"><span>Tổng</span><span>' + vnd(tot) + '</span></div><button class="btn" style="width:100%" data-a="fe:pay">Thu tiền ngay</button><button class="btn ghost" style="width:100%;margin-top:8px" data-a="fe:debt"' + (c.id === 'kl' ? ' disabled' : '') + '>Ghi nợ cho khách này</button>' + (c.id === 'kl' ? '<p style="margin-top:8px">Chọn khách quen để ghi nợ theo mùa vụ.</p>' : '') : '<div class="empty">Chưa có hàng. Bấm vào sản phẩm bên trái để thêm.</div>') + '</div></div>';
    } else if (s.tab === 'no') {
      const list = s.custs.filter(c => c.debt > 0);
      h += '<div class="panel"><h3>Khách đang nợ</h3>' + (list.length ? '<div class="scroll"><table class="tbl"><thead><tr><th>Khách hàng</th><th class="num">Còn nợ</th><th></th></tr></thead><tbody>' + list.map(c => '<tr><td><b>' + esc(c.name) + '</b></td><td class="num">' + vnd(c.debt) + '</td><td><button class="btn sm ghost" data-a="fe:collect" data-id="' + esc(c.id) + '" data-k="part">Thu ' + vnd(Math.min(500000, c.debt)) + '</button> <button class="btn sm" data-a="fe:collect" data-id="' + esc(c.id) + '" data-k="all">Thu hết</button></td></tr>').join('') + '</tbody></table></div>' : '<div class="empty">Không còn khách nào nợ. Vào Bán hàng, chọn khách quen và bấm Ghi nợ để thử lại.</div>') + '</div>';
    } else {
      h += '<div class="panel"><h3>Tồn kho</h3><div class="scroll"><table class="tbl"><thead><tr><th>Sản phẩm</th><th class="num">Tồn</th><th>Tình trạng</th><th></th></tr></thead><tbody>' + s.products.map(p => '<tr><td>' + esc(p.name) + '</td><td class="num">' + p.stock + '</td><td>' + (p.stock <= 10 ? chip('Sắp hết', 'warn') : chip('Bình thường', 'good')) + '</td><td><button class="btn sm ghost" data-a="fe:restock" data-id="' + p.id + '">Nhập +20</button></td></tr>').join('') + '</tbody></table></div></div>';
    }
    return h;
  }

  const cfTotal = t => t.items.reduce((a, [i, q]) => a + MENU[i][1] * q, 0);
  const cfKinds = t => { const k = new Set(t.items.map(([i]) => MENU[i][2])); return (k.has('f') ? chip('Bếp', 'warn') : '') + ' ' + (k.has('d') ? chip('Pha chế', 'info') : ''); };
  const cfUnpaid = s => [...new Set(s.tickets.filter(t => !t.paid).map(t => t.table))];

  function cafeRender(s) {
    const open = s.tickets.filter(t => t.st < 2).length, unp = cfUnpaid(s), got = s.log.reduce((t, l) => t + l.total, 0);
    let h = kpis([['Bàn đang có khách', unp.length], ['Phiếu chờ bếp / pha chế', open], ['Đã thu hôm nay', vnd(got)]]) + msgBox(s);
    if (s.tab === 'goi') {
      const ids = Object.keys(s.cart), tot = ids.reduce((t, i) => t + s.cart[i] * MENU[i][1], 0);
      h += '<div class="chips">' + TABLES.map(t => '<button class="fchip" aria-pressed="' + (s.table === t) + '" data-a="cf:table" data-id="' + t + '">' + t + (unp.includes(t) ? ' ●' : '') + '</button>').join('') + '</div><p class="muted" style="font-size:13px">Dấu ● là bàn đang có khách chưa thanh toán.</p>' +
        '<div class="split"><div class="panel"><h3>Thực đơn</h3><div class="pgrid">' + MENU.map((m, i) => '<button class="prod" data-a="cf:add" data-id="' + i + '"><b>' + m[0] + '</b><span>' + vnd(m[1]) + '</span><span>' + (m[2] === 'f' ? 'Món ăn' : 'Đồ uống') + '</span></button>').join('') + '</div></div>' +
        '<div class="panel"><h3>Gọi cho ' + esc(s.table) + '</h3>' + (ids.length ? ids.map(i => '<div class="line"><span>' + MENU[i][0] + '</span><div class="qty"><button aria-label="Giảm" data-a="cf:dec" data-id="' + i + '">−</button><span>' + s.cart[i] + '</span><button aria-label="Tăng" data-a="cf:add" data-id="' + i + '">+</button></div></div>').join('') + '<div class="total"><span>Tạm tính</span><span>' + vnd(tot) + '</span></div><button class="btn" style="width:100%" data-a="cf:send">Gửi bếp / pha chế</button>' : '<div class="empty">Chưa chọn món. Bấm vào món bên trái.</div>') + '</div></div>';
    } else if (s.tab === 'bep') {
      const q = s.tickets.filter(t => t.st < 2), dn = s.tickets.filter(t => t.st === 2 && !t.paid);
      h += (q.length ? q.map(t => '<div class="panel"><div style="display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap;align-items:center"><div><b>' + esc(t.table) + '</b> <span class="muted">· ' + esc(t.time) + '</span></div><div>' + cfKinds(t) + ' ' + chip(TK_ST[t.st][0], TK_ST[t.st][1]) + '</div></div>' + t.items.map(([i, n]) => '<div class="line"><span>' + MENU[i][0] + '</span><b>x' + n + '</b></div>').join('') + '<div style="margin-top:10px"><button class="btn sm" data-a="cf:adv" data-id="' + t.id + '">' + (t.st === 0 ? 'Bắt đầu làm' : 'Xong, mang ra bàn') + '</button></div></div>').join('') : '<div class="panel empty">Không có phiếu chờ. Vào Gọi món, chọn món và gửi để thấy phiếu ở đây.</div>') +
        (dn.length ? '<div class="panel"><h3>Đã ra món, chờ thanh toán</h3>' + dn.map(t => '<div class="line"><span>' + esc(t.table) + ' · ' + esc(t.time) + '</span><span>' + vnd(cfTotal(t)) + '</span></div>').join('') + '</div>' : '');
    } else {
      const pt = unp.includes(s.pt) ? s.pt : unp[0];
      if (pt) {
        const tk = s.tickets.filter(t => !t.paid && t.table === pt), agg = {}; tk.forEach(t => t.items.forEach(([i, n]) => agg[i] = (agg[i] || 0) + n));
        const tot = tk.reduce((a, t) => a + cfTotal(t), 0), pend = tk.some(t => t.st < 2);
        h += '<div class="chips">' + unp.map(t => '<button class="fchip" aria-pressed="' + (t === pt) + '" data-a="cf:pt" data-id="' + esc(t) + '">' + esc(t) + '</button>').join('') + '</div>' +
          '<div class="split"><div class="panel"><h3>Hóa đơn ' + esc(pt) + '</h3>' + Object.entries(agg).map(([i, n]) => '<div class="line"><span>' + MENU[i][0] + ' x' + n + '</span><b>' + vnd(MENU[i][1] * n) + '</b></div>').join('') + '<div class="total"><span>Tổng</span><span>' + vnd(tot) + '</span></div>' + (pend ? chip('Còn món chưa ra', 'warn') : chip('Đã ra đủ món', 'good')) + '</div>' +
          '<div class="panel"><h3>Thanh toán</h3><div class="chips" style="margin:8px 0 12px">' + PAYM.map(([k, l]) => '<button class="fchip" aria-pressed="' + (s.pm === k) + '" data-a="cf:pm" data-id="' + k + '">' + l + '</button>').join('') + '</div>' +
          (s.pm === 'qr' ? '<div style="display:flex;flex-direction:column;align-items:center;gap:8px;margin-bottom:12px">' + qrSvg(pt + tot) + '<p style="text-align:center">Mã QR minh họa, chưa thanh toán được. Khi triển khai có thể gắn mã QR ngân hàng với đúng số tiền của bàn.</p></div>' : s.pm === 'wallet' ? '<p style="margin-bottom:12px">Demo: khách thanh toán trên ví, bấm xác nhận khi ví báo thành công.</p>' : '<p style="margin-bottom:12px">Thu tiền mặt rồi bấm xác nhận.</p>') +
          '<button class="btn" style="width:100%" data-a="cf:pay">Xác nhận đã thanh toán ' + vnd(tot) + '</button></div></div>';
      } else h += '<div class="panel empty">Không có bàn nào cần thanh toán. Vào Gọi món để thử lại.</div>';
      h += '<div class="panel"><h3>Đã thanh toán hôm nay</h3><div class="scroll"><table class="tbl"><thead><tr><th>Giờ</th><th>Bàn</th><th>Hình thức</th><th class="num">Số tiền</th></tr></thead><tbody>' + s.log.map(l => '<tr><td>' + esc(l.time) + '</td><td>' + esc(l.table) + '</td><td>' + (PAYM.find(x => x[0] === l.pm)?.[1] || l.pm) + '</td><td class="num">' + vnd(l.total) + '</td></tr>').join('') + '</tbody></table></div></div>';
    }
    return h;
  }

  const MODR = {
    'spa': spaRender,
    'ban-hang': shopRender,
    'truy-xuat': traceRender,
    'nhan-su': hrRender,
    'san-xuat': prodRender,
    'phan-bon': fertRender,
    'quan-an': cafeRender
  };

  /* ---------- Mutations backed by Supabase ---------- */
  async function runDb(industry, fn) {
    if (busy) return;
    busy = true;
    setSync('syncing', 'Đang lưu Supabase...');
    try {
      await fn();
      setSync('ok', 'Đã lưu lên Supabase');
      if (ST[industry]) ST[industry].err = false;
    } catch (err) {
      setSync('err', 'Lỗi lưu Supabase');
      if (ST[industry]) {
        ST[industry].msg = 'Lỗi lưu dữ liệu: ' + (err.message || err);
        ST[industry].err = true;
      }
    } finally {
      busy = false;
      render();
    }
  }

  async function fertSell(onDebt) {
    const s = ST['phan-bon'];
    const ids = Object.keys(s.cart);
    if (!ids.length) return;
    let t = 0;
    const updates = [];
    ids.forEach(i => {
      const p = s.products[i];
      const nextStock = p.stock - s.cart[i];
      t += s.cart[i] * p.price;
      updates.push(sb.from('fert_products').update({ stock: nextStock }).eq('id', p.dbId));
    });
    const c = s.custs.find(x => x.id === s.cust);
    const nextOrders = s.orders + 1;

    if (onDebt) {
      const nextDebt = c.debt + t;
      updates.push(sb.from('fert_customers').update({ debt: nextDebt }).eq('id', c.dbId));
      updates.push(sb.from('fert_summary').update({ orders_today: nextOrders }).eq('session_id', SESSION_ID));
      const results = await Promise.all(updates);
      results.forEach(r => mustOk(r, 'Ghi nợ phân bón'));
      ids.forEach(i => { s.products[i].stock -= s.cart[i]; });
      c.debt = nextDebt;
      s.orders = nextOrders;
      s.msg = 'Đã ghi nợ ' + vnd(t) + ' cho ' + c.name + '. Tổng nợ: ' + vnd(c.debt) + '.';
    } else {
      const nextPaid = s.paid + t;
      updates.push(sb.from('fert_summary').update({ paid_today: nextPaid, orders_today: nextOrders }).eq('session_id', SESSION_ID));
      const results = await Promise.all(updates);
      results.forEach(r => mustOk(r, 'Thu tiền phân bón'));
      ids.forEach(i => { s.products[i].stock -= s.cart[i]; });
      s.paid = nextPaid;
      s.orders = nextOrders;
      s.msg = 'Đã thu ' + vnd(t) + ' và trừ tồn kho.';
    }
    s.cart = {};
  }

  const ACT = {
    tab: b => { const s = ST[b.dataset.k]; if (!s) return; s.tab = b.dataset.id; s.msg = ''; s.err = false; },
    reset: b => runDb(b.dataset.k, () => resetIndustry(b.dataset.k)),
    quote: b => { lastInd = b.dataset.k; },

    'spa:next': b => runDb('spa', async () => {
      const s = ST['spa'], a = s.appts.find(x => String(x.id) === b.dataset.id);
      if (!a || a.st >= 2) return;
      const nextSt = a.st + 1;
      mustOk(await sb.from('spa_appointments').update({ status: nextSt }).eq('id', a.id), 'Cập nhật lịch hẹn');
      a.st = nextSt;
      s.msg = a.st === 1 ? a.name + ' bắt đầu ' + a.service + '.' : 'Đã hoàn thành cho ' + a.name + '. Doanh thu cập nhật.';
    }),
    'spa:use': b => runDb('spa', async () => {
      const s = ST['spa'], p = s.packs[+b.dataset.id];
      if (!p || p.left <= 0) return;
      const nextLeft = p.left - 1;
      mustOk(await sb.from('spa_packages').update({ left_sessions: nextLeft }).eq('id', p.id), 'Cập nhật liệu trình');
      p.left = nextLeft;
      s.msg = 'Đã trừ 1 buổi của ' + p.name + '. Còn ' + p.left + ' buổi.';
    }),

    'shop:add': b => { const s = ST['ban-hang'], i = +b.dataset.id, q = s.cart[i] || 0; if (q < s.products[i].stock) s.cart[i] = q + 1; s.msg = ''; },
    'shop:dec': b => { const s = ST['ban-hang'], i = +b.dataset.id; if (--s.cart[i] <= 0) delete s.cart[i]; s.msg = ''; },
    'shop:pay': () => runDb('ban-hang', async () => {
      const s = ST['ban-hang'], ids = Object.keys(s.cart);
      if (!ids.length) return;
      let t = 0, n = 0;
      const ops = [];
      ids.forEach(i => {
        const p = s.products[i];
        t += s.cart[i] * p.price;
        n += s.cart[i];
        ops.push(sb.from('shop_products').update({ stock: p.stock - s.cart[i] }).eq('id', p.dbId));
      });
      const nextSeq = s.seq + 1;
      const orderCode = '#DH' + nextSeq;
      const nowHm = hm();
      ops.push(sb.from('shop_orders').insert({ order_seq: nextSeq, order_code: orderCode, order_time: nowHm, total_amount: t, item_count: n }).select().single());
      const results = await Promise.all(ops);
      results.forEach(r => mustOk(r, 'Lưu đơn hàng'));
      const inserted = results[results.length - 1].data;
      ids.forEach(i => { s.products[i].stock -= s.cart[i]; });
      s.seq = nextSeq;
      s.orders.unshift({ dbId: inserted.id, seq: nextSeq, id: orderCode, time: nowHm, total: t, items: n });
      s.cart = {};
      s.msg = 'Đã tạo đơn ' + orderCode + ' (' + vnd(t) + '). Tồn kho đã trừ.';
    }),
    'shop:restock': b => runDb('ban-hang', async () => {
      const s = ST['ban-hang'], p = s.products[+b.dataset.id];
      const nextStock = p.stock + 20;
      mustOk(await sb.from('shop_products').update({ stock: nextStock }).eq('id', p.dbId), 'Nhập kho');
      p.stock = nextStock;
      s.msg = 'Đã nhập thêm 20 ' + p.name + '.';
    }),

    'tr:sel': b => { const s = ST['truy-xuat']; s.sel = b.dataset.id; s.msg = ''; },
    'tr:adv': b => runDb('truy-xuat', async () => {
      const s = ST['truy-xuat'], l = s.lots.find(x => x.code === b.dataset.id);
      if (!l) return;
      const i = l.st.findIndex(x => !x);
      if (i < 0) return;
      const d = new Date();
      const stamp = String(d.getDate()).padStart(2, '0') + '/' + String(d.getMonth() + 1).padStart(2, '0') + ' ' + hm();
      const nextSteps = l.st.slice();
      nextSteps[i] = stamp;
      mustOk(await sb.from('trace_lots').update({ steps: nextSteps }).eq('id', l.dbId), 'Cập nhật bước truy xuất');
      l.st = nextSteps;
      s.msg = 'Đã ghi nhận bước "' + TSTEPS[i] + '" cho lô ' + l.code + '.';
    }),

    'hr:filter': b => { const s = ST['nhan-su']; s.filter = b.dataset.id; s.msg = ''; },
    'hr:sel': b => { const s = ST['nhan-su']; s.sel = b.dataset.id; s.msg = ''; },
    'hr:doc': b => runDb('nhan-su', async () => {
      const s = ST['nhan-su'], e = s.emps.find(x => x.id === b.dataset.id);
      if (!e) return;
      const nextDocs = Object.assign({}, e.docs, { [b.dataset.k]: b.checked ? 1 : 0 });
      mustOk(await sb.from('hr_employees').update({ docs: nextDocs }).eq('id', e.dbId), 'Cập nhật hồ sơ');
      e.docs = nextDocs;
      s.msg = '';
    }),
    'hr:renew': b => runDb('nhan-su', async () => {
      const s = ST['nhan-su'], e = s.emps.find(x => x.id === b.dataset.id);
      if (!e) return;
      const nextEnd = (TODAY.getFullYear() + 1) + '-' + iso(TODAY).slice(5);
      mustOk(await sb.from('hr_employees').update({ contract_type: 'HĐ 12 tháng', contract_end: nextEnd }).eq('id', e.dbId), 'Gia hạn hợp đồng');
      e.end = nextEnd;
      e.type = 'HĐ 12 tháng';
      s.msg = 'Đã gia hạn hợp đồng cho ' + e.name + ' đến ' + fmtD(e.end) + '.';
    }),
    'hr:probation': b => runDb('nhan-su', async () => {
      const s = ST['nhan-su'], e = s.emps.find(x => x.id === b.dataset.id);
      if (!e) return;
      const nextEnd = (TODAY.getFullYear() + 1) + '-' + iso(TODAY).slice(5);
      mustOk(await sb.from('hr_employees').update({ contract_type: 'HĐ 12 tháng', contract_end: nextEnd }).eq('id', e.dbId), 'Ký hợp đồng');
      e.end = nextEnd;
      e.type = 'HĐ 12 tháng';
      s.msg = e.name + ' đã chuyển sang hợp đồng 12 tháng, hết hạn ' + fmtD(e.end) + '.';
    }),
    'hr:open': b => { const s = ST['nhan-su']; s.sel = b.dataset.id; s.tab = 'ds'; s.filter = 'all'; s.msg = 'Tick vào giấy tờ đã nộp để cập nhật hồ sơ.'; },

    'pr:buy': b => runDb('san-xuat', async () => {
      const s = ST['san-xuat'], m = s.mats.find(x => x.id === b.dataset.id);
      const q = m.unit === 'kg' ? 2000 : 200;
      const nextStock = m.stock + q;
      mustOk(await sb.from('prod_materials').update({ stock: nextStock }).eq('id', m.dbId), 'Nhập nguyên liệu');
      m.stock = nextStock;
      s.msg = 'Đã nhập thêm ' + num(q) + ' ' + m.unit + ' ' + m.name + '.';
    }),
    'pr:ship': () => runDb('san-xuat', async () => {
      const s = ST['san-xuat'];
      if (s.fg < 1) return;
      const nextFg = s.fg - 1;
      mustOk(await sb.from('prod_inventory').update({ fg_tons: nextFg }).eq('session_id', SESSION_ID), 'Xuất thành phẩm');
      s.fg = nextFg;
      s.msg = 'Đã xuất kho 1 tấn thành phẩm.';
    }),

    'fe:add': b => { const s = ST['phan-bon'], i = +b.dataset.id, q = s.cart[i] || 0; if (q < s.products[i].stock) s.cart[i] = q + 1; s.msg = ''; },
    'fe:dec': b => { const s = ST['phan-bon'], i = +b.dataset.id; if (--s.cart[i] <= 0) delete s.cart[i]; s.msg = ''; },
    'fe:cust': b => { const s = ST['phan-bon']; s.cust = b.dataset.id; s.msg = ''; },
    'fe:pay': () => runDb('phan-bon', () => fertSell(false)),
    'fe:debt': () => runDb('phan-bon', () => fertSell(true)),
    'fe:collect': b => runDb('phan-bon', async () => {
      const s = ST['phan-bon'], c = s.custs.find(x => x.id === b.dataset.id);
      if (!c || c.debt <= 0) return;
      const amt = b.dataset.k === 'all' ? c.debt : Math.min(500000, c.debt);
      const nextDebt = c.debt - amt;
      const nextCollected = s.collected + amt;
      const [r1, r2] = await Promise.all([
        sb.from('fert_customers').update({ debt: nextDebt }).eq('id', c.dbId),
        sb.from('fert_summary').update({ collected_today: nextCollected }).eq('session_id', SESSION_ID)
      ]);
      mustOk(r1, 'Cập nhật công nợ');
      mustOk(r2, 'Cập nhật tiền thu');
      c.debt = nextDebt;
      s.collected = nextCollected;
      s.msg = 'Đã thu ' + vnd(amt) + ' của ' + c.name + '. Còn nợ ' + vnd(c.debt) + '.';
    }),
    'fe:restock': b => runDb('phan-bon', async () => {
      const s = ST['phan-bon'], p = s.products[+b.dataset.id];
      const nextStock = p.stock + 20;
      mustOk(await sb.from('fert_products').update({ stock: nextStock }).eq('id', p.dbId), 'Nhập kho vật tư');
      p.stock = nextStock;
      s.msg = 'Đã nhập thêm 20 ' + p.name + '.';
    }),

    'cf:table': b => { const s = ST['quan-an']; s.table = b.dataset.id; s.msg = ''; },
    'cf:add': b => { const s = ST['quan-an'], i = +b.dataset.id; s.cart[i] = (s.cart[i] || 0) + 1; s.msg = ''; },
    'cf:dec': b => { const s = ST['quan-an'], i = +b.dataset.id; if (--s.cart[i] <= 0) delete s.cart[i]; s.msg = ''; },
    'cf:send': () => runDb('quan-an', async () => {
      const s = ST['quan-an'], it = Object.entries(s.cart).map(([i, q]) => [+i, q]);
      if (!it.length) return;
      const nextSeq = s.seq + 1;
      const nowHm = hm();
      const inserted = mustOk(await sb.from('cafe_tickets').insert({
        ticket_seq: nextSeq, table_name: s.table, ticket_time: nowHm, items: it, status: 0, paid: false
      }).select().single(), 'Gửi phiếu bếp');
      s.seq = nextSeq;
      s.tickets.push({ dbId: inserted.id, id: nextSeq, table: s.table, time: nowHm, items: it, st: 0, paid: false });
      s.msg = 'Đã gửi ' + it.reduce((a, [, q]) => a + q, 0) + ' món của ' + s.table + '. Mở tab Bếp / Pha chế để xử lý.';
      s.cart = {};
    }),
    'cf:adv': b => runDb('quan-an', async () => {
      const s = ST['quan-an'], t = s.tickets.find(x => String(x.id) === b.dataset.id);
      if (!t || t.st >= 2) return;
      const nextSt = t.st + 1;
      mustOk(await sb.from('cafe_tickets').update({ status: nextSt }).eq('id', t.dbId), 'Cập nhật phiếu bếp');
      t.st = nextSt;
      s.msg = t.st === 1 ? 'Đã bắt đầu làm phiếu của ' + t.table + '.' : t.table + ' đã ra món. Có thể thanh toán.';
    }),
    'cf:pt': b => { const s = ST['quan-an']; s.pt = b.dataset.id; s.msg = ''; },
    'cf:pm': b => { const s = ST['quan-an']; s.pm = b.dataset.id; s.msg = ''; },
    'cf:pay': () => runDb('quan-an', async () => {
      const s = ST['quan-an'], unp = cfUnpaid(s), pt = unp.includes(s.pt) ? s.pt : unp[0];
      if (!pt) return;
      const tk = s.tickets.filter(t => !t.paid && t.table === pt);
      const tot = tk.reduce((a, t) => a + cfTotal(t), 0);
      const nowHm = hm();
      const ops = tk.map(t => sb.from('cafe_tickets').update({ paid: true }).eq('id', t.dbId));
      ops.push(sb.from('cafe_payments').insert({ table_name: pt, total_amount: tot, payment_method: s.pm, pay_time: nowHm }).select().single());
      const results = await Promise.all(ops);
      results.forEach(r => mustOk(r, 'Thanh toán bàn'));
      const inserted = results[results.length - 1].data;
      tk.forEach(t => { t.paid = true; });
      s.log.unshift({ dbId: inserted.id, table: pt, total: tot, pm: s.pm, time: nowHm });
      s.pt = '';
      s.msg = 'Đã thanh toán ' + vnd(tot) + ' cho ' + pt + ' (' + PAYM.find(x => x[0] === s.pm)[1] + ').';
    }),

    copy: b => {
      const ta = $('#msgtext');
      const done = () => { b.textContent = 'Đã sao chép'; };
      const fb = () => { ta.focus(); ta.select(); b.textContent = 'Đã chọn nội dung, bấm Ctrl+C để sao chép'; };
      try { navigator.clipboard.writeText(ta.value).then(done, fb); } catch (_) { fb(); }
    }
  };

  const FORM = {
    'spa-add': f => runDb('spa', async () => {
      const s = ST['spa'], d = new FormData(f);
      const name = String(d.get('name')).trim();
      if (!name) return;
      const apptTime = String(d.get('time'));
      const service = String(d.get('service'));
      const staff = String(d.get('staff'));
      const inserted = mustOk(await sb.from('spa_appointments').insert({
        appt_time: apptTime, customer_name: name, service, staff, status: 0
      }).select().single(), 'Thêm lịch hẹn');
      s.appts.push({ id: inserted.id, time: apptTime, name, service, staff, st: 0 });
      s.appts.sort((a, b) => a.time.localeCompare(b.time));
      s.msg = 'Đã thêm lịch hẹn cho ' + name + ' lúc ' + apptTime + '.';
    }),
    'tr-find': f => {
      const s = ST['truy-xuat'], c = String(new FormData(f).get('code')).trim().toUpperCase(), l = s.lots.find(x => x.code === c);
      if (l) { s.sel = l.code; s.msg = 'Đã tìm thấy lô ' + l.code + '.'; }
      else s.msg = 'Không có lô "' + c + '". Thử NPK-2612-A.';
      render();
    },
    'pr-mix': f => runDb('san-xuat', async () => {
      const s = ST['san-xuat'], m = +new FormData(f).get('m');
      const short = s.mats.filter(x => x.stock < x.need * m);
      if (short.length) {
        s.msg = 'Không đủ nguyên liệu cho ' + m + ' mẻ. Thiếu: ' + short.map(x => x.name + ' (' + num(x.need * m - x.stock) + ' ' + x.unit + ')').join(', ') + '. Vào Kho nguyên liệu để nhập thêm.';
        return;
      }
      const nextLot = s.lot + 1;
      const nextFg = s.fg + m;
      const lotCode = 'NPK-0212-' + nextLot;
      const nowHm = hm();
      const ops = s.mats.map(x => sb.from('prod_materials').update({ stock: x.stock - x.need * m }).eq('id', x.dbId));
      ops.push(sb.from('prod_inventory').update({ fg_tons: nextFg, lot_seq: nextLot }).eq('session_id', SESSION_ID));
      ops.push(sb.from('prod_logs').insert({ lot_seq: nextLot, lot_code: lotCode, log_time: nowHm, batches: m }).select().single());
      const results = await Promise.all(ops);
      results.forEach(r => mustOk(r, 'Lưu mẻ phối trộn'));
      const inserted = results[results.length - 1].data;
      s.mats.forEach(x => { x.stock -= x.need * m; });
      s.fg = nextFg;
      s.lot = nextLot;
      s.logs.unshift({ dbId: inserted.id, seq: nextLot, lot: lotCode, time: nowHm, m });
      s.msg = 'Đã chạy ' + m + ' mẻ, lô ' + lotCode + '. Nguyên liệu đã trừ, thành phẩm +' + m + ' tấn.';
    })
  };

  async function contact(f) {
    const d = new FormData(f);
    const name = String(d.get('name')).trim();
    const phone = String(d.get('phone')).trim();
    const ind = String(d.get('ind') || '');
    const size = String(d.get('size') || '');
    const note = String(d.get('note') || '').trim();

    const t = 'Chào bạn Trung, mình là ' + name + ', Zalo/SĐT ' + phone + '.\nMình quan tâm phần mềm: ' + (ind || 'chưa rõ ngành') + '. Quy mô: ' + size + '.\nNhu cầu: ' + (note || '(chưa ghi)') + '\nBạn tư vấn và báo giá giúp mình nhé.';
    $('#msgtext').value = t;
    $('#result').hidden = false;
    $('#copybtn').textContent = 'Sao chép nội dung';

    const saveStatus = $('#lead-status');
    if (sb && saveStatus) {
      saveStatus.textContent = 'Đang lưu yêu cầu vào hệ thống...';
      try {
        mustOk(await sb.from('contact_leads').insert({
          name, phone, industry: ind || null, company_size: size || null, note: note || null
        }), 'Lưu yêu cầu');
        saveStatus.textContent = 'Đã ghi nhận yêu cầu tư vấn của bạn vào hệ thống Supabase. Bạn cũng có thể sao chép nội dung trên để gửi trực tiếp qua Zalo.';
      } catch (err) {
        saveStatus.textContent = 'Bạn có thể sao chép nội dung trên và dán vào cuộc trò chuyện Zalo của Trung Phan.';
      }
    }
  }

  /* ---------- Views ---------- */
  function homeView() {
    return '<section class="hero"><span class="eyebrow">Phần mềm quản lý theo yêu cầu</span><h1>Dùng thử phần mềm cho ngành của bạn, rồi mới quyết định.</h1><p>Chọn một ngành bên dưới. Mỗi bản demo chạy trên cơ sở dữ liệu thật Supabase theo phiên riêng: bạn bấm, nhập, tải lại trang dữ liệu vẫn còn nguyên như khi dùng chính thức.</p></section>' +
      '<div class="cards">' + Object.entries(INDS).map(([k, I]) => '<a class="card ' + I.cls + '" href="#' + k + '"><span class="mark">' + I.mark + '</span><h3>' + I.name + '</h3><p>' + I.blurb + '</p><div class="tags">' + I.tabs.map(t => '<span class="tag">' + t[1] + '</span>').join('') + '</div><span class="go">Dùng thử →</span></a>').join('') + '</div>' +
      '<section class="block"><h2>Ba gói công nghệ, chọn theo quy mô</h2><div class="cols">' +
      '<div class="panel"><h3>Cơ bản</h3><p>Google Sheet + Apps Script.</p><ul><li>Dùng ngay, chi phí thấp</li><li>Không cần hosting</li><li>Hợp cửa hàng nhỏ, tổ đội</li></ul></div>' +
      '<div class="panel"><h3>Nâng cao</h3><p>Web App kết nối Google Sheet.</p><ul><li>Giao diện đẹp, phân quyền</li><li>Dùng tốt trên điện thoại</li><li>Hợp đội nhóm nhiều người</li></ul></div>' +
      '<div class="panel"><h3>Chuyên nghiệp</h3><p>Web + Supabase / SQL, mã nguồn trên GitHub.</p><ul><li>Dữ liệu lớn, nhiều chi nhánh</li><li>Nhanh, bảo mật, mở rộng được</li><li>Bàn giao đủ tài khoản và mã nguồn</li></ul></div></div></section>' +
      '<section class="block"><h2>Quy trình làm việc</h2><ol class="steps"><li><b>Tiếp nhận</b><span>Trao đổi nhu cầu, xem quy trình và file đang dùng. Miễn phí.</span></li><li><b>Báo giá</b><span>Thống nhất phạm vi và chi phí bằng văn bản.</span></li><li><b>Bản chạy thử</b><span>Có bản dùng thử trong vài ngày để bạn góp ý.</span></li><li><b>Bàn giao</b><span>Nhập dữ liệu cũ, hướng dẫn sử dụng, hỗ trợ sau bàn giao.</span></li></ol>' +
      '<div><a class="btn accent" href="#lien-he">Nhận tư vấn miễn phí</a></div></section>';
  }

  function demoView(k) {
    const I = INDS[k];
    const s = ST[k];
    const pillCls = 'sync-pill' + (syncState === 'syncing' ? ' syncing' : syncState === 'err' ? ' err' : '');
    const top = '<div class="demo-top"><a class="back" href="#home">← Tất cả ngành</a><div class="titlebar"><span class="mark">' + I.mark + '</span><h1>' + I.name + '</h1><span class="badge">DEMO</span></div><div class="demo-actions"><span class="' + pillCls + '"><i class="sdot" aria-hidden="true"></i>' + esc(syncText) + '</span><button class="btn ghost sm" data-a="reset" data-k="' + k + '"' + (busy || LOADING[k] ? ' disabled' : '') + '>Đặt lại demo</button></div></div>' +
      '<p class="note">Dữ liệu mẫu đang lưu thật trên Supabase theo phiên riêng của bạn (tải lại trang không mất). Bấm "Đặt lại demo" để khôi phục dữ liệu ban đầu.</p>';

    if (!s || LOADING[k]) {
      return '<div class="' + I.cls + '">' + top + '<div class="loading">Đang kết nối Supabase và tải dữ liệu ' + esc(I.name) + '...</div></div>';
    }
    if (s.loadError) {
      return '<div class="' + I.cls + '">' + top + msgBox(s) + '<div class="panel empty"><button class="btn" data-a="reset" data-k="' + k + '">Thử tải lại</button></div></div>';
    }

    return '<div class="' + I.cls + '">' + top +
      '<div class="app"><nav class="nav" aria-label="Chức năng">' + I.tabs.map(([id, l]) => '<button class="tab" aria-pressed="' + (s.tab === id) + '" data-a="tab" data-k="' + k + '" data-id="' + id + '">' + l + '</button>').join('') + '</nav><div class="main">' + MODR[k](s) + '</div></div>' +
      '<div class="cta"><div><b>Muốn phần mềm này chạy đúng theo quy trình của bạn?</b><div class="muted">Mình làm lại theo cách bạn đang vận hành, không bắt đổi thói quen.</div></div><a class="btn" data-a="quote" data-k="' + k + '" href="#lien-he">Nhận báo giá cho ngành này</a></div></div>';
  }

  function contactView() {
    return '<div style="max-width:700px"><a class="back" href="#home">← Tất cả ngành</a><h1 style="font-size:30px;font-weight:800;margin:6px 0 8px">Nhận tư vấn và báo giá</h1><p class="muted" style="margin-bottom:18px">Điền vài thông tin để mình hiểu nhu cầu. Yêu cầu sẽ được lưu vào hệ thống và tạo sẵn nội dung để bạn gửi nhanh qua Zalo của Trung Phan.</p>' +
      '<form class="form" data-form="contact"><div class="two"><label>Họ tên<input id="ct-name" name="name" required maxlength="60" autocomplete="name"></label><label>Số Zalo / điện thoại<input id="ct-phone" name="phone" required maxlength="20" inputmode="tel" autocomplete="tel"></label></div>' +
      '<div class="two"><label>Ngành<select id="ct-ind" name="ind"><option value="">Chưa rõ</option>' + Object.entries(INDS).map(([k, I]) => '<option value="' + I.name + '"' + (k === lastInd ? ' selected' : '') + '>' + I.name + '</option>').join('') + '</select></label><label>Quy mô<select id="ct-size" name="size"><option>1 đến 5 người dùng</option><option>6 đến 20 người dùng</option><option>21 đến 50 người dùng</option><option>Trên 50 người dùng</option></select></label></div>' +
      '<label>Bạn đang gặp khó khăn gì?<textarea id="ct-note" name="note" maxlength="500" placeholder="Ví dụ: đang ghi sổ tay, muốn quản lý tồn kho và bán hàng trên điện thoại"></textarea></label><div><button class="btn accent">Gửi yêu cầu &amp; tạo nội dung Zalo</button></div></form>' +
      '<div id="result" class="panel" style="margin-top:18px" hidden><h3>Nội dung của bạn</h3><textarea id="msgtext" readonly style="width:100%"></textarea><div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:10px"><button class="btn" type="button" id="copybtn" data-a="copy">Sao chép nội dung</button><a class="btn ghost" href="https://zalo.me/0559559592" target="_blank" rel="noopener">Mở Zalo của Trung Phan</a></div><p id="lead-status" style="margin-top:10px">Sau khi sao chép, dán vào cuộc trò chuyện Zalo, hoặc nhắn trực tiếp số <b style="user-select:all">0559 559 592</b>.</p></div></div>';
  }

  /* ---------- Event Listeners ---------- */
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-a]');
    if (!b) return;
    const fn = ACT[b.dataset.a];
    if (!fn) return;
    if (b.type === 'checkbox') return; // handled in 'change'
    if (b.tagName !== 'A' && b.disabled) return;
    const res = fn(b);
    if (b.dataset.a !== 'quote' && b.dataset.a !== 'copy' && !(res && typeof res.then === 'function')) {
      render();
    }
  });

  document.addEventListener('change', e => {
    const b = e.target.closest('input[type="checkbox"][data-a]');
    if (!b) return;
    const fn = ACT[b.dataset.a];
    if (fn) fn(b);
  });

  document.addEventListener('submit', e => {
    const f = e.target.closest('form[data-form]');
    if (!f) return;
    e.preventDefault();
    if (f.dataset.form === 'contact') {
      contact(f);
      return;
    }
    const fn = FORM[f.dataset.form];
    if (fn) fn(f);
  });

  function render() {
    const r = route();
    const app = $('#app');
    if (r === 'home') {
      app.innerHTML = homeView();
    } else if (r === 'lien-he') {
      app.innerHTML = contactView();
    } else {
      if (!ST[r] && !LOADING[r]) {
        loadIndustry(r, false);
        return;
      }
      app.innerHTML = demoView(r);
    }
  }

  addEventListener('hashchange', () => {
    render();
    scrollTo(0, 0);
  });

  render();
})();
