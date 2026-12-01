"""Chạy bộ kiểm nhắc VIDEO của nhac-viec (hàm thật, Supabase/Telegram giả) qua Deno. Log: <thu_muc_ra>/test-nhac-video-gia.txt (mặc định docs/bang-chung/3.2)
Chạy: py -3.12 tools/thu_nhac_video_gia.py [thu_muc_ra]"""
import glob, json, os, shutil, subprocess, sys
from pathlib import Path
sys.stdout.reconfigure(encoding='utf-8')
goc = Path(__file__).resolve().parent.parent
deno = shutil.which('deno')
if not deno:
    c = glob.glob(os.path.expandvars(r'%LOCALAPPDATA%\Microsoft\WinGet\Packages\DenoLand.Deno*\deno.exe'))
    deno = c[0] if c else None
if not deno:
    sys.exit('Chưa có deno. Cài: winget install DenoLand.Deno')
out = Path(sys.argv[1]) if len(sys.argv) > 1 else goc / 'docs' / 'bang-chung' / '3.2'
out.mkdir(parents=True, exist_ok=True)
p = subprocess.run([deno, 'run', '--allow-read', '--allow-env', '--allow-net', '--no-lock', '--import-map', str(goc / 'tools' / 'mau_nhac' / 'import_map.json'), str(goc / 'tools' / 'thu_nhac_video_gia.ts')], capture_output=True, text=True, encoding='utf-8')
if p.returncode != 0:
    print(p.stdout, p.stderr); sys.exit('Deno báo lỗi khi chạy test')
kq = json.loads(p.stdout.strip().splitlines()[-1])
dong = [f'[{"ĐẠT" if k["dat"] else "TRƯỢT"}] {k["ten"]}' + ('' if k['dat'] or not k['chi_tiet'] else f'\n        -> {k["chi_tiet"]}') for k in kq]
text = '\n'.join(dong) + f'\n\n{sum(k["dat"] for k in kq)}/{len(kq)} ĐẠT\n'
(out / 'test-nhac-video-gia.txt').write_text(text, encoding='utf-8')
print(text)
sys.exit(0 if all(k['dat'] for k in kq) else 1)
