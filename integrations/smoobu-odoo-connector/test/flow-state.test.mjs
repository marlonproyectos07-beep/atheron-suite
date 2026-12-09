import test from 'node:test';
import assert from 'node:assert/strict';
import { STAGES, deriveFlow, loadFlowFacts } from '../src/flow/flow-state.mjs';

/**
 * Recorrido completo con datos SINTETICOS (sin huespedes reales, sin portales oficiales, sin mensajes): reserva nueva y
 * repetida, contacto correcto y ambiguo, formulario principal y acompanantes, pago pendiente/acreditado/duplicado,
 * enlaces duplicados, llegada/salida (con hora o solo fecha), seleccion TRA/SIRE, aceptado/rechazado/incierto y
 * recuperacion tras interrupcion.
 */
const codes = (r) => r.exceptions.map((e) => e.code);
const base = (over = {}) => ({
  order: { id: 1, ref: 'Smoobu 1', state: 'draft', total: 100000, checkin: '2026-12-07', checkout: '2026-12-08', cancelled: false, access_sent_at: null },
  duplicates: { orders_same_ref: 1 },
  contact: { phone: true, email: false, duplicates: 0 },
  invites: [{ id: 10, state: 'invitado', sent_at: null }],
  lines: [],
  payments: [],
  tra_amount: null,
  establishment: { tra_mode: 'api' },
  switches: { emergency: false },
  ...over,
});
const line = (id, over = {}) => ({ id, is_main: id === 1, data_state: 'validado', foreign: false, arrival_date: null, departure_date: null, tra_state: false, sire_in: 'no_aplica', sire_out: 'no_aplica', last_error: false, ...over });
const pay = (id, over = {}) => ({ id, amount: 100000, date: '2026-12-05', posted: true, evidence: true, reconciled: false, ...over });

test('reserva nueva: avanza tramo a tramo y cada paso pendiente tiene responsable', () => {
  let r = deriveFlow(base());
  assert.equal(r.stage, 'ENLACE_ENVIADO');
  assert.deepEqual(r.next, { stage: 'ENLACE_ENVIADO', owner: 'recepcion' });
  r = deriveFlow(base({ invites: [{ id: 10, state: 'procesado', sent_at: '2026-12-07 22:49' }], lines: [line(1, { data_state: 'recibido' })] }));
  assert.equal(r.stage, 'DATOS_VALIDADOS');
  r = deriveFlow(base({ invites: [{ id: 10, state: 'procesado', sent_at: 'x' }], lines: [line(1)], companions_declared: 0 }));
  assert.equal(r.stage, 'PAGO_ACREDITADO');
  assert.equal(r.next.owner, 'finanzas');
  r = deriveFlow(base({ invites: [{ id: 10, state: 'procesado', sent_at: 'x' }], lines: [line(1)], payments: [pay(5)], order: { ...base().order, state: 'sale', access_sent_at: 'x' } }));
  assert.equal(r.stage, 'LLEGADA_REAL');
  assert.deepEqual(STAGES.slice(0, STAGES.indexOf('LLEGADA_REAL')), r.done);
});

test('reserva repetida: dos pedidos con la misma referencia detienen la reserva (sin crear un tercero)', () => {
  const r = deriveFlow(base({ duplicates: { orders_same_ref: 2 } }));
  assert.equal(r.halted, true);
  assert.equal(r.stage, 'PEDIDO_CREADO');
  assert.ok(codes(r).includes('PEDIDO_DUPLICADO'));
  assert.ok(codes(deriveFlow(base({ order: { ...base().order, ref: '' } }))).includes('SIN_REFERENCIA_UNICA'));
});

test('contacto correcto, ambiguo o sin canal', () => {
  assert.ok(deriveFlow(base()).done.includes('CONTACTO_VERIFICADO'));
  const amb = deriveFlow(base({ contact: { phone: true, email: true, duplicates: 2 } }));
  assert.equal(amb.stage, 'CONTACTO_VERIFICADO');
  assert.ok(codes(amb).includes('CONTACTO_AMBIGUO'));
  assert.ok(codes(deriveFlow(base({ contact: { phone: false, email: false, duplicates: 0 } }))).includes('CONTACTO_SIN_CANAL'));
});

test('enlaces: uno por reserva; dos activos = excepcion del sistema (no se envia otro)', () => {
  const r = deriveFlow(base({ invites: [{ id: 1, state: 'invitado' }, { id: 2, state: 'invitado' }] }));
  assert.ok(codes(r).includes('ENLACE_DUPLICADO'));
  assert.equal(r.stage, 'ENLACE_PREPARADO');
  assert.equal(deriveFlow(base({ invites: [{ id: 1, state: 'revocado' }, { id: 2, state: 'invitado', sent_at: 'x' }] })).done.includes('ENLACE_ENVIADO'), true);
});

test('formulario: principal y acompanantes; faltan fichas declaradas o hay ficha por revisar', () => {
  const falta = deriveFlow(base({ lines: [line(1), line(2, { data_state: 'recibido' })], companions_declared: 2 }));
  assert.ok(codes(falta).includes('ACOMPANANTES_INCOMPLETOS'));
  assert.equal(falta.done.includes('DATOS_VALIDADOS'), false);
  const revisar = deriveFlow(base({ lines: [line(1, { data_state: 'recibido', last_error: true })] }));
  assert.ok(codes(revisar).includes('FICHA_POR_REVISAR'));
  assert.ok(deriveFlow(base({ lines: [line(1), line(2), line(3)], companions_declared: 2 })).done.includes('DATOS_VALIDADOS'));
});

test('pago: reportado no es acreditado; acreditado sin conciliar se ve; duplicado se marca', () => {
  assert.ok(codes(deriveFlow(base({ payment_reported: true }))).includes('PAGO_REPORTADO_SIN_ACREDITAR'));
  const ok = deriveFlow(base({ payments: [pay(1)] }));
  assert.ok(ok.done.includes('PAGO_ACREDITADO'));
  assert.ok(codes(ok).includes('PAGO_SIN_CONCILIAR'));
  assert.equal(codes(deriveFlow(base({ payments: [pay(1, { reconciled: true })] }))).includes('PAGO_SIN_CONCILIAR'), false);
  const dup = deriveFlow(base({ payments: [pay(1), pay(2)] }));
  assert.ok(codes(dup).includes('POSIBLE_PAGO_DUPLICADO'));
  assert.equal(deriveFlow(base({ payments: [pay(1, { posted: false })] })).done.includes('PAGO_ACREDITADO'), false, 'borrador no acredita');
});

test('alojado o declarado con reserva sin confirmar, y acceso sin pago acreditado, quedan visibles para gerencia', () => {
  const r = deriveFlow(base({ lines: [line(1, { arrival_date: '2026-12-07' })], declared_stay: true }));
  assert.ok(codes(r).includes('ALOJADO_CON_RESERVA_SIN_CONFIRMAR'));
  assert.ok(codes(deriveFlow(base({ declared_stay: true }))).includes('LLEGADA_DECLARADA_SIN_REGISTRAR'));
  assert.ok(codes(deriveFlow(base({ order: { ...base().order, access_sent_at: 'x' } }))).includes('ACCESO_ENTREGADO_SIN_PAGO_ACREDITADO'));
});

test('llegada y salida: parcial, vencida sin registrar; solo fecha cuenta como movimiento real', () => {
  const parcial = deriveFlow(base({ lines: [line(1, { arrival_date: '2026-12-07' }), line(2)] }));
  assert.ok(codes(parcial).includes('LLEGADA_PARCIAL'));
  const vencida = deriveFlow(base({ lines: [line(1, { arrival_date: '2026-12-07' })] }), { today: '2026-12-09' });
  assert.ok(codes(vencida).includes('SALIDA_VENCIDA_SIN_REGISTRAR'));
  assert.equal(vencida.tra, 'espera_salida', 'TRA no se envia antes del check-out');
});

const closed = (over = {}) => base({ order: { ...base().order, state: 'sale', access_sent_at: 'x' }, invites: [{ id: 10, state: 'procesado', sent_at: 'x' }], payments: [pay(1, { reconciled: true })], ...over });
const stayed = (o = {}) => line(1, { arrival_date: '2026-12-07', departure_date: '2026-12-08', tra_state: 'pendiente', ...o });

test('TRA: espera el importe con base sin impuestos; elegible solo sin bloqueos; MinCIT como responsable externo', () => {
  const sinImporte = deriveFlow(closed({ lines: [stayed()] }));
  assert.equal(sinImporte.tra, 'importe_pendiente');
  assert.ok(codes(sinImporte).includes('TRA_IMPORTE_SIN_CONFIRMAR'));
  const iva = deriveFlow(closed({ lines: [stayed()], tra_amount: { state: 'borrador', excludes_taxes: false } }));
  assert.deepEqual(iva.exceptions.find((e) => e.code === 'TRA_IMPORTE_SIN_BASE_GRAVABLE').owner, 'contador');
  const bloq = deriveFlow(closed({ lines: [stayed()], tra_amount: { state: 'confirmado', excludes_taxes: true }, tra_blocks: ['MOTIVO_EQUIVALENCIA_NO_VERIFICADA', 'TRA_ENABLED_APAGADO'] }));
  assert.equal(bloq.tra, 'bloqueado');
  assert.equal(bloq.exceptions.find((e) => e.code === 'MOTIVO_EQUIVALENCIA_NO_VERIFICADA').owner, 'mincit');
  assert.equal(deriveFlow(closed({ lines: [stayed()], tra_amount: { state: 'confirmado', excludes_taxes: true } })).tra, 'elegible');
});

test('TRA aceptado / rechazado / incierto / reclamo colgado: nunca reintento ciego, siempre revision con responsable', () => {
  const ok = deriveFlow(closed({ lines: [stayed({ tra_state: 'aceptado' })] }));
  assert.equal(ok.tra, 'aceptado');
  assert.equal(ok.stage, 'CERRADA');
  for (const st of ['rechazado', 'incierto']) {
    const r = deriveFlow(closed({ lines: [stayed({ tra_state: st })] }));
    assert.equal(r.tra, 'revisar');
    assert.ok(codes(r).includes('TRA_RECHAZADO_O_INCIERTO_REVISAR_PORTAL'));
  }
  // recuperacion tras interrupcion: reclamo "en_envio" sin resultado pasado el umbral -> revision tecnica, no reenvio
  const colgado = deriveFlow(closed({ lines: [stayed({ tra_state: 'en_envio', claimed_at: '2026-12-08T10:00:00Z' })] }), { now: '2026-12-08T15:00:00Z' });
  assert.ok(codes(colgado).includes('TRA_RECLAMO_SIN_RESULTADO'));
  const reciente = deriveFlow(closed({ lines: [stayed({ tra_state: 'en_envio', claimed_at: '2026-12-08T14:30:00Z' })] }), { now: '2026-12-08T15:00:00Z' });
  assert.equal(reciente.tra, 'en_envio');
});

test('SIRE: solo extranjeros, entrada y salida por separado, cargue manual sin constancia no cierra', () => {
  assert.equal(deriveFlow(closed({ lines: [stayed({ tra_state: 'aceptado' })] })).sire, 'no_aplica', 'colombiano: no aplica');
  const ent = deriveFlow(closed({ lines: [stayed({ tra_state: 'aceptado', foreign: true, sire_in: 'pendiente', sire_out: 'no_aplica', departure_date: null })] }));
  assert.equal(ent.sire, 'entrada_por_cargar');
  const sal = deriveFlow(closed({ lines: [stayed({ tra_state: 'aceptado', foreign: true, sire_in: 'aceptado', sire_out: 'pendiente' })] }));
  assert.equal(sal.sire, 'salida_por_cargar');
  const sin = deriveFlow(closed({ lines: [stayed({ tra_state: 'aceptado', foreign: true, sire_in: 'enviado', sire_out: 'no_aplica' })] }));
  assert.equal(sin.sire, 'cargado_sin_constancia');
  assert.notEqual(sin.stage, 'CERRADA');
});

test('interruptor de parada: la reserva queda detenida y visible; la derivacion es idempotente', () => {
  const f = closed({ lines: [stayed()], switches: { emergency: true } });
  const a = deriveFlow(f);
  assert.equal(a.halted, true);
  assert.ok(codes(a).includes('PARADA_DE_EMERGENCIA'));
  assert.deepEqual(deriveFlow(f), a, 'misma entrada, mismo estado');
});

test('carga desde Odoo: solo lecturas, sin datos personales en el resultado', async () => {
  const calls = [];
  const db = {
    'sale.order': [{ id: 7, state: 'draft', client_order_ref: 'Smoobu 9', partner_id: [3, 'X'], amount_total: 60000, x_checkin: '2026-12-07', x_checkout: '2026-12-08', x_reservation_status: false }],
    'x_ath_state': [{ id: 1, x_emergency: false }],
    'x_establishment': [{ id: 1, x_tra_mode: 'manual' }],
    'res.partner': [{ id: 3, phone: '+57 300', email: false }],
    'survey.user_input': [{ id: 4, x_ath_state: 'procesado', x_sale_order_id: 7 }],
    'x_guests_line': [{ id: 8, x_sale_order_id: 7, x_is_main: true, x_data_state: 'recibido', x_is_foreign: false, x_arrival_date: false, x_departure_date: false, x_tra_state: false, x_last_error: 'Revisar', x_establishment_id: false }],
    'account.payment': [{ id: 2, partner_id: 3, payment_type: 'inbound', amount: 60000, date: '2026-12-05', state: 'paid', is_reconciled: false }],
    'x_tra_amount': [],
  };
  const odoo = {
    async searchRead(model, domain, fields) {
      calls.push(model);
      return (db[model] || []).filter((r) => domain.every(([k, op, v]) => {
        const val = Array.isArray(r[k]) ? r[k][0] : r[k];
        if (op === 'in') return v.includes(val);
        if (op === '!=') return val !== v;
        return val === v;
      })).map((r) => Object.fromEntries(fields.map((x) => [x, r[x] ?? false])));
    },
    write() { throw new Error('no debe escribir'); }, create() { throw new Error('no debe crear'); },
  };
  const [facts] = await loadFlowFacts(odoo, [7]);
  const r = deriveFlow({ ...facts, declared_stay: true });
  assert.equal(r.stage, 'ENLACE_ENVIADO', 'sin registro de envio del enlace');
  assert.deepEqual(codes(r).sort(), ['ESTANCIA_DECLARADA_RESERVA_SIN_CONFIRMAR', 'FICHA_POR_REVISAR', 'LLEGADA_DECLARADA_SIN_REGISTRAR', 'PAGO_SIN_CONCILIAR'].sort());
  assert.ok(!JSON.stringify(facts).includes('+57'), 'el telefono no sale, solo si existe');
});

test('recuperacion: resultado TRA registrado pero no aplicado a la ficha (automatizacion apagada) y reclamo colgado leido de Odoo', async () => {
  const r = deriveFlow(closed({ lines: [stayed({ tra_state: 'en_envio', tra_result: 'aceptado' })] }));
  assert.equal(r.tra, 'revisar');
  assert.ok(codes(r).includes('TRA_RESULTADO_SIN_APLICAR'));
  const db = {
    'sale.order': [{ id: 7, state: 'sale', client_order_ref: 'Smoobu 9', partner_id: [3, 'X'], amount_total: 1, x_checkin: '2026-12-07', x_checkout: '2026-12-08', x_reservation_status: false }],
    'x_ath_state': [{ id: 1, x_emergency: false }], 'x_establishment': [{ id: 1, x_tra_mode: 'api' }], 'res.partner': [{ id: 3, phone: '1', email: false }], 'survey.user_input': [],
    'x_guests_line': [{ id: 8, x_sale_order_id: 7, x_is_main: true, x_data_state: 'validado', x_is_foreign: false, x_arrival_date: '2026-12-07', x_departure_date: '2026-12-08', x_tra_state: 'en_envio', x_last_error: false, x_establishment_id: [1, 'E'], write_date: '2026-12-09 10:00:00' }],
    'x_report_attempt': [], 'account.payment': [], 'x_tra_amount': [{ id: 1, x_sale_order_id: 7, x_state: 'confirmado', x_excludes_taxes: true }],
  };
  const odoo = { async searchRead(model, domain, fields) {
    return (db[model] || []).filter((r) => domain.every(([k, op, v]) => { const val = Array.isArray(r[k]) ? r[k][0] : r[k]; return op === 'in' ? v.includes(val) : op === '!=' ? val !== v : val === v; }))
      .map((r) => Object.fromEntries(fields.map((x) => [x, r[x] ?? false]))); } };
  const [f] = await loadFlowFacts(odoo, [7]);
  assert.equal(f.lines[0].claimed_at, '2026-12-09T10:00:00Z');
  assert.ok(codes(deriveFlow(f, { now: '2026-12-09T13:00:00Z' })).includes('TRA_RECLAMO_SIN_RESULTADO'), '3 h en envio sin resultado');
  assert.equal(deriveFlow(f, { now: '2026-12-09T10:30:00Z' }).tra, 'en_envio', 'reciente: todavia en envio');
  db['x_report_attempt'].push({ id: 1, x_guest_line_id: [8, 'L'], x_system: 'tra', x_result: 'aceptado' });
  const [g] = await loadFlowFacts(odoo, [7]);
  assert.ok(codes(deriveFlow(g, { now: '2026-12-09T10:30:00Z' })).includes('TRA_RESULTADO_SIN_APLICAR'));
});
