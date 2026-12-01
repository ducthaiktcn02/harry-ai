# Hướng dẫn 4.3 — Đồng bộ Google Calendar tự động + xung đột

Từ bản 4.3, Harry AI **tự đồng bộ với Google Calendar mỗi ~5 phút** (đẩy thay đổi từ app sang Google, rồi kéo thay đổi từ Google về). Có công tắc bật/tắt, nhật ký xung đột, và nhắn Telegram khi mất kết nối.

## Phần A — Giao cho Claude window (dán nguyên khối dưới)

````
Bạn đang giúp mình nâng cấp Google Calendar cho app Harry AI (giai đoạn 4.3: đồng bộ tự động mỗi 5 phút). Làm lần lượt, trong Chrome đã đăng nhập sẵn tài khoản Supabase của mình. QUAN TRỌNG: tuyệt đối KHÔNG in giá trị khoá/secret nào ra khung chat (kể cả CRON_KEY, nội dung cột command của cron.job); chỉ nói "đã làm xong". Nếu gặp bước cần mình tự bấm (đăng nhập, xác minh 2 lớp), hãy dừng và báo.

1) Chạy SQL: mở https://supabase.com/dashboard/project/nrvueainkiweuvsoivgp/sql/new . Mở https://raw.githubusercontent.com/ducthaiktcn02/harry-ai/main/sql/4.3-hen-gio-gcal.sql , chọn hết, sao chép, dán NGUYÊN VĂN vào SQL Editor, bấm Run. Không cần thay giá trị nào: file tự lấy mã CRON_KEY từ lịch hẹn giờ cũ "nhac-viec" có sẵn trong database (cách này thay cho việc dán <<MA_NHAC>> như ở 2.5b/2.9b, nên không có khoá nào nằm trên GitHub). Phải thấy "Success" và bảng kết quả cuối có 1 dòng jobname = gcal-dong-bo, schedule = */5 * * * *, active = true. Nếu báo lỗi "Không tìm thấy mã CRON_KEY...", hãy dừng và báo mình (đừng tự nghĩ ra mã).

2) Cập nhật function: vào Edge Functions > gcal-dong-bo > Code. Mở https://raw.githubusercontent.com/ducthaiktcn02/harry-ai/main/supabase/dan-mot-file/gcal-dong-bo.ts , chọn hết, sao chép, dán thay TOÀN BỘ nội dung index.ts, bấm Deploy updates. Vào Settings của function, đảm bảo "Verify JWT" (Enforce JWT verification) vẫn TẮT, lưu. Kiểm tra mục Edge Functions > Secrets đã có TELEGRAM_BOT_TOKEN và TELEGRAM_CHAT_ID (chỉ nhìn tên, không đọc giá trị); thiếu thì báo mình.

3) Kiểm tra lịch hẹn giờ: trong SQL Editor chạy đúng câu này (không chọn cột command): select jobname, schedule, active from cron.job where jobname = 'gcal-dong-bo'; Phải có 1 dòng, active = true. Đợi qua mốc 5 phút kế tiếp, chạy: select status, return_message, start_time from cron.job_run_details where jobid = (select jobid from cron.job where jobname = 'gcal-dong-bo') order by start_time desc limit 3; và báo trạng thái (succeeded hay không).

4) Báo lại ngắn gọn: (i) SQL chạy "Success" chưa, có dòng gcal-dong-bo chưa; (ii) function đã Deploy updates và Verify JWT còn tắt chưa; (iii) 2 secret Telegram có tồn tại không; (iv) lần chạy cron gần nhất thành công hay lỗi. Có lỗi thì chép nguyên văn thông báo lỗi (không kèm khoá).
````

Lưu ý: link raw GitHub chỉ có sau khi code đã được đẩy lên GitHub. Thứ tự bắt buộc: **SQL trước, function sau** (function mới cần bảng nhật ký của SQL).

## Phần B — Cách thử

1. Tải lại app (iPhone: đóng app mở lại). Vào **Cài đặt → 📆 Google Calendar**: thấy công tắc **“Tự động đồng bộ mỗi 5 phút”** (đang bật), dòng **Đồng bộ cuối / lượt tự động cuối**, và (khi có) mục **Nhật ký xung đột gần nhất**.
2. **Sửa một bên:** đổi tiêu đề một sự kiện ở Google Calendar (hoặc ở Harry AI), đợi tối đa ~5 phút → bên kia khớp. Sự kiện tạo/xoá/khôi phục cũng vậy.
3. **Sửa cả hai bên (xung đột):** trước khi đến mốc 5 phút, sửa cùng một sự kiện ở cả hai nơi với tiêu đề khác nhau. **Bên sửa SAU CÙNG thắng.** Ở Cài đặt xuất hiện một dòng nhật ký: sự kiện nào, bên nào được giữ, và tóm tắt cái bị ghi đè. Nội dung đầy đủ của bản bị ghi đè nằm trong bảng `gcal_nhat_ky` (cột `ban_cu`) để lấy lại tay nếu cần. Nhật ký giữ ~200 dòng gần nhất.
4. **Tắt tự động:** gạt công tắc tắt → hẹn giờ bỏ qua êm; nút **Đồng bộ ngay** vẫn dùng được. Gạt bật lại là chạy tiếp.
5. **Báo Telegram khi mất kết nối:** vào https://myaccount.google.com/permissions , gỡ quyền của Harry AI. Trong ≤5 phút bạn nhận **đúng 1 tin Telegram** (không lặp mỗi 5 phút) và Cài đặt hiện “Cần kết nối lại”. Bấm **Kết nối lại**; sau đó nếu mất nữa sẽ báo lại 1 tin.
6. **Lỗi tạm thời** (mạng, Google bận 5xx/429): không nhắn Telegram, chỉ ghi lỗi và tự thử lại ở lượt sau; **6 lượt lỗi liên tiếp (~30 phút)** mới nhắn đúng 1 tin.

## Quy tắc xung đột (thay quy tắc tạm của 4.2)

4.2 tạm quy định “dòng đang có thay đổi chưa đẩy thì Harry AI luôn thắng”. Từ 4.3: khi **cùng một sự kiện đổi ở cả hai bên** giữa hai lần đồng bộ, so giờ sửa của Harry (`sua_luc`) với giờ sửa của Google (`updated`); **bên sau hơn thắng** (bằng nhau hoặc không rõ giờ → Harry thắng). Ghi nhật ký **trước** khi ghi đè; nếu không ghi được nhật ký thì **không ghi đè bên nào** (làm lại lượt sau). Không xoá cứng: Google xoá mà Harry sửa sau → tạo lại bên Google; Harry sửa mà Google xoá sau → sự kiện vào **Thùng rác** (còn khôi phục được); Harry xoá (chưa đẩy) mà Google sửa sau → khôi phục bằng bản Google.

## Giới hạn còn lại

- **Sửa/xoá riêng MỘT lần của chuỗi lặp ở phía Google chưa phản ánh về Harry AI** (các lần bung của chuỗi do Harry đẩy sang vẫn bị bỏ qua khi kéo về, như 4.2). Sửa chuỗi lặp ngay ở Harry AI thì đẩy sang Google bình thường. Chủ động không làm ở 4.3 vì rủi ro làm mất ngoại lệ bên Google.
- Thay đổi quy tắc lặp (RRULE) làm bên Google không được kéo về Harry; chỉ tiêu đề/ghi chú/giờ/cả ngày/xoá của sự kiện gốc được so sánh.
- Độ trễ tối đa ~5 phút (+ vài giây). Mốc xung đột dựa vào đồng hồ của Google và của Supabase, có thể lệch vài giây.
- Nút **Đồng bộ ngay** khi đang có lượt tự động chạy sẽ báo “đang có lượt khác chạy”, thử lại sau ít giây. Khoá chống chạy chồng tự hết hạn sau 170 giây.
- Thay đổi chưa đẩy được giữ lại; hẹn giờ 5 phút sẽ tự bù (không cần mở app).
- Bẫy kiểm thử: bài thử dùng Supabase/Google/Telegram **giả**; chưa chạy thật với Google, cron thật và Postgres thật (trigger cắt 200 dòng nhật ký, hàm khoá mềm `gcal_lay_khoa`) — cần người dùng thử thật (Cổng 3).
