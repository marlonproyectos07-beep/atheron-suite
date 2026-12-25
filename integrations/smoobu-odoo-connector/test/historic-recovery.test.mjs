import { test } from 'node:test';
import assert from 'node:assert/strict';
import { classifyUncovered, planRecovery, BUCKETS } from '../src/historic-recovery.mjs';

const booking = { id: 1001, 'guest-name': 'Ana Prueba', price: 63000, arrival: '2026-12-21', departure: '2026-12-22' };
const elements = [
  { id: 1, type: 'basePrice', amount: 63000, currencyCode: 'COP' },
  { id: 2, type: 'channelCustom', name: 'IVA', amount: 11970, currencyCode: 'COP' },
  { id: 3, type: 'commission', amount: 9450, currencyCode: 'COP' },
];
const base = { booking, elements, unit: '202', source: 'booking_com', status: 'ACTIVE', today: '2026-12-25', existingOrders: 0, roomConflicts: 0 };

test('clasifica en cola, con precio y sin precio', () => {
  const out = classifyUncovered([{ reasons: ['EN_COLA'] }, { reasons: ['ESTANCIA_TERMINADA'] }, { reasons: ['ESTANCIA_TERMINADA', 'SIN_PRECIO'] }, { reasons: ['SIN_PRECIO'] }]);
  assert.deepEqual([out[BUCKETS.EN_COLA].length, out[BUCKETS.CON_PRECIO].length, out[BUCKETS.SIN_PRECIO].length], [2, 1, 1]);
});

test('Booking con IVA adicional: borrador por el total del huesped, sin impuesto de Odoo', () => {
  const p = planRecovery(base);
  assert.equal(p.ok, true);
  assert.equal(p.payload.state, 'draft');
  assert.equal(p.payload.lines[0].price_unit, 74970);
  assert.deepEqual(p.payload.lines[0].tax_ids, []);
  assert.match(p.note, /63000.*11970.*74970/);
});

test('directa: usa el precio de Smoobu', () => {
  assert.equal(planRecovery({ ...base, source: 'direct', elements: null }).payload.lines[0].price_unit, 63000);
});

test('bloquea sin precio, duplicado, habitacion sin comprobar, no terminada o cancelada', () => {
  const cases = [
    [{ booking: { ...booking, price: 0 } }, 'SIN_PRECIO'],
    [{ existingOrders: 1 }, 'DUPLICADO_O_SIN_COMPROBAR'],
    [{ roomConflicts: undefined }, 'HABITACION_OCUPADA_O_SIN_COMPROBAR'],
    [{ today: '2026-12-21' }, 'ESTANCIA_NO_TERMINADA'],
    [{ status: 'CANCELLED' }, 'RESERVA_NO_VIGENTE'],
    [{ elements: null }, 'TOTAL_DESCONOCIDO'],
  ];
  for (const [change, code] of cases) {
    const p = planRecovery({ ...base, ...change });
    assert.equal(p.ok, false, code);
    assert.ok(p.blocks.includes(code), `${code}: ${p.blocks}`);
  }
});
