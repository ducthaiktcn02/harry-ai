// Supabase GIẢ nhớ trong bộ nhớ, đủ cho gcal-dong-bo/index.ts (test). Dữ liệu ở globalThis.__FAKE.db, nhật ký ở __FAKE.nhatKy.
// Được nối vào bằng import map (tools/mau_gcal/import_map.json) thay cho https://esm.sh/@supabase/supabase-js@2.
// Mô phỏng: unique gcal_id của su_kien (lỗi 23505 khi trùng), mặc định cột khi insert, rpc('la_chu_app') theo token.
type Row = Record<string, any>;
const F = () => (globalThis as any).__FAKE;
const t = (v: any) => new Date(v).getTime();

const MAC_DINH: Record<string, () => Row> = {
  su_kien: () => ({ id: crypto.randomUUID(), ghi_chu: null, loai: 'cv', xoa_luc: null, lap: 'none', lap_den: null, lap_ngoai: [], nhac_phut: null, gcal_id: null, gcal_sua_luc: null, tao_luc: new Date().toISOString(), sua_luc: new Date().toISOString() }),
};

class Q implements PromiseLike<{ data: any; error: any }> {
  f: ((r: Row) => boolean)[] = []; op = 'select'; pl: any = null; one = false; kk = ''; rg: [number, number] | null = null;
  constructor(public tb: string) {}
  select(_c?: string) { return this; }
  eq(c: string, v: any) { this.f.push((r) => r[c] === v); return this; }
  in(c: string, vs: any[]) { this.f.push((r) => vs.includes(r[c])); return this; }
  is(c: string, v: any) { this.f.push((r) => (r[c] ?? null) === v); return this; }
  not(c: string, op: string, v: any) { if (op === 'is') this.f.push((r) => (r[c] ?? null) !== v); else throw new Error('not(' + op + ') chưa hỗ trợ'); return this; }
  gte(c: string, v: any) { this.f.push((r) => r[c] != null && t(r[c]) >= t(v)); return this; }
  lt(c: string, v: any) { this.f.push((r) => r[c] != null && t(r[c]) < t(v)); return this; }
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
    if (this.op === 'update') { m.forEach((r) => Object.assign(r, this.pl)); return { data: null, error: null }; }
    if (this.op === 'delete') { f.db[this.tb] = D.filter((r) => !m.includes(r)); return { data: null, error: null }; }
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
        if (this.tb === 'su_kien' && r.gcal_id != null && [...D, ...moi].some((x) => x.gcal_id === r.gcal_id)) return { data: null, error: { code: '23505', message: 'duplicate key value violates unique constraint "su_kien_gcal_id_uidx"' } };
        moi.push(r);
      }
      D.push(...moi);
      return { data: null, error: null };
    }
    let out = JSON.parse(JSON.stringify(m));
    if (this.rg) out = out.slice(this.rg[0], this.rg[1] + 1);
    return { data: this.one ? (out[0] ?? null) : out, error: null };
  }
}
export function createClient(_url: string, _key: string, opts?: any) {
  const auth = opts?.global?.headers?.Authorization;
  return {
    from: (tb: string) => new Q(tb),
    rpc: async (fn: string) => {
      if (fn !== 'la_chu_app') return { data: null, error: { message: 'rpc lạ' } };
      const f = F(); f.nhatKy.push({ op: 'rpc', t: fn, pl: null });
      return { data: auth === f.tokenChu ? true : false, error: null };
    },
  };
}
