import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { SERVER_ACTIONS } from '../src/sire-tra/manifest.mjs';
import { BASE_DEDUP } from '../src/sire-tra/delta-form-dedup-base-2026-12-26.mjs';

/** El formulario no duplica fichas existentes. Python real de sa_map con un ORM minimo; datos inventados. */
const NEW = SERVER_ACTIONS.find((s) => s.xmlid === 'sa_map').code;
const PY = String.raw`import sys, json, datetime as _dt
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
            self.d[k] = (Ref(v) if v else Nil()) if k == 'x_doc_type_id' else v
class Recs(list):
    def __getattr__(self, k): return getattr(self[0], k) if self else False
    def write(self, vals):
        for r in self: r.write(vals)
    def unlink(self): del self[:]
spec = json.loads(sys.stdin.buffer.read().decode('utf-8'))
def date(v): return _dt.date.fromisoformat(v)
lines = []
for l in spec['lines']:
    d = dict(l)
    d['x_doc_type_id'] = Ref(d['x_doc_type_id']) if d.get('x_doc_type_id') else Nil()
    if d.get('x_birth_date'): d['x_birth_date'] = date(d['x_birth_date'])
    lines.append(Rec(d))
order = Rec({'id': 1, 'x_guest_line_ids': lines})
DOCIDS = {'national_citizen_id': 5, 'PPT': 7}
def run_once():
    keys = list(spec['answers'].keys())
    inputs = Recs()
    for i, k in enumerate(keys):
        a = spec['answers'][k]
        base = {'id': i, 'question_id': Rec({'id': 500 + i}), 'skipped': False}
        if k.endswith('doc_type') or k == 'p_consent': base.update(answer_type='suggestion', suggested_answer_id=Rec({'value': a}))
        elif k.endswith('birth'): base.update(answer_type='date', value_date=date(a))
        else: base.update(answer_type='char_box', value_char_box=a)
        inputs.append(Rec(base))
    ui = Rec({'id': 9, 'x_ath_state': 'invitado', 'x_sale_order_id': order, 'user_input_line_ids': inputs, 'x_ath_lock': 0})
    class Model:
        def __init__(self, n): self.n = n
        def sudo(self): return self
        def with_context(self, **k): return self
        def search(self, domain, limit=None):
            if self.n == 'ir.model.data': return Recs([Rec({'res_id': 500 + i, 'name': 'q_' + k}) for i, k in enumerate(keys)])
            if self.n == 'l10n_latam.identification.type':
                i = DOCIDS.get(domain[0][2])
                return Recs([Rec({'id': i})] if i else [])
            if self.n == 'survey.user_input': return Recs([ui])
            return Recs()
        def create(self, vals):
            r = Rec({'id': 100 + len(lines), 'x_doc_type_id': Nil()}); r.write(vals); lines.append(r); return r
    class Env:
        def __getitem__(self, k): return Model(k)
    class DT: pass
    dt = DT(); dt.datetime = _dt.datetime; dt.date = _dt.date; dt.timedelta = _dt.timedelta
    exec(spec['code'], {'records': [ui], 'env': Env(), 'UserError': Exception, 'datetime': dt})
    assert ui.x_ath_state == 'procesado', ui.x_ath_error
for n in range(spec['times']): run_once()
def plain(k, v):
    if k == 'x_doc_type_id': return v.id
    return v.isoformat() if hasattr(v, 'isoformat') else v
print(json.dumps([{k: plain(k, v) for k, v in r.d.items() if k != 'x_sale_order_id'} for r in lines]))`;

// Como el caso real: reservante principal con numero y sin tipo; acompanante con PPT ya reportado a SIRE.
const EXISTING = [
  { id: 32, x_is_main: true, x_given_names: 'Ana', x_surname_1: 'Ruiz', x_identity_number: '111', x_data_state: 'borrador' },
  { id: 33, x_is_main: false, x_given_names: 'Luis Jose', x_surname_1: 'Mora', x_identity_number: '222', x_doc_type_id: 7, x_birth_date: '1980-02-03', x_origin_text: 'Ciudad A', x_data_state: 'borrador' },
];
const person = (p, doc, num, given, surname, birth) => ({ [p + 'doc_type']: doc, [p + 'doc_num']: num, [p + 'given']: given, [p + 'surname1']: surname, [p + 'birth']: birth });
const ANA = ['Cédula de ciudadanía (Colombia)', '111', 'Ana', 'Ruiz', '1990-01-01'];
const LUIS = ['PPT', '222', 'Luis', 'Mora', '1980-02-03'];
const form = (main, ...others) => Object.assign({ p_companions: String(others.length), p_consent: 'Sí, autorizo', p_origin_city: 'Ciudad B', p_reason: 'Trabajo' }, person('p_', ...main), ...others.map((o, i) => person(`c${i + 1}_`, ...o)));
const run = (answers, { code = NEW, lines = EXISTING, times = 1 } = {}) => JSON.parse(execFileSync('python3', ['-I', '-c', PY], { input: JSON.stringify({ code, answers, lines, times }), encoding: 'utf8' }));
const byId = (r, id) => r.find((l) => l.id === id);

test('REPRODUCE: el codigo anterior duplica al reservante sin tipo de documento', () => {
  const r = run(form(ANA, LUIS), { code: BASE_DEDUP });
  assert.equal(r.length, 3);
  assert.equal(r.filter((l) => l.x_is_main).length, 2);
});

test('completa las dos fichas existentes sin crear otra y sin pisar lo reportado', () => {
  const r = run(form(ANA, LUIS));
  assert.equal(r.length, 2);
  assert.equal(byId(r, 32).x_doc_type_id, 5);
  assert.equal(byId(r, 33).x_origin_text, 'Ciudad A');
  assert.equal(byId(r, 33).x_identity_number, '222');
  assert.ok(r.every((l) => l.x_consent === true && l.x_consent_at && l.x_data_state === 'recibido'));
  assert.equal(byId(r, 33).x_travel_reason, 'Trabajo');
});

test('el acompanante se pone como principal: completa su ficha y los roles no cambian', () => {
  const r = run(form(LUIS));
  assert.equal(r.length, 2);
  assert.equal(byId(r, 33).x_is_main, false);
  assert.equal(byId(r, 33).x_consent, true);
  assert.equal(byId(r, 32).x_consent, undefined);
});

test('la misma persona repetida en dos bloques o el formulario enviado dos veces no duplica', () => {
  assert.equal(run(form(LUIS, LUIS)).length, 2);
  assert.equal(run(form(ANA, LUIS), { times: 2 }).length, 2);
});

test('numero mal digitado: se reconoce por nombre, se conserva el anterior y queda para revision', () => {
  const r = run(form(ANA, ['PPT', '229', 'Luis', 'Mora', '1980-02-03']));
  assert.equal(r.length, 2);
  assert.equal(byId(r, 33).x_identity_number, '222');
  assert.match(byId(r, 33).x_last_error, /difiere en numero de documento/);
});

test('una ficha validada o con llegada no se cambia', () => {
  const lines = [EXISTING[0], { ...EXISTING[1], x_data_state: 'validado' }];
  const r = run(form(ANA, LUIS), { lines });
  assert.equal(r.length, 2);
  assert.equal(byId(r, 33).x_consent, undefined);
});

test('persona nueva: se crea; nunca un segundo principal', () => {
  const r = run(form(['Cédula de ciudadanía (Colombia)', '999', 'Eva', 'Sol', '2000-01-01']));
  assert.equal(r.length, 3);
  assert.equal(r.filter((l) => l.x_is_main).length, 1);
  assert.match(r[2].x_last_error, /ficha nueva/);
  const empty = run(form(ANA, LUIS), { lines: [] });
  assert.deepEqual(empty.map((l) => l.x_is_main), [true, false]);
});
