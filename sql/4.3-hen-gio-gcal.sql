-- Giai đoạn 4.3: đồng bộ Google Calendar TỰ ĐỘNG mỗi 5 phút + xung đột + nhật ký + chống chạy chồng.
-- Dán TOÀN BỘ vào Supabase > SQL Editor > Run. Chạy lại nhiều lần vẫn an toàn. Cần đã chạy sql/4.1 và sql/4.2.
-- Không cần dán khoá nào: phần hẹn giờ tự lấy mã CRON_KEY từ lịch hẹn giờ cũ "nhac-viec" (giống 2.9b, nhưng khỏi phải thay <<MA_NHAC>>).
-- Mã đó KHÔNG nằm trong file này / trên GitHub; nó chỉ được đọc từ chính database của bạn rồi dùng lại.

-- 1) gcal_trang_thai: công tắc tự động, khoá chống chạy chồng, đếm lỗi liên tiếp, cờ đã báo Telegram
alter table public.gcal_trang_thai add column if not exists tu_dong boolean not null default true;        -- true = hẹn giờ tự đồng bộ
alter table public.gcal_trang_thai add column if not exists khoa_den timestamptz;                          -- đang có lượt chạy tới lúc này (khoá mềm)
alter table public.gcal_trang_thai add column if not exists loi_lien_tiep int not null default 0;          -- số lượt tự động lỗi liên tiếp
alter table public.gcal_trang_thai add column if not exists da_bao_mat_khoa boolean not null default false; -- đã nhắn Telegram vì mất khoá (reset khi kết nối lại)
alter table public.gcal_trang_thai add column if not exists tu_dong_cuoi timestamptz;                      -- lượt tự động gần nhất thật sự chạy
-- Dòng trạng thái luôn tồn tại (để khoá/công tắc có chỗ ghi). Chưa kết nối thì da_ket_noi = false.
insert into public.gcal_trang_thai (id) values (1) on conflict (id) do nothing;

-- 2) Khoá mềm: lấy khoá (nguyên tử) = true nếu chưa ai giữ hoặc khoá đã hết hạn. Chỉ Edge Function (service_role) gọi được.
create or replace function public.gcal_lay_khoa(giay int) returns boolean
language plpgsql security definer set search_path = public as $$
declare n int;
begin
  insert into public.gcal_trang_thai (id) values (1) on conflict (id) do nothing;
  update public.gcal_trang_thai set khoa_den = now() + make_interval(secs => greatest(giay, 5))
   where id = 1 and (khoa_den is null or khoa_den < now());
  get diagnostics n = row_count;
  return n > 0;
end $$;
create or replace function public.gcal_nha_khoa() returns void
language sql security definer set search_path = public as $$
  update public.gcal_trang_thai set khoa_den = null where id = 1;
$$;
revoke all on function public.gcal_lay_khoa(int) from public, anon, authenticated;
revoke all on function public.gcal_nha_khoa() from public, anon, authenticated;
grant execute on function public.gcal_lay_khoa(int) to service_role;
grant execute on function public.gcal_nha_khoa() to service_role;

-- 3) Nhật ký xung đột: mỗi lần xử lý xung đột 1 dòng; tự giữ ~200 dòng gần nhất. Chủ app đọc được; chỉ Edge Function ghi.
create table if not exists public.gcal_nhat_ky (
  id bigint generated always as identity primary key,
  luc timestamptz not null default now(),
  su_kien_id uuid,                -- không ràng buộc khoá ngoại: xoá hẳn sự kiện thì nhật ký vẫn còn
  tieu_de text,
  loai text not null default 'xung_dot',   -- xung_dot | xoa_le
  ben_thang text,                 -- 'harry' | 'google' = bên được giữ lại
  tom_tat text,                   -- tóm tắt bản bị ghi đè
  ban_cu jsonb                    -- NỘI DUNG ĐẦY ĐỦ của bản bị ghi đè (để khôi phục tay nếu cần)
);
alter table public.gcal_nhat_ky enable row level security;
drop policy if exists "chu_doc" on public.gcal_nhat_ky;
create policy "chu_doc" on public.gcal_nhat_ky for select to authenticated using (public.la_chu_app());
revoke all on public.gcal_nhat_ky from anon, authenticated;
grant select on public.gcal_nhat_ky to authenticated;
grant select, insert, update, delete on public.gcal_nhat_ky to service_role;
create index if not exists gcal_nhat_ky_luc_idx on public.gcal_nhat_ky (id desc);

create or replace function public.gcal_nhat_ky_cat() returns trigger language plpgsql security definer set search_path = public as $$
begin
  delete from public.gcal_nhat_ky where id <= (select id from public.gcal_nhat_ky order by id desc offset 200 limit 1);
  return null;
end $$;
drop trigger if exists gcal_nhat_ky_cat on public.gcal_nhat_ky;
create trigger gcal_nhat_ky_cat after insert on public.gcal_nhat_ky for each statement execute function public.gcal_nhat_ky_cat();

do $$ begin
  begin alter publication supabase_realtime add table public.gcal_nhat_ky; exception when duplicate_object then null; end;
end $$;

-- 4) Quyền cho Edge Function
grant select, update, insert on public.gcal_trang_thai to service_role;

-- 5) Hẹn giờ mỗi 5 phút gọi gcal-dong-bo (hành động "tu_dong": đẩy đi rồi kéo về). Tự lấy CRON_KEY từ lịch cũ "nhac-viec".
create extension if not exists pg_cron;
create extension if not exists pg_net;
do $$
declare
  lenh text; ma text;
  duong_dan constant text := 'https://nrvueainkiweuvsoivgp.supabase.co/functions/v1/gcal-dong-bo';
begin
  select command into lenh from cron.job
   where jobname in ('nhac-viec', 'ban-tin-gui') and command ~* 'x-cron-key'
   order by (jobname = 'nhac-viec') desc limit 1;
  ma := substring(coalesce(lenh, '') from $re$x-cron-key['"]?\s*,\s*'([^']+)'$re$);
  if ma is null or ma = '' or ma like '<<%' then
    raise exception 'Không tìm thấy mã CRON_KEY trong lịch hẹn giờ cũ (nhac-viec / ban-tin-gui). Hãy chạy lại sql/2.5b-hen-gio.sql (thay <<MA_NHAC>> bằng đúng giá trị secret CRON_KEY) rồi chạy lại file này.';
  end if;
  perform cron.unschedule('gcal-dong-bo') where exists (select 1 from cron.job where jobname = 'gcal-dong-bo');
  perform cron.schedule('gcal-dong-bo', '*/5 * * * *', format(
    $c$ select net.http_post(url := %L, headers := jsonb_build_object('Content-Type', 'application/json', 'x-cron-key', %L), body := '{"hanh_dong":"tu_dong"}'::jsonb, timeout_milliseconds := 120000); $c$,
    duong_dan, ma));
end $$;

-- Kiểm tra: phải thấy 1 dòng 'gcal-dong-bo' với lịch */5 * * * * (không in cột command vì chứa mã bí mật)
select jobname, schedule, active from cron.job where jobname = 'gcal-dong-bo';
