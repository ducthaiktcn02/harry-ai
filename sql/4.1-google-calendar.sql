-- Giai đoạn 4.1: kết nối Google Calendar (lịch chính) + kéo sự kiện về bảng su_kien.
-- Dán toàn bộ vào Supabase > SQL Editor > Run. (Chạy lại nhiều lần vẫn an toàn.)

-- 1) su_kien: id bên Google + thời điểm Google sửa lần cuối (trường "updated" của Google)
alter table public.su_kien add column if not exists gcal_id text;
alter table public.su_kien add column if not exists gcal_sua_luc timestamptz;
-- Unique khi không rỗng (Postgres cho phép nhiều dòng gcal_id rỗng). Không dùng index một phần để upsert theo gcal_id chạy được.
create unique index if not exists su_kien_gcal_id_uidx on public.su_kien (gcal_id);

-- 2) gcal_khoa: CHỨA REFRESH TOKEN. Bật RLS và KHÔNG có policy nào => trình duyệt (anon/authenticated) không đọc/ghi được.
--    Chỉ Edge Function (service_role) dùng. KHÔNG GRANT cho authenticated.
create table if not exists public.gcal_khoa (
  id int primary key default 1 check (id = 1),     -- đúng 1 dòng
  refresh_token text not null,
  email text,
  cap_nhat_luc timestamptz not null default now()
);
alter table public.gcal_khoa enable row level security;
revoke all on public.gcal_khoa from anon, authenticated;
grant usage on schema public to service_role;
grant select, insert, update, delete on public.gcal_khoa to service_role;

-- 3) gcal_trang_thai: chỉ thông tin hiển thị (KHÔNG có khoá). Chủ app đọc, Edge Function ghi.
create table if not exists public.gcal_trang_thai (
  id int primary key default 1 check (id = 1),     -- đúng 1 dòng
  da_ket_noi boolean not null default false,
  email text,
  lan_dong_bo_cuoi timestamptz,
  so_su_kien_keo int,                              -- số sự kiện Google trả về ở lần kéo gần nhất
  loi_cuoi text,                                   -- rỗng = lần cuối không lỗi
  can_ket_noi_lai boolean not null default false,  -- true = Google đã thu hồi/hết quyền, phải bấm Kết nối lại
  cap_nhat_luc timestamptz not null default now()
);
alter table public.gcal_trang_thai add column if not exists can_ket_noi_lai boolean not null default false;
alter table public.gcal_trang_thai enable row level security;

drop policy if exists "chu_doc" on public.gcal_trang_thai;
create policy "chu_doc" on public.gcal_trang_thai for select to authenticated using (public.la_chu_app());

grant select on public.gcal_trang_thai to authenticated;
grant select, insert, update, delete on public.gcal_trang_thai to service_role;

-- Đồng bộ tức thì trạng thái sang giao diện (không bắt buộc)
do $$ begin
  begin alter publication supabase_realtime add table public.gcal_trang_thai; exception when duplicate_object then null; end;
end $$;

-- su_kien đã được cấp quyền cho service_role ở 2.5c (chỉ select); Edge Function 4.1 cần thêm ghi
grant select, insert, update, delete on public.su_kien to service_role;
