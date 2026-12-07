import { NS, SERVER_ACTIONS } from './manifest.mjs';
import { BASE_SIRE_EXPORT } from './delta-sire-base-2026-12-07.mjs';

/**
 * Despliegue MINIMO del exportador SIRE (guia oficial del portal, leida el 06/12/2026). Solo toca:
 *  1. el codigo de la accion sa_sire_export (de la version de main a la de esta rama);
 *  2. la configuracion SIRE del establecimiento RNT-235267 (movimiento E/S, fecha dia/mes/ano, codificacion);
 *  3. el codigo SIRE de 5 tipos de documento y de 250 paises (catalogo sire-catalog.json);
 *  4. al final, las banderas "codigos verificados" y "exportador habilitado".
 * No toca el reportante, el titular, automatizaciones, fichas ni reservas. No carga nada al portal SIRE.
 *
 * planSire: solo lecturas. Cada valor actual debe ser el de produccion (vacio o el de main) o ya el objetivo; cualquier
 *   otro valor es deriva y bloquea sin escribir. Devuelve el respaldo exacto de lo que se reemplazaria.
 * applySire: exige un plan limpio. Orden: accion, configuracion, documentos, paises y, por ultimo, banderas.
 * revertSire: solo si todo sigue en el objetivo; apaga primero las banderas y devuelve cada valor del respaldo.
 * El catalogo (sire-catalog.json) se pasa como dato: este modulo va concatenado en el paquete del navegador, sin node:fs.
 */
export const SIRE_DELTA_ID = 'sire-exportador-guia-2026-12-07';
export class SireDeltaError extends Error { constructor(code, detail) { super(code); this.code = code; this.detail = detail; } }

const SIRE_TARGET_CODE = SERVER_ACTIONS.find((s) => s.xmlid === 'sa_sire_export').code;
const SIRE_EST_CODE = 'RNT-235267';
const SIRE_CONFIG_FIELDS = ['x_sire_move_in_code', 'x_sire_move_out_code', 'x_sire_date_format', 'x_sire_encoding'];
const SIRE_FLAGS = ['x_sire_codes_verified', 'x_sire_export_enabled'];
const sireVal = (x) => (x === false || x === null || x === undefined ? '' : String(x));

export async function planSire(odoo, catalog) {
  if (!catalog || !catalog.countries || !catalog.docTypes || !catalog.company || !catalog.city) throw new SireDeltaError('CATALOG_REQUIRED');
  const plan = { id: SIRE_DELTA_ID, changes: [], done: [], blocked: [], backup: { delta: SIRE_DELTA_ID, takenAt: new Date().toISOString(), action: null, est: null, docTypes: [], countries: [] } };
  const block = (item, reason) => plan.blocked.push({ item, reason });
  // 1. accion
  const [imd] = await odoo.searchRead('ir.model.data', [['module', '=', NS], ['name', '=', 'sa_sire_export']], ['res_id']);
  if (!imd) block('sa_sire_export', 'NOT_INSTALLED');
  else {
    const [a] = await odoo.searchRead('ir.actions.server', [['id', '=', imd.res_id]], ['id', 'code']);
    if (!a) block('sa_sire_export', 'NOT_FOUND');
    else if (a.code === SIRE_TARGET_CODE) plan.done.push('action');
    else if (a.code === BASE_SIRE_EXPORT) { plan.changes.push({ kind: 'action', id: a.id }); plan.backup.action = { id: a.id, code: a.code }; }
    else block('sa_sire_export', 'DRIFT');
  }
  // 2. establecimiento
  const ests = await odoo.searchRead('x_establishment', [['x_code', '=', SIRE_EST_CODE]], ['id', 'x_sire_company_code', 'x_sire_city_code', ...SIRE_CONFIG_FIELDS, ...SIRE_FLAGS]);
  if (ests.length !== 1) block(SIRE_EST_CODE, 'ESTABLISHMENT_NOT_UNIQUE');
  else {
    const e = ests[0];
    if (sireVal(e.x_sire_company_code) !== catalog.company || sireVal(e.x_sire_city_code) !== catalog.city) block(SIRE_EST_CODE, 'COMPANY_OR_CITY_DIFFERS');
    const target = { x_sire_move_in_code: catalog.moveIn, x_sire_move_out_code: catalog.moveOut, x_sire_date_format: catalog.dateFormat, x_sire_encoding: catalog.encoding };
    const vals = {};
    for (const f of SIRE_CONFIG_FIELDS) {
      if (sireVal(e[f]) === target[f]) continue;
      if (sireVal(e[f]) !== '') block(`${SIRE_EST_CODE}.${f}`, 'DRIFT');
      else vals[f] = target[f];
    }
    if (Object.keys(vals).length) plan.changes.push({ kind: 'est_config', id: e.id, vals });
    else plan.done.push('est_config');
    const flags = Object.fromEntries(SIRE_FLAGS.filter((f) => e[f] !== true).map((f) => [f, true]));
    if (Object.keys(flags).length) plan.changes.push({ kind: 'est_flags', id: e.id, vals: flags });
    else plan.done.push('est_flags');
    plan.backup.est = { id: e.id, ...Object.fromEntries([...SIRE_CONFIG_FIELDS, ...SIRE_FLAGS].map((f) => [f, e[f] ?? false])) };
  }
  // 3. tipos de documento (por l10n_co_document_code)
  const docs = await odoo.searchRead('l10n_latam.identification.type', [['l10n_co_document_code', 'in', Object.keys(catalog.docTypes)]], ['id', 'l10n_co_document_code', 'x_sire_code']);
  for (const [k, code] of Object.entries(catalog.docTypes)) {
    const found = docs.filter((d) => d.l10n_co_document_code === k);
    if (found.length !== 1) { block(`doc:${k}`, found.length ? 'NOT_UNIQUE' : 'NOT_FOUND'); continue; }
    const d = found[0];
    if (sireVal(d.x_sire_code) === code) plan.done.push(`doc:${k}`);
    else if (sireVal(d.x_sire_code) !== '') block(`doc:${k}`, 'DRIFT');
    else { plan.changes.push({ kind: 'doc', id: d.id, key: k, code }); plan.backup.docTypes.push({ id: d.id, key: k, x_sire_code: d.x_sire_code ?? false }); }
  }
  // 4. paises (por codigo ISO)
  const cs = await odoo.searchRead('res.country', [['code', 'in', Object.keys(catalog.countries)]], ['id', 'code', 'x_sire_code']);
  const byIso = new Map(cs.map((c) => [c.code, c]));
  let pending = 0;
  for (const [iso, code] of Object.entries(catalog.countries)) {
    const c = byIso.get(iso);
    if (!c) { block(`country:${iso}`, 'NOT_FOUND'); continue; }
    if (sireVal(c.x_sire_code) === code) continue;
    if (sireVal(c.x_sire_code) !== '') { block(`country:${iso}`, 'DRIFT'); continue; }
    plan.changes.push({ kind: 'country', id: c.id, iso, code }); plan.backup.countries.push({ id: c.id, iso, x_sire_code: c.x_sire_code ?? false }); pending += 1;
  }
  if (!pending) plan.done.push('countries');
  return plan;
}

export async function applySire(odoo, plan, { log = () => {} } = {}) {
  if (!plan || plan.id !== SIRE_DELTA_ID) throw new SireDeltaError('PLAN_REQUIRED');
  if (plan.blocked.length) throw new SireDeltaError('PLAN_BLOCKED', plan.blocked);
  const order = { action: 0, est_config: 1, doc: 2, country: 3, est_flags: 4 };
  const applied = [];
  for (const c of [...plan.changes].sort((a, b) => order[a.kind] - order[b.kind])) {
    if (c.kind === 'action') await odoo.write('ir.actions.server', [c.id], { code: SIRE_TARGET_CODE });
    else if (c.kind === 'est_config' || c.kind === 'est_flags') await odoo.write('x_establishment', [c.id], c.vals);
    else if (c.kind === 'doc') await odoo.write('l10n_latam.identification.type', [c.id], { x_sire_code: c.code });
    else if (c.kind === 'country') await odoo.write('res.country', [c.id], { x_sire_code: c.code });
    applied.push(`${c.kind}:${c.key || c.iso || c.id}`);
    log({ event: 'sire_delta_applied', item: applied[applied.length - 1] });
  }
  return { id: SIRE_DELTA_ID, applied: applied.length, kinds: applied.reduce((m, x) => { const k = x.split(':')[0]; m[k] = (m[k] || 0) + 1; return m; }, {}) };
}

export async function verifySire(odoo, catalog) {
  const plan = await planSire(odoo, catalog);
  return { ok: plan.changes.length === 0 && plan.blocked.length === 0, changes: plan.changes.length, blocked: plan.blocked };
}

/** Reversion: solo si todo esta en el objetivo. Apaga primero las banderas y devuelve cada valor del respaldo. */
export async function revertSire(odoo, catalog, backup) {
  if (!backup || backup.delta !== SIRE_DELTA_ID) throw new SireDeltaError('BACKUP_REQUIRED');
  const now = await verifySire(odoo, catalog);
  if (!now.ok) throw new SireDeltaError('REVERT_NOT_AT_TARGET', now);
  const done = [];
  if (backup.est) {
    const { id, ...vals } = backup.est;
    await odoo.write('x_establishment', [id], { x_sire_codes_verified: vals.x_sire_codes_verified, x_sire_export_enabled: vals.x_sire_export_enabled });
    await odoo.write('x_establishment', [id], Object.fromEntries(SIRE_CONFIG_FIELDS.map((f) => [f, vals[f]])));
    done.push('est');
  }
  for (const c of backup.countries) await odoo.write('res.country', [c.id], { x_sire_code: c.x_sire_code });
  for (const d of backup.docTypes) await odoo.write('l10n_latam.identification.type', [d.id], { x_sire_code: d.x_sire_code });
  if (backup.action) { await odoo.write('ir.actions.server', [backup.action.id], { code: backup.action.code }); done.push('action'); }
  return { id: SIRE_DELTA_ID, reverted: done, countries: backup.countries.length, docTypes: backup.docTypes.length };
}
