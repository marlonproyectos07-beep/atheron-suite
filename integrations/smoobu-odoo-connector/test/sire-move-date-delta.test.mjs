import test from 'node:test';
import assert from 'node:assert/strict';
import { NS } from '../src/sire-tra/manifest.mjs';
import { BASE_MOVE_DATE } from '../src/sire-tra/delta-movimiento-fecha-base-2026-12-09.mjs';
import { MOVE_DATE_NEW_FIELDS, applyMoveDate, planMoveDate, revertMoveDate, verifyMoveDate } from '../src/sire-tra/delta-movimiento-fecha-2026-12-09.mjs';

/** Odoo simulado en el estado de produccion (codigo de main): acciones, vistas, calculo y dos fichas con hora exacta. */
function fakeOdoo({ drift = null } = {}) {
  let next = 500;
  const t = { 'ir.model.data': [], 'ir.actions.server': [], 'ir.ui.view': [], 'ir.model': [{ id: 77, model: 'x_guests_line' }], 'ir.model.fields': [], 'x_guests_line': [] };
  const inArch = Object.values(BASE_MOVE_DATE.views).join(' ').match(/\{\{ref:([a-z0-9_]+)\}\}/g) || [];
  const refs = [...inArch.map((m) => m.slice(6, -2)), ...Object.keys(BASE_MOVE_DATE.actions), ...Object.keys(BASE_MOVE_DATE.views)];
  for (const x of [...new Set(refs)]) t['ir.model.data'].push({ id: next, module: NS, name: x, model: 'x', res_id: next++ });
  const rid = (x) => t['ir.model.data'].find((d) => d.name === x).res_id;
  const resolve = (a) => a.replace(/\{\{ref:([a-z0-9_]+)\}\}/g, (_, x) => String(rid(x)));
  for (const [x, a] of Object.entries(BASE_MOVE_DATE.actions)) t['ir.actions.server'].push({ id: rid(x), name: a.name, code: drift === x ? a.code + '\n# manual' : a.code });
  for (const [x, arch] of Object.entries(BASE_MOVE_DATE.views)) t['ir.ui.view'].push({ id: rid(x), arch_db: resolve(arch).replace(/></g, '>\n<') });
  for (const n of ['x_arrived_at', 'x_departed_at']) t['ir.model.fields'].push({ id: next++, model: 'x_guests_line', name: n, ttype: 'datetime' });
  t['ir.model.fields'].push({ id: 900, model: 'x_guests_line', name: 'x_date_gap', ttype: 'selection', ...BASE_MOVE_DATE.computes.x_date_gap });
  t['x_guests_line'].push({ id: 1, x_arrived_at: '2026-11-18 03:30:00', x_departed_at: '2026-11-18 16:00:00' }, { id: 2, x_arrived_at: false, x_departed_at: false });
  const writes = [];
  const match = (r, d) => {
    const stack = [];
    for (let i = d.length - 1; i >= 0; i -= 1) {
      const x = d[i];
      if (x === '|' || x === '&') { const a = stack.pop(); const b = stack.pop(); stack.push(x === '|' ? a || b : a && b); continue; }
      const [k, op, v] = x; const val = r[k] ?? false;
      stack.push(op === '=' ? val === v : op === '!=' ? val !== v : op === 'in' ? v.includes(val) : false);
    }
    return stack.every(Boolean);
  };
  return { t, writes,
    async searchRead(m, d, f) { return (t[m] || []).filter((r) => match(r, d)).map((r) => Object.fromEntries(['id', ...f].map((x) => [x, r[x] ?? false]))); },
    async create(m, vals) { const id = next++; (t[m] ||= []).push({ id, ...vals, ...(m === 'ir.model.fields' ? { model: 'x_guests_line' } : {}) }); writes.push(['create', m]); return id; },
    async write(m, ids, vals) { writes.push(['write', m, ids[0]]); Object.assign(t[m].find((r) => r.id === ids[0]), vals, vals.arch ? { arch_db: vals.arch } : {}); } };
}

test('delta fecha oficial: plan de solo lectura, aplica una vez (campos, respaldo, calculo, acciones, vistas), verifica, repite sin escribir y revierte', async () => {
  const o = fakeOdoo();
  const plan = await planMoveDate(o);
  assert.deepEqual(plan.blocked, []);
  assert.equal(o.writes.length, 0, 'el plan no escribe');
  const kinds = plan.changes.reduce((m, c) => ({ ...m, [c.kind]: (m[c.kind] || 0) + 1 }), {});
  assert.deepEqual(kinds, { field: 7, compute: 1, action: 7, view: 4 });
  assert.equal(plan.backfill, 1);
  const backup = JSON.parse(JSON.stringify(plan.backup));
  await applyMoveDate(o, plan);
  const l1 = o.t['x_guests_line'][0];
  assert.deepEqual([l1.x_arrival_date, l1.x_arrival_precision, l1.x_departure_date], ['2026-11-17', 'hora', '2026-11-18'], '22:30 Bogota del 17');
  assert.equal(o.t['x_guests_line'][1].x_arrival_date, undefined, 'ficha sin movimiento: intacta');
  for (const n of MOVE_DATE_NEW_FIELDS) assert.ok(o.t['ir.model.fields'].some((f) => f.name === n), n);
  const v = await verifyMoveDate(o);
  assert.equal(v.ok, true, JSON.stringify(v));
  const again = await planMoveDate(o);
  assert.equal(again.changes.length, 0);
  const before = o.writes.length;
  await applyMoveDate(o, again);
  assert.equal(o.writes.filter((w) => w[0] === 'write' && w[1] !== 'x_guests_line').length, o.writes.slice(0, before).filter((w) => w[0] === 'write' && w[1] !== 'x_guests_line').length, 'repetir no reescribe codigo ni vistas');
  await revertMoveDate(o, backup);
  for (const [x, a] of Object.entries(BASE_MOVE_DATE.actions)) assert.equal(o.t['ir.actions.server'].find((r) => r.name === a.name || r.code === a.code).code, a.code, x);
  assert.equal(o.t['ir.model.fields'].find((f) => f.name === 'x_date_gap').compute, BASE_MOVE_DATE.computes.x_date_gap.compute);
  assert.ok(o.t['ir.model.fields'].some((f) => f.name === 'x_arrival_date'), 'la reversion conserva campos y datos');
});

test('delta fecha oficial: un cambio manual en produccion bloquea todo sin escribir', async () => {
  const o = fakeOdoo({ drift: 'sa_arrive' });
  const plan = await planMoveDate(o);
  assert.deepEqual(plan.blocked, [{ item: 'action:sa_arrive', reason: 'DRIFT' }]);
  await assert.rejects(applyMoveDate(o, plan), (e) => e.code === 'PLAN_BLOCKED');
  assert.equal(o.writes.length, 0);
});
