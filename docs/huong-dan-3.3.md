# Hướng dẫn 3.3 — Hoa hồng theo tháng + video lên lịch trong bản tin

Chỉ có **1 việc** (làm một lần). Đợi khoảng 2 phút sau khi code lên GitHub rồi mới mở app.

## Việc: Cập nhật function bản tin `ban-tin-gui`
1. Mở link, chọn hết (Ctrl+A), sao chép (Ctrl+C):
   https://raw.githubusercontent.com/ducthaiktcn02/harry-ai/main/supabase/dan-mot-file/ban-tin-gui.ts
2. Supabase > **Edge Functions** > **ban-tin-gui** > tab **Code** > xoá hết mã cũ, dán mã mới > **Deploy updates**. (Giữ nguyên "Verify JWT" đang **tắt**.)

Không cần chạy thêm SQL nào (dùng lại bảng video của 3.1).

## Dùng thử
- 🎬 **Video** có khối **Hoa hồng** ở trên cùng: bấm **‹ ›** đổi tháng (mặc định tháng này). Có tổng tiền tháng và chia theo kênh (TikTok, Facebook...). Chỉ tính video ở trạng thái **Đã đăng** có nhập hoa hồng; tháng tính theo **ngày đăng** (không có ngày đăng thì theo ngày sửa), giờ Việt Nam.
- Thử: sửa một video sang **Đã đăng** + nhập hoa hồng (vd 1250000) → tổng tháng tăng, hiện "1.250.000 đ".
- Tắt mạng (chế độ máy bay) rồi mở app: vẫn xem được khối hoa hồng (chỉ đọc).
- Bản tin sáng: nếu hôm nay có video có **giờ đăng** mà chưa "Đã đăng" thì có thêm dòng **🎬 Video lên lịch hôm nay** (Telegram + trang Bản tin). Không có video thì không hiện dòng này. Bấm **Tạo bản tin hôm nay** (hoặc "ép tạo lại") để thấy ngay.
