# Hướng dẫn 4.1 — Kết nối Google Calendar và kéo sự kiện về

Bản 4.1 chỉ **kéo** sự kiện từ Google Calendar (lịch chính) về Lịch của Harry AI. Chưa đẩy ngược lại Google (làm ở 4.2), chưa tự động theo giờ (4.3).

Bạn không cần tự làm các bước trên web: hãy giao cho **Claude window có tiện ích Chrome** bằng đoạn lệnh ở Phần A, rồi thử theo Phần B.

## Phần A — Giao cho Claude window (dán nguyên đoạn dưới)

````
Bạn đang giúp mình cài Google Calendar cho app Harry AI. Làm lần lượt, trong Chrome đã đăng nhập sẵn tài khoản Google và Supabase của mình. QUAN TRỌNG: tuyệt đối KHÔNG in giá trị Client Secret / khoá nào ra khung chat; chỉ nói "đã dán xong". Nếu gặp bước cần mình tự bấm (đăng nhập, xác minh 2 lớp), hãy dừng và báo.

1) Google Cloud (dự án "harry-ai"):
   a. Vào https://console.cloud.google.com/apis/library/calendar-json.googleapis.com và bấm Enable cho "Google Calendar API" (nếu đã bật thì bỏ qua).
   b. Vào Google Auth Platform / OAuth consent screen > mục Data Access (Quyền truy cập dữ liệu) > Add or remove scopes > thêm quyền ".../auth/calendar.readonly" (See and download any calendar you can access) > Update > Save.
   c. Vào mục Audience (Đối tượng): nếu đang ở "Testing" thì bấm "Publish app" để chuyển sang "In production" (chỉ mình mình dùng, chấp nhận cảnh báo "chưa xác minh"). Việc này tránh khoá bị hết hạn sau 7 ngày.
   d. Vào Clients (Credentials) > mở OAuth client đang dùng cho Harry AI (loại Web application, đã dùng để đăng nhập Google). Lấy Client ID và Client Secret (nếu Secret bị ẩn, bấm tạo secret mới và chép lại). Đừng đổi Authorized redirect URI hiện có.

2) Supabase, dự án https://supabase.com/dashboard/project/nrvueainkiweuvsoivgp :
   a. Vào Edge Functions > Secrets (https://supabase.com/dashboard/project/nrvueainkiweuvsoivgp/functions/secrets) và thêm 2 secret: GOOGLE_CLIENT_ID = Client ID vừa lấy; GOOGLE_CLIENT_SECRET = Client Secret vừa lấy. (Đừng đụng tới các secret đang có như CRON_KEY, TELEGRAM_..., VAPID_...).
   b. Vào SQL Editor > New query (https://supabase.com/dashboard/project/nrvueainkiweuvsoivgp/sql/new). Mở https://raw.githubusercontent.com/ducthaiktcn02/harry-ai/main/sql/4.1-google-calendar.sql , chọn hết, sao chép, dán vào SQL Editor, bấm Run. Phải thấy "Success". (Chạy lại nhiều lần vẫn an toàn.)
   c. Vào Edge Functions > Deploy a new function > Via Editor, đặt tên đúng là: gcal-dong-bo . Mở https://raw.githubusercontent.com/ducthaiktcn02/harry-ai/main/supabase/dan-mot-file/gcal-dong-bo.ts , chọn hết, sao chép, dán thay toàn bộ nội dung index.ts trong trình soạn thảo, Deploy. Sau khi tạo xong, vào Settings của function và TẮT "Verify JWT with legacy secret" (Enforce JWT verification = tắt), lưu.

3) Báo lại cho mình, ngắn gọn: (i) Calendar API đã bật chưa; (ii) scope calendar.readonly đã thêm chưa; (iii) app đang ở Testing hay In production; (iv) 2 secret đã thêm chưa (chỉ nói có/không); (v) SQL chạy "Success" chưa; (vi) function gcal-dong-bo đã Deploy và Verify JWT đã tắt chưa. Có lỗi gì thì chép nguyên văn thông báo lỗi (không kèm khoá).
````

Lưu ý: file trên GitHub chỉ có sau khi code được đẩy lên GitHub (commit + push). Nếu bước 2b/2c mở link báo "404", hãy đợi đến khi code đã được đẩy.

## Phần B — Cách thử

1. Đợi ~2 phút sau khi code lên GitHub, mở app (Safari trên iPhone hoặc máy tính), tải lại (iPhone: đóng app mở lại).
2. Vào **Cài đặt** → hộp **📆 Google Calendar** → bấm **Kết nối Google Calendar**.
3. Chọn **đúng tài khoản Google đang dùng cho Harry AI** (đổi sang tài khoản khác sẽ bị app chặn vì không phải chủ app). Google có thể hiện cảnh báo "Google hasn't verified this app" → **Advanced → Go to ... (unsafe)**. Tick quyền xem lịch rồi **Continue/Cho phép**.
4. App quay lại, tự lưu khoá và kéo sự kiện. Hộp chuyển sang "✅ Đã kết nối · email", hiện số sự kiện đã kéo.
5. Mở **Lịch**: thấy các sự kiện từ Google Calendar (30 ngày trước đến 180 ngày sau).
6. Thử thêm: tạo một sự kiện mới trong Google Calendar → quay lại Cài đặt bấm **Đồng bộ ngay** → sự kiện hiện trong Lịch. Sửa tiêu đề/giờ ở Google rồi Đồng bộ ngay → đổi theo. Xoá ở Google rồi Đồng bộ ngay → sự kiện vào **Thùng rác** của Harry AI.
7. **Ngắt kết nối** để xoá khoá khỏi Supabase (sự kiện đã kéo giữ nguyên).

Nếu hộp báo "Cần kết nối lại" (Google thu hồi quyền): bấm **Kết nối lại**. Nếu báo thiếu `GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET`: chưa thêm đủ 2 secret (bước 2a). Nếu báo "Google Calendar API chưa được bật": làm bước 1a.

## Giới hạn của bản 4.1 (cần biết)

- **Chỉ kéo một chiều** Google → Harry AI. Sửa ở Harry AI chưa đẩy lên Google.
- **Sự kiện lặp của Google** được bung thành từng lần và lưu như **sự kiện lẻ** (không có ký hiệu lặp ↻). Chỉ có trong cửa sổ 30 ngày trước → 180 ngày sau; mỗi lần đồng bộ sẽ thêm các lần mới lọt vào cửa sổ.
- Chỉ **lịch chính** (primary), không lấy lịch phụ/lịch chia sẻ.
- Cập nhật chỉ ghi đè khi **Google có thay đổi mới** (so theo thời điểm sửa của Google). Nếu bạn sửa tay một sự kiện đã kéo ở Harry AI mà Google không đổi, bản sửa của bạn được giữ; nếu Google đổi sau đó thì bản Google ghi đè (tiêu đề, ghi chú, giờ). Loại việc, nhắc Telegram do bạn đặt ở Harry AI luôn được giữ. Xung đột kỹ hơn làm ở 4.3.
- Sự kiện xoá ở Google (hoặc rời khỏi cửa sổ thời gian) → vào Thùng rác, không xoá cứng. Sự kiện đã nằm trong Thùng rác không tự hồi sinh. Nếu bạn **xoá hẳn** một sự kiện Google khỏi thùng rác mà nó vẫn còn ở Google, lần đồng bộ sau sẽ kéo lại (4.2 sẽ xử lý bằng cách xoá bên Google).
- Sự kiện thuần Harry AI (tạo ở app) không bị đụng tới.
- Khoá làm mới (refresh token) chỉ lưu ở bảng `gcal_khoa` trên Supabase (trình duyệt không đọc được) và bị xoá khỏi bộ nhớ trình duyệt ngay sau khi gửi lên.
