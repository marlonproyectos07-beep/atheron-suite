import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { SERVER_ACTIONS } from '../src/sire-tra/manifest.mjs';
import { PY_EXT_GUARD, patchCode, planExternal, applyExternal, revertExternal, EXT_NS } from '../src/sire-tra/delta-sire-externo-2026-12-22.mjs';

// Se ejecuta el Python REAL (guardia nueva y acciones SIRE parcheadas) con un ORM minimo y datos ficticios.
const code = (x) => SERVER_ACTIONS.find((s) => s.xmlid === x).code;
const HARNESS = String.raw`import sys, json, datetime
class UserError(Exception): pass
spec = json.loads(sys.stdin.buffer.read().decode('utf-8'))
def day(v): return datetime.date.fromisoformat(v) if v else False
class NS:
    def __init__(self, **k): self.__dict__.update(k)
    def __getattr__(self, k): return False
    def __getitem__(self, k): return getattr(self, k)
notes, writes, attempts = [], [], []
class Order(NS):
    def message_post(self, **k): notes.append(k['body'])
class Rec(NS):
    def write(self, v): self.__dict__.update(v); writes.append(sorted(v))
def ext(d):
    d = dict(d); d['x_move_date'] = day(d.get('x_move_date')); d['x_sale_order_id'] = Order(id=d.pop('order'))
    return Rec(**d)
store = [ext(x) for x in spec.get('external', [])]
records = [ext(x) for x in spec.get('records', [])]
class Model:
    def __init__(self, n): self.n = n
    def sudo(self): return self
    def search(self, dom):
        out = store
        for f, op, v in dom:
            out = [x for x in out if ((x[f] == v) if op == '=' else (x[f] != v))]
        return out
    def create(self, v): attempts.append(v)
env = type('E', (), {'__getitem__': lambda s, n: Model(n)})()
env.context = {'old_values': {int(k): v for k, v in spec.get('old', {}).items()}}
if spec.get('lines'):
    est = NS(x_sire_export_enabled=True, x_sire_codes_verified=True, x_sire_date_format='%d/%m/%Y', x_sire_company_code='1', x_sire_city_code='2', x_sire_move_in_code='E', x_sire_move_out_code='S', x_code='T')
    class One:
        def __len__(self): return 1
        def __getattr__(self, k): return getattr(est, k)
    class Set(list):
        def mapped(self, f): return One()
    records = Set()
    for l in spec['lines']:
        r = Rec(**l); r.x_sale_order_id = Order(id=l['order']); r.x_arrival_date = day(l.get('x_arrival_date')); r.x_departure_date = day(l.get('x_departure_date'))
        r.x_is_foreign = True; records.append(r)
g = {'env': env, 'records': records, 'UserError': UserError, 'datetime': datetime, 'timezone': None}
try:
    exec(spec['code'], g); err = None
except UserError as e:
    err = str(e)
print(json.dumps({'err': err, 'notes': notes, 'writes': writes, 'attempts': attempts}))`;
const py = (spec) => JSON.parse(execFileSync('python3', ['-c', HARNESS], { input: JSON.stringify(spec) }).toString());

const base = { id: 1, order: 7, x_system: 'sire_entrada', x_move_date: '2026-12-13', x_processed: 1, x_valid: 1, x_invalid: 0, x_reported_by: 'prueba' };
const PDF = `JVBER${'A'.repeat(1500)}`;
const guard = (rec, more = {}) => py({ code: PY_EXT_GUARD, records: [rec], external: [rec, ...(more.others || [])], old: more.old });

test('sin constancia queda observado y deja nota; con PDF queda verificado', () => {
  const a = guard(base);
  assert.equal(a.err, null); assert.equal(a.writes.length, 0); assert.match(a.notes[0], /sin constancia/);
  const b = guard({ ...base, x_evidence: PDF, x_evidence_name: 'c.pdf' });
  assert.equal(b.err, null); assert.deepEqual(b.writes, [['x_verified']]);
});

test('no se puede fingir verificado, ni registrar invalidos, futuro o soporte falso', () => {
  assert.deepEqual(guard({ ...base, x_verified: true }).writes, [['x_verified']]);
  assert.match(guard({ ...base, x_invalid: 1 }).err, /válidos/);
  assert.match(guard({ ...base, x_move_date: '2099-01-01' }).err, /futura/);
  assert.match(guard({ ...base, x_evidence: 'AAAA', x_evidence_name: 'c.pdf' }).err, /PDF, PNG o JPG/);
});

test('duplicado y cambio de datos se rechazan', () => {
  assert.match(guard({ ...base, id: 2 }, { others: [base] }).err, /ya tiene un reporte/);
  assert.equal(guard({ ...base, id: 2, x_system: 'sire_salida' }, { others: [base] }).err, null);
  assert.match(guard({ ...base, x_move_date: '2026-12-12' }, { old: { 1: { x_move_date: '2026-12-13' } } }).err, /no se modifica/);
});

const line = { id: 9, order: 7, x_identity_number: 'P1', x_arrival_date: '2026-12-13', x_departure_date: '2026-12-14', x_sire_in_state: 'pendiente', x_sire_out_state: 'pendiente' };
test('Marcar cargado no vuelve a reportar lo externo y si atiende el otro movimiento', () => {
  const mark = patchCode('sa_sire_mark', code('sa_sire_mark'));
  const none = py({ code: mark, lines: [line], external: [base, { ...base, id: 2, x_system: 'sire_salida', x_move_date: '2026-12-14' }] });
  assert.match(none.err, /Ningún huésped/); assert.equal(none.attempts.length, 0);
  const exit = py({ code: mark, lines: [line], external: [base] });
  assert.equal(exit.attempts[0].x_system, 'sire_salida');
  assert.equal(py({ code: mark, lines: [line] }).attempts[0].x_system, 'sire_entrada');
});

test('el exportador omite lo externo (por reserva o por documento y fecha)', () => {
  const exp = patchCode('sa_sire_export', code('sa_sire_export'));
  const both = [base, { ...base, id: 2, x_system: 'sire_salida', x_move_date: '2026-12-14' }];
  const r = py({ code: exp.replace('tz = timezone(', 'tz = (lambda *a: None)('), lines: [line], external: both });
  assert.match(r.err, /sin movimiento SIRE pendiente/);
  const other = py({ code: exp.replace('tz = timezone(', 'tz = (lambda *a: None)('), lines: [{ ...line, order: 8 }], external: [{ ...base, x_identity_number: 'P1' }, { ...base, id: 2, x_system: 'sire_salida', x_move_date: '2026-12-14', x_identity_number: 'P1' }] });
  assert.match(other.err, /sin movimiento SIRE pendiente/);
});

test('plan, aplicacion, repeticion y reversion no tocan pedidos ni fichas', async () => {
  const t = { 'ir.model': [], 'ir.model.fields': [], 'ir.model.data': [], 'ir.actions.server': [] };
  let next = 100;
  const touched = new Set();
  const add = (m, v) => { const id = (next += 1); (t[m] ||= []).push({ id, ...v }); touched.add(m); return id; };
  for (const x of ['sa_sire_export', 'sa_sire_mark']) t['ir.model.data'].push({ module: EXT_NS, name: x, res_id: add('ir.actions.server', { code: code(x) }) });
  t['ir.model.data'].push({ module: 'base', name: 'group_user', res_id: 1 }, { module: EXT_NS, name: 'menu_root', res_id: 2 });
  const odoo = {
    searchRead: async (m, d) => (t[m] || []).filter((r) => d.every(([f, , v]) => r[f] === v)),
    create: async (m, v) => add(m, v),
    write: async (m, ids, v) => { touched.add(m); for (const r of t[m] || []) if (ids.includes(r.id)) Object.assign(r, v); },
  };
  const plan = await planExternal(odoo);
  assert.deepEqual(plan.blocked, []);
  await applyExternal(odoo, plan);
  assert.deepEqual((await planExternal(odoo)).changes, []);
  await revertExternal(odoo, plan.backup);
  assert.deepEqual(t['ir.actions.server'].slice(0, 2).map((a) => a.code), [code('sa_sire_export'), code('sa_sire_mark')]);
  assert.ok(![...touched].some((m) => m === 'sale.order' || m === 'x_guests_line'));
  t['ir.actions.server'][0].code = 'otro';
  assert.deepEqual((await planExternal(odoo)).blocked, ['DRIFT:sa_sire_export']);
});
