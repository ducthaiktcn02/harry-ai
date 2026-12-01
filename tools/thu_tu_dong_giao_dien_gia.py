"""Thử giao diện 4.3 (công tắc tự động + nhật ký xung đột) của hộp "📆 Google Calendar" bằng Supabase GIẢ + function gcal-dong-bo GIẢ trong bộ nhớ. Không gọi mạng thật.
Chạy: py -3.12 tools/thu_gcal_giao_dien_gia.py [thu_muc_ra]   (mặc định docs/bang-chung/4.3; KHÔNG dùng -I)"""
import os, sys, json, datetime as dt
from playwright.sync_api import sync_playwright
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
OUT = sys.argv[1] if len(sys.argv) > 1 else os.path.join(ROOT, 'docs', 'bang-chung', '4.3')
os.makedirs(OUT, exist_ok=True)
LOG = open(os.path.join(OUT, 'thu-giao-dien-gcal-4.3.txt'), 'w', encoding='utf-8')
def say(*a):
    t = ' '.join(str(x) for x in a); print(t); LOG.write(t + '\n'); LOG.flush()

now = dt.datetime.now().astimezone()
def iso(d): return d.isoformat()
CATS = [dict(id='cv', ten='Công việc', mau='#1a73e8', thu_tu=1)]
RT = '1//0g-REFRESH-TOKEN-GIA-' + 'r' * 30

FAKE = """
window.__DB={su_kien:[],y_tuong:[],video_aff:[],ban_tin:[],push_dang_ky:[]};
window.__GC=%s; window.__GCERR=false; window.__RT={}; window.__goi=[]; window.__fnMode='ok'; window.__oauth=null; window.__conLai=0; window.__quyenGhi=true; let __n=100;
// bản lưu phiên Supabase trong localStorage (có khoá Google) để thử việc xoá khỏi trình duyệt
localStorage.setItem('sb-gia-auth-token', JSON.stringify({access_token:'TOKEN-GIA',provider_token:'GG-ACCESS',provider_refresh_token:'%s',user:{id:'u1'}}));
window.__AUTHCB=null;
window.supabase={createClient:()=>{
 const q=(t)=>{const o={f:[],op:'select',pl:null,ord:null,desc:false,one:false,
  select:()=>o,order:(c,op)=>{o.ord=c;o.desc=!!(op&&op.ascending===false);return o},limit:()=>o,
  is:(c,v)=>{o.f.push(r=>r[c]==v);return o}, not:(c,_,v)=>{o.f.push(r=>r[c]!=v);return o},
  eq:(c,v)=>{o.f.push(r=>r[c]===v);return o}, lt:(c,v)=>{o.f.push(r=>r[c]!=null&&r[c]<v);return o},
  maybeSingle:()=>{o.one=true;return o},
  insert:(p)=>{o.op='insert';o.pl=p;return o}, update:(p)=>{o.op='update';o.pl=p;return o}, delete:()=>{o.op='delete';return o},
  then:(res)=>{ if(t=='app_owner') return res({data:[{user_id:'u1'}],error:null});
   if(t=='loai_viec') return res({data:%s,error:null});
   if(t=='gcal_nhat_ky') return res({data:window.__NK||[],error:null});
   if(t=='gcal_trang_thai'){ if(window.__GCERR) return res({data:null,error:{message:'relation "gcal_trang_thai" does not exist'}}); return res({data:window.__GC,error:null}); }
   const D=window.__DB[t]; if(!D) return res({data:[],error:null}); const m=D.filter(r=>o.f.every(f=>f(r)));
   if(o.op!='select') return res({data:null,error:null});
   let out=JSON.parse(JSON.stringify(m)); if(o.ord){out.sort((a,b)=>(a[o.ord]>b[o.ord])-(a[o.ord]<b[o.ord]));if(o.desc)out.reverse();}
   return res({data:out,error:null}); }};return o};
 const ch={on:(_,f,cb)=>{window.__RT[f.table]=cb;return ch},subscribe:()=>ch};
 return {from:q,channel:()=>ch,auth:{getSession:async()=>({data:{session:{user:{id:'u1',email:'thu@gia'},access_token:'TOKEN-GIA'}}}),
   onAuthStateChange:(cb)=>{window.__AUTHCB=cb;return {data:{subscription:{}}}},signOut:async()=>{},
   signInWithOAuth:(a)=>{window.__oauth=a;return Promise.resolve()}}}}};
// function gcal-dong-bo giả
const __real=window.fetch.bind(window);
window.fetch=async(u,i)=>{
 if(String(u).includes('/functions/v1/gcal-dong-bo')){
  const body=JSON.parse(i.body); window.__goi.push({auth:(i.headers||{}).Authorization,body});
  await new Promise(r=>setTimeout(r,200));
  const js=(o,s)=>new Response(JSON.stringify(o),{status:s||200});
  if(window.__fnMode==='404') return js({},404);
  if(window.__fnMode==='403') return js({loi:'Chỉ chủ app được dùng'},403);
  if(body.hanh_dong==='luu_khoa'){
    if(window.__fnMode==='tu-choi') return js({ok:false,loi:'Google chưa cấp quyền xem lịch (bạn có thể đã bỏ chọn ô Calendar). Hãy bấm Kết nối lại và tick đủ quyền.',can_ket_noi_lai:true});
    window.__GC={id:1,da_ket_noi:true,email:body.email,lan_dong_bo_cuoi:null,so_su_kien_keo:null,loi_cuoi:null,can_ket_noi_lai:false,co_quyen_ghi:window.__quyenGhi!==false,so_da_day:0}; return js({ok:true,email:body.email});}
  if(body.hanh_dong==='day_di'){ if(window.__fnMode==='day-loi') return js({ok:false,loi:'x'},500); window.__GC={...window.__GC,lan_day_cuoi:new Date().toISOString(),so_da_day:(window.__GC.so_da_day||0)+1}; return js({ok:true,day:1,con_lai:window.__conLai>0&&window.__conLai--}); }
  if(body.hanh_dong==='keo_ve'){
    if(window.__fnMode==='loi-google'){ window.__GC={...window.__GC,loi_cuoi:'Google Calendar API chưa được bật trong dự án Google Cloud.'}; return js({ok:false,loi:'Google Calendar API chưa được bật trong dự án Google Cloud.',can_ket_noi_lai:false}); }
    if(window.__fnMode==='het-quyen'){ window.__GC={...window.__GC,da_ket_noi:false,can_ket_noi_lai:true,loi_cuoi:'Google đã thu hồi hoặc làm hết hạn quyền xem lịch.'}; return js({ok:false,loi:'Google đã thu hồi hoặc làm hết hạn quyền xem lịch.',can_ket_noi_lai:true}); }
    const d=new Date(); const s=new Date(d.getFullYear(),d.getMonth(),d.getDate(),15,0); const e=new Date(s.getTime()+3600000);
    if(!window.__DB.su_kien.some(x=>x.gcal_id==='g1')) window.__DB.su_kien.push({id:'n'+(++__n),tieu_de:'Họp từ Google',ghi_chu:null,bat_dau:s.toISOString(),ket_thuc:e.toISOString(),ca_ngay:false,loai:'cv',xoa_luc:null,lap:'none',lap_den:null,lap_ngoai:[],nhac_phut:null,gcal_id:'g1',gcal_sua_luc:d.toISOString()});
    window.__GC={...window.__GC,da_ket_noi:true,lan_dong_bo_cuoi:new Date().toISOString(),so_su_kien_keo:7,loi_cuoi:null,can_ket_noi_lai:false};
    return js({ok:true,tong:7,moi:1,cap_nhat:2,vao_thung_rac:0,bo_qua:4,khong_doc:0}); }
  if(body.hanh_dong==='dat_tu_dong'){ if(window.__fnMode==='tu-dong-loi') return js({ok:false,loi:'Không lưu được công tắc'}); window.__GC={...window.__GC,tu_dong:body.bat}; return js({ok:true,tu_dong:body.bat}); }
  if(body.hanh_dong==='ngat_ket_noi'){ window.__GC={...window.__GC,da_ket_noi:false,email:null,loi_cuoi:null,can_ket_noi_lai:false}; return js({ok:true}); }
 }
 return __real(u,i);
};
"""

def dung_fake(gc):
    return FAKE % (json.dumps(gc), RT, json.dumps(CATS))

ok_all = True
def check(ten, cond, ct=""):
    global ok_all
    ok_all &= bool(cond); say(('  ĐẠT  ' if cond else '  HỎNG '), ten + ('' if cond or not ct else '  -> ' + str(ct)))
def shot(pg, name): pg.screenshot(path=os.path.join(OUT, name))
def st(pg): return pg.get_attribute('#hopGc', 'data-st')
def vis(pg, sel): return pg.is_visible(sel)

def mo(browser, gc, nav='.nav a[data-p=cai]', **kw):
    ctx = browser.new_context(**kw); pg = ctx.new_page(); errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    dlg = []
    pg.on("dialog", lambda d: (dlg.append(d.message), d.accept()))
    fk = dung_fake(gc)
    pg.route("**/@supabase/supabase-js@2", lambda r: r.fulfill(body=fk, content_type="application/javascript"))
    pg.goto("file:///" + ROOT.replace("\\", "/") + "/index.html")
    pg.wait_for_selector("#app:not([hidden])")
    pg.click(nav); pg.wait_for_selector("#hopGc"); pg.wait_for_timeout(300)
    return ctx, pg, errs, dlg

DA_KN = dict(id=1, da_ket_noi=True, email='chu@gmail.com', lan_dong_bo_cuoi=iso(now - dt.timedelta(minutes=5)), so_su_kien_keo=12, loi_cuoi=None, can_ket_noi_lai=False, co_quyen_ghi=True, lan_day_cuoi=iso(now - dt.timedelta(minutes=2)), so_da_day=7, loi_day_cuoi=None)


def nk(i): return dict(id=i, luc=iso(now - dt.timedelta(minutes=i)), tieu_de='Họp %d' % i, ben_thang='google' if i % 2 else 'harry', tom_tat='Bản ở Harry AI bị thay bằng bản Google: tiêu đề “A%d” → “B%d”.' % (i, i), ban_cu={})
with sync_playwright() as p:
    b = p.chromium.launch(channel="chrome")
    ctx, pg, errs, dlg = mo(b, dict(DA_KN, tu_dong=True, tu_dong_cuoi=iso(now - dt.timedelta(minutes=3)), loi_lien_tiep=0), viewport=dict(width=1200, height=1000))
    pg.evaluate("window.__NK=%s; window.__RT['gcal_nhat_ky']()" % json.dumps([nk(i) for i in range(1, 9)])); pg.wait_for_timeout(500)
    pg.evaluate("document.getElementById('hopGc').scrollIntoView()")
    check("Công tắc tự động hiện, đang BẬT, có dòng 'lần đồng bộ cuối' và 'lượt tự động cuối'", vis(pg, '#gcTuDong') and pg.is_checked('#gcTuDong') and 'Đồng bộ cuối' in pg.inner_text('#gcTdInfo') and 'lượt tự động cuối' in pg.inner_text('#gcTdInfo'), pg.inner_text('#gcTdInfo'))
    check("Nhật ký xung đột hiện đúng 5 dòng mới nhất + nút 'Xem thêm (3)'", vis(pg, '#gcNk') and pg.locator('#gcNkDs > div').count() == 5 and 'Xem thêm (3)' in pg.inner_text('#gcNkThem') and 'Họp 1' in pg.inner_text('#gcNkDs'), pg.inner_text('#gcNkDs'))
    shot(pg, 'gcal-cai-dat-4.3-bat.png')
    pg.click('#gcNkThem'); check("Xem thêm: hiện đủ 8 dòng; bấm lần nữa thu về 5", pg.locator('#gcNkDs > div').count() == 8 and (pg.click('#gcNkThem') or True) and pg.locator('#gcNkDs > div').count() == 5)
    pg.evaluate("window.__goi.length=0"); pg.click('#gcTuDong'); pg.wait_for_timeout(700)
    goi = pg.evaluate("window.__goi")
    check("Gạt tắt: gọi dat_tu_dong {bat:false} kèm token; giao diện ghi 'Đang TẮT'; Đồng bộ ngay vẫn còn", [g['body'] for g in goi] == [{'hanh_dong': 'dat_tu_dong', 'bat': False}] and goi[0]['auth'] == 'Bearer TOKEN-GIA' and not pg.is_checked('#gcTuDong') and 'Đang TẮT' in pg.inner_text('#gcTdInfo') and vis(pg, '#gcDongBo') and pg.is_enabled('#gcDongBo'), goi)
    shot(pg, 'gcal-cai-dat-4.3-tat.png')
    pg.evaluate("window.__fnMode='tu-dong-loi'"); pg.click('#gcTuDong'); pg.wait_for_timeout(700)
    check("Lưu công tắc lỗi: công tắc trả về trạng thái cũ (tắt) và có thông báo", not pg.is_checked('#gcTuDong') and 'Chưa đổi được công tắc' in pg.inner_text('#toast'), pg.inner_text('#toast'))
    pg.evaluate("window.__fnMode='ok'; window.__GC=%s; window.__NK=%s; window.__RT['gcal_trang_thai']()" % (json.dumps(dict(DA_KN, tu_dong=True, loi_lien_tiep=3)), json.dumps([nk(1)]))); pg.wait_for_timeout(500)
    check("Realtime: trạng thái đổi tự cập nhật (bật lại, lỗi liên tiếp 3); ít hơn 5 nhật ký thì không có nút Xem thêm", pg.is_checked('#gcTuDong') and 'lỗi liên tiếp: 3' in pg.inner_text('#gcTdInfo') and not vis(pg, '#gcNkThem') and pg.locator('#gcNkDs > div').count() == 1)
    pg.evaluate("window.__GC=%s; window.__RT['gcal_trang_thai']()" % json.dumps(dict(id=1, da_ket_noi=False, can_ket_noi_lai=True, loi_cuoi='Google đã thu hồi hoặc làm hết hạn quyền xem lịch.'))); pg.wait_for_timeout(400)
    check("Mất khoá: báo 'Cần kết nối lại', ẩn công tắc + nhật ký", st(pg) == 'can-ket-noi-lai' and not vis(pg, '#gcTuDong') and not vis(pg, '#gcNk'))
    shot(pg, 'gcal-cai-dat-4.3-mat-khoa.png')
    check("Không có lỗi JavaScript", not errs, errs)
    ctx.close(); b.close()
say("KẾT QUẢ:", "TẤT CẢ ĐẠT" if ok_all else "CÓ HỎNG")
sys.exit(0 if ok_all else 1)
