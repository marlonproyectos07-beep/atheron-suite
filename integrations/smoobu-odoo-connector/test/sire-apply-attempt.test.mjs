import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { AUTOMATIONS, SERVER_ACTIONS } from '../src/sire-tra/manifest.mjs';
import { BASE_ATTEMPT } from '../src/sire-tra/delta-intento-base-2026-12-10.mjs';

/**
 * Automatizacion 212 ("Aplicar intento registrado") endurecida el 10/12/2026. Se ejecuta el Python REAL de
 * sa_apply_attempt, sa_line_guard y sa_claim con un ORM minimo (sin datos personales). El fallo reproducido en la copia
 * del 09/12 (intento creado a mano con canal API TRA: acompanante de incierto a aceptado solo con fechas) se reproduce
 * aqui con el codigo de main y se comprueba que el codigo nuevo lo rechaza.
 */
const code = (x) => SERVER_ACTIONS.find((s) => s.xmlid === x).code;
const NEW = code('sa_apply_attempt');
const OLD = BASE_ATTEMPT.actions.sa_apply_attempt.code;
const GUARD = code('sa_line_guard');
const CLAIM_CODE = code('sa_claim');

const HARNESS = String.raw`import sys, json
class UserError(Exception): pass
spec = json.loads(sys.stdin.buffer.read().decode('utf-8'))
class Empty:
    def __bool__(self): return False
    def __len__(self): return 0
    def __getattr__(self, k): return False
class RecSet(list):
    def filtered(self, fn): return RecSet([x for x in self if fn(x)])
    def write(self, vals):
        for x in self: x.write(vals)
    def __getattr__(self, k):
        if len(self) == 1: return getattr(self[0], k)
        if not self: return False
        raise AttributeError(k)
class User:
    def __init__(self, uid, admin): self.id, self.admin = uid, admin
    def has_group(self, g): return g == 'base.group_system' and self.admin
class Rec:
    def __init__(self, d): object.__setattr__(self, 'd', d)
    def __getattr__(self, k): return self.d.get(k, False)
    def __getitem__(self, k): return self.d.get(k, False)
    def __bool__(self): return True
    def write(self, vals): self.d.update(vals); self.d.setdefault('_writes', []).append(sorted(vals))
LINES = {}
for l in spec.get('lines', []): LINES[l['id']] = Rec(dict(l))
ORDER = Rec({'x_guest_line_ids': RecSet(LINES.values())})
for l in LINES.values(): l.d['x_sale_order_id'] = ORDER
ATTEMPTS = [Rec(dict(a)) for a in spec.get('history', [])]
CLAIMS = []
def claim_rec(c):
    c = dict(c)
    if isinstance(c.get('x_user_id'), int): c['x_user_id'] = User(c['x_user_id'], True)
    return Rec(c)
def match(rec, dom):
    for f, op, v in dom:
        x = rec.d.get(f, False)
        if f == 'x_guest_line_id': x = x.id if isinstance(x, Rec) else x
        if op == '=' and x != v: return False
        if op == '!=' and x == v: return False
    return True
class Model:
    def __init__(self, name): self.name = name
    def sudo(self): return self
    def __bool__(self): return False
    def __getattr__(self, k): return False
    def get_param(self, k): return spec.get('params', {}).get(k, False)
    def rows(self): return CLAIMS if self.name == 'x_report_claim' else ATTEMPTS if self.name == 'x_report_attempt' else list(LINES.values())
    def search_count(self, dom): return len([l for l in self.rows() if match(l, dom)])
    def search(self, dom, order=None, limit=None):
        rows = sorted([a for a in self.rows() if match(a, dom)], key=lambda a: -a.d['id'])
        return RecSet(rows[:limit] if limit else rows)
    def create(self, vals):
        r = claim_rec(dict(vals, id=500 + len(CLAIMS)))
        CLAIMS.append(r)
        return r
class Cr:
    def now(self): return 'NOW'
class Env:
    def __init__(self, uid, ctx): self.uid, self.context, self.cr = uid, ctx, Cr()
    def __getitem__(self, k): return Model(k)
out = []
for c in spec['cases']:
    for l in spec.get('lines', []): LINES[l['id']].d.clear(); LINES[l['id']].d.update(l); LINES[l['id']].d['x_sale_order_id'] = ORDER
    for lid, patch in c.get('patch', {}).items(): LINES[int(lid)].d.update(patch)
    del ATTEMPTS[:]
    ATTEMPTS.extend(Rec(dict({'create_date': 'ANTES'}, **a)) for a in c.get('history', []))
    del CLAIMS[:]
    CLAIMS.extend(claim_rec(x) for x in c.get('claims', spec.get('claims', [])))
    line = LINES[c['line']]
    env = Env(c.get('uid', 2), c.get('context', {}))
    ctx = {'env': env, 'UserError': UserError}
    if c['kind'] == 'apply':
        a = dict(c['attempt'])
        uid, admin = a.pop('uid', 2), a.pop('admin', True)
        if isinstance(a.get('x_evidence'), str): a['x_evidence'] = a['x_evidence'].encode('ascii')
        a.update({'id': 1000, 'x_guest_line_id': line, 'create_uid': User(uid, admin), 'create_date': 'NOW'})
        att = Rec(a)
        ATTEMPTS.append(Rec(dict(a, x_guest_line_id=line.id)))
        ctx['records'] = [att]
    elif c['kind'] == 'guard':
        ctx['records'] = [line]
        old = c.get('old')
        env.context = {'old_values': {line.id: old}} if old is not None else {}
    elif c['kind'] == 'claim':
        env.context = {'ath_system': 'tra', 'ath_run_ref': c['ref']}
        ctx['records'] = [line]
    try:
        exec(c['code'], ctx)
        err = None
    except UserError as e:
        err = str(e)
    d = line.d
    res = {'error': err, 'tra': d.get('x_tra_state'), 'sire_in': d.get('x_sire_in_state'), 'ext': d.get('x_tra_external_id') or False, 'in': d.get('x_tra_rep_checkin') or False, 'claim': d.get('x_claim_ref') or False, 'last_error': d.get('x_last_error') or False}
    if c['kind'] == 'claim': res['claimed'] = ctx.get('action')
    res['claims'] = ['%s:%s:%s:%s:%s:%s' % (x.d['x_guest_line_id'], x.d['x_system'], x.d['x_run_ref'], x.d['x_user_id'].id, x.d['x_state'], x.d.get('x_attempt_id') or '') for x in CLAIMS]
    out.append(res)
print(json.dumps(out))`;

const b64 = (buf) => buf.toString('base64');
const pad = Buffer.alloc(3000, 7);
export const EVIDENCE = {
  pdf: b64(Buffer.concat([Buffer.from('%PDF-1.4\n'), pad])),
  png: b64(Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), pad])),
  jpg: b64(Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), pad])),
  txt: b64(Buffer.from('cualquier texto '.repeat(200))),
  tinyPng: b64(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3])),
};

const MAIN = { id: 8, x_is_main: true, x_tra_state: 'en_envio', x_sire_in_state: 'no_aplica', x_sire_out_state: 'no_aplica', x_arrival_date: '2026-11-10', x_departure_date: '2026-11-12', x_claim_ref: false };
const COMP = { id: 15, x_is_main: false, x_tra_state: 'incierto', x_sire_in_state: 'no_aplica', x_sire_out_state: 'no_aplica', x_arrival_date: '2026-11-10', x_departure_date: '2026-11-12', x_claim_ref: false };
// reclamos abiertos por defecto: los crea la accion de reclamo (registro x_report_claim), no un campo de la ficha
const CLAIM = (line, run = 'R1', extra = {}) => ({ id: 400 + line, x_guest_line_id: line, x_system: 'tra', x_run_ref: run, x_user_id: 2, x_state: 'abierto', ...extra });
const CLAIMS = [CLAIM(8), CLAIM(15)];
const API_OK = { x_system: 'tra', x_channel: 'api_tra', x_result: 'aceptado', x_external_id: '101', x_http_status: 201, x_error_code: false, x_reported_checkin: '2026-11-10', x_reported_checkout: '2026-11-12', x_run_ref: 'R1' };
const MANUAL_OK = { x_system: 'tra', x_channel: 'portal_manual', x_result: 'aceptado', x_external_id: '101', x_reported_checkin: '2026-11-10', x_reported_checkout: '2026-11-12', x_evidence: EVIDENCE.pdf, x_evidence_name: 'consulta-tra.pdf' };

function run(cases, lines = [MAIN, COMP], params = {}, claims = CLAIMS) {
  return JSON.parse(execFileSync('python3', ['-I', '-c', HARNESS], { input: JSON.stringify({ lines, params, cases, claims }), encoding: 'utf8' }));
}
const hasPython = (() => { try { execFileSync('python3', ['--version']); return true; } catch { return false; } })();
const apply = (attempt, opts = {}) => ({ kind: 'apply', code: opts.code || NEW, line: opts.line || 8, attempt, patch: opts.patch || {}, history: opts.history || [], ...(opts.claims ? { claims: opts.claims } : {}) });

test('FALLO REPRODUCIDO: con el codigo de main un intento a mano con canal API TRA acepta sin respuesta de TRA; con el nuevo no', { skip: !hasPython }, () => {
  // Acompanante incierto -> aceptado solo con fechas (intento 17 de la copia del 09/12), creado por un usuario sin reclamo.
  const forgedCompanion = { x_system: 'tra', x_channel: 'api_tra', x_result: 'aceptado', x_reported_checkin: '2026-11-10', x_reported_checkout: '2026-11-12', uid: 7, admin: false };
  // Principal en envio: basta escribir un codigo a mano.
  const forgedMain = { ...forgedCompanion, x_external_id: '999', x_run_ref: 'OTRA' };
  const r = run([
    apply(forgedCompanion, { code: OLD, line: 15 }),
    apply(forgedMain, { code: OLD, line: 8 }),
    apply(forgedCompanion, { line: 15 }),
    apply(forgedMain, { line: 8 }),
  ]);
  assert.equal(r[0].error, null); assert.equal(r[0].tra, 'aceptado', 'main: el fallo existe');
  assert.equal(r[1].error, null); assert.equal(r[1].ext, '999', 'main: codigo tecleado aceptado');
  assert.match(r[2].error, /Transición no permitida: incierto -> aceptado|reclamo|administrador|soporte/); assert.equal(r[2].tra, 'incierto');
  assert.match(r[3].error, /administrador/); assert.equal(r[3].tra, 'en_envio'); assert.equal(r[3].ext, false);
});

test('API TRA: solo el reclamo abierto (accion de reclamo) del mismo usuario administrador y la respuesta prevista en el contrato', { skip: !hasPython }, () => {
  const r = run([
    apply(API_OK),
    apply({ ...API_OK, x_run_ref: 'R2' }),
    apply({ ...API_OK, x_run_ref: false }),
    apply({ ...API_OK, uid: 3 }), // otro administrador: el reclamo es de uid 2
    apply({ ...API_OK, uid: 2, admin: false }),
    apply({ ...API_OK, x_http_status: 500 }),
    apply({ ...API_OK, x_external_id: 'abc' }),
    apply({ ...API_OK, x_external_id: ' 101' }),
    apply({ ...API_OK, x_error_code: 'X' }),
    apply({ ...API_OK, x_reported_checkout: '2026-11-13' }),
    apply(API_OK, { patch: { 8: { x_tra_state: 'incierto' } } }),
    apply(API_OK, { patch: { 8: { x_departure_date: false } } }),
  ]);
  assert.deepEqual([r[0].error, r[0].tra, r[0].ext, r[0].in], [null, 'aceptado', '101', '2026-11-10']);
  assert.deepEqual(r[0].claims, ['8:tra:R1:2:cerrado:1000', '15:tra:R1:2:abierto:'], 'el reclamo queda cerrado por el resultado');
  const why = ['reclamo', 'reclamo', 'reclamo', 'administrador', '2xx', '2xx', '2xx', '2xx', 'fechas enviadas', 'reclamo abierto', 'salida real'];
  why.forEach((w, i) => { assert.match(r[i + 1].error, new RegExp(w), `caso ${i + 1}`); assert.equal(r[i + 1].ext, false); });
  assert.equal(r[10].tra, 'incierto', 'un incierto nunca pasa a aceptado por API');
});

test('API TRA: rechazado, incierto y error previo coherentes con el contrato; sin reenvio automatico', { skip: !hasPython }, () => {
  const base = { ...API_OK, x_external_id: false };
  const r = run([
    apply({ ...base, x_result: 'rechazado', x_http_status: 401, x_error_code: 'TRA_AUTH_REJECTED' }),
    apply({ ...base, x_result: 'rechazado', x_http_status: 429, x_error_code: 'HTTP_429' }),
    apply({ ...base, x_result: 'rechazado', x_http_status: 400, x_error_code: false }),
    apply({ ...base, x_result: 'incierto', x_http_status: 503, x_error_code: 'HTTP_503' }),
    apply({ ...base, x_result: 'incierto', x_http_status: 0, x_error_code: 'TIMEOUT' }),
    apply({ ...base, x_result: 'incierto', x_http_status: 201, x_error_code: 'RESPUESTA_SIN_CODIGO', x_external_id: '5' }),
    apply({ ...base, x_result: 'error_previo', x_http_status: 0, x_error_code: 'DATOS_INCOMPLETOS:motivo', x_reported_checkin: false, x_reported_checkout: false }),
    apply({ ...base, x_result: 'error_previo', x_http_status: 500, x_error_code: 'X', x_reported_checkin: false, x_reported_checkout: false }),
    apply({ ...base, x_result: 'no_recibido', x_error_code: 'X' }, { patch: { 8: { x_tra_state: 'incierto' } } }),
    apply({ ...base, x_result: 'enviado' }),
  ]);
  assert.equal(r[0].error, null); assert.equal(r[0].tra, 'rechazado'); assert.equal(r[0].last_error, 'TRA_AUTH_REJECTED');
  assert.match(r[1].error, /4xx/); assert.match(r[2].error, /4xx/);
  assert.equal(r[3].tra, 'incierto'); assert.equal(r[4].tra, 'incierto');
  assert.match(r[5].error, /ningún identificador/);
  assert.equal(r[6].error, null); assert.equal(r[6].tra, 'pendiente', 'error previo (no se envio nada) vuelve a pendiente');
  assert.match(r[7].error, /sin respuesta HTTP|no tiene respuesta HTTP/);
  assert.match(r[8].error, /reclamo abierto/, 'un "no recibido" nunca llega por API: la linea no esta en envio');
  assert.match(r[9].error, /no se registra por API/);
});

test('simulador: solo en una copia neutralizada (database.is_neutralized)', { skip: !hasPython }, () => {
  const sim = { ...API_OK, x_channel: 'simulador' };
  const prod = run([apply(sim)]);
  const copy = run([apply(sim)], [MAIN, COMP], { 'database.is_neutralized': 'True' });
  assert.match(prod[0].error, /copia de pruebas neutralizada/); assert.equal(prod[0].tra, 'en_envio');
  assert.equal(copy[0].error, null); assert.equal(copy[0].tra, 'aceptado');
});

test('resolucion manual: soporte real (contenido PDF/PNG/JPG, no solo el nombre) y su referencia', { skip: !hasPython }, () => {
  const inc = { patch: { 8: { x_tra_state: 'incierto' } } };
  const r = run([
    apply(MANUAL_OK, inc),
    apply({ ...MANUAL_OK, x_evidence: EVIDENCE.png, x_evidence_name: 'pantalla.PNG' }, inc),
    apply({ ...MANUAL_OK, x_evidence: EVIDENCE.jpg, x_evidence_name: 'foto.jpeg' }, inc),
    apply({ ...MANUAL_OK, x_evidence: EVIDENCE.txt, x_evidence_name: 'consulta.pdf' }, inc),
    apply({ ...MANUAL_OK, x_evidence_name: 'consulta.txt' }, inc),
    apply({ ...MANUAL_OK, x_evidence_name: false }, inc),
    apply({ ...MANUAL_OK, x_evidence: EVIDENCE.tinyPng, x_evidence_name: 'x.png' }, inc),
    apply({ ...MANUAL_OK, x_evidence: false }, inc),
    apply({ ...MANUAL_OK, x_external_id: false }, inc),
    apply({ ...MANUAL_OK, x_external_id: 'ok-portal' }, inc),
    apply({ ...MANUAL_OK, x_reported_checkin: '2026-11-09' }, inc),
    apply({ ...MANUAL_OK, x_reported_checkout: false }, inc),
  ]);
  for (const i of [0, 1, 2]) { assert.equal(r[i].error, null, `caso ${i}`); assert.equal(r[i].tra, 'aceptado'); assert.equal(r[i].ext, '101'); }
  for (const i of [3, 4, 5, 6, 7]) { assert.match(r[i].error, /soporte/, `caso ${i}`); assert.equal(r[i].tra, 'incierto'); }
  assert.match(r[8].error, /código numérico/); assert.match(r[9].error, /código numérico/);
  assert.match(r[10].error, /llegada y la salida reales/); assert.match(r[11].error, /llegada y la salida reales/);
});

test('resolucion manual "no recibido" o "rechazado" exige soporte y referencia; un error previo de TRA no se registra a mano', { skip: !hasPython }, () => {
  const inc = { patch: { 8: { x_tra_state: 'incierto' } } };
  const nr = { x_system: 'tra', x_channel: 'portal_manual', x_result: 'no_recibido', x_evidence: EVIDENCE.png, x_evidence_name: 'portal.png', x_note: 'Consulta portal PMS 10/12 10:15: sin registro' };
  const r = run([
    apply(nr, inc),
    apply({ ...nr, x_note: 'corta' }, inc),
    apply({ ...nr, x_evidence: false }, inc),
    apply({ ...nr, x_result: 'rechazado' }, inc),
    apply({ ...nr, x_result: 'rechazado', x_evidence: EVIDENCE.txt, x_evidence_name: 'portal.png' }, inc),
    apply({ x_system: 'tra', x_channel: 'portal_manual', x_result: 'error_previo', x_error_code: 'NO_ENVIADO' }),
    apply({ x_system: 'tra', x_channel: 'portal_manual', x_result: 'incierto', x_error_code: 'SIN_RESPUESTA' }),
  ]);
  assert.equal(r[0].error, null); assert.equal(r[0].tra, 'pendiente');
  assert.match(r[1].error, /Nota/); assert.match(r[2].error, /soporte/);
  assert.equal(r[3].error, null); assert.equal(r[3].tra, 'rechazado');
  assert.match(r[4].error, /soporte/);
  assert.match(r[5].error, /solo lo registra el emisor/); assert.equal(r[5].tra, 'en_envio');
  assert.equal(r[6].error, null); assert.equal(r[6].tra, 'incierto');
});

test('correspondencia intento-huesped-movimiento-codigo: canal por sistema, principal, codigo unico', { skip: !hasPython }, () => {
  const compApi = { ...API_OK, x_external_id: '202' };
  const main101 = { x_tra_state: 'aceptado', x_tra_external_id: '101', x_claim_ref: 'R1@2' };
  const r = run([
    apply(compApi, { line: 15, patch: { 15: { x_tra_state: 'en_envio' } } }),
    apply(compApi, { line: 15, patch: { 15: { x_tra_state: 'en_envio' }, 8: main101 } }),
    apply({ ...MANUAL_OK, x_channel: 'archivo_sire' }),
    apply({ ...API_OK, x_system: 'sire_entrada' }, { patch: { 8: { x_sire_in_state: 'en_envio' } } }),
    apply(API_OK, { patch: { 8: { x_tra_external_id: '555' } } }),
    apply(API_OK, { patch: { 15: { x_tra_external_id: '101' } } }),
  ]);
  assert.match(r[0].error, /principal de la estancia/); assert.equal(r[0].tra, 'en_envio');
  assert.equal(r[1].error, null); assert.equal(r[1].tra, 'aceptado'); assert.equal(r[1].ext, false, 'el codigo del acompanante queda en su intento');
  assert.match(r[2].error, /canal archivo_sire no corresponde a tra/);
  assert.match(r[3].error, /canal api_tra no corresponde a sire_entrada/);
  assert.match(r[4].error, /no coincide con el ya registrado/);
  assert.match(r[5].error, /otro huésped/);
});

test('SIRE: carga marcada (archivo o portal) sin soporte; aceptado manual con fecha del movimiento y referencia', { skip: !hasPython }, () => {
  const foreign = { ...MAIN, x_sire_in_state: 'en_envio', x_sire_out_state: 'no_aplica', x_tra_state: 'pendiente', x_departure_date: false, x_claim_ref: 'archivo-sire' };
  const mark = { x_system: 'sire_entrada', x_channel: 'archivo_sire', x_result: 'enviado' };
  const acc = { x_system: 'sire_entrada', x_channel: 'portal_manual', x_result: 'aceptado', x_external_id: 'SIRE-77', x_reported_checkin: '2026-11-10', x_evidence: EVIDENCE.pdf, x_evidence_name: 'sire.pdf' };
  const r = run([
    apply(mark),
    apply({ ...mark, x_channel: 'portal_manual' }, { patch: { 8: { x_sire_in_state: 'pendiente' } } }),
    apply(acc, { patch: { 8: { x_sire_in_state: 'enviado' } } }),
    apply({ ...acc, x_reported_checkin: '2026-11-11' }, { patch: { 8: { x_sire_in_state: 'enviado' } } }),
    apply({ ...acc, x_external_id: 'ab' }, { patch: { 8: { x_sire_in_state: 'enviado' } } }),
    apply({ x_system: 'sire_entrada', x_channel: 'archivo_sire', x_result: 'error_previo', x_error_code: 'ARCHIVO_NO_CARGADO' }),
    apply({ x_system: 'sire_salida', x_channel: 'portal_manual', x_result: 'enviado' }, { patch: { 8: { x_sire_out_state: 'pendiente' } } }),
  ], [foreign]);
  assert.equal(r[0].error, null); assert.equal(r[0].sire_in, 'enviado');
  assert.equal(r[1].error, null); assert.equal(r[1].sire_in, 'enviado');
  assert.equal(r[2].error, null); assert.equal(r[2].sire_in, 'aceptado');
  assert.match(r[3].error, /llegada real/); assert.match(r[4].error, /referencia/);
  assert.equal(r[5].error, null); assert.equal(r[5].sire_in, 'pendiente', 'SIRE: un archivo no cargado vuelve a pendiente');
  assert.match(r[6].error, /salida real/);
});

test('repeticion: el mismo resultado no se aplica dos veces y nada sale de "aceptado"', { skip: !hasPython }, () => {
  const done = { patch: { 8: { x_tra_state: 'aceptado', x_tra_external_id: '101', x_tra_rep_checkin: '2026-11-10', x_tra_rep_checkout: '2026-11-12' } } };
  const r = run([
    apply(API_OK, done),
    apply(MANUAL_OK, done),
    apply({ ...MANUAL_OK, x_result: 'no_recibido', x_note: 'consulta en el portal sin registro' }, done),
    apply({ ...API_OK, x_result: 'incierto', x_external_id: false, x_error_code: 'X' }, { patch: { 8: { x_tra_state: 'incierto' } } }),
  ]);
  for (const x of r) { assert.match(x.error, /Transición no permitida/); }
  assert.equal(r[0].tra, 'aceptado'); assert.equal(r[3].tra, 'incierto');
});

test('reclamo: crea un registro de reclamo (ejecucion y usuario) y no toca x_claim_ref, que queda para el archivo SIRE', { skip: !hasPython }, () => {
  const r = run([
    { kind: 'claim', code: CLAIM_CODE, line: 8, ref: 'gha-1-2', uid: 2, patch: { 8: { x_tra_state: 'pendiente', x_claim_ref: 'archivo-sire', x_sire_in_state: 'en_envio' } }, claims: [CLAIM(8, 'VIEJO')] },
    { kind: 'claim', code: CLAIM_CODE, line: 8, ref: 'gha-1-3', uid: 2, patch: { 8: { x_tra_state: 'incierto' } }, claims: [] },
  ]);
  assert.equal(r[0].error, null); assert.equal(r[0].tra, 'en_envio'); assert.deepEqual(r[0].claimed, { claimed: [8] });
  assert.equal(r[0].claim, 'archivo-sire', 'el archivo SIRE de la misma ficha no se pisa');
  assert.equal(r[0].sire_in, 'en_envio');
  assert.deepEqual(r[0].claims, ['8:tra:VIEJO:2:sustituido:', '8:tra:gha-1-2:2:abierto:']);
  assert.deepEqual(r[1].claimed, { claimed: [] }, 'no reclama un incierto'); assert.deepEqual(r[1].claims, []);
});

test('escribir campos no simula un envio: sin registro de reclamo abierto no se aplica un resultado API', { skip: !hasPython }, () => {
  const forgedField = { claims: [], patch: { 8: { x_claim_ref: 'R1@2' } } }; // ejecucion@usuario escrita a mano en la ficha
  const r = run([
    apply(API_OK, forgedField),
    apply(API_OK, { claims: [CLAIM(8, 'R1', { x_state: 'cerrado' })] }),
    apply(API_OK, { claims: [CLAIM(8, 'R1', { x_state: 'sustituido' }), CLAIM(8, 'R2', { id: 900 })] }),
    apply(API_OK, { claims: [CLAIM(8, 'R1', { x_user_id: 3 })] }),
    apply({ ...API_OK, x_system: 'tra' }, { claims: [CLAIM(8, 'R1', { x_system: 'sire_entrada' })] }),
  ]);
  for (const x of r) { assert.match(x.error, /reclamo abierto/); assert.equal(x.tra, 'en_envio'); assert.equal(x.ext, false); }
});

test('SIRE y TRA de la misma ficha, en los dos ordenes: ninguno pisa ni bloquea al otro', { skip: !hasPython }, () => {
  const foreign = { ...MAIN, x_sire_in_state: 'pendiente', x_sire_out_state: 'pendiente', x_tra_state: 'pendiente' };
  const mark = { x_system: 'sire_salida', x_channel: 'archivo_sire', x_result: 'enviado' };
  const both = { 8: { x_sire_out_state: 'en_envio', x_claim_ref: 'archivo-sire', x_tra_state: 'en_envio' } };
  const r = run([
    // orden 1: archivo SIRE generado y luego reclamo TRA; el resultado TRA se aplica y el SIRE sigue en envio
    { kind: 'claim', code: CLAIM_CODE, line: 8, ref: 'R1', patch: { 8: { x_sire_out_state: 'en_envio', x_claim_ref: 'archivo-sire' } }, claims: [] },
    apply(API_OK, { patch: both }),
    apply(mark, { patch: both }),
    // orden 2: reclamo TRA y luego archivo SIRE (lo que antes cambiaba x_claim_ref y rechazaba el resultado TRA)
    apply({ ...API_OK, x_result: 'incierto', x_external_id: false, x_error_code: 'HTTP_503', x_http_status: 503 }, { patch: both }),
    { kind: 'guard', code: GUARD, line: 8, patch: both, old: { x_sire_out_state: 'pendiente' } },
    { kind: 'guard', code: GUARD, line: 8, patch: { 8: { x_sire_out_state: 'en_envio', x_claim_ref: 'otra-cosa', x_tra_state: 'pendiente' } }, old: { x_sire_out_state: 'pendiente' }, claims: [] },
  ], [foreign]);
  assert.equal(r[0].error, null); assert.equal(r[0].tra, 'en_envio'); assert.equal(r[0].claim, 'archivo-sire');
  assert.equal(r[1].error, null); assert.equal(r[1].tra, 'aceptado'); assert.equal(r[1].claim, 'archivo-sire');
  assert.equal(r[2].error, null, r[2].error); assert.equal(r[2].tra, 'en_envio', 'el SIRE se completa con TRA en envio');
  assert.equal(r[3].error, null); assert.equal(r[3].tra, 'incierto', 'el incierto se conserva para revision');
  assert.equal(r[4].error, null, 'guardia: SIRE en envio con archivo y TRA en envio con reclamo');
  assert.match(r[5].error, /sin archivo SIRE generado/);
});

test('guardia de la ficha: nadie pone a mano estado, codigo TRA ni fechas aceptadas', { skip: !hasPython }, () => {
  const g = (patch, old, history = [], line = 8) => ({ kind: 'guard', code: GUARD, line, patch: { [line]: patch }, old, history });
  const att = (id, x_result, extra = {}) => ({ id, x_guest_line_id: 8, x_system: 'tra', x_result, ...extra });
  const accepted = att(5, 'aceptado', { x_external_id: '101', x_reported_checkin: '2026-11-10', x_reported_checkout: '2026-11-12', create_date: 'NOW' });
  const okAcc = { x_tra_state: 'aceptado', x_tra_external_id: '101', x_tra_rep_checkin: '2026-11-10', x_tra_rep_checkout: '2026-11-12' };
  const r = run([
    g({ x_tra_state: 'aceptado' }, { x_tra_state: 'pendiente' }), // 0 directo sin resultado
    g(okAcc, { x_tra_state: 'en_envio' }, [accepted]), // 1 escritura del aplicador
    g({ x_tra_state: 'pendiente' }, { x_tra_state: 'incierto' }, [att(5, 'incierto')]), // 2 reabrir un incierto
    g({ x_tra_state: 'no_aplica' }, { x_tra_state: 'pendiente' }), // 3 suprimir la obligacion
    g({ ...okAcc, x_tra_external_id: '999' }, { x_tra_external_id: '101' }, [accepted]), // 4 cambiar el codigo
    g({ ...okAcc, x_tra_rep_checkin: '2026-11-09' }, { x_tra_rep_checkin: '2026-11-10' }, [accepted]), // 5 cambiar fechas aceptadas
    g({ x_tra_state: 'pendiente', x_sire_in_state: 'pendiente', x_sire_out_state: 'no_aplica', x_claim_ref: false }, { x_tra_state: false, x_sire_in_state: false, x_sire_out_state: false }), // 6 llegada
    g({ x_tra_state: 'en_envio' }, { x_tra_state: 'pendiente' }), // 7 reclamo (registro abierto)
    { ...g({ x_tra_state: 'en_envio', x_claim_ref: 'R1@2' }, { x_tra_state: 'pendiente' }), claims: [] }, // 8 en envio con campo escrito y sin registro
    g({ x_tra_state: 'pendiente' }, { x_tra_state: 'en_envio' }, [att(5, 'error_previo', { create_date: 'NOW' })]), // 9 tras error previo
    g({ x_tra_state: 'aceptado', x_tra_external_id: '101' }, null), // 10 crear ya aceptada
    g({ x_tra_state: 'pendiente', x_tra_external_id: '7' }, { x_tra_external_id: false }), // 11 codigo sin aceptar
    g({ x_tra_state: 'rechazado' }, { x_tra_state: 'aceptado' }, [accepted]), // 12 de aceptado a rechazado
    g({ x_tra_state: 'en_envio', x_claim_ref: 'R9@2' }, { x_tra_state: 'enviado' }, [att(5, 'enviado')]), // 13 reenviar un enviado
    g({ x_tra_state: 'pendiente' }, { x_tra_state: 'en_envio' }), // 14 soltar a mano un reclamo (ensayo 10/12): permitiria reenviar
    g({ x_tra_state: 'pendiente' }, { x_tra_state: 'en_envio' }, [att(5, 'error_previo')]), // 15 con un error previo de OTRO ciclo
    g(okAcc, { x_tra_state: 'en_envio' }, [{ ...accepted, create_date: 'ANTES' }]), // 16 aceptado de un intento anterior
  ]);
  const ok = [1, 6, 7, 9];
  r.forEach((x, i) => (ok.includes(i) ? assert.equal(x.error, null, `caso ${i}: ${x.error}`) : assert.match(x.error || '', /Cambio no permitido/, `caso ${i}`)));
  assert.match(r[0].error, /sin un resultado registrado/); assert.match(r[3].error, /pendiente -> no_aplica/);
  assert.match(r[4].error, /código TRA/); assert.match(r[5].error, /fechas aceptadas/); assert.match(r[8].error, /sin un reclamo abierto/);
  assert.match(r[13].error, /enviado -> en_envio sin un resultado registrado ahora/);
  for (const i of [14, 15]) assert.match(r[i].error, /en_envio -> pendiente sin un resultado registrado ahora/, `caso ${i}`);
  assert.match(r[16].error, /en_envio -> aceptado sin un resultado registrado ahora/);
});

test('manifiesto: guardia como automatizacion propia al crear o cambiar estados; 212 sigue al crear el intento', () => {
  const g = AUTOMATIONS.find((a) => a.xmlid === 'au_line_guard');
  assert.equal(g.model, 'x_guests_line'); assert.equal(g.trigger, 'on_create_or_write'); assert.equal(g.action, 'sa_line_guard'); assert.equal(g.domain, '');
  assert.deepEqual(g.triggerFields, ['x_tra_state', 'x_sire_in_state', 'x_sire_out_state', 'x_tra_external_id', 'x_tra_rep_checkin', 'x_tra_rep_checkout']);
  const a = AUTOMATIONS.find((x) => x.xmlid === 'au_attempt');
  assert.deepEqual([a.model, a.trigger, a.domain, a.action], ['x_report_attempt', 'on_create', '', 'sa_apply_attempt']);
  assert.ok(!/'x_tra_state':/.test(GUARD), 'la guardia no escribe estados');
  assert.ok(!/\.write\(|\bcreate\(|requests|urlopen|mail|message_post|send/.test(GUARD), 'la guardia solo lee y rechaza');
  assert.ok(!/requests|urlopen|mail|message_post|_send|\.create\(/.test(NEW), 'aplicar no envia ni crea nada');
});
