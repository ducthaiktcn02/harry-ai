# Hướng dẫn 4.2 — Đẩy sự kiện từ Harry AI sang Google Calendar

Từ bản 4.2, tạo/sửa/xoá sự kiện ở **Harry AI** (kể cả sự kiện lặp, thùng rác, khôi phục, xoá hẳn) sẽ tự cập nhật sang **Google Calendar (lịch chính)** sau khoảng 2–3 giây. Chưa có hẹn giờ tự động (4.3) và chưa xử lý xung đột kỹ (4.3).

## Phần A — Giao cho Claude window (dán nguyên khối dưới)

````
Bạn đang giúp mình nâng cấp Google Calendar cho app Harry AI (giai đoạn 4.2: đẩy sự kiện từ app sang Google). Làm lần lượt, trong Chrome đã đăng nhập sẵn tài khoản Google và Supabase của mình. QUAN TRỌNG: tuyệt đối KHÔNG in giá trị khoá/secret nào ra khung chat; chỉ nói "đã làm xong". Nếu gặp bước cần mình tự bấm (đăng nhập, xác minh 2 lớp), hãy dừng và báo.

1) Google Cloud, dự án "harry-ai": vào Google Auth Platform > Data Access (Quyền truy cập dữ liệu) > Add or remove scopes, thêm quyền ".../auth/calendar.events" (View and edit events on all your calendars). GIỮ NGUYÊN quyền ".../auth/calendar.readonly" và các quyền cũ (không bỏ quyền nào). Bấm Update rồi Save. Kiểm tra mục Audience vẫn là "In production".

2) Supabase, dự án https://supabase.com/dashboard/project/nrvueainkiweuvsoivgp :
   a. Mở https://supabase.com/dashboard/project/nrvueainkiweuvsoivgp/sql/new . Mở https://raw.githubusercontent.com/ducthaiktcn02/harry-ai/main/sql/4.2-google-day-di.sql , chọn hết, sao chép, dán vào SQL Editor, bấm Run. Phải thấy "Success". (Chạy lại nhiều lần vẫn an toàn.)
   b. Vào Edge Functions > gcal-dong-bo > Code. Mở https://raw.githubusercontent.com/ducthaiktcn02/harry-ai/main/supabase/dan-mot-file/gcal-dong-bo.ts , chọn hết, sao chép, dán thay TOÀN BỘ nội dung index.ts, bấm Deploy updates. Sau đó vào Settings của function, đảm bảo "Verify JWT" vẫn TẮT (Enforce JWT verification = tắt), lưu.

3) Báo lại ngắn gọn: (i) đã thêm scope calendar.events chưa và còn giữ calendar.readonly chưa; (ii) app đang ở Testing hay In production; (iii) SQL chạy "Success" chưa; (iv) function gcal-dong-bo đã Deploy updates và Verify JWT còn tắt chưa. Có lỗi thì chép nguyên văn thông báo lỗi (không kèm khoá).
````

Lưu ý: link raw GitHub chỉ có sau khi code đã được đẩy lên GitHub.

## Phần B — Cách thử

1. Đợi ~2 phút sau khi code lên GitHub, mở app, tải lại (iPhone: đóng app mở lại).
2. Vào **Cài đặt** → hộp **📆 Google Calendar**. Nếu thấy “⚠️ Cần cấp thêm quyền ghi…”: bấm **Cấp thêm quyền ghi (Kết nối lại)**, chọn đúng tài khoản Google, tick quyền **xem và chỉnh sửa sự kiện** rồi **Cho phép**. Hộp sẽ hiện “✅ Có quyền ghi”.
3. Lần đẩy đầu tiên sẽ gửi sang Google các sự kiện **đang có sẵn** trong Harry AI (đã kết thúc trong 30 ngày gần đây hoặc sắp tới, kể cả sự kiện lặp còn hiệu lực). Sự kiện cũ hơn không đẩy. Có thể mất vài lần đẩy nếu có nhiều sự kiện.
4. Thử: tạo sự kiện ở Harry AI → đợi ~3 giây → mở Google Calendar (lịch chính) thấy sự kiện. Sửa giờ/tiêu đề → Google đổi theo. Xoá → mất khỏi Google. Vào Thùng rác **Khôi phục** → sự kiện hiện lại ở Google. **Xoá hẳn** khỏi thùng rác → bị xoá ở Google.
5. Thử sự kiện lặp: tạo “hằng ngày”, rồi sửa/xoá “chỉ sự kiện này” (Google hiện lần đó bị bỏ), “này và sau” (chuỗi bị cắt, chuỗi mới tạo), “tất cả”. Bên Google là **một sự kiện lặp** (không phải nhiều bản lẻ).
6. Thử không bị nhân đôi: bấm **Đồng bộ ngay** vài lần (nó đẩy rồi kéo) → số sự kiện ở cả hai bên không tăng.
7. Hộp Cài đặt hiện: quyền ghi, lần đẩy cuối, tổng số thay đổi đã đẩy, và lỗi đẩy cuối (nếu có).

## Giới hạn của bản 4.2

- **Đẩy khi bạn thao tác trong app** (sau 2–3 giây) và khi bấm **Đồng bộ ngay**. Nếu lúc đó mất mạng/Google bận, thay đổi vẫn được giữ, sẽ đẩy ở lần sau (mở app rồi sửa gì đó hoặc bấm Đồng bộ ngay). Hẹn giờ tự động bù là việc của 4.3.
- **Sửa ở Google chưa chắc về lại Harry AI** với sự kiện **lặp** do Harry đẩy sang: các lần bung của chuỗi đó bị bỏ qua khi kéo về (để không nhân đôi), nên sửa/xoá riêng một lần ở Google chưa phản ánh về Harry AI (làm ở 4.3). Sự kiện thường vẫn kéo về như 4.1.
- **Xung đột** (cùng một sự kiện bị sửa cả hai nơi trước khi đồng bộ): tạm thời **bản ở Harry AI thắng** và được đẩy lên; không có dữ liệu nào bị xoá thầm. Sự kiện đã bị xoá bên Google nhưng bạn vừa sửa ở Harry AI sẽ được **tạo lại**. Xử lý kỹ hơn ở 4.3.
- **Không đẩy**: video affiliate, loại việc/màu, nhắc Telegram/push (đều là của Harry AI). Lời nhắc của Google dùng mặc định của Google.
- Giờ gửi sang Google là giờ Việt Nam (Asia/Ho_Chi_Minh). Sự kiện lặp hằng tháng ở ngày không có trong tháng (31) Google sẽ bỏ qua tháng đó, giống Harry AI.
- Mỗi lần đẩy xử lý tối đa 50 sự kiện; app tự gọi tiếp tới khi hết.
- Sự kiện xoá hẳn ở Harry AI khi chưa kết nối/chưa có quyền ghi sẽ được xoá ở Google khi kết nối có quyền ghi lần sau.
