import test from 'node:test';
import assert from 'node:assert/strict';
import { AUTOMATIONS, NS, SERVER_ACTIONS } from '../src/sire-tra/manifest.mjs';
import { BASE_ATTEMPT } from '../src/sire-tra/delta-intento-base-2026-12-10.mjs';
import { applyAttempt, inventoryAttempts, planAttempt, revertAttempt, verifyAttempt } from '../src/sire-tra/delta-intento-2026-12-10.mjs';

const GUARD_FIELDS = AUTOMATIONS.find((a) => a.xmlid === 'au_line_guard').triggerFields;

/** Odoo simulado en el estado de produccion del 09/12 (codigo de main, 212 inactiva, sin guardia). */
function fakeOdoo({ drift = null, active212 = false, foreignGuardName = false, foreignModel = false } = {}) {
  let next = 3000;
  const t = { 'ir.model.data': [{ id: 1, module: 'base', name: 'group_system', model: 'res.groups', res_id: 4 }, { id: 2, module: 'base', name: 'group_user', model: 'res.groups', res_id: 1 }], 'ir.actions.server': [], 'base.automation': [], 'ir.model': [{ id: 77, model: 'x_guests_line' }, { id: 78, model: 'x_report_attempt' }], 'ir.model.fields': [], 'ir.model.access': [], 'x_guests_line': [{ id: 8, x_tra_state: 'pendiente' }], 'x_report_attempt': [], 'ir.config_parameter': [] };
  const add = (m, rec, xmlid) => { t[m].push(rec); if (xmlid) t['ir.model.data'].push({ id: next++, module: NS, name: xmlid, model: m, res_id: rec.id }); };
  add('ir.actions.server', { id: 2027, name: '[SIRE/TRA] Aplicar intento', code: drift === 'sa_apply_attempt' ? BASE_ATTEMPT.actions.sa_apply_attempt.code + '\n# manual' : BASE_ATTEMPT.actions.sa_apply_attempt.code, state: 'code', model_id: [78, 'x'], group_ids: [] }, 'sa_apply_attempt');
  add('ir.actions.server', { id: 2026, name: '[SIRE/TRA] Reclamar obligación (emisor)', code: BASE_ATTEMPT.actions.sa_claim.code, state: 'code', model_id: [77, 'x'], group_ids: drift === 'claim_group' ? [9] : [] }, 'sa_claim');
  if (foreignModel) t['ir.model'].push({ id: 79, model: 'x_report_claim' });
  add('base.automation', { id: 212, name: '[SIRE/TRA] Aplicar intento registrado', active: active212, trigger: 'on_create', action_server_ids: [2027] }, 'au_attempt');
  if (foreignGuardName) t['ir.actions.server'].push({ id: 9999, name: SERVER_ACTIONS.find((s) => s.xmlid === 'sa_line_guard').name, code: 'x' });
  for (const [i, n] of GUARD_FIELDS.entries()) t['ir.model.fields'].push({ id: 800 + i, model: 'x_guests_line', name: n });
  const writes = [];
  const match = (r, d) => {
    const stack = [];
    for (let i = d.length - 1; i >= 0; i -= 1) {
      const x = d[i];
      if (x === '|' || x === '&') { const a = stack.pop(); const b = stack.pop(); stack.push(x === '|' ? a || b : a && b); continue; }
      const [k, op, v] = x; const val = k === 'active' ? r.active ?? true : r[k] ?? false;
      stack.push(op === '=' ? val === v : op === '!=' ? val !== v : op === 'in' ? v.includes(val) : false);
    }
    // por defecto Odoo oculta inactivos si el dominio no menciona "active"
    if (!d.some((x) => Array.isArray(x) && x[0] === 'active') && r.active === false) return false;
    return stack.every(Boolean);
  };
  return { t, writes,
    async searchRead(m, d, f) { return (t[m] || []).filter((r) => match(r, d)).map((r) => Object.fromEntries(['id', ...f].map((x) => [x, r[x] ?? (['trigger_field_ids', 'action_server_ids', 'group_ids'].includes(x) ? [] : false)]))); },
    async count(m, d) { return (t[m] || []).filter((r) => match(r, d)).length; },
    async create(m, vals) {
      const id = next++;
      const rec = { id, ...vals };
      if (m === 'base.automation') Object.assign(rec, { trigger_field_ids: vals.trigger_field_ids[0][2], action_server_ids: vals.action_server_ids[0][2], model_id: [vals.model_id, 'x'] });
      if (m === 'ir.actions.server') rec.model_id = [vals.model_id, 'x'];
      if (m === 'ir.model.fields') rec.model = t['ir.model'].find((x) => x.id === vals.model_id).model;
      if (m === 'ir.model.access') rec.group_id = [vals.group_id, 'g'];
      (t[m] ||= []).push(rec); writes.push(['create', m, id]);
      if (m === 'ir.model') t['ir.model.fields'].push({ id: next++, model: vals.model, name: 'x_name', ttype: 'char' }); // Odoo crea x_name
      return id;
    },
    async write(m, ids, vals) {
      writes.push(['write', m, ids[0], Object.keys(vals).join(',')]);
      const v = { ...vals };
      if (v.group_ids) v.group_ids = v.group_ids[0][2];
      Object.assign(t[m].find((r) => r.id === ids[0]), v);
    } };
}

test('delta 212: plan de solo lectura, aplica una vez (2 codigos + guardia activa), no activa la 212, repite sin escribir y revierte exacto', async () => {
  const o = fakeOdoo();
  const plan = await planAttempt(o);
  assert.deepEqual(plan.blocked, []);
  assert.equal(o.writes.length, 0, 'el plan no escribe');
  assert.deepEqual(plan.changes.map((c) => c.kind), ['create_model', 'create_acl', 'action', 'action', 'create_action', 'create_automation']);
  assert.deepEqual(plan.info.au_attempt, { id: 212, active: false });
  const backup = JSON.parse(JSON.stringify(plan.backup));
  assert.deepEqual(backup.actions.map((a) => [a.id, a.code === BASE_ATTEMPT.actions[a.xmlid].code, a.groupIds]), [[2027, true, []], [2026, true, []]]);
  await applyAttempt(o, plan);
  const claimFields = o.t['ir.model.fields'].filter((f) => f.model === 'x_report_claim').map((f) => f.name).sort();
  assert.deepEqual(claimFields, ['x_attempt_id', 'x_guest_line_id', 'x_name', 'x_run_ref', 'x_state', 'x_system', 'x_user_id']);
  assert.equal(o.t['ir.model.fields'].filter((f) => f.model === 'x_report_claim' && f.name === 'x_name').length, 1, 'x_name adoptado, no duplicado');
  const acl = o.t['ir.model.access'][0];
  assert.deepEqual([acl.perm_read, acl.perm_write, acl.perm_create, acl.perm_unlink, acl.group_id[0]], [true, false, false, false, 1], 'reclamos: solo lectura');
  assert.deepEqual(o.t['ir.actions.server'].find((a) => a.id === 2026).group_ids, [4], 'reclamar: solo administradores');
  assert.deepEqual(o.t['ir.actions.server'].find((a) => a.id === 2027).group_ids, []);
  const guard = o.t['base.automation'].find((a) => a.name.startsWith('[SIRE/TRA] Guardia'));
  assert.equal(guard.active, true); assert.equal(guard.trigger, 'on_create_or_write'); assert.deepEqual(guard.trigger_field_ids, [800, 801, 802, 803, 804, 805]);
  assert.equal(o.t['base.automation'].find((a) => a.id === 212).active, false, 'la 212 sigue inactiva');
  assert.equal(o.t['ir.actions.server'].find((a) => a.id === 2027).code, SERVER_ACTIONS.find((s) => s.xmlid === 'sa_apply_attempt').code);
  assert.ok(o.writes.every((w) => ['ir.model', 'ir.model.fields', 'ir.model.access', 'ir.actions.server', 'ir.model.data', 'base.automation'].includes(w[1])), 'no toca fichas ni intentos');
  const v = await verifyAttempt(o);
  assert.equal(v.ok, true, JSON.stringify(v));
  const n = o.writes.length;
  await applyAttempt(o, await planAttempt(o));
  assert.equal(o.writes.length, n, 'repetir no escribe');
  // activar la 212 (paso aparte) y revertir: se apaga la 212, vuelve el codigo anterior y la guardia queda inactiva
  o.t['base.automation'].find((a) => a.id === 212).active = true;
  await revertAttempt(o, backup);
  assert.equal(o.t['base.automation'].find((a) => a.id === 212).active, false);
  for (const [x, a] of Object.entries(BASE_ATTEMPT.actions)) { const r = o.t['ir.actions.server'].find((y) => y.id === (x === 'sa_claim' ? 2026 : 2027)); assert.equal(r.code, a.code, x); assert.deepEqual(r.group_ids, [], x); }
  assert.equal(guard.active, false);
  assert.equal(o.t['ir.actions.server'].length, 3, 'nada se borra');
  // tras revertir, el plan vuelve a proponer los codigos y reactivar la guardia (sin crear otra)
  const re = await planAttempt(o);
  assert.deepEqual(re.changes.map((c) => c.kind), ['action', 'action', 'activate_guard']);
});

test('delta 212: deriva o nombre ajeno bloquean; revertir exige estar en el objetivo y respaldo propio', async () => {
  const d = await planAttempt(fakeOdoo({ drift: 'sa_apply_attempt' }));
  assert.deepEqual(d.blocked, [{ item: 'action:sa_apply_attempt', reason: 'DRIFT' }]);
  await assert.rejects(applyAttempt(fakeOdoo(), d), { code: 'PLAN_BLOCKED' });
  const f = await planAttempt(fakeOdoo({ foreignGuardName: true }));
  assert.deepEqual(f.blocked, [{ item: 'action:sa_line_guard', reason: 'NAME_TAKEN_NOT_OURS' }]);
  const m = await planAttempt(fakeOdoo({ foreignModel: true }));
  assert.deepEqual(m.blocked.map((b) => b.reason), ['MODEL_EXISTS_NOT_OURS']);
  const g = await planAttempt(fakeOdoo({ drift: 'claim_group' }));
  assert.deepEqual(g.blocked, [{ item: 'action:sa_claim', reason: 'DRIFT' }], 'un grupo distinto en Reclamar es deriva');
  const o = fakeOdoo();
  await assert.rejects(revertAttempt(o, { delta: 'otro' }), { code: 'BACKUP_REQUIRED' });
  const p = await planAttempt(o);
  await assert.rejects(revertAttempt(o, p.backup), { code: 'REVERT_NOT_AT_TARGET' });
  assert.equal(o.writes.length, 0);
});

test('Odoo exige restrict o cascade en todo many2one obligatorio (rechazo real en la copia del 10/12)', async () => {
  const { FIELDS } = await import('../src/sire-tra/manifest.mjs');
  const bad = FIELDS.filter((f) => f[2] === 'many2one' && f[4].required && !['restrict', 'cascade'].includes(f[4].on_delete)).map((f) => `${f[0]}.${f[1]}`);
  assert.deepEqual(bad, []);
});

test('reanudar una aplicacion parcial: con el modelo ya creado propone solo los campos que faltan', async () => {
  const o = fakeOdoo();
  const plan = await planAttempt(o);
  await applyAttempt(o, plan);
  const f = o.t['ir.model.fields'].filter((x) => x.model === 'x_report_claim' && ['x_user_id', 'x_state'].includes(x.name));
  // como en la copia: la creacion de x_user_id fallo, asi que ni el campo ni su xmlid existen (ni lo que venia despues)
  o.t['ir.model.fields'] = o.t['ir.model.fields'].filter((x) => !f.includes(x));
  o.t['ir.model.data'] = o.t['ir.model.data'].filter((d) => !['field_x_report_claim__x_user_id', 'field_x_report_claim__x_state'].includes(d.name));
  const re = await planAttempt(o);
  assert.deepEqual(re.changes.map((c) => c.kind + (c.name ? ':' + c.name : '')), ['create_field:x_user_id', 'create_field:x_state']);
  await applyAttempt(o, re);
  assert.equal((await verifyAttempt(o)).ok, true);
  assert.equal(o.t['ir.model.fields'].filter((x) => x.model === 'x_report_claim').length, 7, 'sin duplicados');
});

test('inventario previo a activar: cuenta estados, reclamos y codigos; la 212 solo procesa intentos nuevos', async () => {
  const o = fakeOdoo();
  o.t['x_guests_line'].push({ id: 9, x_tra_state: 'en_envio', x_claim_ref: 'R@2' });
  const inv = await inventoryAttempts(o);
  assert.equal(inv.attempts, 0); assert.equal(inv.byState.tra.pendiente, 1); assert.equal(inv.byState.tra.en_envio, 1);
  assert.equal(inv.claimRefs, 1); assert.equal(inv.traCodes, 0); assert.equal(inv.neutralized, null); assert.equal(inv.openClaims, null, 'sin modelo de reclamos todavia');
  assert.deepEqual(inv.au_attempt, { id: 212, active: false }); assert.equal(inv.wouldProcessOnActivation, 0);
  assert.equal(o.writes.length, 0);
});
