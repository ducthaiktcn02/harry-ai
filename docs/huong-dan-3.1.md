# Hướng dẫn 3.1 — Danh sách video affiliate

Bạn chỉ cần làm **một việc**: chạy file SQL để tạo bảng video (một lần).

1. Mở file SQL, chọn hết (Ctrl+A) rồi sao chép (Ctrl+C):
   https://raw.githubusercontent.com/ducthaiktcn02/harry-ai/main/sql/3.1-video-aff.sql
2. Mở Supabase của Harry AI > **SQL Editor** > **New query**:
   https://supabase.com/dashboard/project/nrvueainkiweuvsoivgp/sql/new
3. Dán vào, bấm **Run**. Thấy "Success" là xong (chạy lại nhiều lần vẫn an toàn).
4. Đợi khoảng 2 phút sau khi code được đẩy lên GitHub, mở app (Safari trên iPhone), kéo xuống để tải lại. Thấy mục **🎬 Video** ở menu là được.

Dùng thử: bấm **+ Video**, nhập tên sản phẩm, chọn trạng thái/kênh, bấm Lưu. Mở app trên máy kia, video hiện ngay. Xoá thì vào Thùng rác (giữ 30 ngày) để khôi phục. Khi chuyển video sang "Đã đăng" mà chưa nhập hoa hồng, app sẽ nhắc nhập.

Nếu trang Video báo "đã chạy file SQL 3.1 chưa?" nghĩa là bước 1-3 chưa chạy xong.

Bản này chưa có bảng kéo thả, tổng hoa hồng, hiện trong Lịch (làm ở 3.2 và 3.3).
