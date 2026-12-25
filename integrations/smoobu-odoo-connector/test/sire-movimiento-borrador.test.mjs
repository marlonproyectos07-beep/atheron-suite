import test from 'node:test';
import assert from 'node:assert/strict';
import { SERVER_ACTIONS } from '../src/sire-tra/manifest.mjs';
import { patchArrive } from '../src/sire-tra/delta-sire-movimiento-borrador-2026-12-25.mjs';

const code = SERVER_ACTIONS.find((a) => a.xmlid === 'sa_arrive').code;

test('aplica una vez y detecta deriva', () => {
  const next = patchArrive(code);
  assert.notEqual(next, code);
  assert.equal(patchArrive(next), next);
  assert.equal(patchArrive('codigo distinto'), null);
});

test('no toca consentimiento ni escribe el pedido', () => {
  const next = patchArrive(code);
  assert.doesNotMatch(next, /x_consent/);
  assert.doesNotMatch(next, /o\.write\(|\.x_sale_order_id\.write\(|action_confirm/);
});
