# Phòng Demo Phần Mềm · Trung Phan

Trang web mô phỏng tương tác cho 7 phân hệ phần mềm quản lý theo yêu cầu, chạy trên **GitHub Pages** kết nối cơ sở dữ liệu thật **Supabase PostgreSQL**.

## 7 phân hệ demo

1. **Spa và dịch vụ (`#spa`)**: Đặt lịch hẹn, trừ buổi liệu trình, thống kê doanh thu & hoa hồng (`spa_appointments`, `spa_packages`).
2. **Bán hàng và kho (`#ban-hang`)**: Bán tại quầy POS, trừ tồn kho, lịch sử đơn hàng, nhập kho (`shop_products`, `shop_orders`).
3. **Truy xuất nguồn gốc (`#truy-xuat`)**: Theo dõi 6 bước hành trình lô, mã QR và màn hình khách quét (`trace_lots`).
4. **Nhân sự và hợp đồng (`#nhan-su`)**: Danh sách nhân viên, gia hạn hợp đồng, ký HĐ chính thức, kiểm tra hồ sơ (`hr_employees`).
5. **Sản xuất và kho nguyên liệu (`#san-xuat`)**: Kho nguyên liệu, chạy mẻ phối trộn trừ định mức, xuất thành phẩm (`prod_materials`, `prod_inventory`, `prod_logs`).
6. **Tiệm phân bón và vật tư (`#phan-bon`)**: Bán hàng theo bao, ghi nợ mùa vụ, thu công nợ, nhập kho (`fert_products`, `fert_customers`, `fert_summary`).
7. **Quán ăn và cà phê (`#quan-an`)**: Gọi món theo bàn, phiếu bếp / pha chế, thanh toán tiền mặt / QR / ví (`cafe_tickets`, `cafe_payments`).
8. **Nhận tư vấn & báo giá (`#lien-he`)**: Lưu tự động thông tin khách vào bảng `contact_leads` trên Supabase và tạo mẫu tin nhắn gửi nhanh qua Zalo.

## Kiến trúc & Bảo mật

- **Tách phiên tự động theo khách truy cập**: Trình duyệt tự tạo UUID phiên riêng (`localStorage`) và gửi qua header `x-demo-session`.
- **Row Level Security (RLS)**: Bật RLS trên 100% bảng trong `public`. Mỗi phiên chỉ đọc/ghi/xóa dữ liệu của chính phiên đó — khách A không ảnh hưởng khách B, tải lại trang (F5) vẫn giữ nguyên dữ liệu đã nhập.
- **Bảo mật danh sách khách liên hệ**: Bảng `contact_leads` chỉ cho phép `INSERT` từ web; chỉ quản trị viên xem được trong Supabase Dashboard (**Table Editor → `contact_leads`**).
- **Khôi phục dữ liệu mẫu**: Nút **Đặt lại demo** xóa riêng dữ liệu phiên hiện tại của ngành đó và gọi RPC `seed_demo_industry` để nạp lại dữ liệu chuẩn.

## Cấu trúc thư mục

- `index.html` — Trang chủ & shell ứng dụng
- `styles.css` — Giao diện sáng/tối, responsive điện thoại & máy tính
- `config.js` — Cấu hình `SUPABASE_URL` và `SUPABASE_PUBLISHABLE_KEY`
- `app.js` — Toàn bộ logic giao diện & đồng bộ Supabase
- `supabase/migrations/` — File SQL tạo schema, RLS và hàm `seed_demo_industry`
