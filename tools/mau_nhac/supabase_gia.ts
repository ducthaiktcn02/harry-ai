// Supabase GIẢ cho bộ kiểm nhac-viec (thay https://esm.sh/@supabase/supabase-js@2 qua import map). Bảng nằm trong globalThis.__DB.
// Hỗ trợ đúng những lệnh nhac-viec dùng: select/is/not/eq/insert/delete (+ await). Bảng nào có __LOI[bang] thì báo lỗi.
export function createClient() {
  const G: any = globalThis;
  return {
    rpc: async () => ({ data: false, error: null }),
    from(t: string) {
      const o: any = {
        f: [] as ((r: any) => boolean)[], op: 'select', pl: null,
        select: () => o,
        is: (c: string, v: unknown) => { o.f.push((r: any) => (r[c] ?? null) === v); return o; },
        not: (c: string, _: string, v: unknown) => { o.f.push((r: any) => (r[c] ?? null) !== v); return o; },
        eq: (c: string, v: unknown) => { o.f.push((r: any) => r[c] === v); return o; },
        insert: (p: any) => { o.op = 'insert'; o.pl = p; return o; },
        delete: () => { o.op = 'delete'; return o; },
        then: (res: any, rej: any) => {
          try {
            const loi = G.__LOI && G.__LOI[t];
            if (loi) return res({ data: null, error: { message: loi } });
            const D: any[] = (G.__DB[t] = G.__DB[t] || []);
            const m = D.filter((r) => o.f.every((f) => f(r)));
            if (o.op === 'insert') {
              if (t === 'nhac_da_gui' && D.some((r) => r.su_kien_id === o.pl.su_kien_id && r.lan === o.pl.lan)) return res({ data: null, error: { message: 'duplicate key' } });
              D.push({ ...o.pl }); return res({ data: null, error: null });
            }
            if (o.op === 'delete') { G.__DB[t] = D.filter((r) => !m.includes(r)); return res({ data: null, error: null }); }
            return res({ data: JSON.parse(JSON.stringify(m)), error: null });
          } catch (e) { return rej ? rej(e) : res({ data: null, error: { message: String(e) } }); }
        },
      };
      return o;
    },
  };
}
