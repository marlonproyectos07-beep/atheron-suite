import test from 'node:test';
import assert from 'node:assert/strict';
import { NS, SERVER_ACTIONS } from '../src/sire-tra/manifest.mjs';
import { BASE_SIRE_EXPORT } from '../src/sire-tra/delta-sire-base-2026-12-07.mjs';
import { readFileSync } from 'node:fs';
import { SIRE_DELTA_ID, applySire, planSire, revertSire, verifySire } from '../src/sire-tra/delta-sire-2026-12-07.mjs';

// Odoo en memoria con el estado REAL de produccion leido el 06/12/2026 (solo lectura): accion 2028 con el codigo de main
// (sha256 0ea6e929...), establecimiento 1 con empresa 119520 / ciudad 25899 y el resto vacio, 13 tipos de documento con
// sus ids reales y 251 paises (los 250 del catalogo + XI) sin codigo SIRE.
const catalog = JSON.parse(readFileSync(new URL('../sire-catalog.json', import.meta.url), 'utf8'));
const TARGET = SERVER_ACTIONS.find((s) => s.xmlid === 'sa_sire_export').code;
const DOCS = [[4, 'rut'], [5, 'national_citizen_id'], [6, 'civil_registration'], [7, 'id_card'], [8, 'foreign_colombian_card'], [9, 'foreign_resident_card'], [2, 'passport'], [10, 'PEP'], [3, 'foreign_id_card'], [11, 'external_id'], [12, 'niup_id'], [13, 'PPT'], [1, 'vat']];

function prod(over = {}) {
  const t = {
    'ir.model.data': [{ id: 1, module: NS, name: 'sa_sire_export', res_id: 2028 }],
    'ir.actions.server': [{ id: 2028, code: BASE_SIRE_EXPORT }],
    x_establishment: [{ id: 1, x_code: 'RNT-235267', x_sire_company_code: '119520', x_sire_city_code: '25899', x_sire_move_in_code: false, x_sire_move_out_code: false, x_sire_date_format: false, x_sire_encoding: false, x_sire_codes_verified: false, x_sire_export_enabled: false, x_sire_reporter_id: false }],
    'l10n_latam.identification.type': DOCS.map(([id, k]) => ({ id, l10n_co_document_code: k, x_sire_code: false })),
    'res.country': [...Object.keys(catalog.countries), 'XI'].map((code, i) => ({ id: 1000 + i, code, x_sire_code: false })),
  };
  over.mutate?.(t);
  const log = [];
  const match = (r, [f, op, v]) => (op === '=' ? r[f] === v : v.includes(r[f]));
  return {
    t, log,
    async searchRead(model, domain, fields) {
      return (t[model] || []).filter((r) => domain.every((d) => match(r, d))).map((r) => Object.fromEntries(fields.map((f) => [f, r[f]])));
    },
    async write(model, ids, vals) {
      log.push([model, ids[0], Object.keys(vals).join(',')]);
      for (const id of ids) Object.assign(t[model].find((r) => r.id === id), vals);
    },
  };
}
const est = (o) => o.t.x_establishment[0];
const doc = (o, k) => o.t['l10n_latam.identification.type'].find((d) => d.l10n_co_document_code === k);
const country = (o, iso) => o.t['res.country'].find((c) => c.code === iso);

test('catalogo: empresa/ciudad/formato de la guia, 5 tipos de documento y 250 paises numericos sin repetir', () => {
  assert.deepEqual([catalog.company, catalog.city, catalog.moveIn, catalog.moveOut, catalog.dateFormat, catalog.encoding], ['119520', '25899', 'E', 'S', '%d/%m/%Y', 'latin-1']);
  assert.deepEqual(catalog.docTypes, { passport: '3', foreign_resident_card: '5', foreign_id_card: '10', PPT: '52', PEP: '55' });
  const codes = Object.values(catalog.countries);
  assert.equal(codes.length, 250);
  assert.ok(codes.every((c) => /^\d+$/.test(c)));
  assert.equal(new Set(codes).size, 250, 'un codigo SIRE por pais');
  assert.equal(catalog.countries.CO, '169');
  assert.equal(catalog.countries.VE, '850');
  assert.equal(catalog.countries.US, '249');
  assert.equal(catalog.countries.XI, undefined);
});

test('produccion actual: plan limpio, sin escrituras, con el respaldo exacto de lo que se reemplaza', async () => {
  const o = prod();
  const plan = await planSire(o, catalog);
  assert.equal(o.log.length, 0, 'el plan solo lee');
  assert.deepEqual(plan.blocked, []);
  const kinds = plan.changes.reduce((m, c) => ({ ...m, [c.kind]: (m[c.kind] || 0) + 1 }), {});
  assert.deepEqual(kinds, { action: 1, est_config: 1, est_flags: 1, doc: 5, country: 250 });
  assert.equal(plan.backup.action.code, BASE_SIRE_EXPORT);
  assert.equal(plan.backup.countries.length, 250);
  assert.deepEqual(plan.backup.docTypes.map((d) => d.id).sort((a, b) => a - b), [2, 3, 9, 10, 13]);
  assert.equal(plan.backup.est.x_sire_export_enabled, false);
});

test('aplicar: accion, configuracion, documentos, paises y banderas AL FINAL; verificar; repetir no escribe', async () => {
  const o = prod();
  const r = await applySire(o, await planSire(o, catalog));
  assert.deepEqual(r.kinds, { action: 1, est_config: 1, doc: 5, country: 250, est_flags: 1 });
  assert.deepEqual(o.log.at(-1), ['x_establishment', 1, 'x_sire_codes_verified,x_sire_export_enabled'], 'las banderas son la ultima escritura');
  assert.deepEqual(o.log[0], ['ir.actions.server', 2028, 'code']);
  assert.equal(o.t['ir.actions.server'][0].code, TARGET);
  assert.deepEqual([est(o).x_sire_move_in_code, est(o).x_sire_move_out_code, est(o).x_sire_date_format, est(o).x_sire_encoding], ['E', 'S', '%d/%m/%Y', 'latin-1']);
  assert.equal(doc(o, 'foreign_resident_card').x_sire_code, '5');
  assert.equal(doc(o, 'foreign_colombian_card').x_sire_code, false, 'tarjeta de extranjeria sin codigo: la linea se detiene');
  assert.equal(country(o, 'VE').x_sire_code, '850');
  assert.equal(country(o, 'XI').x_sire_code, false);
  assert.equal(est(o).x_sire_reporter_id, false, 'no toca el reportante');
  assert.deepEqual(await verifySire(o, catalog), { ok: true, changes: 0, blocked: [] });
  const n = o.log.length;
  assert.equal((await applySire(o, await planSire(o, catalog))).applied, 0);
  assert.equal(o.log.length, n);
});

test('deriva (codigo de accion, configuracion, documento o pais distinto) -> bloqueado y cero escrituras', async () => {
  const cases = [
    (t) => { t['ir.actions.server'][0].code = BASE_SIRE_EXPORT + '\n# cambio manual'; },
    (t) => { t.x_establishment[0].x_sire_move_in_code = '3'; },
    (t) => { t.x_establishment[0].x_sire_date_format = '%Y-%m-%d'; },
    (t) => { t['l10n_latam.identification.type'].find((d) => d.id === 2).x_sire_code = '41'; },
    (t) => { t['res.country'].find((c) => c.code === 'VE').x_sire_code = '862'; },
    (t) => { t.x_establishment[0].x_sire_company_code = '999999'; },
    (t) => { t['res.country'] = t['res.country'].filter((c) => c.code !== 'US'); },
    (t) => { t['l10n_latam.identification.type'] = t['l10n_latam.identification.type'].filter((d) => d.id !== 13); },
  ];
  for (const mutate of cases) {
    const o = prod({ mutate });
    const plan = await planSire(o, catalog);
    assert.ok(plan.blocked.length >= 1, mutate.toString());
    await assert.rejects(applySire(o, plan), (e) => e.code === 'PLAN_BLOCKED');
    assert.equal(o.log.length, 0);
  }
});

test('reversion: devuelve exactamente produccion (banderas primero) y se niega si algo cambio despues', async () => {
  const o = prod();
  const before = JSON.parse(JSON.stringify(o.t));
  const plan = await planSire(o, catalog);
  const backup = JSON.parse(JSON.stringify(plan.backup));
  await applySire(o, plan);
  const at = o.log.length;
  const r = await revertSire(o, catalog, backup);
  assert.deepEqual(o.log[at], ['x_establishment', 1, 'x_sire_codes_verified,x_sire_export_enabled'], 'apaga primero');
  assert.deepEqual(r, { id: SIRE_DELTA_ID, reverted: ['est', 'action'], countries: 250, docTypes: 5 });
  assert.deepEqual(o.t, before);
  // aplicado y luego alguien cambia un pais: no revierte nada
  const o2 = prod();
  const p2 = await planSire(o2, catalog);
  await applySire(o2, p2);
  country(o2, 'VE').x_sire_code = '862';
  const n = o2.log.length;
  await assert.rejects(revertSire(o2, catalog, p2.backup), (e) => e.code === 'REVERT_NOT_AT_TARGET');
  assert.equal(o2.log.length, n);
  await assert.rejects(revertSire(o2, catalog, { delta: 'otro' }), (e) => e.code === 'BACKUP_REQUIRED');
  await assert.rejects(planSire(o2, null), (e) => e.code === 'CATALOG_REQUIRED');
});
