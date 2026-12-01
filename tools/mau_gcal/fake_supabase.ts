// Supabase GIẢ nhớ trong bộ nhớ, đủ cho gcal-dong-bo/index.ts (test). Dữ liệu ở globalThis.__FAKE.db, nhật ký ở __FAKE.nhatKy.
// Được nối vào bằng import map (tools/mau_gcal/import_map.json) thay cho https://esm.sh/@supabase/supabase-js@2.
// 4.2: mô phỏng thêm 2 trigger của sql/4.2-google-day-di.sql (su_kien_gcal_tg: bật cờ gcal_ban + tăng sua_luc khi người dùng sửa nội dung và
// KHÔNG đổi gcal_day_luc; su_kien_gcal_xoa_tg: xoá hẳn dòng có gcal_id => ghi vào bảng gcal_xoa_cho), order/limit/neq.
// 4.3: mô phỏng thêm rpc khoá mềm gcal_lay_khoa/gcal_nha_khoa và bảng gcal_nhat_ky (giữ 200 dòng).
// Mô phỏng: unique gcal_id của su_kien (lỗi 23505 khi trùng), mặc định cột khi insert, rpc('la_chu_app') theo token.
type Row = Record<string, any>;
const F = () => (globalThis as any).__FAKE;
const t = (v: any) => new Date(v).getTime();
const NOI_DUNG = ['tieu_de', 'ghi_chu', 'bat_dau', 'ket_thuc', 'ca_ngay', 'xoa_luc', 'lap', 'lap_den', 'lap_ngoai'];

const MAC_DINH: Record<string, () => Row> = {
  su_kien: () => ({ id: crypto.randomUUID(), ghi_chu: null, loai: 'cv', xoa_luc: null, lap: 'none', lap_den: null, lap_ngoai: [], nhac_phut: null, gcal_id: null, gcal_sua_luc: null, gcal_ban: false, gcal_day_luc: null, tao_luc: new Date().toISOString(), sua_luc: new Date().toISOString() }),
};

class Q implements PromiseLike<{ data: any; error: any }> {
  f: ((r: Row) => boolean)[] = []; op = 'select'; pl: any = null; one = false; kk = ''; rg: [number, number] | null = null; ord: string | null = null; lim: number | null = null;
  constructor(public tb: string) {}
  select(_c?: string) { return this; }
  eq(c: string, v: any) { this.f.push((r) => r[c] === v); return this; }
  in(c: string, vs: any[]) { this.f.push((r) => vs.includes(r[c])); return this; }
  is(c: string, v: any) { this.f.push((r) => (r[c] ?? null) === v); return this; }
  not(c: string, op: string, v: any) { if (op === 'is') this.f.push((r) => (r[c] ?? null) !== v); else throw new Error('not(' + op + ') chưa hỗ trợ'); return this; }
  gte(c: string, v: any) { this.f.push((r) => r[c] != null && t(r[c]) >= t(v)); return this; }
  lt(c: string, v: any) { this.f.push((r) => r[c] != null && t(r[c]) < t(v)); return this; }
  neq(c: string, v: any) { this.f.push((r) => (r[c] ?? null) !== v); return this; }
  order(c: string, _o?: any) { this.ord = c; return this; }
  limit(n: number) { this.lim = n; return this; }
  range(a: number, b: number) { this.rg = [a, b]; return this; }
  maybeSingle() { this.one = true; return this; }
  update(p: any) { this.op = 'update'; this.pl = p; return this; }
  insert(p: any) { this.op = 'insert'; this.pl = p; return this; }
  upsert(p: any, o?: any) { this.op = 'upsert'; this.pl = p; this.kk = o?.onConflict || 'id'; return this; }
  delete() { this.op = 'delete'; return this; }
  then<A, B>(ok?: (v: { data: any; error: any }) => A, ko?: (e: any) => B) { return Promise.resolve(this.chay()).then(ok, ko); }
  chay() {
    const f = F(); f.nhatKy.push({ op: this.op, t: this.tb, pl: JSON.parse(JSON.stringify(this.pl ?? null)) });
    if (f.loiBang?.[`${this.op}:${this.tb}`]) return { data: null, error: { message: 'loi gia' } };
    const D: Row[] = (f.db[this.tb] ||= []);
    const m = D.filter((r) => this.f.every((x) => x(r)));
    if (this.op === 'update') {
      for (const r of m) {
        const truoc = { ...r }; Object.assign(r, this.pl);
        if (this.tb === 'su_kien' && r.gcal_day_luc === truoc.gcal_day_luc && NOI_DUNG.some((c) => JSON.stringify(r[c]) !== JSON.stringify(truoc[c]))) {
          r.sua_luc = new Date(Math.max(Date.now(), t(truoc.sua_luc) + 1)).toISOString(); r.gcal_ban = true;
        }
      }
      return { data: null, error: null };
    }
    if (this.op === 'delete') {
      if (this.tb === 'su_kien') { const X: Row[] = (f.db.gcal_xoa_cho ||= []); for (const r of m) if (r.gcal_id != null && !X.some((x) => x.gcal_id === r.gcal_id)) X.push({ gcal_id: r.gcal_id, tao_luc: new Date().toISOString() }); }
      f.db[this.tb] = D.filter((r) => !m.includes(r)); return { data: null, error: null };
    }
    if (this.op === 'upsert') {
      const rows = [].concat(this.pl);
      for (const p of rows as Row[]) { const co = D.find((r) => r[this.kk] === p[this.kk]); if (co) Object.assign(co, p); else D.push({ ...p }); }
      return { data: null, error: null };
    }
    if (this.op === 'insert') {
      const rows = [].concat(this.pl) as Row[];
      const moi: Row[] = [];
      for (const p of rows) {
        const r = { ...(MAC_DINH[this.tb]?.() || {}), ...p };
        if (this.tb === 'su_kien' && r.gcal_day_luc == null) r.gcal_ban = r.gcal_id == null && r.xoa_luc == null;
        if (this.tb === 'su_kien' && r.gcal_id != null && [...D, ...moi].some((x) => x.gcal_id === r.gcal_id)) return { data: null, error: { code: '23505', message: 'duplicate key value violates unique constraint "su_kien_gcal_id_uidx"' } };
        if (this.tb === 'gcal_nhat_ky') { r.id = (f.seqNK = (f.seqNK || 0) + 1); r.luc = r.luc || new Date().toISOString(); }
        moi.push(r);
      }
      D.push(...moi);
      if (this.tb === 'gcal_nhat_ky' && D.length > 200) D.splice(0, D.length - 200); // trigger SQL 4.3 giữ 200 dòng gần nhất
      return { data: null, error: null };
    }
    let out = JSON.parse(JSON.stringify(m));
    if (this.ord) { const c = this.ord; out.sort((a: Row, b: Row) => (a[c] > b[c] ? 1 : a[c] < b[c] ? -1 : 0)); }
    if (this.lim != null) out = out.slice(0, this.lim);
    if (this.rg) out = out.slice(this.rg[0], this.rg[1] + 1);
    return { data: this.one ? (out[0] ?? null) : out, error: null };
  }
}
export function createClient(_url: string, _key: string, opts?: any) {
  const auth = opts?.global?.headers?.Authorization;
  return {
    from: (tb: string) => new Q(tb),
    rpc: async (fn: string, args?: any) => {
      const f = F();
      if (fn === 'gcal_lay_khoa' || fn === 'gcal_nha_khoa') { // mô phỏng 2 hàm SQL 4.3 (khoá mềm nguyên tử, có hạn)
        f.nhatKy.push({ op: 'rpc', t: fn, pl: null });
        if (f.loiRpcKhoa) return { data: null, error: { message: 'rpc loi gia' } };
        const D: Row[] = (f.db.gcal_trang_thai ||= []);
        let r = D.find((x) => x.id === 1);
        if (!r) { r = { id: 1 }; D.push(r); }
        if (fn === 'gcal_nha_khoa') { r.khoa_den = null; return { data: null, error: null }; }
        if (r.khoa_den && t(r.khoa_den) > Date.now()) return { data: false, error: null };
        r.khoa_den = new Date(Date.now() + Math.max(5, args?.giay ?? 0) * 1000).toISOString();
        return { data: true, error: null };
      }
      if (fn !== 'la_chu_app') return { data: null, error: { message: 'rpc lạ' } };
      f.nhatKy.push({ op: 'rpc', t: fn, pl: null });
      return { data: auth === f.tokenChu ? true : false, error: null };
    },
  };
}
