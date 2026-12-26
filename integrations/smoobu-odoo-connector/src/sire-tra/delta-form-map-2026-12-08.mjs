import { NS } from './manifest.mjs';
import { BASE_DEDUP } from './delta-form-dedup-base-2026-12-26.mjs';
import { BASE_FORM_MAP } from './delta-form-map-base-2026-12-08.mjs';

/**
 * Correccion del importador del formulario (sa_map, "[SIRE/TRA] Procesar formulario recibido"), 08/12/2026: pais,
 * departamento y ciudad no se intercambian; gentilicios inequivocos ("Colombiana") se reconocen; ciudades ambiguas,
 * de otro pais o que en realidad son un pais quedan vacias para revision, con el texto original conservado.
 * Solo cambia el CODIGO de esa accion. No reprocesa formularios ya recibidos ni toca fichas existentes.
 *
 * planFormMap: solo lecturas. Base (codigo de main) -> cambio; objetivo -> hecho; otro codigo -> deriva (bloquea).
 * applyFormMap: exige plan limpio con cambio. verifyFormMap: plan sin cambios ni bloqueos.
 * revertFormMap(respaldo): solo si la accion sigue en el objetivo; devuelve el codigo anterior exacto.
 */
export const FORM_MAP_DELTA_ID = 'importador-pais-ciudad-2026-12-08';
export class FormMapDeltaError extends Error { constructor(code, detail) { super(code); this.code = code; this.detail = detail; } }
const FORM_MAP_TARGET = BASE_DEDUP;

export async function planFormMap(odoo) {
  const plan = { id: FORM_MAP_DELTA_ID, changes: [], done: [], blocked: [], backup: { delta: FORM_MAP_DELTA_ID, takenAt: new Date().toISOString(), action: null } };
  const [imd] = await odoo.searchRead('ir.model.data', [['module', '=', NS], ['name', '=', 'sa_map']], ['res_id']);
  if (!imd) { plan.blocked.push({ item: 'sa_map', reason: 'NOT_INSTALLED' }); return plan; }
  const [a] = await odoo.searchRead('ir.actions.server', [['id', '=', imd.res_id]], ['id', 'code']);
  if (!a) plan.blocked.push({ item: 'sa_map', reason: 'NOT_FOUND' });
  else if (a.code === FORM_MAP_TARGET) plan.done.push('sa_map');
  else if (a.code === BASE_FORM_MAP) { plan.changes.push({ kind: 'action', id: a.id }); plan.backup.action = { id: a.id, code: a.code }; }
  else plan.blocked.push({ item: 'sa_map', reason: 'DRIFT' });
  return plan;
}

export async function applyFormMap(odoo, plan) {
  if (!plan || plan.id !== FORM_MAP_DELTA_ID) throw new FormMapDeltaError('PLAN_REQUIRED');
  if (plan.blocked.length) throw new FormMapDeltaError('PLAN_BLOCKED', plan.blocked);
  for (const c of plan.changes) await odoo.write('ir.actions.server', [c.id], { code: FORM_MAP_TARGET });
  return { id: FORM_MAP_DELTA_ID, applied: plan.changes.length };
}

export async function verifyFormMap(odoo) {
  const plan = await planFormMap(odoo);
  return { ok: plan.changes.length === 0 && plan.blocked.length === 0 && plan.done.includes('sa_map'), blocked: plan.blocked };
}

export async function revertFormMap(odoo, backup) {
  if (!backup || backup.delta !== FORM_MAP_DELTA_ID || !backup.action) throw new FormMapDeltaError('BACKUP_REQUIRED');
  const now = await verifyFormMap(odoo);
  if (!now.ok) throw new FormMapDeltaError('REVERT_NOT_AT_TARGET', now);
  await odoo.write('ir.actions.server', [backup.action.id], { code: backup.action.code });
  return { id: FORM_MAP_DELTA_ID, reverted: ['sa_map'] };
}
