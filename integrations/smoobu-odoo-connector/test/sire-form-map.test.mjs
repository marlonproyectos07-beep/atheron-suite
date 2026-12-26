import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { SERVER_ACTIONS } from '../src/sire-tra/manifest.mjs';
import { BASE_DEDUP } from '../src/sire-tra/delta-form-dedup-base-2026-12-26.mjs';
import { BASE_FORM_MAP } from '../src/sire-tra/delta-form-map-base-2026-12-08.mjs';

/**
 * Importador del formulario de registro (sa_map, "[SIRE/TRA] Procesar formulario recibido"): pais, departamento y
 * ciudad. Se ejecuta el Python REAL con un ORM minimo (sin Odoo ni red). Caso real del 08/12/2026 (datos sustituidos):
 * en "Ciudad de procedencia" el huesped escribio "Colombia" (un pais) y el codigo anterior lo asigno al municipio
 * COLOMBIA (Huila); "Colombiana" en nacionalidad y pais de residencia no se reconocia.
 */
const NEW = SERVER_ACTIONS.find((s) => s.xmlid === 'sa_map').code;

const PY = String.raw`import sys, json, datetime as _dt
class UserError(Exception): pass
class Rec:
    def __init__(self, d): object.__setattr__(self, 'd', d)
    def __getattr__(self, k): return self.d.get(k, False)
    def __getitem__(self, k): return self.d.get(k, False)
    def write(self, vals): self.d.update(vals)
class Recs(list):
    def __getattr__(self, k):
        if k == 'id': return self[0].id if self else False
        if len(self) != 1: raise ValueError('Expected singleton: ' + k)
        return getattr(self[0], k)
    def write(self, vals):
        for r in self: r.write(vals)
    def unlink(self):
        UNLINKED.extend([r.id for r in self]); del self[:]
CREATED, UNLINKED = [], []
spec = json.loads(sys.stdin.buffer.read().decode('utf-8'))
COUNTRIES = spec['countries']
CITIES = [Rec({'id': c['id'], 'name': c['name'], 'state_id': Rec({'name': c['state']}), 'country_id': Rec({'id': c['country']})}) for c in spec['cities']]
KEYS = list(spec['answers'].keys())
order = Rec({'id': 22317, 'x_guest_line_ids': []})
lines = Recs()
for i, k in enumerate(KEYS):
    a = spec['answers'][k]
    if isinstance(a, dict) and 'suggestion' in a:
        lines.append(Rec({'id': 1000 + i, 'question_id': Rec({'id': 500 + i}), 'skipped': False, 'answer_type': 'suggestion', 'suggested_answer_id': Rec({'value': a['suggestion']})}))
    elif isinstance(a, dict) and 'date' in a:
        lines.append(Rec({'id': 1000 + i, 'question_id': Rec({'id': 500 + i}), 'skipped': False, 'answer_type': 'date', 'value_date': _dt.date.fromisoformat(a['date'])}))
    else:
        lines.append(Rec({'id': 1000 + i, 'question_id': Rec({'id': 500 + i}), 'skipped': False, 'answer_type': 'char_box', 'value_char_box': a}))
ui = Rec({'id': 42, 'x_ath_state': 'invitado', 'x_sale_order_id': order, 'user_input_line_ids': lines, 'x_ath_lock': 0})
class Model:
    def __init__(self, name, lang=None): self.name, self.lang = name, lang
    def sudo(self): return self
    def with_context(self, **kw): return Model(self.name, kw.get('lang'))
    def search(self, domain, limit=None):
        if self.name == 'ir.model.data':
            return Recs([Rec({'res_id': 500 + i, 'name': 'q_' + k}) for i, k in enumerate(KEYS)])
        if self.name == 'res.country':
            if domain and domain[0][0] == 'code':
                return Recs([Rec({'id': c['id']}) for c in COUNTRIES if c['code'] == domain[0][2]][:1])
            return Recs([Rec({'id': c['id'], 'code': c['code'], 'name': c['es'] if self.lang == 'es_419' else c['en']}) for c in COUNTRIES])
        if self.name == 'res.city':
            if domain and domain[0][1] == '=ilike':  # codigo anterior: primera ciudad con ese nombre exacto, sin pais
                return Recs([c for c in CITIES if c.name.lower() == domain[0][2].lower()][:1])
            return Recs(CITIES)
        if self.name == 'l10n_latam.identification.type':
            return Recs([Rec({'id': 5})])
        if self.name == 'survey.user_input':
            return Recs([ui])
        return Recs()
    def create(self, vals):
        CREATED.append(vals); return Rec(dict(vals, id=8 + len(CREATED)))
class Env:
    def __getitem__(self, k): return Model(k)
class DTMod: pass
datetime = DTMod(); datetime.datetime = _dt.datetime; datetime.date = _dt.date; datetime.timedelta = _dt.timedelta
g = {'records': [ui], 'env': Env(), 'UserError': UserError, 'datetime': datetime}
exec(spec['code'], g)
keep = ['x_nationality', 'x_residence_city_id', 'x_residence_text', 'x_residence_country_id', 'x_origin_city_id', 'x_origin_text', 'x_origin_country_id', 'x_destination_country_id', 'x_consent', 'x_travel_reason', 'x_last_error', 'x_data_source']
out = [dict((k, v) for k, v in c.items() if k in keep) for c in CREATED]
sys.stdout.buffer.write(json.dumps({'guests': out, 'state': ui.x_ath_state, 'snapshot': ui.x_ath_snapshot, 'unlinked': len(UNLINKED)}).encode('utf-8'))`;

const COUNTRIES = [
  { id: 49, code: 'CO', es: 'Colombia', en: 'Colombia' }, { id: 238, code: 'VE', es: 'Venezuela', en: 'Venezuela' },
  { id: 10, code: 'AM', es: 'Armenia', en: 'Armenia' }, { id: 233, code: 'US', es: 'Estados Unidos', en: 'United States' },
  { id: 68, code: 'ES', es: 'España', en: 'Spain' }, { id: 121, code: 'KR', es: 'Corea del Sur', en: 'South Korea' },
];
const CITIES = [
  { id: 496, name: 'GIRARDOT', state: 'Cundinamarca', country: 49 }, { id: 615, name: 'COLOMBIA', state: 'Huila', country: 49 },
  { id: 150, name: 'Bogotá D.C.', state: 'Bogotá', country: 49 }, { id: 800, name: 'ARMENIA', state: 'Quindío', country: 49 },
  { id: 900, name: 'MOSQUERA', state: 'Cundinamarca', country: 49 }, { id: 901, name: 'MOSQUERA', state: 'Nariño', country: 49 },
  { id: 950, name: 'Caracas', state: 'Distrito Capital', country: 238 },
];
// Respuestas con la forma real del caso del 08/12 (valores personales sustituidos)
const CASO_FALLO = { p_companions: '0', p_consent: { suggestion: 'Sí, autorizo' }, p_dest_country: 'Colombia', p_doc_type: { suggestion: 'Cédula de ciudadanía (Colombia)' }, p_doc_num: '12345678', p_given: 'AAAA', p_surname1: 'BBBB', p_surname2: 'CCCC', p_birth: { date: '1985-01-01' }, p_nationality: 'Colombiana', p_origin_city: 'Colombia', p_origin_country: 'Colombia', p_reason: 'Visita a familiares o amigos', p_res_city: 'Girardot', p_res_country: 'Colombiana' };

function run(t, code, answers) {
  try { execFileSync('python3', ['--version']); } catch { t.skip('sin python3'); return null; }
  return JSON.parse(execFileSync('python3', ['-I', '-c', PY], { input: JSON.stringify({ code, answers, countries: COUNTRIES, cities: CITIES }), encoding: 'utf8' }));
}

test('REPRODUCE el fallo con el codigo de produccion: "Colombia" como ciudad = municipio de Huila; "Colombiana" no se reconoce', (t) => {
  const r = run(t, BASE_FORM_MAP, CASO_FALLO);
  if (!r) return;
  const g = r.guests[0];
  assert.equal(g.x_origin_city_id, 615, 'procedencia asignada al municipio COLOMBIA (Huila)');
  assert.equal(g.x_nationality, false);
  assert.equal(g.x_residence_country_id, false);
  assert.match(g.x_last_error, /no se reconoció nacionalidad \(Colombiana\)/);
});

test('corregido: pais, departamento y ciudad no se intercambian; "Colombiana" es nacionalidad; respuestas originales intactas', (t) => {
  const r = run(t, NEW, CASO_FALLO);
  if (!r) return;
  const g = r.guests[0];
  assert.equal(g.x_nationality, 49, 'Colombiana -> Colombia');
  assert.equal(g.x_origin_city_id, false, 'un pais en "ciudad" no se convierte en ciudad');
  assert.equal(g.x_origin_text, 'Colombia', 'el texto original se conserva');
  assert.equal(g.x_origin_country_id, 49);
  assert.equal(g.x_residence_country_id, 49, 'pais de residencia desde el gentilicio, con constancia');
  assert.equal(g.x_residence_city_id, 496, 'Girardot dentro de Colombia');
  assert.match(g.x_last_error, /ciudad de procedencia se indicó un país \(Colombia\)/);
  assert.match(g.x_last_error, /país de residencia tomado del gentilicio \(Colombiana\)/);
  assert.doesNotMatch(g.x_last_error, /nacionalidad/);
  assert.equal(g.x_consent, true);
  assert.equal(g.x_data_source, 'formulario');
  assert.equal(r.state, 'procesado');
  assert.match(r.snapshot, /p_origin_city=Colombia/);
  assert.match(r.snapshot, /p_nationality=Colombiana/);
});

test('ciudades: sin tildes, Bogota D.C., homonimos de paises dentro del pais declarado, ambiguas y de otro pais', (t) => {
  const cases = [
    [{ p_res_city: 'Bogota', p_res_country: 'Colombia' }, 150, null],
    [{ p_res_city: 'bogotá d.c.', p_res_country: 'CO' }, 150, null],
    [{ p_res_city: 'Armenia', p_res_country: 'Colombia' }, 800, null],
    [{ p_res_city: 'Mosquera', p_res_country: 'Colombia' }, false, /ciudad de residencia ambigua \(Mosquera\): 2 coincidencias/],
    [{ p_res_city: 'Mosquera, Cundinamarca', p_res_country: 'Colombia' }, 900, null],
    [{ p_res_city: 'Mosquera (Nariño)', p_res_country: 'Colombia' }, 901, null],
    [{ p_res_city: 'Caracas', p_res_country: 'Colombia' }, false, /no se reconoció la ciudad de residencia \(Caracas\)/],
    [{ p_res_city: 'Colombia, Huila', p_res_country: 'Colombia' }, 615, null],
    [{ p_res_city: 'Colombia', p_res_country: '' }, false, /se indicó un país \(Colombia\)/],
  ];
  for (const [over, expected, note] of cases) {
    const r = run(t, NEW, { ...CASO_FALLO, ...over });
    if (!r) return;
    const g = r.guests[0];
    assert.equal(g.x_residence_city_id, expected, JSON.stringify(over));
    assert.equal(g.x_residence_text, over.p_res_city, 'texto original');
    if (note) assert.match(g.x_last_error || '', note, JSON.stringify(over));
  }
});

test('nacionalidad: gentilicios inequivocos si, ambiguos no; nombre, codigo y alias como antes', (t) => {
  const cases = [['Colombiano', 49], ['venezolana', 238], ['Española', 68], ['estadounidense', 233], ['US', 233], ['EEUU', 233], ['Colombia', 49], ['coreana', false], ['Marciana', false]];
  for (const [nat, expected] of cases) {
    const r = run(t, NEW, { ...CASO_FALLO, p_nationality: nat });
    if (!r) return;
    assert.equal(r.guests[0].x_nationality, expected, nat);
    if (expected === false) assert.match(r.guests[0].x_last_error, new RegExp(`no se reconoció nacionalidad \\(${nat}\\)`));
  }
});

// ---- despliegue minimo de la correccion (solo el codigo de sa_map), con deriva y reversion
import { NS } from '../src/sire-tra/manifest.mjs';
import { FORM_MAP_DELTA_ID, applyFormMap, planFormMap, revertFormMap, verifyFormMap } from '../src/sire-tra/delta-form-map-2026-12-08.mjs';
function fakeOdoo(code) {
  const t = { 'ir.model.data': [{ id: 1, module: NS, name: 'sa_map', res_id: 2021 }], 'ir.actions.server': [{ id: 2021, code }] };
  const writes = [];
  return { t, writes,
    async searchRead(m, d, f) { return t[m].filter((r) => d.every(([k, , v]) => r[k] === v)).map((r) => Object.fromEntries(f.map((x) => [x, r[x]]))); },
    async write(m, ids, vals) { writes.push([m, ids[0]]); Object.assign(t[m].find((r) => r.id === ids[0]), vals); } };
}
test('delta del importador: plan de solo lectura, aplica una vez, verifica y revierte exacto; deriva bloquea', async () => {
  const o = fakeOdoo(BASE_FORM_MAP);
  const plan = await planFormMap(o);
  assert.deepEqual([plan.changes.length, plan.blocked.length, o.writes.length], [1, 0, 0]);
  const backup = JSON.parse(JSON.stringify(plan.backup));
  assert.equal((await applyFormMap(o, plan)).applied, 1);
  assert.equal(o.t['ir.actions.server'][0].code, BASE_DEDUP);
  assert.deepEqual(await verifyFormMap(o), { ok: true, blocked: [] });
  assert.equal((await applyFormMap(o, await planFormMap(o))).applied, 0, 'repetir no escribe');
  await revertFormMap(o, backup);
  assert.equal(o.t['ir.actions.server'][0].code, BASE_FORM_MAP);
  const d = fakeOdoo(BASE_FORM_MAP + '\n# cambio manual');
  const p2 = await planFormMap(d);
  assert.equal(p2.blocked[0].reason, 'DRIFT');
  await assert.rejects(applyFormMap(d, p2), (e) => e.code === 'PLAN_BLOCKED');
  assert.equal(d.writes.length, 0);
  await assert.rejects(revertFormMap(fakeOdoo(BASE_FORM_MAP), backup), (e) => e.code === 'REVERT_NOT_AT_TARGET');
  assert.equal(FORM_MAP_DELTA_ID, 'importador-pais-ciudad-2026-12-08');
});
