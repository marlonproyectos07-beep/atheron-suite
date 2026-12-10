import { ACLS, AUTOMATIONS, FIELDS, MODELS, NS, SERVER_ACTIONS } from './manifest.mjs';
import { BASE_ATTEMPT } from './delta-intento-base-2026-12-10.mjs';

/**
 * Endurecimiento de la automatizacion 212 ("[SIRE/TRA] Aplicar intento registrado"), 10/12/2026.
 *
 * Cambios (solo estos):
 *  1. modelo nuevo x_report_claim (reclamo de envio TRA) con 7 campos y permiso SOLO de lectura para todos: los reclamos los
 *     crea y cierra el codigo de servidor (sudo); nadie los crea, edita ni borra por la interfaz o por RPC.
 *  2. codigo de sa_apply_attempt (Aplicar intento): un resultado por API exige el reclamo ABIERTO de la ficha con la misma
 *     ejecucion y el mismo usuario administrador, y la respuesta del contrato; resolucion manual con soporte real y
 *     referencia; correspondencia con movimiento y codigo. Cierra el reclamo al aplicar.
 *  3. codigo y grupo de sa_claim (Reclamar obligacion): solo administradores; crea el reclamo y ya no escribe x_claim_ref
 *     (que queda para el archivo SIRE: SIRE y TRA de una misma ficha no se pisan).
 *  4. accion nueva sa_line_guard + automatizacion nueva au_line_guard (ACTIVA).
 * NO activa la 212 (paso aparte), no toca fichas, intentos, reservas, pagos ni envios.
 *
 * planAttempt: solo lecturas. Objetivo -> hecho; base de main -> cambio; otro valor -> DERIVA (bloquea).
 * applyAttempt: exige plan limpio. verifyAttempt: sin cambios ni bloqueos.
 * revertAttempt(respaldo): apaga la 212 si estuviera activa, devuelve codigo y grupos anteriores exactos y apaga la guardia.
 * No borra nada: modelo de reclamos (y sus registros), accion y automatizacion de guardia quedan, inactivos o sin uso.
 */
export const ATTEMPT_DELTA_ID = 'aplicar-intento-2026-12-10';
export class AttemptDeltaError extends Error { constructor(code, detail) { super(code); this.code = code; this.detail = detail; } }

const ATT_ACTIONS = Object.keys(BASE_ATTEMPT.actions);
const ATT_CLAIM_MODEL = 'x_report_claim';
const ATT_CLAIM_META = MODELS.find((m) => m.model === ATT_CLAIM_MODEL);
const ATT_CLAIM_FIELDS = FIELDS.filter((f) => f[0] === ATT_CLAIM_MODEL);
const ATT_CLAIM_ACL = ACLS.find((a) => a.model === ATT_CLAIM_MODEL);
const ATT_GUARD_ACTION = SERVER_ACTIONS.find((s) => s.xmlid === 'sa_line_guard');
const ATT_GUARD_AUTO = AUTOMATIONS.find((a) => a.xmlid === 'au_line_guard');
const attTarget = (x) => SERVER_ACTIONS.find((s) => s.xmlid === x);
const attIdOf = (v) => (Array.isArray(v) ? v[0] : v || false);
const attFieldXmlid = (name) => `field_${ATT_CLAIM_MODEL}__${name}`;
const attSorted = (a) => JSON.stringify([...(a || [])].sort((x, y) => x - y));

async function attRefIds(odoo) {
  const rows = await odoo.searchRead('ir.model.data', [['module', '=', NS]], ['name', 'model', 'res_id']);
  return new Map(rows.map((r) => [r.name, r]));
}
async function attExtRef(odoo, full) {
  const [module, name] = full.split('.');
  const r = await odoo.searchRead('ir.model.data', [['module', '=', module], ['name', '=', name]], ['res_id']);
  if (r.length !== 1) throw new AttemptDeltaError('EXTERNAL_REF_MISSING', full);
  return r[0].res_id;
}

export async function planAttempt(odoo) {
  const plan = { id: ATTEMPT_DELTA_ID, changes: [], done: [], blocked: [], info: {}, backup: { delta: ATTEMPT_DELTA_ID, takenAt: new Date().toISOString(), actions: [], guard: null, attemptAutomation: null } };
  const block = (item, reason) => plan.blocked.push({ item, reason });
  const ids = await attRefIds(odoo);
  const groupSystem = await attExtRef(odoo, 'base.group_system');
  const groupUser = await attExtRef(odoo, 'base.group_user');
  // 1. modelo de reclamos, campos y permiso
  const [cm] = await odoo.searchRead('ir.model', [['model', '=', ATT_CLAIM_MODEL]], ['id']);
  if (!cm) plan.changes.push({ kind: 'create_model' });
  else if (!ids.has(`model_${ATT_CLAIM_MODEL}`)) block(ATT_CLAIM_MODEL, 'MODEL_EXISTS_NOT_OURS');
  else {
    plan.done.push(`model:${ATT_CLAIM_MODEL}`);
    const ex = await odoo.searchRead('ir.model.fields', [['model', '=', ATT_CLAIM_MODEL], ['name', 'in', ATT_CLAIM_FIELDS.map((f) => f[1])]], ['id', 'name', 'ttype', 'relation']);
    for (const f of ATT_CLAIM_FIELDS) {
      const e = ex.find((x) => x.name === f[1]);
      if (!e) plan.changes.push({ kind: 'create_field', name: f[1] });
      else if (e.ttype !== f[2] || (f[4].relation && e.relation !== f[4].relation) || !ids.has(attFieldXmlid(f[1]))) block(`field:${f[1]}`, 'DRIFT');
      else plan.done.push(`field:${f[1]}`);
    }
  }
  const acl = ids.get(ATT_CLAIM_ACL.xmlid);
  if (acl) {
    const [a] = await odoo.searchRead('ir.model.access', [['id', '=', acl.res_id]], ['perm_read', 'perm_write', 'perm_create', 'perm_unlink', 'group_id']);
    const ok = a && [a.perm_read, a.perm_write, a.perm_create, a.perm_unlink].map(Number).join() === ATT_CLAIM_ACL.perms.join() && attIdOf(a.group_id) === groupUser;
    if (ok) plan.done.push('acl:claim'); else block('acl:claim', 'DRIFT');
  } else if (cm && (await odoo.searchRead('ir.model.access', [['model_id', '=', cm.id]], ['id'])).length) block('acl:claim', 'ACL_EXISTS_NOT_OURS');
  else plan.changes.push({ kind: 'create_acl' });
  // 2-3. codigo (y grupos) de las dos acciones existentes
  for (const x of ATT_ACTIONS) {
    const d = ids.get(x);
    if (!d) { block(x, 'NOT_INSTALLED'); continue; }
    const [a] = await odoo.searchRead('ir.actions.server', [['id', '=', d.res_id]], ['id', 'name', 'code', 'group_ids']);
    if (!a) { block(x, 'NOT_FOUND'); continue; }
    const tGroups = attSorted((attTarget(x).groups || []).map(() => groupSystem));
    const bGroups = attSorted(BASE_ATTEMPT.actions[x].groups.map(() => groupSystem));
    const groups = attSorted(a.group_ids);
    if (a.code === attTarget(x).code && groups === tGroups) plan.done.push(`action:${x}`);
    else if ([BASE_ATTEMPT.actions[x].code, attTarget(x).code].includes(a.code) && [bGroups, tGroups].includes(groups)) {
      plan.changes.push({ kind: 'action', xmlid: x, id: a.id, groupIds: JSON.parse(tGroups) });
      plan.backup.actions.push({ id: a.id, xmlid: x, code: a.code, groupIds: a.group_ids || [] });
    } else block(`action:${x}`, 'DRIFT');
  }
  // 4. guardia: modelo, campos disparadores, accion y automatizacion propias (nunca adopta registros ajenos)
  const [model] = await odoo.searchRead('ir.model', [['model', '=', ATT_GUARD_AUTO.model]], ['id']);
  if (!model) { block(ATT_GUARD_AUTO.model, 'MODEL_NOT_FOUND'); return plan; }
  const trig = await odoo.searchRead('ir.model.fields', [['model', '=', ATT_GUARD_AUTO.model], ['name', 'in', ATT_GUARD_AUTO.triggerFields]], ['id', 'name']);
  if (trig.length !== ATT_GUARD_AUTO.triggerFields.length) block('au_line_guard', 'TRIGGER_FIELDS_MISSING');
  const trigIds = trig.map((f) => f.id).sort((a, b) => a - b);
  const ga = ids.get(ATT_GUARD_ACTION.xmlid);
  let guardActionId = null;
  if (ga) {
    const [a] = await odoo.searchRead('ir.actions.server', [['id', '=', ga.res_id]], ['id', 'code', 'model_id', 'state']);
    if (a && attIdOf(a.model_id) === model.id && a.state === 'code' && a.code === ATT_GUARD_ACTION.code) { plan.done.push('action:sa_line_guard'); guardActionId = a.id; }
    else block('action:sa_line_guard', 'DRIFT');
  } else if ((await odoo.searchRead('ir.actions.server', [['name', '=', ATT_GUARD_ACTION.name]], ['id'])).length) block('action:sa_line_guard', 'NAME_TAKEN_NOT_OURS');
  else plan.changes.push({ kind: 'create_action', modelId: model.id });
  const gu = ids.get(ATT_GUARD_AUTO.xmlid);
  if (gu) {
    const [a] = await odoo.searchRead('base.automation', [['id', '=', gu.res_id], ['active', 'in', [true, false]]], ['id', 'active', 'trigger', 'model_id', 'trigger_field_ids', 'filter_domain', 'filter_pre_domain', 'action_server_ids']);
    const same = a && a.trigger === ATT_GUARD_AUTO.trigger && attIdOf(a.model_id) === model.id && !a.filter_domain && !a.filter_pre_domain
      && attSorted(a.trigger_field_ids) === JSON.stringify(trigIds) && a.action_server_ids.length === 1 && a.action_server_ids[0] === guardActionId;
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

async function attCreateField(odoo, modelId, f) {
  const [, name, ttype, label, extra] = f;
  const vals = { model_id: modelId, name, ttype, field_description: label, state: 'manual' };
  for (const k of ['relation', 'on_delete']) if (extra[k]) vals[k] = extra[k];
  if (extra.required) vals.required = true;
  if (extra.selection) vals.selection_ids = extra.selection.map((x) => [0, 0, x]);
  const id = await odoo.create('ir.model.fields', vals);
  await odoo.create('ir.model.data', { module: NS, name: attFieldXmlid(name), model: 'ir.model.fields', res_id: id, noupdate: true });
  return id;
}

export async function applyAttempt(odoo, plan, { log = () => {} } = {}) {
  if (!plan || plan.id !== ATTEMPT_DELTA_ID) throw new AttemptDeltaError('PLAN_REQUIRED');
  if (plan.blocked.length) throw new AttemptDeltaError('PLAN_BLOCKED', plan.blocked);
  const applied = [];
  // 1. modelo, campos y permiso de reclamos
  let modelId = null;
  if (plan.changes.some((c) => c.kind === 'create_model')) {
    modelId = await odoo.create('ir.model', { name: ATT_CLAIM_META.name, model: ATT_CLAIM_MODEL, state: 'manual' });
    await odoo.create('ir.model.data', { module: NS, name: `model_${ATT_CLAIM_MODEL}`, model: 'ir.model', res_id: modelId, noupdate: true });
    applied.push(`create_model:${modelId}`);
    // Odoo crea x_name al crear el modelo: se adopta con su xmlid y etiqueta
    const auto = await odoo.searchRead('ir.model.fields', [['model', '=', ATT_CLAIM_MODEL], ['name', 'in', ATT_CLAIM_FIELDS.map((f) => f[1])]], ['id', 'name', 'ttype']);
    for (const f of ATT_CLAIM_FIELDS) {
      const e = auto.find((x) => x.name === f[1]);
      if (e) {
        if (e.ttype !== f[2]) throw new AttemptDeltaError('AUTO_FIELD_INCOMPATIBLE', f[1]);
        await odoo.create('ir.model.data', { module: NS, name: attFieldXmlid(f[1]), model: 'ir.model.fields', res_id: e.id, noupdate: true });
        await odoo.write('ir.model.fields', [e.id], { field_description: f[3] });
        applied.push(`adopt_field:${f[1]}`);
      } else { await attCreateField(odoo, modelId, f); applied.push(`create_field:${f[1]}`); }
    }
  } else if (plan.changes.some((c) => c.kind === 'create_field' || c.kind === 'create_acl')) {
    [{ id: modelId }] = await odoo.searchRead('ir.model', [['model', '=', ATT_CLAIM_MODEL]], ['id']);
    for (const c of plan.changes.filter((x) => x.kind === 'create_field')) { await attCreateField(odoo, modelId, ATT_CLAIM_FIELDS.find((f) => f[1] === c.name)); applied.push(`create_field:${c.name}`); }
  }
  if (plan.changes.some((c) => c.kind === 'create_acl')) {
    const p = ATT_CLAIM_ACL.perms;
    const id = await odoo.create('ir.model.access', { name: `ath_${ATT_CLAIM_ACL.xmlid}`, model_id: modelId, group_id: await attExtRef(odoo, ATT_CLAIM_ACL.group), perm_read: !!p[0], perm_write: !!p[1], perm_create: !!p[2], perm_unlink: !!p[3] });
    await odoo.create('ir.model.data', { module: NS, name: ATT_CLAIM_ACL.xmlid, model: 'ir.model.access', res_id: id, noupdate: true });
    applied.push(`create_acl:${id}`);
  }
  // 2-3. acciones existentes
  for (const c of plan.changes.filter((x) => x.kind === 'action')) {
    await odoo.write('ir.actions.server', [c.id], { code: attTarget(c.xmlid).code, group_ids: [[6, 0, c.groupIds]] });
    applied.push(`action:${c.xmlid}`);
  }
  // 4. guardia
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
  // 2. codigo y grupos anteriores exactos
  for (const x of backup.actions) { await odoo.write('ir.actions.server', [x.id], { code: x.code, group_ids: [[6, 0, x.groupIds || []]] }); done.push(`action:${x.xmlid}`); }
  // 3. guardia apagada (no se borra)
  const gu = ids.get(ATT_GUARD_AUTO.xmlid);
  if (gu && !backup.guard?.active) { await odoo.write('base.automation', [gu.res_id], { active: false }); done.push(`au_line_guard:off:${gu.res_id}`); }
  return { id: ATTEMPT_DELTA_ID, reverted: done, kept: 'modelo de reclamos y sus registros; accion y automatizacion de guardia inactivas; intentos y fichas sin cambios' };
}

/** Inventario de solo lectura antes de activar la 212: que procesaria y que bloquearia la guardia. Sin datos personales. */
export async function inventoryAttempts(odoo) {
  const count = (m, d) => odoo.count(m, d);
  const F = { sire_entrada: 'x_sire_in_state', sire_salida: 'x_sire_out_state', tra: 'x_tra_state' };
  const out = { attempts: await count('x_report_attempt', []), byState: {}, claimRefs: await count('x_guests_line', [['x_claim_ref', '!=', false]]), traCodes: await count('x_guests_line', [['x_tra_external_id', '!=', false]]), traAcceptedDates: await count('x_guests_line', ['|', ['x_tra_rep_checkin', '!=', false], ['x_tra_rep_checkout', '!=', false]]) };
  for (const [system, f] of Object.entries(F)) {
    out.byState[system] = {};
    for (const st of ['pendiente', 'en_envio', 'enviado', 'aceptado', 'rechazado', 'incierto']) out.byState[system][st] = await count('x_guests_line', [[f, '=', st]]);
  }
  const [cm] = await odoo.searchRead('ir.model', [['model', '=', ATT_CLAIM_MODEL]], ['id']);
  out.openClaims = cm ? await count(ATT_CLAIM_MODEL, [['x_state', '=', 'abierto']]) : null;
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
