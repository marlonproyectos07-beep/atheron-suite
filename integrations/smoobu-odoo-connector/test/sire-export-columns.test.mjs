import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { SERVER_ACTIONS } from '../src/sire-tra/manifest.mjs';

// Orden de columnas leido en el portal SIRE (Cargar Informacion > Alojamiento > Cargar Archivo), 22/12/2026.
const PORTAL = ['hotel', 'ciudad', 'tipodoc', 'numero', 'nacionalidad', 'apellido1', 'apellido2', 'nombres', 'movimiento', 'fecha', 'procedencia', 'destino', 'nacimiento'];
const HARNESS = String.raw`import sys, json, datetime, base64
class UserError(Exception): pass
class O:
    def __init__(s, **k): s.__dict__.update(k)
    def __getitem__(s, k): return getattr(s, k)
    def __len__(s): return 1
    def write(s, v): s.__dict__.update(v)
made = []
class Att:
    def create(s, v): made.append(v); return O(id=1)
class Tz:
    def localize(s, d): return d
class Set(list):
    def mapped(s, f): return est
est = O(x_sire_export_enabled=True, x_sire_codes_verified=True, x_sire_date_format='%d/%m/%Y', x_sire_company_code='111', x_sire_city_code='222', x_sire_move_in_code='E', x_sire_move_out_code='S', x_sire_encoding=False, x_code='T', id=1)
r = O(id=9, x_is_foreign=True, x_sire_in_state='pendiente', x_sire_out_state='pendiente', x_arrival_date=datetime.date(2026, 1, 2), x_departure_date=None, x_doc_type_id=O(x_sire_code='3'), x_identity_number='AB1', x_nationality=O(x_sire_code='23'), x_surname_1='UNO', x_surname_2=False, x_given_names='ANA', x_origin_country_id=O(x_sire_code='31'), x_destination_country_id=O(x_sire_code='41'), x_birth_date=datetime.date(1990, 3, 4), x_lock_rev=0, x_claim_ref=False)
g = {'records': Set([r]), 'env': {'ir.attachment': Att()}, 'UserError': UserError, 'datetime': datetime, 'timezone': lambda n: Tz(), 'b64encode': base64.b64encode}
exec(sys.stdin.read(), g)
print(json.dumps({'txt': base64.b64decode(made[0]['datas']).decode(), 'state': r.x_sire_in_state}))`;

test('el TXT respeta las 13 columnas del portal, tabuladas, con segundo apellido vacio', () => {
  const code = SERVER_ACTIONS.find((s) => s.xmlid === 'sa_sire_export').code;
  const out = JSON.parse(execFileSync('python3', ['-c', HARNESS], { input: code }).toString());
  const cols = out.txt.replace(/\r\n$/, '').split('\t');
  assert.equal(cols.length, PORTAL.length);
  assert.deepEqual(cols, ['111', '222', '3', 'AB1', '23', 'UNO', '', 'ANA', 'E', '02/01/2026', '31', '41', '04/03/1990']);
  assert.equal(out.state, 'en_envio');
});
