import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { SERVER_ACTIONS } from '../src/sire-tra/manifest.mjs';
import { applyReserva, patchArch, patchInvite, patchInviteAuto, patchMap, planReserva, requestCode, revertReserva } from '../src/sire-tra/delta-reserva-unica-2026-12-30.mjs';
import { patchHermanos } from '../src/sire-tra/delta-hermanos-directos-2027-01-01.mjs';
import { reconcile } from '../src/sire-tra/conciliacion.mjs';
import { checkStay } from '../src/sire-tra/tra-emitter.mjs';

/** Dos pedidos de una misma reserva. Python real de las acciones sobre un ORM minimo; datos inventados. */
const code = (id) => SERVER_ACTIONS.find((s) => s.xmlid === id).code;
const HARNESS = String.raw`import sys, json, datetime as _dt
spec = json.loads(sys.stdin.buffer.read().decode('utf-8'))
class Nil:
    id = False
    def __bool__(self): return False
class Ref:
    def __init__(self, i): self.id = i
    def __bool__(self): return bool(self.id)
class Rec:
    def __init__(self, d): self.__dict__['d'] = d
    def __getattr__(self, k): return self.d.get(k, False)
    def __getitem__(self, k): return self.d.get(k, False)
    def write(self, vals):
        for k, v in vals.items():
            self.d[k] = (Ref(v) if v else Nil()) if k in ('x_doc_type_id',) else (orders[v] if k == 'x_sale_order_id' else v)
    def message_post(self, **kw): notes.append(kw['body'])
    def filtered(self, f): return Recs([self]) if f(self) else Recs()
class Recs(list):
    def __getattr__(self, k): return getattr(self[0], k) if self else False
    def write(self, vals):
        for r in self: r.write(vals)
    def unlink(self): del self[:]
notes = []; orders = {}; uis = []; guests = []
for o in spec['orders']:
    d = dict(o); d['x_guest_line_ids'] = Recs(); d['x_checkin'] = d['x_checkout'] = _dt.date(2099, 1, 1)
    d['partner_id'] = Rec({'id': o.get('partner_id', o['id'] + 1000), 'name': 'Persona Ficticia'}); orders[o['id']] = Rec(d)
def add_line(vals):
    r = Rec({'id': 100 + len(guests), 'x_doc_type_id': Nil()}); r.write(vals); guests.append(r); r.x_sale_order_id.x_guest_line_ids.append(r); return r
def add_ui(vals):
    r = Rec({'id': 500 + len(uis), 'access_token': 't', 'user_input_line_ids': Recs()}); r.write(vals); uis.append(r); return r
def match(rec, leaf):
    f, op, v = leaf
    got = rec.id if f == 'id' else rec.d.get(f, False)
    if f in ('x_sale_order_id', 'partner_id'): got = got.id if got else False
    if op == '=': return got == v
    if op == '!=': return got != v
    if op == 'in': return got in v
    if op == 'ilike': return str(v).lower() in str(got or '').lower()
    raise AssertionError(op)
class Model:
    def __init__(self, n): self.n = n
    def sudo(self): return self
    def with_context(self, **k): return self
    def default_get(self, f): return {'access_token': 'token-nuevo'}
    def get_param(self, k): return 'https://ejemplo.invalid'
    def create(self, vals): return add_ui(vals) if self.n == 'survey.user_input' else add_line(vals)
    def search(self, domain, limit=None):
        if self.n == 'sale.order':
            if domain[0] != '|':
                return Recs([o for o in orders.values() if all(match(o, leaf) for leaf in domain)])
            return Recs([o for o in orders.values() if match(o, domain[1]) or match(o, domain[2])])
        if self.n == 'survey.user_input':
            return Recs([u for u in uis if all(match(u, leaf) for leaf in domain)])
        if self.n == 'ir.model.data': return Recs([Rec({'res_id': 900 + i, 'name': 'q_' + k}) for i, k in enumerate(spec['keys'])])
        if self.n == 'l10n_latam.identification.type': return Recs([Rec({'id': 5})] if domain[0][2] == 'national_citizen_id' else [])
        return Recs()
class CR:
    def execute(self, *a): pass
class Env:
    cr = CR()
    def __getitem__(self, k): return Model(k)
    def ref(self, x, raise_if_not_found=True): return Rec({'id': 3, 'access_token': 's'})
    def flush_all(self): pass
    def invalidate_all(self, flush=True): pass
for l in spec.get('lines', []): add_line(l)
for u in spec.get('uis', []): add_ui(u)
errors = []
def log(*a, **k): errors.append(a[0])
for step in spec['steps']:
    records = Recs()
    if step['on'] == 'orders': records.extend(orders[i] for i in step['ids'])
    if step['on'] == 'uis':
        for i in step['ids']:
            u = uis[i]
            if 'answers' in step:
                u.d['user_input_line_ids'] = Recs()
                for k, a in step['answers'].items():
                    base = {'question_id': Rec({'id': 900 + spec['keys'].index(k)}), 'skipped': False}
                    if k.endswith('doc_type') or k == 'p_consent': base.update(answer_type='suggestion', suggested_answer_id=Rec({'value': a}))
                    elif k.endswith('birth'): base.update(answer_type='date', value_date=_dt.date.fromisoformat(a))
                    else: base.update(answer_type='char_box', value_char_box=a)
                    u.user_input_line_ids.append(Rec(base))
            records.append(u)
    try:
        exec(step['code'], {'records': records, 'env': Env(), 'UserError': ValueError, 'datetime': _dt, 'log': log})
    except ValueError as e:
        errors.append(str(e))
print(json.dumps({'uis': [[u.x_sale_order_id.id, u.x_ath_state, u.x_ath_requested_via or None] for u in uis],
    'lines': [[g.x_sale_order_id.id, g.x_identity_number, bool(g.x_consent)] for g in guests], 'errors': errors, 'notes': len(notes), 'locks': [u.x_ath_lock or 0 for u in uis]}))`;
const py = (spec) => JSON.parse(execFileSync('python3', ['-c', HARNESS], { input: JSON.stringify({ keys: [], ...spec }), encoding: 'utf8' }));
const ORDER = (id, ref = 'Booking 1234567890', extra = {}) => ({ id, name: `P${id}`, state: 'draft', client_order_ref: `Smoobu ${id} / ${ref}`, x_pms_reference: `SMOOBU-${id} / ${ref}`, ...extra });
const auto = patchInviteAuto(code('sa_invite_auto'));

test('enlace automatico: una sola invitacion por reserva, aunque se ejecute varias veces', () => {
  const run = { on: 'orders', ids: [1, 2], code: auto };
  const r = py({ orders: [ORDER(1), ORDER(2)], steps: [run, run, run] });
  assert.deepEqual(r.uis.map(([o, s]) => [o, s]), [[1, 'invitado'], [2, 'error']]);
  assert.deepEqual(r.errors, []);
  assert.equal(r.notes, 1);
});

test('reservas distintas o referencias parecidas no se mezclan; una hermana cancelada no bloquea', () => {
  const step = { on: 'orders', ids: [1, 2], code: auto };
  assert.deepEqual(py({ orders: [ORDER(1), ORDER(2, 'Booking 12345678901')], steps: [step] }).uis.map((u) => u[1]), ['invitado', 'invitado']);
  const r = py({ orders: [ORDER(1, undefined, { state: 'cancel' }), ORDER(2)], uis: [{ x_sale_order_id: 1, x_ath_state: 'invitado' }], steps: [{ on: 'orders', ids: [2], code: auto }] });
  assert.deepEqual(r.uis.at(-1).slice(0, 2), [2, 'invitado']);
});

test('enlace manual: se rechaza si la otra habitacion ya lo tiene', () => {
  const r = py({ orders: [ORDER(1), ORDER(2)], uis: [{ x_sale_order_id: 1, x_ath_state: 'invitado' }], steps: [{ on: 'orders', ids: [2], code: patchInvite(code('sa_invite')) }] });
  assert.equal(r.uis.length, 1);
  assert.match(r.errors[0], /ya tiene enlace en P1/);
});

test('una solicitud por reserva: anotada por WhatsApp bloquea Booking y el otro pedido', () => {
  const r = py({ orders: [ORDER(1), ORDER(2)], uis: [{ x_sale_order_id: 1, x_ath_state: 'invitado' }, { x_sale_order_id: 2, x_ath_state: 'invitado' }], steps: [
    { on: 'uis', ids: [0], code: requestCode('whatsapp', 'WhatsApp') },
    { on: 'uis', ids: [0], code: requestCode('booking', 'Booking') },
    { on: 'uis', ids: [1], code: requestCode('correo', 'correo') },
  ] });
  assert.deepEqual(r.uis.map((u) => u[2]), ['whatsapp', null]);
  assert.equal(r.errors.length, 2);
  assert.match(r.errors[1], /por whatsapp/);
  assert.ok(r.locks.every((n) => n > 0), 'cada anotacion bloquea los enlaces de toda la reserva');
});

test('formulario de una habitacion con las 4 personas: completa las de la otra, sin duplicar', () => {
  const who = (p, n) => ({ [`${p}doc_type`]: 'Cédula de ciudadanía (Colombia)', [`${p}doc_num`]: String(n), [`${p}given`]: `Nombre${n}`, [`${p}surname1`]: `Apellido${n}`, [`${p}birth`]: '1990-01-01' });
  const answers = { ...who('p_', 11), p_companions: '3', p_consent: 'Sí, autorizo', ...who('c1_', 22), ...who('c2_', 33), ...who('c3_', 44) };
  const lines = [11, 22, 33, 44].map((n, i) => ({ x_sale_order_id: i < 2 ? 2 : 1, x_identity_number: String(n), x_given_names: `Nombre${n}`, x_surname_1: `Apellido${n}`, x_is_main: n === 11 || n === 33, x_data_state: 'borrador' }));
  const step = { on: 'uis', ids: [0], answers, code: patchMap(code('sa_map')) };
  const r = py({ orders: [ORDER(1), ORDER(2)], lines, uis: [{ x_sale_order_id: 1, x_ath_state: 'invitado' }], keys: Object.keys(answers), steps: [step] });
  assert.deepEqual(r.lines.map((l) => [l[0], l[1]]), [[2, '11'], [2, '22'], [1, '33'], [1, '44']]);
  assert.ok(r.lines.every((l) => l[2]), 'la autorizacion queda en las cuatro');
});

test('venta directa: mismo titular y fechas es una reserva; otro titular no', () => {
  const directo = (id, partner) => ORDER(id, 'Directa', { x_pms_reference: `SMOOBU-${id}`, partner_id: partner });
  const step = { on: 'orders', ids: [1, 2, 3], code: patchHermanos(auto) };
  const r = py({ orders: [directo(1, 7), directo(2, 7), directo(3, 8)], steps: [step] });
  assert.deepEqual(r.uis.map(([o, s]) => [o, s]), [[1, 'invitado'], [2, 'error'], [3, 'invitado']]);
  assert.deepEqual(r.errors, []);
});

test('parches: idempotentes y sin tocar codigo desconocido', () => {
  for (const [fn, id] of [[patchInvite, 'sa_invite'], [patchInviteAuto, 'sa_invite_auto'], [patchMap, 'sa_map']]) {
    const next = fn(code(id));
    assert.equal(fn(next), next);
    assert.equal(fn('otro codigo'), null);
  }
});

test('instalacion y reversion sobre un Odoo falso: vuelve al codigo y vista previos', async () => {
  const actions = { 1: code('sa_invite'), 2: code('sa_invite_auto'), 3: code('sa_map') };
  const arch = '<list><field name="x_ath_url"/></list>';
  const db = { view: arch, data: { sa_invite: 1, sa_invite_auto: 2, sa_map: 3, view_invite_list: 7 }, next: 10 };
  const odoo = {
    async searchRead(model, domain) {
      if (model === 'ir.model.data') { const id = db.data[domain[1][2]]; return id ? [{ res_id: id }] : []; }
      if (model === 'ir.actions.server') return [{ id: domain[0][2], code: actions[domain[0][2]] }];
      if (model === 'ir.model') return [{ id: 99 }];
      if (model === 'ir.model.fields') return [];
      if (model === 'ir.config_parameter') return db.param ? [{ id: 500 }] : [];
      return [{ id: 7, arch_db: db.view }];
    },
    async create(model, v) { if (model === 'ir.config_parameter') { assert.ok(!db.param, 'clave unica'); db.param = v.value; return 500; } if (model === 'ir.model.data') { db.data[v.name] = v.res_id; return 0; } db.next += 1; if (model === 'ir.actions.server') actions[db.next] = v.code; return db.next; },
    async write(model, [id], v) { if (model === 'ir.config_parameter') { db.saved = db.param; db.savedKey = v.key; db.param = null; return; } if (model === 'ir.ui.view') db.view = v.arch_db; else actions[id] = v.code; },
    async unlink(model, ids) {
      assert.notEqual(model, 'ir.config_parameter', 'el respaldo no se borra');
      for (const id of ids) { delete actions[id]; for (const k of Object.keys(db.data)) if (db.data[k] === id) delete db.data[k]; }
    },
  };
  const plan = await planReserva(odoo);
  assert.deepEqual(plan.blocked, []);
  await applyReserva(odoo, plan);
  const backup = JSON.parse(db.param); // como se recuperaria desde Odoo
  assert.ok(db.view.includes('x_ath_requested_at'));
  assert.equal(Object.keys(actions).length, 6);
  await revertReserva(odoo, backup);
  assert.equal(db.view, arch);
  assert.deepEqual(Object.values(actions), [code('sa_invite'), code('sa_invite_auto'), code('sa_map')]);
  assert.match(db.savedKey, /\.revertido\.\d+$/);
  assert.deepEqual(JSON.parse(db.saved), backup);
  await applyReserva(odoo, await planReserva(odoo)); // se puede volver a instalar
  assert.equal(Object.keys(actions).length, 6);
});

test('conciliacion: canal sin revisar o solicitud previa impiden pedir; contradicciones visibles', () => {
  const evidence = [{ person: 'A', field: 'doc_number', value: '1', channel: 'whatsapp', date: '2099-01-01', kind: 'documento' },
    { person: 'A', field: 'birth_date', value: '1990-01-01', channel: 'smoobu' }, { person: 'A', field: 'birth_date', value: '1991-01-01', channel: 'whatsapp' }];
  const base = { people: ['A'], evidence, required: ['doc_number', 'birth_date', 'nationality'] };
  const r = reconcile({ ...base, reviewed: ['whatsapp', 'smoobu', 'odoo'] });
  assert.equal(r.channels.booking, 'no_revisado');
  assert.deepEqual([r.people.A.doc_number.state, r.people.A.birth_date.state, r.people.A.nationality.state], ['comprobado', 'contradictorio', 'faltante']);
  assert.equal(r.mayRequest, false);
  const all = ['whatsapp', 'booking', 'smoobu', 'odoo'];
  assert.equal(reconcile({ ...base, reviewed: all }).mayRequest, true);
  assert.deepEqual(reconcile({ ...base, reviewed: all, requests: [{}] }).reasons, ['YA_SE_PIDIO']);
});

test('emisor: un pedido en borrador solo pasa con evidencia de movimiento en cada ficha; cancelado nunca', async () => {
  const blocks = async (state, evidence) => (await checkStay({ orderId: 1, today: '2099-01-03', catalog: { docTypes: {}, reasons: {} }, odoo: { async searchRead(model) {
    if (model === 'sale.order') return [{ id: 1, state }];
    if (model === 'x_guests_line') return [{ id: 1, x_is_main: true, x_movement_evidence: evidence }];
    return [];
  } } })).blocks;
  assert.ok(!(await blocks('draft', 'mensaje de llegada')).includes('PEDIDO_NO_CONFIRMADO'));
  assert.ok((await blocks('draft', false)).includes('PEDIDO_NO_CONFIRMADO'));
  assert.ok((await blocks('cancel', 'x')).includes('PEDIDO_CANCELADO_O_NO_SHOW'));
});

test('parche sobre el procesamiento vivo (formulario unico instalado): anclas presentes', () => {
  const require = createRequire(import.meta.url);
  const vivo = require('../lab/registro-unico/formulario-unico.cjs').parchearProceso(require('../lab/registro-unico/aplicar-lab.cjs').unirSegundoNombre(code('sa_map')));
  assert.ok(patchMap(vivo).includes('same = find_line(hermanas, used, vals, num)'));
});

test('respaldo independiente: archivos identicos a produccion y los parches aplican sobre ellos', async () => {
  const fs = await import('node:fs');
  const { createHash } = await import('node:crypto');
  const dir = new URL('../deploy/respaldo/reserva-unica-2026-12-30/', import.meta.url);
  const man = JSON.parse(fs.readFileSync(new URL('manifest.json', dir), 'utf8'));
  const text = Object.fromEntries(Object.entries(man.objects).map(([n, o]) => [n, fs.readFileSync(new URL(o.file, dir), 'utf8')]));
  for (const [n, o] of Object.entries(man.objects)) assert.equal(createHash('sha256').update(text[n]).digest('hex'), o.sha256, n);
  assert.ok(patchInvite(text.sa_invite) && patchInviteAuto(text.sa_invite_auto) && patchMap(text.sa_map) && patchArch(text.view));
});
