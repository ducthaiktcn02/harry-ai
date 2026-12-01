# Hướng dẫn 3.2 — Bảng tiến độ, lịch đăng, nhắc đăng video

Có **2 việc** (làm một lần). Đợi khoảng 2 phút sau khi code lên GitHub rồi mới mở app.

## Việc 1. Thêm cột "nhắc" cho video
1. Mở file SQL, chọn hết (Ctrl+A) rồi sao chép (Ctrl+C):
   https://raw.githubusercontent.com/ducthaiktcn02/harry-ai/main/sql/3.2-video-nhac.sql
2. Mở Supabase > **SQL Editor** > **New query**:
   https://supabase.com/dashboard/project/nrvueainkiweuvsoivgp/sql/new
3. Dán vào, bấm **Run**. Thấy "Success" là xong (chạy lại nhiều lần vẫn an toàn).

## Việc 2. Cập nhật function nhắc việc `nhac-viec`
1. Mở link, chọn hết, sao chép:
   https://raw.githubusercontent.com/ducthaiktcn02/harry-ai/main/supabase/functions/nhac-viec/index.ts
2. Supabase > **Edge Functions** > **nhac-viec** > tab **Code** > xoá hết mã cũ, dán mã mới > **Deploy updates**. (Giữ nguyên "Verify JWT" đang tắt.)

## Dùng thử
- 🎬 Video: bấm nút chuyển sang **Bảng**, kéo thẻ giữa 5 cột (iPhone: nhấn giữ rồi kéo). Kéo sang "Đã đăng" mà chưa có hoa hồng thì app nhắc nhập. Có thể lọc theo kênh/trạng thái.
- Tạo video có **ngày giờ đăng** + chọn **Nhắc** → video hiện trong **Lịch** (màu "Quay/làm video"). Kéo đổi giờ trong Lịch thì giờ đăng đổi theo.
- Đúng giờ nhắc, Telegram + thông báo iPhone báo "🎬 Đăng <kênh>: <tên sản phẩm>" (≤ ~1 phút).
