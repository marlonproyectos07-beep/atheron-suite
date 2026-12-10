import { AUTOMATIONS, NS, SERVER_ACTIONS } from './manifest.mjs';
import { BASE_ATTEMPT } from './delta-intento-base-2026-12-10.mjs';

/**
 * Endurecimiento de la automatizacion 212 ("[SIRE/TRA] Aplicar intento registrado"), 10/12/2026.
 *
 * Cambios (solo estos):
 *  1. codigo de sa_apply_attempt (Aplicar intento): resultados por API ligados al reclamo del emisor y al contrato;
 *     resolucion manual con soporte real y referencia; correspondencia con movimiento y codigo.
 *  2. codigo de sa_claim (Reclamar obligacion): el reclamo guarda ejecucion@usuario.
 *  3. accion nueva sa_line_guard + automatizacion nueva au_line_guard (ACTIVA): nadie pone a mano estados SIRE/TRA,
 *     el codigo TRA ni las fechas aceptadas.
 * NO activa la 212 (paso aparte, con su propia aprobacion), no toca fichas, intentos, reservas, pagos ni envios.
 *
 * planAttempt: solo lecturas. Objetivo -> hecho; base de main -> cambio; otro valor -> DERIVA (bloquea).
 * applyAttempt: exige plan limpio. verifyAttempt: sin cambios ni bloqueos.
 * revertAttempt(respaldo): apaga la 212 si estuviera activa (sin ella el codigo anterior no se aplica), devuelve el
 * codigo anterior exacto y apaga la guardia. No borra nada: la accion y la automatizacion de guardia quedan inactivas.
 */
export const ATTEMPT_DELTA_ID = 'aplicar-intento-2026-12-10';
export class AttemptDeltaError extends Error { constructor(code, detail) { super(code); this.code = code; this.detail = detail; } }

const ATT_ACTIONS = Object.keys(BASE_ATTEMPT.actions);
const ATT_GUARD_ACTION = SERVER_ACTIONS.find((s) => s.xmlid === 'sa_line_guard');
const ATT_GUARD_AUTO = AUTOMATIONS.find((a) => a.xmlid === 'au_line_guard');
const attTarget = (x) => SERVER_ACTIONS.find((s) => s.xmlid === x);
const attIdOf = (v) => (Array.isArray(v) ? v[0] : v || false);

async function attRefIds(odoo) {
  const rows = await odoo.searchRead('ir.model.data', [['module', '=', NS]], ['name', 'model', 'res_id']);
  return new Map(rows.map((r) => [r.name, r]));
}

export async function planAttempt(odoo) {
  const plan = { id: ATTEMPT_DELTA_ID, changes: [], done: [], blocked: [], info: {}, backup: { delta: ATTEMPT_DELTA_ID, takenAt: new Date().toISOString(), actions: [], guard: null, attemptAutomation: null } };
  const block = (item, reason) => plan.blocked.push({ item, reason });
  const ids = await attRefIds(odoo);
  // 1-2. codigo de las dos acciones existentes
  for (const x of ATT_ACTIONS) {
    const d = ids.get(x);
    if (!d) { block(x, 'NOT_INSTALLED'); continue; }
    const [a] = await odoo.searchRead('ir.actions.server', [['id', '=', d.res_id]], ['id', 'name', 'code']);
    if (!a) block(x, 'NOT_FOUND');
    else if (a.code === attTarget(x).code) plan.done.push(`action:${x}`);
    else if (a.code === BASE_ATTEMPT.actions[x].code) { plan.changes.push({ kind: 'action', xmlid: x, id: a.id }); plan.backup.actions.push({ id: a.id, xmlid: x, code: a.code }); }
    else block(`action:${x}`, 'DRIFT');
  }
  // 3. guardia: modelo, campos disparadores, accion y automatizacion propias (nunca adopta registros ajenos)
  const [model] = await odoo.searchRead('ir.model', [['model', '=', ATT_GUARD_AUTO.model]], ['id']);
  if (!model) { block(ATT_GUARD_AUTO.model, 'MODEL_NOT_FOUND'); return plan; }
  const trig = await odoo.searchRead('ir.model.fields', [['model', '=', ATT_GUARD_AUTO.model], ['name', 'in', ATT_GUARD_AUTO.triggerFields]], ['id', 'name']);
  if (trig.length !== ATT_GUARD_AUTO.triggerFields.length) block('au_line_guard', 'TRIGGER_FIELDS_MISSING');
  const trigIds = trig.map((f) => f.id).sort((a, b) => a - b);
  const ga = ids.get(ATT_GUARD_ACTION.xmlid);
  let guardActionId = null;
  if (ga) {
    const [a] = await odoo.searchRead('ir.actions.server', [['id', '=', ga.res_id]], ['id', 'code', 'model_id', 'state']);
    if (a && a.code === ATT_GUARD_ACTION.code && attIdOf(a.model_id) === model.id && a.state === 'code') { plan.done.push('action:sa_line_guard'); guardActionId = a.id; }
    else block('action:sa_line_guard', 'DRIFT');
  } else if ((await odoo.searchRead('ir.actions.server', [['name', '=', ATT_GUARD_ACTION.name]], ['id'])).length) block('action:sa_line_guard', 'NAME_TAKEN_NOT_OURS');
  else plan.changes.push({ kind: 'create_action', modelId: model.id });
  const gu = ids.get(ATT_GUARD_AUTO.xmlid);
  if (gu) {
    const [a] = await odoo.searchRead('base.automation', [['id', '=', gu.res_id], ['active', 'in', [true, false]]], ['id', 'active', 'trigger', 'model_id', 'trigger_field_ids', 'filter_domain', 'filter_pre_domain', 'action_server_ids']);
    const same = a && a.trigger === ATT_GUARD_AUTO.trigger && attIdOf(a.model_id) === model.id && !a.filter_domain && !a.filter_pre_domain
      && JSON.stringify([...a.trigger_field_ids].sort((x, y) => x - y)) === JSON.stringify(trigIds)
      && a.action_server_ids.length === 1 && a.action_server_ids[0] === guardActionId;
    if (!same) block('automation:au_line_guard', 'DRIFT');
    else if (a.active) plan.done.push('automation:au_line_guard');
    else plan.changes.push({ kind: 'activate_guard', id: a.id });
    if (a) plan.backup.guard = { automationId: a.id, active: a.active, actionId: guardActionId };
  } else if ((await odoo.searchRead('base.automation', [['name', '=', ATT_GUARD_AUTO.name], ['active', 'in', [true, false]]], ['id'])).length) block('automation:au_line_guard', 'NAME_TAKEN_NOT_OURS');
  else { plan.changes.push({ kind: 'create_automation', modelId: model.id, trigIds }); plan.backup.guard = { automationId: null, active: false, actionId: guardActionId }; }
  // 212: solo se lee (su activacion es un paso aparte)
  const au = ids.get('au_attempt');
  if (!au) block('au_attempt', 'NOT_INSTALLED');
  else {
    const [a] = await odoo.searchRead('base.automation', [['id', '=', au.res_id], ['active', 'in', [true, false]]], ['id', 'active']);
    plan.info.au_attempt = a ? { id: a.id, active: a.active } : null;
    plan.backup.attemptAutomation = plan.info.au_attempt;
  }
  return plan;
}

export async function applyAttempt(odoo, plan, { log = () => {} } = {}) {
  if (!plan || plan.id !== ATTEMPT_DELTA_ID) throw new AttemptDeltaError('PLAN_REQUIRED');
  if (plan.blocked.length) throw new AttemptDeltaError('PLAN_BLOCKED', plan.blocked);
  const applied = [];
  for (const c of plan.changes.filter((x) => x.kind === 'action')) {
    await odoo.write('ir.actions.server', [c.id], { code: attTarget(c.xmlid).code });
    applied.push(`action:${c.xmlid}`);
  }
  let guardActionId = plan.backup.guard?.actionId || null;
  const ca = plan.changes.find((x) => x.kind === 'create_action');
  if (ca) {
    guardActionId = await odoo.create('ir.actions.server', { name: ATT_GUARD_ACTION.name, model_id: ca.modelId, state: 'code', code: ATT_GUARD_ACTION.code });
    await odoo.create('ir.model.data', { module: NS, name: ATT_GUARD_ACTION.xmlid, model: 'ir.actions.server', res_id: guardActionId, noupdate: true });
    applied.push(`create_action:${guardActionId}`);
  }
  const cu = plan.changes.find((x) => x.kind === 'create_automation');
  if (cu) {
    if (!guardActionId) throw new AttemptDeltaError('GUARD_ACTION_MISSING');
    const id = await odoo.create('base.automation', { name: ATT_GUARD_AUTO.name, model_id: cu.modelId, trigger: ATT_GUARD_AUTO.trigger, trigger_field_ids: [[6, 0, cu.trigIds]], filter_domain: false, action_server_ids: [[6, 0, [guardActionId]]], active: true });
    await odoo.create('ir.model.data', { module: NS, name: ATT_GUARD_AUTO.xmlid, model: 'base.automation', res_id: id, noupdate: true });
    applied.push(`create_automation:${id}`);
  }
  for (const c of plan.changes.filter((x) => x.kind === 'activate_guard')) {
    await odoo.write('base.automation', [c.id], { active: true });
    applied.push(`activate_guard:${c.id}`);
  }
  log({ event: 'attempt_delta_applied', applied });
  return { id: ATTEMPT_DELTA_ID, applied };
}

export async function verifyAttempt(odoo) {
  const plan = await planAttempt(odoo);
  return { ok: plan.changes.length === 0 && plan.blocked.length === 0, changes: plan.changes, blocked: plan.blocked, au_attempt: plan.info.au_attempt };
}

export async function revertAttempt(odoo, backup) {
  if (!backup || backup.delta !== ATTEMPT_DELTA_ID) throw new AttemptDeltaError('BACKUP_REQUIRED');
  const now = await verifyAttempt(odoo);
  if (!now.ok) throw new AttemptDeltaError('REVERT_NOT_AT_TARGET', now);
  const ids = await attRefIds(odoo);
  const done = [];
  // 1. sin la 212 activa, ningun resultado se aplica con el codigo anterior (el hueco del 09/12)
  const au = ids.get('au_attempt');
  const [a212] = await odoo.searchRead('base.automation', [['id', '=', au.res_id], ['active', 'in', [true, false]]], ['id', 'active']);
  if (a212.active) { await odoo.write('base.automation', [a212.id], { active: false }); done.push(`au_attempt:off:${a212.id}`); }
  // 2. codigo anterior exacto
  for (const x of backup.actions) { await odoo.write('ir.actions.server', [x.id], { code: x.code }); done.push(`action:${x.xmlid}`); }
  // 3. guardia apagada (no se borra)
  const gu = ids.get(ATT_GUARD_AUTO.xmlid);
  if (gu && !backup.guard?.active) { await odoo.write('base.automation', [gu.res_id], { active: false }); done.push(`au_line_guard:off:${gu.res_id}`); }
  return { id: ATTEMPT_DELTA_ID, reverted: done, kept: 'accion y automatizacion de guardia, inactivas; intentos y fichas sin cambios' };
}

/** Inventario de solo lectura antes de activar la 212: que procesaria y que bloquearia la guardia. Sin datos personales. */
export async function inventoryAttempts(odoo) {
  const count = (m, d) => odoo.count(m, d);
  const F = { sire_entrada: 'x_sire_in_state', sire_salida: 'x_sire_out_state', tra: 'x_tra_state' };
  const out = { attempts: await count('x_report_attempt', []), byState: {}, claims: await count('x_guests_line', [['x_claim_ref', '!=', false]]), traCodes: await count('x_guests_line', [['x_tra_external_id', '!=', false]]), traAcceptedDates: await count('x_guests_line', ['|', ['x_tra_rep_checkin', '!=', false], ['x_tra_rep_checkout', '!=', false]]) };
  for (const [system, f] of Object.entries(F)) {
    out.byState[system] = {};
    for (const st of ['pendiente', 'en_envio', 'enviado', 'aceptado', 'rechazado', 'incierto']) out.byState[system][st] = await count('x_guests_line', [[f, '=', st]]);
  }
  const p = await odoo.searchRead('ir.config_parameter', [['key', '=', 'database.is_neutralized']], ['value']);
  out.neutralized = p.length ? String(p[0].value) : null;
  const ids = await attRefIds(odoo);
  const au = ids.get('au_attempt');
  const [a] = au ? await odoo.searchRead('base.automation', [['id', '=', au.res_id], ['active', 'in', [true, false]]], ['id', 'active']) : [];
  out.au_attempt = a ? { id: a.id, active: a.active } : null;
  // la 212 solo procesa intentos NUEVOS (al crear): los existentes no se reaplican al activarla
  out.wouldProcessOnActivation = 0;
  return out;
}
