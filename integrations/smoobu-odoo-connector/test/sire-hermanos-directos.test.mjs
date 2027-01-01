import test from 'node:test';
import assert from 'node:assert/strict';
import { SERVER_ACTIONS } from '../src/sire-tra/manifest.mjs';
import { CHANNELS, patchInvite, patchInviteAuto, patchMap, requestCode } from '../src/sire-tra/delta-reserva-unica-2026-12-30.mjs';
import { applyHermanos, patchHermanos, planHermanos, revertHermanos } from '../src/sire-tra/delta-hermanos-directos-2027-01-01.mjs';

const code = (id) => SERVER_ACTIONS.find((s) => s.xmlid === id).code;
const installed = () => [patchInvite(code('sa_invite')), patchInviteAuto(code('sa_invite_auto')), patchMap(code('sa_map')), ...CHANNELS.map(([k, l]) => requestCode(k, l))];

test('parche sobre las seis acciones instaladas: aplica una vez y rechaza codigo ajeno', () => {
  for (const c of installed()) {
    const next = patchHermanos(c);
    assert.ok(next && next !== c);
    assert.equal(patchHermanos(next), next);
  }
  assert.equal(patchHermanos('otro codigo'), null);
});

test('instala con respaldo, agrega Airbnb y revierte al estado previo', async () => {
  const names = ['sa_invite', 'sa_invite_auto', 'sa_map', 'sa_requested_whatsapp', 'sa_requested_booking', 'sa_requested_correo'];
  const actions = Object.fromEntries(installed().map((c, i) => [i + 1, c]));
  const data = Object.fromEntries(names.map((n, i) => [n, i + 1]));
  const params = [];
  const odoo = {
    async searchRead(model, domain) {
      if (model === 'ir.model.data') { const id = data[domain[1][2]]; return id ? [{ res_id: id }] : []; }
      if (model === 'ir.actions.server') return [{ id: domain[0][2], code: actions[domain[0][2]] }];
      if (model === 'ir.model') return [{ id: 99 }];
      return params.filter((p) => p.key === domain[0][2]);
    },
    async create(model, v) {
      if (model === 'ir.config_parameter') { params.push({ id: 500, ...v }); return 500; }
      if (model === 'ir.model.data') { data[v.name] = v.res_id; return 0; }
      actions[7] = v.code; return 7;
    },
    async write(model, [id], v) { if (model === 'ir.config_parameter') params[0].key = v.key; else actions[id] = v.code; },
    async unlink(model, [id]) { delete actions[id]; delete data.sa_requested_airbnb; },
  };
  const before = { ...actions };
  const plan = await planHermanos(odoo);
  assert.deepEqual(plan.blocked, []);
  assert.equal(plan.changes.length, 7);
  await applyHermanos(odoo, plan);
  assert.equal(Object.keys(actions).length, 7);
  assert.deepEqual((await planHermanos(odoo)).changes, []);
  await revertHermanos(odoo, JSON.parse(params[0].value));
  assert.deepEqual(actions, before);
  assert.match(params[0].key, /\.revertido\.\d+$/);
});
