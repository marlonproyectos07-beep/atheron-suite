import test from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { createWahaGroupReceiver } from '../src/waha-group-ingest-readonly.mjs';
import { classifyOdooWhatsApp } from '../src/whatsapp-classify-readonly.mjs';
import { buildCashProposal } from '../src/cash-proposal-readonly.mjs';

// Todo es ficticio: números, grupo, reservas e importes.
const FRASE = 'Recibí $100.000 en efectivo, habitación 201';
const classify = (body, o = {}) => classifyOdooWhatsApp({
  id: 'x' + body, body, account: 'HOTELS', source: 'whatsapp.message', inbound: true, senderAllowlisted: true, ...o });
const stay = (id, checkIn = '2026-12-20', checkOut = '2026-12-23', balanceCop = 100000) =>
  ({ id, room: '201', checkIn, checkOut, balanceCop });
const ctx = (reservations = [stay('R1')], payments = []) => ({ date: '2026-12-22', reservations, payments });

test('E2E: mismo evento del grupo dos veces -> una sola propuesta y cero asientos', async () => {
  const SECRET = 'S'.repeat(48), GROUP = '123456789012345@g.us', STAFF = '573000000001@c.us';
  const db = new Map();
  const receive = createWahaGroupReceiver({ hmacSecret: SECRET, allowedGroupId: GROUP, allowedSenders: [STAFF],
    storeOnce: async r => db.has(r.eventKey) ? false : (db.set(r.eventKey, r), true) });
  const rawBody = Buffer.from(JSON.stringify({ event: 'message', session: 'atheron-group', payload: {
    id: 'false_123456789012345@g.us_AABBCCDD', timestamp: 1797900000, from: GROUP, participant: STAFF,
    fromMe: false, hasMedia: false, body: FRASE } }));
  const headers = { 'X-Webhook-Hmac-Algorithm': 'sha512',
    'X-Webhook-Hmac': createHmac('sha512', SECRET).update(rawBody).digest('hex') };
  const codes = [(await receive({ rawBody, headers })).code, (await receive({ rawBody, headers })).code];
  assert.deepEqual(codes, ['ACCEPTED_PRIVATE', 'ALREADY_SEEN']);
  const proposals = [...db.values()].map(r => buildCashProposal(classifyOdooWhatsApp({
    id: r.eventKey, body: r.body, account: 'OTHER', source: 'waha.group', inbound: true, senderAllowlisted: true }), ctx()));
  assert.equal(proposals.length, 1);
  assert.equal(proposals[0].preview, 'Hab. 201 · $100.000 en efectivo · Caja Hotels · INGRESO · reserva R1');
  assert.equal(proposals[0].status, 'LISTA_PARA_APROBAR');
  assert.equal(proposals[0].approved, false);
  assert.equal(proposals[0].odooWrites, 0);
});

for (const body of [FRASE, 'Recibi 100.000 en efectivo hab 201', 'recibo 100 mil pesos en efectivo habitación 201',
  'Recibimos $100,000.00 efectivo Hab. 201', 'Recibí $100.000 en efectivo | Hab. 201 | Huésped ficticio'])
  test('frase natural: ' + body, () => {
    const r = classify(body);
    assert.deepEqual([r.type, r.cashAccount, r.direction, r.amountCop, r.room, r.status],
      ['REPORTE_CAJA', 'CAJA_HOTELS', 'INGRESO', 100000, '201', 'REPORTADO_PENDIENTE_VERIFICACION']);
  });

test('ATH-PRUEBA-004 produce vista previa bloqueada como simulación', () => {
  const p = buildCashProposal(classify('ATH-PRUEBA-004 | Habitación 201 | $100.000 COP en efectivo | Huésped ficticio | SIMULACIÓN — NO CONTABILIZAR'), ctx());
  assert.match(p.preview, /Hab\. 201 · \$100\.000 en efectivo · Caja Hotels .* SIMULACIÓN/);
  assert.equal(p.status, 'REQUIERE_REVISION');
  assert.ok(p.blockers.includes('SIMULACION'));
});

for (const body of ['No recibí los $100.000 en efectivo de la habitación 201', '¿Recibí $100.000 en efectivo, habitación 201?',
  'Falta que pague $100.000 en efectivo habitación 201'])
  test('no es un cobro: ' + body, () => assert.notEqual(classify(body).type, 'REPORTE_CAJA'));

test('un huésped no autorizado no genera propuesta', () => {
  const r = classify(FRASE, { senderAllowlisted: false });
  assert.equal(r.type, 'CONSULTA_CLIENTE');
  assert.equal(buildCashProposal(r, ctx()), null);
});
test('devolución se registra como salida, no como ingreso', () =>
  assert.equal(classify('Devolví $100.000 en efectivo habitación 201').direction, 'RETIRO'));
test('dos importes distintos exigen aclaración', () =>
  assert.equal(classify('Recibí $100.000 en efectivo de $200.000, habitación 201').status, 'PENDIENTE_IMPORTE'));

const blocked = (name, context, code) => test(name, () => {
  const p = buildCashProposal(classify(FRASE), context);
  assert.equal(p.status, 'REQUIERE_REVISION');
  assert.ok(p.blockers.includes(code));
});
blocked('sin reserva vigente', ctx([]), 'RESERVA_NO_ENCONTRADA');
blocked('salida y entrada el mismo día', ctx([stay('R1', '2026-12-20', '2026-12-22'), stay('R2', '2026-12-22', '2026-12-24')]), 'VARIAS_RESERVAS_POSIBLES');
blocked('pago ya registrado', ctx([stay('R1')], [{ reservationId: 'R1', amountCop: 100000, date: '2026-12-22' }]), 'POSIBLE_DUPLICADO');
blocked('supera el saldo', ctx([stay('R1', '2026-12-20', '2026-12-23', 50000)]), 'SUPERA_SALDO_DE_LA_RESERVA');
