import { FIELDS, NS, SERVER_ACTIONS, VIEWS } from './manifest.mjs';
import { xmlidOfField } from './applier.mjs';
import { BASE_MOVE_DATE } from './delta-movimiento-fecha-base-2026-12-09.mjs';

/**
 * Llegada/salida con FECHA oficial y hora opcional (09/12/2026). TRA (check_in/check_out) y SIRE (fecha del movimiento)
 * piden solo la fecha; el control interno exigia escribir una hora. Ahora se registra la fecha real y, si la hora no esta
 * acreditada, queda "Solo fecha" con evidencia obligatoria. Nunca se inventa una hora; el control no se retira: cambia
 * de "hora obligatoria" a "fecha obligatoria + hora o evidencia".
 *
 * Cambios (solo estos): 7 campos nuevos en x_guests_line; calculo de x_date_gap; 7 acciones; 4 vistas; respaldo de la
 * fecha en fichas que ya tienen hora exacta (fecha de Bogota, precision "hora"). No toca reservas, pagos, TRA ni SIRE.
 *
 * planMoveDate: solo lecturas. Cada objeto: objetivo -> hecho; base de main -> cambio; otro valor -> DERIVA (bloquea).
 * applyMoveDate: exige plan limpio. verifyMoveDate: sin cambios ni bloqueos. revertMoveDate(respaldo): devuelve codigo,
 * vistas y calculo anteriores; los campos nuevos y sus datos se conservan (el codigo anterior no los usa).
 */
export const MOVE_DATE_DELTA_ID = 'movimiento-fecha-2026-12-09';
export class MoveDateDeltaError extends Error { constructor(code, detail) { super(code); this.code = code; this.detail = detail; } }

export const MOVE_DATE_NEW_FIELDS = Object.freeze(['x_arrival_date', 'x_departure_date', 'x_arrival_precision', 'x_departure_precision', 'x_arrival_date_input', 'x_departure_date_input', 'x_movement_evidence']);
const ACTION_IDS = Object.keys(BASE_MOVE_DATE.actions);
const VIEW_IDS = Object.keys(BASE_MOVE_DATE.views);
const target = {
  action: (x) => SERVER_ACTIONS.find((s) => s.xmlid === x),
  view: (x) => VIEWS.find((v) => v.xmlid === x).arch,
  field: (n) => FIELDS.find((f) => f[0] === 'x_guests_line' && f[1] === n),
};
/** Comparacion de vistas tolerante a espacios entre etiquetas (Odoo puede reformatear); cualquier otra diferencia = deriva. */
const norm = (s) => String(s || '').replace(/>\s+</g, '><').replace(/\s+/g, ' ').trim();

async function refIds(odoo) {
  const rows = await odoo.searchRead('ir.model.data', [['module', '=', NS]], ['name', 'model', 'res_id']);
  return new Map(rows.map((r) => [r.name, r]));
}
const resolve = (arch, ids) => arch.replace(/\{\{ref:([a-z0-9_]+)\}\}/g, (_, x) => { if (!ids.has(x)) throw new MoveDateDeltaError('REF_UNRESOLVED', x); return String(ids.get(x).res_id); });

export async function planMoveDate(odoo) {
  const plan = { id: MOVE_DATE_DELTA_ID, changes: [], done: [], blocked: [], backfill: 0, backup: { delta: MOVE_DATE_DELTA_ID, takenAt: new Date().toISOString(), actions: [], views: [], computes: [] } };
  const block = (item, reason) => plan.blocked.push({ item, reason });
  const ids = await refIds(odoo);
  // 1. campos nuevos
  const [model] = await odoo.searchRead('ir.model', [['model', '=', 'x_guests_line']], ['id']);
  if (!model) { block('x_guests_line', 'MODEL_NOT_FOUND'); return plan; }
  const existing = await odoo.searchRead('ir.model.fields', [['model', '=', 'x_guests_line'], ['name', 'in', [...MOVE_DATE_NEW_FIELDS, 'x_date_gap', 'x_arrived_at', 'x_departed_at']]], ['id', 'name', 'ttype', 'compute', 'depends']);
  const byName = new Map(existing.map((f) => [f.name, f]));
  for (const n of ['x_arrived_at', 'x_departed_at']) if (!byName.has(n)) block(n, 'NOT_INSTALLED');
  for (const n of MOVE_DATE_NEW_FIELDS) {
    const spec = target.field(n);
    const ex = byName.get(n);
    if (!ex) plan.changes.push({ kind: 'field', name: n, modelId: model.id });
    else if (ex.ttype === spec[2] && ids.has(xmlidOfField('x_guests_line', n))) plan.done.push(`field:${n}`);
    else block(`field:${n}`, 'FIELD_EXISTS_NOT_OURS_OR_INCOMPATIBLE');
  }
  // 2. calculo de x_date_gap
  const gap = byName.get('x_date_gap');
  const gapT = target.field('x_date_gap')[4];
  const gapB = BASE_MOVE_DATE.computes.x_date_gap;
  if (!gap) block('x_date_gap', 'NOT_INSTALLED');
  else if (gap.compute === gapT.compute && gap.depends === gapT.depends) plan.done.push('compute:x_date_gap');
  else if (gap.compute === gapB.compute && gap.depends === gapB.depends) { plan.changes.push({ kind: 'compute', id: gap.id }); plan.backup.computes.push({ id: gap.id, compute: gap.compute, depends: gap.depends }); }
  else block('compute:x_date_gap', 'DRIFT');
  // 3. acciones
  for (const x of ACTION_IDS) {
    const d = ids.get(x);
    if (!d) { block(x, 'NOT_INSTALLED'); continue; }
    const [a] = await odoo.searchRead('ir.actions.server', [['id', '=', d.res_id]], ['id', 'name', 'code']);
    const t = target.action(x);
    if (!a) block(x, 'NOT_FOUND');
    else if (a.code === t.code && a.name === t.name) plan.done.push(`action:${x}`);
    else if (a.code === BASE_MOVE_DATE.actions[x].code || a.code === t.code) { plan.changes.push({ kind: 'action', xmlid: x, id: a.id }); plan.backup.actions.push({ id: a.id, xmlid: x, name: a.name, code: a.code }); }
    else block(`action:${x}`, 'DRIFT');
  }
  // 4. vistas (refs resueltas con los ids reales)
  for (const x of VIEW_IDS) {
    const d = ids.get(x);
    if (!d) { block(x, 'NOT_INSTALLED'); continue; }
    const [v] = await odoo.searchRead('ir.ui.view', [['id', '=', d.res_id]], ['id', 'arch_db']);
    let tArch, bArch;
    try { tArch = resolve(target.view(x), ids); bArch = resolve(BASE_MOVE_DATE.views[x], ids); } catch (e) { block(x, e.code || 'REF'); continue; }
    if (!v) block(x, 'NOT_FOUND');
    else if (norm(v.arch_db) === norm(tArch)) plan.done.push(`view:${x}`);
    else if (norm(v.arch_db) === norm(bArch)) { plan.changes.push({ kind: 'view', xmlid: x, id: v.id, arch: tArch }); plan.backup.views.push({ id: v.id, xmlid: x, arch: v.arch_db }); }
    else block(`view:${x}`, 'DRIFT');
  }
  // 5. respaldo de fechas (solo cuenta; se calcula al aplicar)
  if (byName.has('x_arrival_date')) {
    plan.backfill = (await odoo.searchRead('x_guests_line', ['|', '&', ['x_arrived_at', '!=', false], ['x_arrival_date', '=', false], '&', ['x_departed_at', '!=', false], ['x_departure_date', '=', false]], ['id'])).length;
  } else plan.backfill = (await odoo.searchRead('x_guests_line', ['|', ['x_arrived_at', '!=', false], ['x_departed_at', '!=', false]], ['id'])).length;
  return plan;
}

const bogDay = (utc) => (utc ? new Date(Date.parse(String(utc).replace(' ', 'T') + 'Z') - 5 * 3600e3).toISOString().slice(0, 10) : false);

export async function applyMoveDate(odoo, plan, { log = () => {} } = {}) {
  if (!plan || plan.id !== MOVE_DATE_DELTA_ID) throw new MoveDateDeltaError('PLAN_REQUIRED');
  if (plan.blocked.length) throw new MoveDateDeltaError('PLAN_BLOCKED', plan.blocked);
  const applied = [];
  for (const c of plan.changes.filter((x) => x.kind === 'field')) {
    const spec = target.field(c.name);
    const vals = { model_id: c.modelId, name: c.name, ttype: spec[2], field_description: spec[3], state: 'manual' };
    if (spec[4].selection) vals.selection_ids = spec[4].selection.map((s) => [0, 0, s]);
    const id = await odoo.create('ir.model.fields', vals);
    await odoo.create('ir.model.data', { module: NS, name: xmlidOfField('x_guests_line', c.name), model: 'ir.model.fields', res_id: id, noupdate: true });
    applied.push(`field:${c.name}`); log({ event: 'move_date_field', name: c.name, id });
  }
  // respaldo: la fecha de Bogota de cada hora exacta ya registrada (precision "hora"); no se toca ninguna otra cosa
  const rows = await odoo.searchRead('x_guests_line', ['|', '&', ['x_arrived_at', '!=', false], ['x_arrival_date', '=', false], '&', ['x_departed_at', '!=', false], ['x_departure_date', '=', false]], ['id', 'x_arrived_at', 'x_departed_at', 'x_arrival_date', 'x_departure_date']);
  for (const r of rows) {
    const vals = {};
    if (r.x_arrived_at && !r.x_arrival_date) Object.assign(vals, { x_arrival_date: bogDay(r.x_arrived_at), x_arrival_precision: 'hora' });
    if (r.x_departed_at && !r.x_departure_date) Object.assign(vals, { x_departure_date: bogDay(r.x_departed_at), x_departure_precision: 'hora' });
    await odoo.write('x_guests_line', [r.id], vals);
  }
  applied.push(`backfill:${rows.length}`);
  for (const c of plan.changes.filter((x) => x.kind === 'compute')) {
    const t = target.field('x_date_gap')[4];
    await odoo.write('ir.model.fields', [c.id], { depends: t.depends, compute: t.compute });
    applied.push('compute:x_date_gap');
  }
  for (const c of plan.changes.filter((x) => x.kind === 'action')) {
    const t = target.action(c.xmlid);
    await odoo.write('ir.actions.server', [c.id], { name: t.name, code: t.code });
    applied.push(`action:${c.xmlid}`);
  }
  for (const c of plan.changes.filter((x) => x.kind === 'view')) {
    await odoo.write('ir.ui.view', [c.id], { arch: c.arch });
    applied.push(`view:${c.xmlid}`);
  }
  log({ event: 'move_date_applied', applied });
  return { id: MOVE_DATE_DELTA_ID, applied };
}

export async function verifyMoveDate(odoo) {
  const plan = await planMoveDate(odoo);
  return { ok: plan.changes.length === 0 && plan.blocked.length === 0 && plan.backfill === 0, changes: plan.changes.length, blocked: plan.blocked, backfill: plan.backfill };
}

export async function revertMoveDate(odoo, backup) {
  if (!backup || backup.delta !== MOVE_DATE_DELTA_ID) throw new MoveDateDeltaError('BACKUP_REQUIRED');
  const now = await verifyMoveDate(odoo);
  if (!now.ok) throw new MoveDateDeltaError('REVERT_NOT_AT_TARGET', now);
  for (const v of backup.views) await odoo.write('ir.ui.view', [v.id], { arch: v.arch });
  for (const a of backup.actions) await odoo.write('ir.actions.server', [a.id], { name: a.name, code: a.code });
  for (const c of backup.computes) await odoo.write('ir.model.fields', [c.id], { depends: c.depends, compute: c.compute });
  return { id: MOVE_DATE_DELTA_ID, reverted: { views: backup.views.length, actions: backup.actions.length, computes: backup.computes.length }, kept: 'campos nuevos y sus datos' };
}
