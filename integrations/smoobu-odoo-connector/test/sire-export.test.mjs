import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { SERVER_ACTIONS } from '../src/sire-tra/manifest.mjs';

/**
 * Exportador SIRE (archivo plano TXT) contra la guia oficial del portal SIRE, leida el 06/12/2026 con la sesion de
 * ATHERON SAS (codigo 119520): 13 columnas separadas por TAB en este orden: codigo del hotel, codigo de ciudad, tipo de
 * documento, numero, nacionalidad, primer apellido, segundo apellido, nombres, tipo de movimiento (E o S), fecha del
 * movimiento (dia/mes/ano), procedencia, destino, fecha de nacimiento. Codigos solo numeros; nombres solo letras.
 * Se ejecuta el Python REAL de sa_sire_export con un ORM minimo (sin Odoo, sin red, sin cargar nada al portal).
 */
const code = SERVER_ACTIONS.find((s) => s.xmlid === 'sa_sire_export').code;
const catalog = JSON.parse(readFileSync(new URL('../sire-catalog.json', import.meta.url), 'utf8'));

const PY = String.raw`import sys, json, base64, datetime as _dt
from zoneinfo import ZoneInfo
class UserError(Exception): pass
class _UTC:
    def localize(self, dt): return dt.replace(tzinfo=ZoneInfo('UTC'))
def timezone(n): return _UTC() if n == 'UTC' else ZoneInfo(n)
class DTMod: pass
datetime = DTMod(); datetime.datetime = _dt.datetime; datetime.date = _dt.date; datetime.timedelta = _dt.timedelta
class Rec:
    def __init__(self, d): object.__setattr__(self, 'd', d)
    def __getattr__(self, k): return self.d.get(k, False)
    def __getitem__(self, k): return self.d.get(k, False)
    def write(self, vals): self.d.update(vals); WRITES.append((self.d.get('id'), sorted(vals)))
class Recs(list):
    def __getattr__(self, k):
        if len(self) != 1: raise ValueError('Expected singleton')
        return getattr(self[0], k)
    def mapped(self, f):
        out = []
        for r in self:
            v = getattr(r, f)
            if v and v not in out: out.append(v)
        return Recs(out)
WRITES, ATT = [], []
class Att:
    def create(self, vals): ATT.append(vals); return Rec({'id': 99})
class Env:
    def __getitem__(self, k): return Att()
spec = json.loads(sys.stdin.buffer.read().decode('utf-8'))
E = spec['est']
est = Rec(dict({'id': 1, 'x_code': 'RNT-235267', 'x_sire_export_enabled': True, 'x_sire_codes_verified': True, 'x_sire_company_code': '119520', 'x_sire_city_code': '25899', 'x_sire_move_in_code': 'E', 'x_sire_move_out_code': 'S', 'x_sire_date_format': '%d/%m/%Y', 'x_sire_encoding': 'latin-1'}, **E))
def P(s): return _dt.datetime.strptime(s, '%Y-%m-%d %H:%M') if s else False
def D(s): return _dt.date.fromisoformat(s) if s else False
def BD(s): return (P(s) - _dt.timedelta(hours=5)).date() if s else False
lines = Recs()
for L in spec['lines']:
    lines.append(Rec({'id': L['id'], 'x_establishment_id': est, 'x_is_foreign': L.get('foreign', True), 'x_sire_in_state': L.get('sire_in', False), 'x_sire_out_state': L.get('sire_out', False),
        'x_doc_type_id': Rec({'x_sire_code': L.get('doc_code', '3')}), 'x_identity_number': L.get('num', 'AB123456'), 'x_nationality': Rec({'x_sire_code': L.get('nat', '850')}),
        'x_surname_1': L.get('s1', 'PEREZ'), 'x_surname_2': L.get('s2', False), 'x_given_names': L.get('names', 'ANA MARIA'),
        'x_arrived_at': P(L.get('arrived')), 'x_departed_at': P(L.get('departed')), 'x_arrival_date': BD(L.get('arrived')), 'x_departure_date': BD(L.get('departed')), 'x_origin_country_id': Rec({'x_sire_code': L.get('orig', '850')}),
        'x_destination_country_id': Rec({'x_sire_code': L.get('dest', '169')}), 'x_birth_date': D(L.get('birth', '1990-05-03')), 'x_lock_rev': 0}))
g = {'records': lines, 'env': Env(), 'UserError': UserError, 'timezone': timezone, 'datetime': datetime, 'b64encode': base64.b64encode}
try:
    exec(spec['code'], g); err = None
except UserError as ex:
    err = str(ex)
data = base64.b64decode(ATT[0]['datas']).decode('latin-1') if ATT else None
sys.stdout.buffer.write(json.dumps({'err': err, 'file': data, 'name': ATT[0]['name'] if ATT else None, 'writes': WRITES, 'states': {str(r.id): [r.x_sire_in_state, r.x_sire_out_state] for r in lines}}).encode('utf-8'))`;

function run(t, lines, est = {}) {
  try { execFileSync('python3', ['--version']); } catch { t.skip('sin python3'); return null; }
  return JSON.parse(execFileSync('python3', ['-I', '-c', PY], { input: JSON.stringify({ code, lines, est }), encoding: 'utf8' }));
}

test('archivo oficial: 13 columnas con TAB, E/S, fechas dia/mes/ano en hora de Bogota, CRLF, sin encabezado, latin-1', (t) => {
  const r = run(t, [
    { id: 1, sire_in: 'pendiente', arrived: '2026-12-07 01:30', s2: 'GÓMEZ', names: 'JOSÉ ÑANDÚ', nat: '850', orig: '850', dest: '169' },
    { id: 2, sire_out: 'pendiente', departed: '2026-12-08 15:00', doc_code: '52', num: '1234567', s1: 'ROJAS', names: 'LUIS', birth: '1985-12-31' },
  ]);
  if (!r) return;
  assert.equal(r.err, null);
  const rows = r.file.split('\r\n');
  assert.equal(rows.at(-1), '', 'termina en CRLF');
  assert.equal(rows.length, 3);
  assert.deepEqual(rows[0].split('\t'), ['119520', '25899', '3', 'AB123456', '850', 'PEREZ', 'GÓMEZ', 'JOSÉ ÑANDÚ', 'E', '06/12/2026', '850', '169', '03/05/1990']);
  assert.deepEqual(rows[1].split('\t'), ['119520', '25899', '52', '1234567', '850', 'ROJAS', '', 'LUIS', 'S', '08/12/2026', '850', '169', '31/12/1985']);
  assert.deepEqual(r.states, { 1: ['en_envio', false], 2: [false, 'en_envio'] });
  assert.match(r.name, /^SIRE_RNT-235267_\d{8}_\d{6}\.txt$/);
});

test('configuracion distinta de la guia (3/4 del formulario web o fecha ISO): no genera nada', (t) => {
  for (const est of [{ x_sire_move_in_code: '3', x_sire_move_out_code: '4' }, { x_sire_date_format: '%Y-%m-%d' }]) {
    const r = run(t, [{ id: 1, sire_in: 'pendiente', arrived: '2026-12-07 01:30' }], est);
    if (!r) return;
    assert.match(r.err, /distinta de la guía oficial/);
    assert.equal(r.file, null);
    assert.deepEqual(r.writes, []);
  }
});

test('datos fuera de la guia se detienen sin corregirlos: digito en nombre, guion en documento, letra no representable, codigo no numerico', (t) => {
  const r = run(t, [
    { id: 1, sire_in: 'pendiente', arrived: '2026-12-07 01:30', names: 'ANA2' },
    { id: 2, sire_in: 'pendiente', arrived: '2026-12-07 01:30', num: 'AB-12' },
    { id: 3, sire_in: 'pendiente', arrived: '2026-12-07 01:30', s1: 'ŁUKASZ' },
    { id: 4, sire_in: 'pendiente', arrived: '2026-12-07 01:30', nat: 'VE' },
    { id: 5, sire_in: 'pendiente', arrived: '2026-12-07 01:30', num: 'A'.repeat(21) },
  ]);
  if (!r) return;
  assert.match(r.err, /linea 5: columna 4 máximo 20 caracteres/, 'el formulario oficial limita el documento a 20');
  assert.match(r.err, /linea 1: columna 8 solo letras/);
  assert.match(r.err, /linea 2: columna 4 solo letras y números/);
  assert.match(r.err, /linea 3: columna 6 caracteres no representables en latin-1/);
  assert.match(r.err, /linea 4: columna 5 solo números/);
  assert.equal(r.file, null);
  assert.deepEqual(r.writes, [], 'ninguna linea queda reclamada');
});

test('no extranjero o sin movimiento pendiente: no genera archivo', (t) => {
  const r = run(t, [{ id: 1, foreign: false, sire_in: 'pendiente', arrived: '2026-12-07 01:30' }, { id: 2 }]);
  if (!r) return;
  assert.match(r.err, /linea 1: no es extranjero/);
  assert.match(r.err, /linea 2: sin movimiento SIRE pendiente/);
  assert.equal(r.file, null);
});

test('catalogo SIRE: tipos de documento y paises del portal oficial, sin codigos repetidos', () => {
  assert.deepEqual(catalog.docTypes, { passport: '3', foreign_resident_card: '5', foreign_id_card: '10', PPT: '52', PEP: '55' });
  const codes = Object.values(catalog.countries);
  assert.equal(codes.length, 250);
  assert.equal(new Set(codes).size, codes.length);
  assert.ok(codes.every((c) => /^\d+$/.test(c)));
  assert.equal(catalog.countries.CO, '169');
  assert.equal(catalog.countries.VE, '850');
  assert.equal(catalog.countries.US, '249');
  assert.equal(catalog.countries.XI, undefined, 'Irlanda del Norte no tiene codigo propio en SIRE');
  assert.equal(catalog.company, '119520');
  assert.equal(catalog.city, '25899');
});
