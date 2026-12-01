-- Giai đoạn 4.2: ĐẨY sự kiện từ Harry AI (bảng su_kien) sang Google Calendar (lịch chính).
-- Dán toàn bộ vào Supabase > SQL Editor > Run. (Chạy lại nhiều lần vẫn an toàn.) Cần đã chạy sql/4.1-google-calendar.sql.
--
-- Cách hoạt động:
--  * su_kien.gcal_ban = true nghĩa là "có thay đổi chưa đẩy sang Google" (dòng "bẩn"). Trigger tự bật khi người dùng
--    sửa nội dung (tiêu đề, ghi chú, giờ, cả ngày, thùng rác, lặp...) hoặc thêm sự kiện mới. Sửa loại việc / giờ nhắc Telegram
--    thì KHÔNG bật (những thứ đó không đẩy sang Google).
--  * Khi Edge Function ghi dấu đồng bộ (đặt gcal_day_luc) thì trigger không coi đó là "người dùng sửa" => không tạo vòng lặp.
--  * Xoá hẳn một dòng đã có gcal_id => trigger ghi gcal_id vào bảng chờ gcal_xoa_cho để function xoá bên Google.

-- 1) su_kien: cờ "chưa đẩy" + lần đẩy/đồng bộ cuối của dòng
alter table public.su_kien add column if not exists gcal_ban boolean not null default false;
alter table public.su_kien add column if not exists gcal_day_luc timestamptz;
create index if not exists su_kien_gcal_ban_idx on public.su_kien (sua_luc) where gcal_ban;

-- 2) Trigger đặt cờ bẩn
create or replace function public.su_kien_gcal_tg() returns trigger language plpgsql as $$
begin
  if tg_op = 'INSERT' then
    -- dòng do function kéo từ Google về có gcal_day_luc => sạch; dòng tạo trong app (chưa có gcal_id, chưa trong rác) => bẩn
    if new.gcal_day_luc is null then
      new.gcal_ban := (new.gcal_id is null and new.xoa_luc is null);
    end if;
    return new;
  end if;
  if new.gcal_day_luc is not distinct from old.gcal_day_luc and (
       new.tieu_de is distinct from old.tieu_de or new.ghi_chu is distinct from old.ghi_chu
    or new.bat_dau is distinct from old.bat_dau or new.ket_thuc is distinct from old.ket_thuc
    or new.ca_ngay is distinct from old.ca_ngay or new.xoa_luc is distinct from old.xoa_luc
    or new.lap is distinct from old.lap or new.lap_den is distinct from old.lap_den
    or new.lap_ngoai is distinct from old.lap_ngoai) then
    new.sua_luc := greatest(clock_timestamp(), old.sua_luc + interval '1 microsecond');
    new.gcal_ban := true;
  end if;
  return new;
end $$;
drop trigger if exists su_kien_gcal on public.su_kien;
create trigger su_kien_gcal before insert or update on public.su_kien for each row execute function public.su_kien_gcal_tg();

-- 3) Bảng chờ xoá bên Google (khi người dùng "Xoá hẳn" khỏi thùng rác). Chỉ Edge Function (service_role) dùng.
create table if not exists public.gcal_xoa_cho (
  gcal_id text primary key,
  tao_luc timestamptz not null default now()
);
alter table public.gcal_xoa_cho enable row level security;   -- không có policy => trình duyệt không đọc/ghi được
revoke all on public.gcal_xoa_cho from anon, authenticated;
grant select, insert, update, delete on public.gcal_xoa_cho to service_role;

create or replace function public.su_kien_gcal_xoa_tg() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if old.gcal_id is not null then
    insert into public.gcal_xoa_cho (gcal_id) values (old.gcal_id) on conflict do nothing;
  end if;
  return old;
end $$;
drop trigger if exists su_kien_gcal_xoa on public.su_kien;
create trigger su_kien_gcal_xoa after delete on public.su_kien for each row execute function public.su_kien_gcal_xoa_tg();

-- 4) Trạng thái hiển thị trong Cài đặt
alter table public.gcal_trang_thai add column if not exists co_quyen_ghi boolean not null default false; -- khoá hiện có quyền tạo/sửa/xoá sự kiện chưa
alter table public.gcal_trang_thai add column if not exists lan_day_cuoi timestamptz;                      -- lần đẩy gần nhất
alter table public.gcal_trang_thai add column if not exists so_da_day int not null default 0;            -- tổng số thay đổi (tạo/sửa/xoá) đã đẩy
alter table public.gcal_trang_thai add column if not exists loi_day_cuoi text;                            -- lỗi của lần đẩy gần nhất (rỗng = không lỗi)

-- 5) Dòng đã kéo từ Google (4.1) coi là đã đồng bộ, không đẩy ngược
update public.su_kien set gcal_day_luc = sua_luc where gcal_id is not null and gcal_day_luc is null;

-- 6) Sự kiện có sẵn trong Harry AI (chưa có gcal_id): đẩy sang Google lần đầu những cái còn liên quan
--    (đã kết thúc trong vòng 30 ngày gần đây hoặc sắp tới; hoặc sự kiện lặp còn hiệu lực). Sự kiện cũ hơn không đẩy.
update public.su_kien set gcal_ban = true
 where gcal_id is null and xoa_luc is null and gcal_day_luc is null and gcal_ban = false
   and ( (lap = 'none' and ket_thuc >= now() - interval '30 days')
      or (lap <> 'none' and (lap_den is null or lap_den >= (now() - interval '30 days')::date)) );

-- 7) Quyền cho Edge Function (service_role)
grant select, insert, update, delete on public.su_kien to service_role;
grant select, update on public.gcal_trang_thai to service_role;
