"""Rà giao diện ĐIỆN THOẠI (390x844) bằng Supabase GIẢ: chụp từng màn + đo tràn ngang, ô bấm nhỏ, input <16px, chồng lấn.
Chạy: py -3.12 tools/ra_giao_dien_dien_thoai.py <thu_muc_anh>   (KHÔNG dùng -I)"""
import os, sys, json
OUTDIR = sys.argv[1]
TMP = os.path.join(os.environ.get('TEMP', '.'), 'harry-ra-tmp'); os.makedirs(TMP, exist_ok=True)
os.makedirs(OUTDIR, exist_ok=True)
_src = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'thu_ban_tin_giao_dien_gia.py'), encoding='utf-8').read().split('ok_all = True')[0]
_argv = sys.argv; sys.argv = ['x', TMP]
exec(_src)
sys.argv = _argv
from playwright.sync_api import sync_playwright
import datetime as dt

def at(h, m=0, d=0): return (now.replace(hour=h, minute=m, second=0, microsecond=0) + dt.timedelta(days=d)).isoformat()
def ev(i, t, h, d=0, dur=1, cn=False): return dict(id='e%d' % i, tieu_de=t, ghi_chu=None, bat_dau=at(h, 0, d), ket_thuc=at(h + dur, 0, d), ca_ngay=cn, loai='cv', xoa_luc=None, lap='none', lap_den=None, lap_ngoai=[])
SK = [ev(1, 'Họp khách hàng quan trọng về hợp đồng quý bốn', 9), ev(2, 'Quay video', 9), ev(3, 'Ăn trưa', 12, dur=1), ev(4, 'Sinh nhật mẹ', 0, cn=True),
      ev(5, 'Họp nhóm', 15, 1), ev(6, 'Giao hàng', 10, 2), ev(7, 'Khám răng', 8, -1), ev(8, 'Việc A', 16), ev(9, 'Việc B', 16), ev(10, 'Việc C', 16)]
YT2 = [dict(id='y%d' % i, tieu_de=t, ghi_chu='Ghi chú dài dài dài dài dài dài dài dài dài dài dài dài dài dài', trang_thai=s, uu_tien=u, nhan=n, han=None, thu_tu=i, tao_luc=ago(20), sua_luc=ago(20), xoa_luc=None, nguon=None, link=None)
       for i, (t, s, u, n) in enumerate([('Làm kênh review đồ bếp rất dài tiêu đề siêu dài', 'chua_lam', 'cao', ['video', 'bep', 'khongcokhoangtrangdailamdaidaidaidaidaidai']),
                                         ('Mua micro', 'dang_lam', 'vua', []), ('Học CapCut', 'xong', 'thap', ['hoc'])], 1)]
RAC = [dict(id='r1', tieu_de='Ý tưởng đã xoá có tiêu đề rất rất dài để thử cắt chữ ở thùng rác', ghi_chu=None, trang_thai='chua_lam', uu_tien='vua', nhan=[], han=None, thu_tu=9, tao_luc=ago(5), sua_luc=ago(5), xoa_luc=ago(1), nguon=None, link=None)]

def vd(i, ten, tt, kenh, dang=None, hh=None, xoa=None, sua=1):
    return dict(id='v%d' % i, ten_sp=ten, link_sp='https://shopee.vn/product/%d' % i, trang_thai=tt, kenh=kenh, dang_luc=dang, hoa_hong=hh, ghi_chu='Ghi chú video dài dài dài dài dài dài dài dài', nhac_phut=15 if dang else None, tao_luc=ago(sua), sua_luc=ago(sua), xoa_luc=xoa)
VID = [vd(1, 'Kem chống nắng Anessa tên sản phẩm dài dài dài dài dài dài', 'len_lich', 'TikTok', dang=at(19, 30, 1)),
       vd(2, 'Son kem lì', 'da_dung', 'Facebook'), vd(3, 'Băng vệ sinh quần', 'da_dang', 'TikTok', dang=at(9), hh=1250000), vd(4, 'Serum', 'y_tuong', 'Instagram'),
       vd(5, 'Máy đánh trứng', 'da_dang', 'Shopee Video', dang=at(10, 0, -1), hh=2400000), vd(6, 'Nồi chiên', 'da_quay', 'Facebook', dang=at(8)),
       vd(7, 'Video đã xoá tên rất rất dài để thử cắt chữ ở thùng rác', 'da_dang', 'TikTok', hh=50000, xoa=ago(1))]

AUDIT = r"""() => {
 const W = innerWidth, H = innerHeight, out = {sw: document.documentElement.scrollWidth, over: [], small: [], font: [], clipped: [], overlap: []};
 const vis = (e) => { const r = e.getBoundingClientRect(); const cs = getComputedStyle(e); return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none' && !e.closest('[hidden]'); };
 const nm = (e) => e.tagName.toLowerCase() + (e.id ? '#' + e.id : '') + (e.className && typeof e.className == 'string' ? '.' + e.className.trim().split(/\s+/).join('.') : '') + '[' + (e.textContent || '').trim().slice(0, 18) + ']';
 const ov = document.querySelector('.overlay.on');
 const root = ov || document.body;
 document.querySelectorAll('body *').forEach((e) => {
   if (!vis(e)) return; const r = e.getBoundingClientRect();
   if (r.right > W + 1 && !e.closest('.board5')) out.over.push(nm(e) + ' right=' + Math.round(r.right));
 });
 root.querySelectorAll('button,a,select,input,textarea').forEach((e) => {
   if (!vis(e)) return; if (e.type == 'hidden') return;
   const r = e.getBoundingClientRect(); if (r.bottom < 0 || r.top > H) return;
   if (e.type == 'checkbox' || e.type == 'radio') { if (e.closest('label')) return; }
   if (r.height < 38 || (r.width < 38 && e.tagName != 'INPUT')) out.small.push(nm(e) + ' ' + Math.round(r.width) + 'x' + Math.round(r.height));
   if (/INPUT|SELECT|TEXTAREA/.test(e.tagName) && parseFloat(getComputedStyle(e).fontSize) < 16) out.font.push(nm(e) + ' ' + getComputedStyle(e).fontSize);
 });
 const d = document.querySelector('#dlg'); if (d && ov) { const r = d.getBoundingClientRect(); out.dlg = {top: Math.round(r.top), bottom: Math.round(r.bottom), h: Math.round(r.height), scroll: d.scrollHeight > d.clientHeight}; }
 const du = document.getElementById('duoi'); if (du && vis(du)) { const r = du.getBoundingClientRect(); out.duoi = {top: Math.round(r.top), bottom: Math.round(r.bottom), H};
   if (!ov) document.querySelectorAll('.fab,.fab-tl').forEach((f) => { if (!vis(f)) return; const q = f.getBoundingClientRect(); if (q.bottom > r.top) out.overlap.push(nm(f) + ' bottom=' + Math.round(q.bottom) + ' > duoi.top=' + Math.round(r.top)); });
   const fa = document.getElementById('fab'), ft = document.getElementById('fabTl'); if (!ov && fa && ft && vis(fa) && vis(ft)) { const a = fa.getBoundingClientRect(), b = ft.getBoundingClientRect(); if (!(a.bottom <= b.top || b.bottom <= a.top)) out.overlap.push('fab chong fabTl'); }
   if (r.bottom > H + 1) out.overlap.push('thanh menu duoi bi day ra ngoai man: bottom=' + Math.round(r.bottom) + ' H=' + H);
 }
 const t = document.getElementById('tieude'); if (t && vis(t) && t.scrollWidth > t.clientWidth + 1) out.clipped.push('tieude');
 return out;
}"""

def audit(pg, ten):
    r = pg.evaluate(AUDIT); bad = []
    if r['sw'] > 391: bad.append('cuộn ngang scrollWidth=%d' % r['sw'])
    bad += ['tràn phải ' + x for x in r['over'][:6]]
    bad += ['ô nhỏ ' + x for x in r['small'][:14]]
    bad += ['input<16px ' + x for x in r['font'][:8]]
    bad += ['chữ cắt ' + x for x in r['clipped']]
    bad += ['chồng ' + x for x in r['overlap']]
    d = r.get('dlg')
    if d and (d['top'] < 0 or d['bottom'] > 844): bad.append('hộp thoại tràn màn %s' % d)
    say(('%-26s' % ten) + (' OK' if not bad else ' CÓ %d VẤN ĐỀ' % len(bad)))
    for x in bad: say('     - ' + x)
    return bad

def run():
    with sync_playwright() as p:
        b = p.chromium.launch(channel="chrome")
        ctx = b.new_context(viewport=dict(width=390, height=844), device_scale_factor=2, is_mobile=True, has_touch=True)
        pg = ctx.new_page(); errs = []
        pg.on("pageerror", lambda e: errs.append(str(e)))
        pg.on("dialog", lambda d: d.accept())
        fk = dung_fake(BT)
        pg.route("**/@supabase/supabase-js@2", lambda r: r.fulfill(body=fk, content_type="application/javascript"))
        pg.goto("file:///" + ROOT.replace("\\", "/") + "/index.html"); pg.evaluate("localStorage.clear()"); pg.reload()
        pg.wait_for_selector("#app:not([hidden])")
        pg.evaluate("(d)=>{window.__DB.su_kien=d.sk;window.__DB.y_tuong=d.yt.concat(d.rac);localStorage.setItem('__fdb',JSON.stringify(window.__DB));}", dict(sk=SK, yt=YT2, rac=RAC))
        pg.reload(); pg.wait_for_selector("#app:not([hidden])"); pg.wait_for_timeout(500)
        S = lambda n: pg.screenshot(path=os.path.join(OUTDIR, n + '.png'))
        def A(ten, f): audit(pg, ten); S(f)
        nav = lambda p_: (pg.click("#duoi a[data-p=%s]" % p_), pg.wait_for_timeout(300))
        for k in ('day', 'week', 'month'):
            pg.select_option('#chonKieu', k); pg.wait_for_timeout(400); A('lich-' + k, '01-lich-' + k)
        pg.select_option('#chonKieu', 'day'); pg.wait_for_timeout(200)
        pg.click('#fab'); pg.wait_for_timeout(300); A('form-su-kien', '02-form-su-kien')
        pg.evaluate("document.querySelector('#dlg').scrollTop=9999"); pg.wait_for_timeout(100); S('02b-form-su-kien-cuoi')
        pg.click('#bHuy'); pg.wait_for_timeout(200)
        pg.click('.ev >> nth=0'); pg.wait_for_timeout(300); A('form-sua-su-kien', '03-form-sua-su-kien'); pg.evaluate("document.querySelector('.overlay.on')&&document.getElementById('bHuy').click()"); pg.wait_for_timeout(200)
        nav('y'); pg.wait_for_selector('.card'); A('y-tuong-bang', '04-y-tuong-bang')
        pg.click('#bDs'); pg.wait_for_timeout(300); A('y-tuong-ds', '05-y-tuong-ds')
        pg.click('#fab'); pg.wait_for_timeout(300); A('form-y-tuong', '06-form-y-tuong'); pg.evaluate("document.getElementById('yHuy').click()"); pg.wait_for_timeout(200)
        nav('tin'); pg.wait_for_selector('#btView .bt-item'); A('ban-tin', '07-ban-tin')
        pg.evaluate("document.querySelector('main').scrollTo(0,99999)"); pg.wait_for_timeout(200); S('07b-ban-tin-cuoi')
        pg.evaluate("document.querySelector('main').scrollTo(0,0)")
        pg.evaluate("(v)=>{window.__DB.video_aff=v;localStorage.setItem('__fdb',JSON.stringify(window.__DB));}", VID)
        pg.evaluate("localStorage.setItem('v-kieu','ds')"); pg.reload(); pg.wait_for_selector("#app:not([hidden])"); pg.wait_for_timeout(500)
        nav('video'); pg.wait_for_selector('#vTong .sum'); A('video-ds-hoa-hong', '14-video-danh-sach')
        pg.click('#vTruoc'); pg.wait_for_timeout(200); A('video-hoa-hong-thang-truoc', '14b-video-hoa-hong-thang-truoc'); pg.click('#vSau'); pg.wait_for_timeout(200)
        pg.click('#vBang'); pg.wait_for_timeout(300); A('video-bang', '15-video-bang')
        pg.evaluate("document.querySelector('#vView .board5').scrollTo(9999,0)"); pg.wait_for_timeout(200); S('15b-video-bang-cuoi')
        pg.click('#vDs'); pg.wait_for_timeout(200)
        pg.click('#bVMoi'); pg.wait_for_timeout(300); A('form-video', '16-form-video')
        pg.evaluate("document.querySelector('#dlg').scrollTop=9999"); pg.wait_for_timeout(100); S('16b-form-video-cuoi')
        pg.select_option('#vTT', 'da_dang'); pg.wait_for_timeout(200); A('form-video-nhac-hoa-hong', '16c-form-video-nhac-hoa-hong')
        pg.click('#vHuy'); pg.wait_for_timeout(200)
        pg.click('#vView tr.dong >> nth=0'); pg.wait_for_timeout(300); A('form-sua-video', '17-form-sua-video'); pg.click('#vHuy'); pg.wait_for_timeout(200)
        nav('cai'); A('cai-dat', '08-cai-dat')
        pg.evaluate("document.querySelector('main').scrollTo(0,99999)"); pg.wait_for_timeout(200); A('cai-dat-cuoi', '08b-cai-dat-cuoi')
        pg.evaluate("document.querySelector('main').scrollTo(0,0)")
        pg.click('#btnRac'); pg.wait_for_timeout(400); A('thung-rac-co-video', '09-thung-rac')
        nav('lich'); pg.click('#fabTl'); pg.wait_for_timeout(300); A('tro-ly', '10-tro-ly')
        pg.evaluate("window.fetch=async()=>new Response(JSON.stringify({loai:'su_kien',tieu_de:'Họp khách',ngay:'%s',ca_ngay:false,gio_bat_dau:'15:00',gio_ket_thuc:'16:00',nhac_phut:15,ghi_chu:''}),{status:200})" % now.strftime('%Y-%m-%d'))
        pg.click('.tl-goi button >> nth=0'); pg.wait_for_timeout(500); A('tro-ly-xem-truoc', '11-tro-ly-xem-truoc')
        pg.evaluate("document.querySelector('#dlg').scrollTop=9999"); pg.wait_for_timeout(100); S('11b-tro-ly-xem-truoc-cuoi')
        pg.click('#tlHuy'); pg.wait_for_timeout(200)
        pg.evaluate("localStorage.setItem('__off','1')")
        pg.evaluate("window.dispatchEvent(new Event('offline'))"); pg.wait_for_timeout(300); A('mat-mang-lich', '12-mat-mang-lich')
        nav('y'); A('mat-mang-y', '13-mat-mang-y')
        nav('video'); pg.wait_for_timeout(300); A('mat-mang-video-hoa-hong', '18-mat-mang-video')
        errs = [x for x in errs if 'ServiceWorker' not in x]; say('Lỗi JS: %s' % errs)
        ctx.close(); b.close()
run()
