-- Giai đoạn 3.2: thêm mức nhắc cho video (nhắc Telegram + thông báo đẩy đúng giờ đăng).
-- Dán toàn bộ vào Supabase > SQL Editor > Run. (Chạy lại nhiều lần vẫn an toàn.)

alter table public.video_aff add column if not exists nhac_phut int;   -- rỗng = không nhắc; 0 = đúng giờ đăng; 15 = trước 15 phút...
alter table public.video_aff drop constraint if exists video_aff_nhac_check;
alter table public.video_aff add constraint video_aff_nhac_check check (nhac_phut is null or (nhac_phut >= 0 and nhac_phut <= 10080));
