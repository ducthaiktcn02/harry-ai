"""Thử 3.3 (khối Hoa hồng: tổng theo tháng + theo kênh, đổi tháng, ranh giới tháng theo giờ VN, bỏ video chưa đăng/đã xoá, mất mạng chỉ đọc, điện thoại)
bằng Supabase GIẢ nhớ trong bộ nhớ (dùng lại bản giả của thu_video_gia.py). Không gọi mạng thật.
Chạy: py -3.12 tools/thu_hoa_hong_gia.py [thu_muc_ra]   (mặc định docs/bang-chung/3.3; KHÔNG dùng -I)"""
import os, sys, json, calendar, datetime as dt, tempfile
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
OUT = sys.argv[1] if len(sys.argv) > 1 else os.path.join(ROOT, 'docs', 'bang-chung', '3.3')
os.makedirs(OUT, exist_ok=True)
_src = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'thu_video_gia.py'), encoding='utf-8').read().split('def mo(browser')[0]
_argv = sys.argv; sys.argv = ['x', tempfile.mkdtemp()]
exec(_src)   # nạp FAKE, check(), vv(), tbl()... của bộ 3.1 (log của nó đi vào thư mục tạm)
sys.argv = _argv
OUT = _argv[1] if len(_argv) > 1 else os.path.join(ROOT, 'docs', 'bang-chung', '3.3'); os.makedirs(OUT, exist_ok=True)
LOG = open(os.path.join(OUT, 'thu-hoa-hong.txt'), 'w', encoding='utf-8')
def say(*a):
    t = ' '.join(str(x) for x in a); print(t); LOG.write(t + '\n'); LOG.flush()
def shot(pg, name): pg.screenshot(path=os.path.join(OUT, name))

VN = dt.timezone(dt.timedelta(hours=7))
hn = dt.datetime.now(VN); Y, M = hn.year, hn.month
def cong(y, m, n): k = y * 12 + (m - 1) + n; return k // 12, k % 12 + 1
def vn(y, m, d, h=12, mi=0): return dt.datetime(y, m, d, h, mi, tzinfo=VN).astimezone(dt.timezone.utc).isoformat().replace('+00:00', 'Z')
YP, MP = cong(Y, M, -1); YN, MN = cong(Y, M, 1)
cuoiM = calendar.monthrange(Y, M)[1]; cuoiP = calendar.monthrange(YP, MP)[1]
def hh_(i, ten, kenh_, tt='da_dang', dang=None, hh=None, sua=None, xoa=None):
    return dict(id=i, ten_sp=ten, link_sp=None, trang_thai=tt, kenh=kenh_, dang_luc=dang, hoa_hong=hh, ghi_chu=None, tao_luc=sua or vn(Y, M, 1), sua_luc=sua or vn(Y, M, 1), xoa_luc=xoa)
NEW = [
    hh_('h1', 'A giữa tháng', 'TikTok', dang=vn(Y, M, 15, 10), hh=1000000),
    hh_('h2', 'B sát đầu tháng 00:30', 'Facebook', dang=vn(Y, M, 1, 0, 30), hh=250000),
    hh_('h3', 'C không ngày đăng (theo ngày sửa)', 'TikTok', dang=None, hh=100000, sua=vn(Y, M, 5, 9)),
    hh_('h4', 'D cuối tháng trước 23:30', 'TikTok', dang=vn(YP, MP, cuoiP, 23, 30), hh=500000),
    hh_('h5', 'E tháng trước', 'Instagram', dang=vn(YP, MP, 10, 9), hh=70000),
    hh_('h6', 'F chưa đăng nhưng có hoa hồng', 'TikTok', tt='len_lich', dang=vn(Y, M, 20, 9), hh=999999, sua=vn(Y, M, 2)),
    hh_('h7', 'G đã xoá', 'TikTok', dang=vn(Y, M, 12, 9), hh=888888, xoa=vn(Y, M, 13)),
    hh_('h8', 'H cuối tháng 23:59', 'Shopee Video', dang=vn(Y, M, cuoiM, 23, 59), hh=400000),
    hh_('h9', 'I đầu tháng sau 00:00', 'TikTok', dang=vn(YN, MN, 1, 0, 0), hh=300000),
    hh_('h10', 'J đăng chưa có hoa hồng', 'Facebook', dang=vn(Y, M, 8, 9), hh=None),
    hh_('h11', 'K hoa hồng 0', 'Facebook', dang=vn(Y, M, 9, 9), hh=0),
]
assert json.dumps(VD) in FAKE
FAKE = FAKE.replace(json.dumps(VD), json.dumps(NEW))
def dong(n): return '{:,}'.format(n).replace(',', '.') + ' đ'
TONG_M = 1000000 + 250000 + 100000 + 400000
TONG_P = 500000 + 70000
def thang_txt(y, m): return 'Tháng %d/%d' % (m, y)

def mo(browser, **kw):
    ctx = browser.new_context(**kw); pg = ctx.new_page(); errs = []
    pg.on("pageerror", lambda e: errs.append(str(e))); pg.on("dialog", lambda d: d.accept())
    pg.route("**/@supabase/supabase-js@2", lambda r: r.fulfill(body=FAKE, content_type="application/javascript"))
    pg.goto("file:///" + ROOT.replace("\\", "/") + "/index.html")
    pg.evaluate("localStorage.clear(); localStorage.setItem('v-kieu','ds')"); pg.reload()
    pg.wait_for_selector("#app:not([hidden])"); pg.wait_for_timeout(400)
    return ctx, pg, errs
def tt_(pg): return pg.inner_text('#vTongTien')
def kenh(pg, k):
    l = pg.locator('#vTong .s1[data-kenh="%s"] b' % k); return l.inner_text() if l.count() else None
def ds_kenh(pg): return pg.evaluate("[...document.querySelectorAll('#vTong .s1[data-kenh]')].map(e=>e.dataset.kenh)")
def loi_js(errs): return [x for x in errs if 'ServiceWorker' not in x]

with sync_playwright() as p:
    b = p.chromium.launch(channel="chrome")
    say("Tháng hiện tại (giờ VN): %d/%d; tháng trước %d/%d; tháng sau %d/%d" % (M, Y, MP, YP, MN, YN))
    ctx, pg, errs = mo(b, viewport=dict(width=1200, height=800))
    pg.click(".nav a[data-p=video]"); pg.wait_for_timeout(300)

    say("1) Tháng hiện tại")
    check("Khối hoa hồng hiện, mặc định đúng tháng hiện tại (%s)" % thang_txt(Y, M), pg.inner_text('#vThang') == thang_txt(Y, M))
    check("Tổng tháng = %s (chỉ video Đã đăng có hoa hồng; bỏ chưa đăng/đã xoá/không hoa hồng/0)" % dong(TONG_M), tt_(pg) == dong(TONG_M))
    check("Định dạng tiền Việt có dấu chấm ngăn nghìn (1.750.000 đ)", tt_(pg) == '1.750.000 đ')
    check("Chia theo kênh: TikTok %s, Facebook %s, Shopee Video %s" % (dong(1100000), dong(250000), dong(400000)), kenh(pg, 'TikTok') == dong(1100000) and kenh(pg, 'Facebook') == dong(250000) and kenh(pg, 'Shopee Video') == dong(400000))
    check("Kênh không có tiền (Instagram) không hiện", kenh(pg, 'Instagram') is None and ds_kenh(pg) == ['TikTok', 'Facebook', 'Shopee Video'])
    check("Video không ngày đăng tính theo ngày sửa (C: 100.000 nằm trong TikTok = 1.000.000 + 100.000)", kenh(pg, 'TikTok') == dong(1100000))
    check("Ranh giới đầu tháng giờ VN: video đăng 00:30 ngày 1 (còn là cuối tháng trước theo UTC) vẫn tính vào tháng này", kenh(pg, 'Facebook') == dong(250000))
    check("Ranh giới cuối tháng: 23:59 ngày cuối vẫn trong tháng này, 00:00 tháng sau KHÔNG vào tháng này", kenh(pg, 'Shopee Video') == dong(400000) and tt_(pg) == dong(TONG_M))
    shot(pg, "01-hoa-hong-thang-hien-tai-may-tinh.png")

    say("2) Đổi tháng")
    pg.click('#vTruoc'); pg.wait_for_timeout(150)
    check("Bấm ‹: sang tháng trước %s, tổng %s" % (thang_txt(YP, MP), dong(TONG_P)), pg.inner_text('#vThang') == thang_txt(YP, MP) and tt_(pg) == dong(TONG_P))
    check("Tháng trước: TikTok %s (D đăng 23:30 ngày cuối), Instagram %s; không có Facebook/Shopee" % (dong(500000), dong(70000)), kenh(pg, 'TikTok') == dong(500000) and kenh(pg, 'Instagram') == dong(70000) and ds_kenh(pg) == ['TikTok', 'Instagram'])
    shot(pg, "02-hoa-hong-thang-truoc.png")
    pg.click('#vSau'); pg.click('#vSau'); pg.wait_for_timeout(150)
    check("Bấm › hai lần: tháng sau %s, tổng %s (video I đăng 00:00 ngày 1)" % (thang_txt(YN, MN), dong(300000)), pg.inner_text('#vThang') == thang_txt(YN, MN) and tt_(pg) == dong(300000) and kenh(pg, 'TikTok') == dong(300000))
    pg.click('#vTruoc'); pg.wait_for_timeout(100)
    check("Quay lại tháng này: đúng như lúc đầu", pg.inner_text('#vThang') == thang_txt(Y, M) and tt_(pg) == dong(TONG_M))
    for _ in range(14): pg.click('#vTruoc')
    check("Tháng trống (xa trong quá khứ, qua năm): tổng 0 đ, không có kênh", tt_(pg) == '0 đ' and ds_kenh(pg) == [] and ('/%d' % (Y - 1) in pg.inner_text('#vThang') or '/%d' % (Y - 2) in pg.inner_text('#vThang')))
    for _ in range(14): pg.click('#vSau')
    check("Quay về tháng hiện tại sau khi bấm qua lại", pg.inner_text('#vThang') == thang_txt(Y, M))

    say("3) Hiện ở cả bảng 5 cột, lọc không đổi tổng, cập nhật khi sửa")
    pg.select_option("#vfKenh", "Facebook"); pg.wait_for_timeout(150)
    check("Lọc kênh chỉ đổi danh sách, KHÔNG đổi tổng hoa hồng tháng", tt_(pg) == dong(TONG_M) and pg.inner_text('#vThang') == thang_txt(Y, M))
    pg.select_option("#vfKenh", "")
    pg.click("#vBang"); pg.wait_for_timeout(200)
    check("Khối hoa hồng hiện cả ở dạng bảng", pg.locator("#vTong .sum").count() == 1 and tt_(pg) == dong(TONG_M))
    shot(pg, "03-hoa-hong-bang.png")
    pg.click("#vDs"); pg.wait_for_timeout(150)
    pg.locator("tr.dong:has-text('F chưa đăng')").click(); pg.wait_for_timeout(200)
    pg.select_option("#vTT", "da_dang"); pg.fill("#vHH", "999999"); pg.click("#vLuu"); pg.wait_for_timeout(500)
    check("Chuyển video F sang Đã đăng (đăng trong tháng này): tổng tăng 999.999 đ => %s" % dong(TONG_M + 999999), tt_(pg) == dong(TONG_M + 999999) and kenh(pg, 'TikTok') == dong(1100000 + 999999))
    pg.locator("tr.dong:has-text('F chưa đăng')").click(); pg.wait_for_timeout(200)
    pg.click("#vXoa"); pg.wait_for_timeout(500)
    check("Xoá video F (vào thùng rác): tổng trở lại %s" % dong(TONG_M), tt_(pg) == dong(TONG_M))
    pg.evaluate("window.__DB.video_aff.find(r=>r.id=='h10').hoa_hong=77000; window.__RT.video_aff({})"); pg.wait_for_timeout(500)
    check("Đồng bộ từ máy khác (realtime): nhập hoa hồng cho J => Facebook %s" % dong(250000 + 77000), kenh(pg, 'Facebook') == dong(250000 + 77000) and tt_(pg) == dong(TONG_M + 77000))
    check('Không có lỗi JS: %s' % loi_js(errs), not loi_js(errs))

    say("4) Mất mạng: xem được tổng đã lưu, chỉ đọc")
    check("Đã lưu bản video vào máy (mm-video)", pg.evaluate("!!localStorage.getItem('mm-video')"))
    tong_truoc = tt_(pg); khoi_truoc = pg.evaluate("document.querySelector('#vTong').innerText")
    pg.evaluate("taiVideo()"); pg.wait_for_timeout(300)
    pg.evaluate("localStorage.setItem('__off','1')"); pg.reload()
    pg.wait_for_selector("#app:not([hidden])", timeout=8000); pg.wait_for_timeout(600)
    check("Thanh 'mất mạng' hiện", bao_hien(pg) and 'mất mạng' in pg.inner_text('#bao-mm'))
    pg.click(".nav a[data-p=video]"); pg.wait_for_timeout(300)
    check("Mất mạng: vẫn thấy tổng hoa hồng tháng %s (từ bản lưu trong máy), đúng tháng hiện tại" % tong_truoc, tt_(pg) == tong_truoc and pg.inner_text('#vThang') == thang_txt(Y, M))
    check("Mất mạng: toàn bộ khối (tổng + các kênh) giống lúc có mạng", pg.evaluate("document.querySelector('#vTong').innerText") == khoi_truoc)
    pg.click('#vTruoc'); pg.wait_for_timeout(150)
    check("Mất mạng: vẫn đổi tháng xem được (tháng trước %s)" % dong(TONG_P), tt_(pg) == dong(TONG_P))
    pg.click('#vSau'); pg.wait_for_timeout(100)
    shot(pg, "04-hoa-hong-mat-mang.png")
    hang(pg, 'A giữa tháng').click(); pg.wait_for_timeout(200); pg.fill("#vHH", "5"); pg.click("#vLuu"); pg.wait_for_timeout(500)
    check("Mất mạng: sửa hoa hồng không được (chỉ đọc) - dữ liệu thật và tổng không đổi", vv(pg, 'h1')['hoa_hong'] == 1000000 and tt_(pg) == tong_truoc and 'mất mạng' in pg.inner_text('#toast'))
    pg.click("#vHuy")
    pg.evaluate("localStorage.removeItem('__off')"); pg.evaluate("window.dispatchEvent(new Event('online'))"); pg.wait_for_timeout(700)
    check("Có mạng lại: thanh ẩn, tổng tải lại từ máy chủ giả (dữ liệu giả được nạp lại sau khi tải trang => %s)" % dong(TONG_M), not bao_hien(pg) and tt_(pg) == dong(TONG_M))
    ctx.close()

    say("5) Chưa chạy SQL: không có khối hoa hồng, không vỡ")
    ctx, pg, errs = mo(b, viewport=dict(width=1200, height=800))
    pg.evaluate("localStorage.clear(); localStorage.setItem('__novid','1')"); pg.reload()
    pg.wait_for_selector("#app:not([hidden])"); pg.wait_for_timeout(500)
    pg.click(".nav a[data-p=video]"); pg.wait_for_timeout(300)
    check("Trang Video báo cần SQL, khối hoa hồng trống, không lỗi JS", pg.locator("#vView .bt-warn").count() == 1 and pg.locator("#vTong .sum").count() == 0 and not loi_js(errs))
    ctx.close()

    say("6) Điện thoại 390 và 320")
    for W in (390, 320):
        ctx, pg, errs = mo(b, viewport=dict(width=W, height=800), has_touch=True, is_mobile=True, device_scale_factor=2)
        pg.tap("#duoi a[data-p=video]"); pg.wait_for_timeout(400)
        r = pg.evaluate("""()=>{const q=document.querySelector('#vTong').getBoundingClientRect();const bs=[...document.querySelectorAll('#vTruoc,#vSau')].map(e=>{const r=e.getBoundingClientRect();return [r.width,r.height]});
          return {sw:document.documentElement.scrollWidth,l:q.left,r:q.right,bs,kids:[...document.querySelectorAll('#vTong .s1')].map(e=>{const r=e.getBoundingClientRect();return [r.left,r.right]})}}""")
        check("[%d] Không cuộn ngang, khối hoa hồng nằm trong màn" % W, r['sw'] <= W and r['l'] >= 0 and r['r'] <= W + 1 and all(a >= 0 and c <= W + 1 for a, c in r['kids']))
        check("[%d] Nút ‹ › đủ lớn để chạm (>=38px)" % W, all(w >= 38 and h >= 38 for w, h in r['bs']))
        pg.tap('#vTruoc'); pg.wait_for_timeout(150)
        check("[%d] Chạm ‹ đổi tháng được" % W, pg.inner_text('#vThang') == thang_txt(YP, MP))
        pg.tap('#vSau'); pg.wait_for_timeout(150)
        shot(pg, "05-hoa-hong-dien-thoai-%d.png" % W)
        check('[%d] Không có lỗi JS: %s' % (W, loi_js(errs)), not loi_js(errs))
        ctx.close()
    say("7) Múi giờ của máy KHÁC Việt Nam vẫn ra cùng kết quả (tính theo Asia/Ho_Chi_Minh)")
    for tz in ('America/Los_Angeles', 'UTC', 'Pacific/Auckland'):
        ctx, pg, errs = mo(b, viewport=dict(width=1200, height=800), timezone_id=tz)
        pg.click(".nav a[data-p=video]"); pg.wait_for_timeout(300)
        check("[máy ở %s] tháng + tổng + kênh giống hệt (ranh giới 00:30 ngày 1 / 23:59 cuối tháng đúng giờ VN)" % tz, pg.inner_text('#vThang') == thang_txt(Y, M) and tt_(pg) == dong(TONG_M) and kenh(pg, 'Facebook') == dong(250000) and kenh(pg, 'Shopee Video') == dong(400000))
        ctx.close()
    b.close()
say("KẾT QUẢ: %d/%d ĐẠT" % (dat, tong))
say("TẤT CẢ ĐẠT" if ok_all else "CÓ LỖI")
sys.exit(0 if ok_all else 1)
