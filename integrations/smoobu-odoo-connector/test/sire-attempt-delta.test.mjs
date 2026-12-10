import test from 'node:test';
import assert from 'node:assert/strict';
import { AUTOMATIONS, NS, SERVER_ACTIONS } from '../src/sire-tra/manifest.mjs';
import { BASE_ATTEMPT } from '../src/sire-tra/delta-intento-base-2026-12-10.mjs';
import { applyAttempt, inventoryAttempts, planAttempt, revertAttempt, verifyAttempt } from '../src/sire-tra/delta-intento-2026-12-10.mjs';

const GUARD_FIELDS = AUTOMATIONS.find((a) => a.xmlid === 'au_line_guard').triggerFields;

/** Odoo simulado en el estado de produccion del 09/12 (codigo de main, 212 inactiva, sin guardia). */
function fakeOdoo({ drift = null, active212 = false, foreignGuardName = false } = {}) {
  let next = 3000;
  const t = { 'ir.model.data': [], 'ir.actions.server': [], 'base.automation': [], 'ir.model': [{ id: 77, model: 'x_guests_line' }, { id: 78, model: 'x_report_attempt' }], 'ir.model.fields': [], 'x_guests_line': [{ id: 8, x_tra_state: 'pendiente' }], 'x_report_attempt': [], 'ir.config_parameter': [] };
  const add = (m, rec, xmlid) => { t[m].push(rec); if (xmlid) t['ir.model.data'].push({ id: next++, module: NS, name: xmlid, model: m, res_id: rec.id }); };
  add('ir.actions.server', { id: 2027, name: '[SIRE/TRA] Aplicar intento', code: drift === 'sa_apply_attempt' ? BASE_ATTEMPT.actions.sa_apply_attempt.code + '\n# manual' : BASE_ATTEMPT.actions.sa_apply_attempt.code, state: 'code', model_id: [78, 'x'] }, 'sa_apply_attempt');
  add('ir.actions.server', { id: 2026, name: '[SIRE/TRA] Reclamar obligación (emisor)', code: BASE_ATTEMPT.actions.sa_claim.code, state: 'code', model_id: [77, 'x'] }, 'sa_claim');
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
    async searchRead(m, d, f) { return (t[m] || []).filter((r) => match(r, d)).map((r) => Object.fromEntries(['id', ...f].map((x) => [x, r[x] ?? (x === 'trigger_field_ids' || x === 'action_server_ids' ? [] : false)]))); },
    async count(m, d) { return (t[m] || []).filter((r) => match(r, d)).length; },
    async create(m, vals) {
      const id = next++;
      const rec = { id, ...vals };
      if (m === 'base.automation') Object.assign(rec, { trigger_field_ids: vals.trigger_field_ids[0][2], action_server_ids: vals.action_server_ids[0][2], model_id: [vals.model_id, 'x'] });
      if (m === 'ir.actions.server') rec.model_id = [vals.model_id, 'x'];
      (t[m] ||= []).push(rec); writes.push(['create', m, id]); return id;
    },
    async write(m, ids, vals) { writes.push(['write', m, ids[0], Object.keys(vals).join(',')]); Object.assign(t[m].find((r) => r.id === ids[0]), vals); } };
}

test('delta 212: plan de solo lectura, aplica una vez (2 codigos + guardia activa), no activa la 212, repite sin escribir y revierte exacto', async () => {
  const o = fakeOdoo();
  const plan = await planAttempt(o);
  assert.deepEqual(plan.blocked, []);
  assert.equal(o.writes.length, 0, 'el plan no escribe');
  assert.deepEqual(plan.changes.map((c) => c.kind), ['action', 'action', 'create_action', 'create_automation']);
  assert.deepEqual(plan.info.au_attempt, { id: 212, active: false });
  const backup = JSON.parse(JSON.stringify(plan.backup));
  assert.deepEqual(backup.actions.map((a) => [a.id, a.code === BASE_ATTEMPT.actions[a.xmlid].code]), [[2027, true], [2026, true]]);
  await applyAttempt(o, plan);
  const guard = o.t['base.automation'].find((a) => a.name.startsWith('[SIRE/TRA] Guardia'));
  assert.equal(guard.active, true); assert.equal(guard.trigger, 'on_create_or_write'); assert.deepEqual(guard.trigger_field_ids, [800, 801, 802, 803, 804, 805]);
  assert.equal(o.t['base.automation'].find((a) => a.id === 212).active, false, 'la 212 sigue inactiva');
  assert.equal(o.t['ir.actions.server'].find((a) => a.id === 2027).code, SERVER_ACTIONS.find((s) => s.xmlid === 'sa_apply_attempt').code);
  assert.ok(o.writes.every((w) => ['ir.actions.server', 'ir.model.data', 'base.automation'].includes(w[1])), 'no toca fichas ni intentos');
  const v = await verifyAttempt(o);
  assert.equal(v.ok, true, JSON.stringify(v));
  const n = o.writes.length;
  await applyAttempt(o, await planAttempt(o));
  assert.equal(o.writes.length, n, 'repetir no escribe');
  // activar la 212 (paso aparte) y revertir: se apaga la 212, vuelve el codigo anterior y la guardia queda inactiva
  o.t['base.automation'].find((a) => a.id === 212).active = true;
  await revertAttempt(o, backup);
  assert.equal(o.t['base.automation'].find((a) => a.id === 212).active, false);
  for (const [x, a] of Object.entries(BASE_ATTEMPT.actions)) assert.equal(o.t['ir.actions.server'].find((r) => r.id === (x === 'sa_claim' ? 2026 : 2027)).code, a.code, x);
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
  const o = fakeOdoo();
  await assert.rejects(revertAttempt(o, { delta: 'otro' }), { code: 'BACKUP_REQUIRED' });
  const p = await planAttempt(o);
  await assert.rejects(revertAttempt(o, p.backup), { code: 'REVERT_NOT_AT_TARGET' });
  assert.equal(o.writes.length, 0);
});

test('inventario previo a activar: cuenta estados, reclamos y codigos; la 212 solo procesa intentos nuevos', async () => {
  const o = fakeOdoo();
  o.t['x_guests_line'].push({ id: 9, x_tra_state: 'en_envio', x_claim_ref: 'R@2' });
  const inv = await inventoryAttempts(o);
  assert.equal(inv.attempts, 0); assert.equal(inv.byState.tra.pendiente, 1); assert.equal(inv.byState.tra.en_envio, 1);
  assert.equal(inv.claims, 1); assert.equal(inv.traCodes, 0); assert.equal(inv.neutralized, null);
  assert.deepEqual(inv.au_attempt, { id: 212, active: false }); assert.equal(inv.wouldProcessOnActivation, 0);
  assert.equal(o.writes.length, 0);
});
