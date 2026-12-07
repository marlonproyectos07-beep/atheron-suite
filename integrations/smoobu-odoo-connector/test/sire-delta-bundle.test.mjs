import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import vm from 'node:vm';
import { NS, SERVER_ACTIONS } from '../src/sire-tra/manifest.mjs';
import { BASE_SIRE_EXPORT } from '../src/sire-tra/delta-sire-base-2026-12-07.mjs';

// Ensayo del PAQUETE real de produccion (scripts/sire-tra-prod-bundle.mjs), el mismo archivo que se pegaria en la consola
// de atheron1, contra un Odoo simulado por /web/dataset/call_kw con el estado leido de produccion el 06/12/2026.
const catalog = JSON.parse(readFileSync(new URL('../sire-catalog.json', import.meta.url), 'utf8'));
const DOCS = [[4, 'rut'], [5, 'national_citizen_id'], [6, 'civil_registration'], [7, 'id_card'], [8, 'foreign_colombian_card'], [9, 'foreign_resident_card'], [2, 'passport'], [10, 'PEP'], [3, 'foreign_id_card'], [11, 'external_id'], [12, 'niup_id'], [13, 'PPT'], [1, 'vat']];

function fakeProd() {
  const t = {
    'ir.model.data': [{ id: 1, module: NS, name: 'sa_sire_export', model: 'ir.actions.server', res_id: 2028 }],
    'ir.actions.server': [{ id: 2028, code: BASE_SIRE_EXPORT }],
    x_establishment: [{ id: 1, x_code: 'RNT-235267', x_sire_company_code: '119520', x_sire_city_code: '25899', x_sire_move_in_code: false, x_sire_move_out_code: false, x_sire_date_format: false, x_sire_encoding: false, x_sire_codes_verified: false, x_sire_export_enabled: false }],
    'l10n_latam.identification.type': DOCS.map(([id, k]) => ({ id, l10n_co_document_code: k, x_sire_code: false })),
    'res.country': [...Object.keys(catalog.countries), 'XI'].map((code, i) => ({ id: 1000 + i, code, x_sire_code: false })),
  };
  const writes = [];
  const ok = (r, [f, op, v]) => (op === '=' ? r[f] === v : op === 'in' ? v.includes(r[f]) : op === '=like' ? String(r[f] ?? '').startsWith(v.replace('%', '')) : false);
  async function fetch(url, init) {
    const { params: { model, method, args, kwargs } } = JSON.parse(init.body);
    assert.equal(url, `/web/dataset/call_kw/${model}/${method}`);
    const rows = t[model] || [];
    let result;
    if (method === 'search_read') result = rows.filter((r) => kwargs.domain.every((d) => ok(r, d))).map((r) => Object.fromEntries(kwargs.fields.map((f) => [f, r[f]])));
    else if (method === 'search_count') result = rows.filter((r) => args[0].every((d) => ok(r, d))).length;
    else if (method === 'write') { writes.push([model, args[0][0]]); for (const id of args[0]) Object.assign(rows.find((r) => r.id === id), args[1]); result = true; }
    else throw new Error(`metodo no permitido en el ensayo: ${method}`);
    return { json: async () => ({ jsonrpc: '2.0', result }) };
  }
  return { t, writes, fetch };
}

function loadBundle(win) {
  const dir = mkdtempSync(join(tmpdir(), 'sire-bundle-'));
  const out = join(dir, 'prod.js');
  execFileSync(process.execPath, [new URL('../scripts/sire-tra-prod-bundle.mjs', import.meta.url).pathname, '--out', out]);
  vm.runInNewContext(readFileSync(out, 'utf8'), { window: win, URL, JSON, Object, Array, Set, Map, Promise, Error, String, Number, Date, console, TextEncoder });
  return win.ATH_SIRE_TRA_PROD;
}

test('paquete de produccion: snapshot -> planSire -> applySire -> verifySire -> revertSire deja produccion exacta', async () => {
  const o = fakeProd();
  const before = JSON.parse(JSON.stringify(o.t));
  const win = { location: { hostname: 'atheron1.odoo.com' }, fetch: o.fetch };
  const P = loadBundle(win);
  assert.deepEqual(JSON.parse(JSON.stringify(P.SIRE_CATALOG)), catalog, 'catalogo incluido sin cambios');
  assert.throws(() => P.bootProduction(win, 'si'), /PRODUCTION_NOT_APPROVED/);
  const p = P.bootProduction(win, 'si-aprobado-por-marlon');
  await assert.rejects(p.applySire(), (e) => e.code === 'SNAPSHOT_REQUIRED');
  await p.snapshot();
  await assert.rejects(p.applySire(), (e) => e.code === 'CLEAN_SIRE_PLAN_REQUIRED');
  const plan = await p.planSire(P.SIRE_CATALOG);
  assert.equal(o.writes.length, 0, 'snapshot y plan solo leen');
  assert.deepEqual([plan.blocked.length, plan.changes.length], [0, 258]);
  const backup = p.sireBackup();
  const r = await p.applySire();
  assert.equal(r.applied, 258);
  assert.equal(o.t['ir.actions.server'][0].code, SERVER_ACTIONS.find((s) => s.xmlid === 'sa_sire_export').code);
  assert.deepEqual(JSON.parse(JSON.stringify(await p.verifySire())), { ok: true, changes: 0, blocked: [] });
  await p.revertSire(backup);
  assert.deepEqual(o.t, before, 'reversion exacta');
});

test('paquete fuera de produccion o en otra base: se niega antes de leer', () => {
  const o = fakeProd();
  const win = { location: { hostname: 'atheron1-pruebas-20261125.odoo.com' }, fetch: o.fetch };
  const P = loadBundle(win);
  assert.throws(() => P.bootProduction(win, 'si-aprobado-por-marlon'), /BROWSER_TARGET_NOT_PRODUCTION/);
});
