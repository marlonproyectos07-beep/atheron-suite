import test from 'node:test';
import assert from 'node:assert/strict';
import { SERVER_ACTIONS } from '../src/sire-tra/manifest.mjs';
import { patchDuty } from '../src/sire-tra/delta-sire-deber-legal-2026-12-25.mjs';

const code = (xmlid) => SERVER_ACTIONS.find((a) => a.xmlid === xmlid).code;

for (const xmlid of ['sa_validate', 'sa_arrive']) {
  test(`${xmlid}: el parche aplica una vez y detecta deriva`, () => {
    const next = patchDuty(xmlid, code(xmlid));
    assert.notEqual(next, null);
    assert.notEqual(next, code(xmlid));
    assert.equal(patchDuty(xmlid, next), next);
    assert.equal(patchDuty(xmlid, 'codigo distinto'), null);
  });
}

test('nunca escribe consentimiento ni el pedido', () => {
  for (const xmlid of ['sa_validate', 'sa_arrive']) {
    const next = patchDuty(xmlid, code(xmlid));
    assert.doesNotMatch(next, /['"]x_consent['"]\s*:/);
    assert.doesNotMatch(next, /o\.write\(|\.x_sale_order_id\.write\(|action_confirm/);
  }
});
