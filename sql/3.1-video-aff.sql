-- Giai đoạn 3.1: bảng Video affiliate + quy tắc chỉ chủ app + đồng bộ tức thì.
-- Dán toàn bộ vào Supabase > SQL Editor > Run. (Chạy lại nhiều lần vẫn an toàn.)

create table if not exists public.video_aff (
  id uuid primary key default gen_random_uuid(),
  ten_sp text not null,                           -- tên sản phẩm
  link_sp text,                                   -- link sản phẩm (affiliate)
  trang_thai text not null default 'y_tuong',     -- y_tuong | da_quay | da_dung | len_lich | da_dang
  kenh text not null default 'TikTok',            -- TikTok | Facebook | Instagram | Shopee Video
  dang_luc timestamptz,                           -- ngày giờ đăng (không bắt buộc)
  hoa_hong bigint,                                -- hoa hồng, số nguyên đồng, nhập tay (không bắt buộc)
  ghi_chu text,
  tao_luc timestamptz not null default now(),
  sua_luc timestamptz not null default now(),
  xoa_luc timestamptz                             -- khác rỗng = đã vào thùng rác 30 ngày
);

alter table public.video_aff drop constraint if exists video_aff_trang_thai_check;
alter table public.video_aff add constraint video_aff_trang_thai_check check (trang_thai in ('y_tuong', 'da_quay', 'da_dung', 'len_lich', 'da_dang'));
alter table public.video_aff drop constraint if exists video_aff_kenh_check;
alter table public.video_aff add constraint video_aff_kenh_check check (kenh in ('TikTok', 'Facebook', 'Instagram', 'Shopee Video'));
alter table public.video_aff drop constraint if exists video_aff_hoa_hong_check;
alter table public.video_aff add constraint video_aff_hoa_hong_check check (hoa_hong is null or hoa_hong >= 0);

create index if not exists video_aff_trang_thai_idx on public.video_aff (trang_thai, sua_luc desc);

alter table public.video_aff enable row level security;

drop policy if exists "chu_all" on public.video_aff;
create policy "chu_all" on public.video_aff for all to authenticated
  using (public.la_chu_app()) with check (public.la_chu_app());

-- Supabase mới không tự cấp quyền: cấp cho người dùng đăng nhập VÀ cho Edge Function (service_role)
grant select, insert, update, delete on public.video_aff to authenticated;
grant usage on schema public to service_role;
grant select, insert, update, delete on public.video_aff to service_role;

-- Đồng bộ tức thì giữa các thiết bị
do $$ begin
  begin alter publication supabase_realtime add table public.video_aff; exception when duplicate_object then null; end;
end $$;
