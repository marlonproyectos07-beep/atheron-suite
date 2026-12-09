/**
 * ATH-HOTELS-SIRE-TRA-001 · Maquina de estados del recorrido hotelero (reserva -> reporte aceptado).
 *
 * El estado NO se guarda aparte: se DERIVA de hechos ya persistidos en Odoo (pedido, contacto, enlaces, fichas, pagos,
 * importe TRA, intentos de reporte e interruptor de emergencia). Asi es persistente por construccion, se recupera solo
 * tras cualquier interrupcion (volver a leer = mismo resultado) y no puede duplicar nada: esta funcion no escribe.
 * Las escrituras siguen en sus pasos idempotentes ya instalados (sincronizacion con referencia unica, enlace por reserva,
 * importador del formulario, validacion, movimientos con bitacora, reclamo por linea del emisor TRA, exportador SIRE).
 *
 * Cada excepcion lleva un responsable. Un resultado incierto o un reclamo sin resultado nunca se reintenta: se revisa.
 * TRA y SIRE tienen disparadores distintos: TRA al check-out de TODA la estancia (MinCIT 2-2026-039958, punto 15);
 * SIRE por movimiento (entrada al llegar, salida al salir) y solo para extranjeros.
 */

export const STAGES = Object.freeze([
  'RESERVA_RECIBIDA', 'PEDIDO_CREADO', 'CONTACTO_VERIFICADO', 'ENLACE_PREPARADO', 'ENLACE_ENVIADO', 'FORMULARIO_RECIBIDO',
  'DATOS_VALIDADOS', 'PAGO_ACREDITADO', 'RESERVA_CONFIRMADA', 'ACCESO_ENTREGADO', 'LLEGADA_REAL', 'SALIDA_REAL', 'REPORTES_CERRADOS',
]);

export const OWNERS = Object.freeze({ recepcion: 'Recepción', finanzas: 'Finanzas', contador: 'Contador', gerencia: 'Gerencia (Marlon)', mincit: 'MinCIT (externo)', migracion: 'Migración Colombia (externo)', sistema: 'Sistema (revisión técnica)' });

const SENT = new Set(['en_envio', 'enviado']);
const REVIEW = new Set(['rechazado', 'incierto']);
const ex = (code, owner, detail = null) => ({ code, owner, ...(detail ? { detail } : {}) });

/** Hechos minimos de una reserva (ver loadFlowFacts). Solo ids, estados, fechas y banderas: ningun dato personal. */
export function deriveFlow(f, { today, stuckHours = 2, now = null } = {}) {
  const out = { order: f.order?.id ?? null, stage: null, done: [], next: null, exceptions: [], tra: 'no_aplica', sire: 'no_aplica', halted: false };
  const E = out.exceptions;
  const lines = f.lines || [];
  const active = (f.invites || []).filter((i) => i.state !== 'revocado');
  const credited = (f.payments || []).filter((p) => p.posted && p.evidence);
  const creditedSum = credited.reduce((s, p) => s + (Number(p.amount) || 0), 0);
  const main = lines.find((l) => l.is_main);
  const allDeparted = lines.length > 0 && lines.every((l) => l.departure_date);

  if (f.switches?.emergency) { out.halted = true; E.push(ex('PARADA_DE_EMERGENCIA', 'gerencia')); }
  if (f.order?.cancelled) E.push(ex('RESERVA_CANCELADA_O_NO_SHOW', 'recepcion'));

  const done = {
    RESERVA_RECIBIDA: !!f.order?.ref,
    PEDIDO_CREADO: !!f.order?.id && (f.duplicates?.orders_same_ref ?? 1) === 1,
    CONTACTO_VERIFICADO: !!f.contact && (f.contact.phone || f.contact.email) && !(f.contact.duplicates > 0),
    ENLACE_PREPARADO: active.length === 1,
    ENLACE_ENVIADO: active.length === 1 && !!active[0].sent_at,
    FORMULARIO_RECIBIDO: lines.some((l) => ['recibido', 'validado'].includes(l.data_state)),
    DATOS_VALIDADOS: lines.length > 0 && !!main && lines.every((l) => l.data_state === 'validado') && (f.companions_declared == null || lines.length === 1 + Number(f.companions_declared)),
    PAGO_ACREDITADO: credited.length > 0,
    RESERVA_CONFIRMADA: f.order?.state === 'sale',
    ACCESO_ENTREGADO: !!f.order?.access_sent_at,
    LLEGADA_REAL: lines.length > 0 && lines.every((l) => l.arrival_date),
    SALIDA_REAL: allDeparted,
  };

  // excepciones por tramo (cada una con responsable)
  if (!f.order?.ref) E.push(ex('SIN_REFERENCIA_UNICA', 'recepcion'));
  if ((f.duplicates?.orders_same_ref ?? 1) > 1) { out.halted = true; E.push(ex('PEDIDO_DUPLICADO', 'recepcion', `${f.duplicates.orders_same_ref} pedidos con la misma referencia`)); }
  if (f.contact && !(f.contact.phone || f.contact.email)) E.push(ex('CONTACTO_SIN_CANAL', 'recepcion'));
  if (f.contact?.duplicates > 0) E.push(ex('CONTACTO_AMBIGUO', 'recepcion', `${f.contact.duplicates} contactos coinciden`));
  if (active.length > 1) E.push(ex('ENLACE_DUPLICADO', 'sistema', `${active.length} enlaces activos`));
  if (active.some((i) => i.state === 'error')) E.push(ex('FORMULARIO_CON_ERROR', 'recepcion'));
  for (const l of lines) if (l.last_error && l.data_state !== 'validado') E.push(ex('FICHA_POR_REVISAR', 'recepcion', `ficha ${l.id}`));
  if (main && f.companions_declared != null && lines.length !== 1 + Number(f.companions_declared)) E.push(ex('ACOMPANANTES_INCOMPLETOS', 'recepcion', `declarados ${Number(f.companions_declared)}, fichas ${lines.length - 1}`));
  if (f.payment_reported && !credited.length) E.push(ex('PAGO_REPORTADO_SIN_ACREDITAR', 'finanzas'));
  if (f.order?.total && creditedSum > f.order.total) E.push(ex('POSIBLE_PAGO_DUPLICADO', 'finanzas', `acreditado ${creditedSum} > total ${f.order.total}`));
  const seen = new Set();
  for (const p of credited) { const k = `${p.amount}|${p.date}`; if (seen.has(k)) E.push(ex('POSIBLE_PAGO_DUPLICADO', 'finanzas', `mismo importe y fecha (${p.date})`)); seen.add(k); }
  if (credited.length && credited.some((p) => !p.reconciled)) E.push(ex('PAGO_SIN_CONCILIAR', 'finanzas'));
  if (!done.RESERVA_CONFIRMADA && lines.some((l) => l.arrival_date)) E.push(ex('ALOJADO_CON_RESERVA_SIN_CONFIRMAR', 'gerencia'));
  if (!done.RESERVA_CONFIRMADA && f.declared_stay) E.push(ex('ESTANCIA_DECLARADA_RESERVA_SIN_CONFIRMAR', 'gerencia'));
  if (done.ACCESO_ENTREGADO && !credited.length) E.push(ex('ACCESO_ENTREGADO_SIN_PAGO_ACREDITADO', 'gerencia'));
  if (lines.some((l) => l.arrival_date) && !done.LLEGADA_REAL) E.push(ex('LLEGADA_PARCIAL', 'recepcion'));
  if (f.declared_stay && !lines.some((l) => l.arrival_date)) E.push(ex('LLEGADA_DECLARADA_SIN_REGISTRAR', 'recepcion'));
  if (today && f.order?.checkout && f.order.checkout < today && done.LLEGADA_REAL && !allDeparted) E.push(ex('SALIDA_VENCIDA_SIN_REGISTRAR', 'recepcion'));

  // TRA: un reporte por estancia, al check-out de todos; nunca reintento ciego
  if (f.establishment?.tra_mode && f.establishment.tra_mode !== 'no_aplica' && main) {
    const st = main.tra_state;
    const stuck = (l) => l.tra_state === 'en_envio' && l.claimed_at && now && (Date.parse(now) - Date.parse(l.claimed_at)) / 3600e3 > stuckHours;
    if (st === 'aceptado' && lines.every((l) => l.tra_state === 'aceptado')) out.tra = 'aceptado';
    else if (lines.some((l) => REVIEW.has(l.tra_state))) { out.tra = 'revisar'; E.push(ex('TRA_RECHAZADO_O_INCIERTO_REVISAR_PORTAL', 'recepcion')); }
    else if (lines.some((l) => l.tra_state === 'en_envio' && l.tra_result)) { out.tra = 'revisar'; E.push(ex('TRA_RESULTADO_SIN_APLICAR', 'sistema', 'hay intento con resultado y la ficha sigue en envio')); }
    else if (lines.some(stuck)) { out.tra = 'revisar'; E.push(ex('TRA_RECLAMO_SIN_RESULTADO', 'sistema')); }
    else if (lines.some((l) => SENT.has(l.tra_state))) out.tra = 'en_envio';
    else if (!allDeparted) out.tra = 'espera_salida';
    else if (!done.DATOS_VALIDADOS) out.tra = 'datos_incompletos';
    else if (f.tra_amount?.state !== 'confirmado') {
      out.tra = 'importe_pendiente';
      E.push(ex(f.tra_amount && !f.tra_amount.excludes_taxes ? 'TRA_IMPORTE_SIN_BASE_GRAVABLE' : 'TRA_IMPORTE_SIN_CONFIRMAR', f.tra_amount && !f.tra_amount.excludes_taxes ? 'contador' : 'finanzas'));
    } else out.tra = (f.tra_blocks || []).length ? 'bloqueado' : 'elegible';
    for (const b of f.tra_blocks || []) E.push(ex(b, /MOTIVO|ACOMODACION|CATALOGO/.test(b) ? 'mincit' : 'gerencia'));
  }

  // SIRE: solo extranjeros; entrada y salida por separado; cargue manual en el portal (sin servicio web documentado)
  const foreign = lines.filter((l) => l.foreign);
  if (foreign.length) {
    const st = foreign.flatMap((l) => [l.sire_in, l.sire_out]);
    if (st.some((s) => REVIEW.has(s))) { out.sire = 'revisar'; E.push(ex('SIRE_RECHAZADO_O_INCIERTO', 'recepcion')); }
    else if (foreign.some((l) => l.sire_in === 'pendiente' && l.arrival_date)) out.sire = 'entrada_por_cargar';
    else if (foreign.some((l) => l.sire_out === 'pendiente' && l.departure_date)) out.sire = 'salida_por_cargar';
    else if (st.some((s) => SENT.has(s))) out.sire = 'cargado_sin_constancia';
    else if (foreign.every((l) => l.sire_in === 'aceptado' && (!l.departure_date || l.sire_out === 'aceptado'))) out.sire = 'aceptado';
    else out.sire = 'espera_movimiento';
  }

  out.done = STAGES.filter((s) => done[s]);
  const reportsClosed = (out.tra === 'aceptado' || out.tra === 'no_aplica') && (out.sire === 'aceptado' || out.sire === 'no_aplica');
  out.stage = STAGES.find((s) => (s === 'REPORTES_CERRADOS' ? !reportsClosed : !done[s])) || 'CERRADA';
  const NEXT = {
    RESERVA_RECIBIDA: 'recepcion', PEDIDO_CREADO: 'sistema', CONTACTO_VERIFICADO: 'recepcion', ENLACE_PREPARADO: 'sistema', ENLACE_ENVIADO: 'recepcion',
    FORMULARIO_RECIBIDO: 'recepcion', DATOS_VALIDADOS: 'recepcion', PAGO_ACREDITADO: 'finanzas', RESERVA_CONFIRMADA: 'gerencia', ACCESO_ENTREGADO: 'recepcion',
    LLEGADA_REAL: 'recepcion', SALIDA_REAL: 'recepcion', REPORTES_CERRADOS: out.tra === 'elegible' ? 'sistema' : 'recepcion',
  };
  out.next = out.stage === 'CERRADA' ? null : { stage: out.stage, owner: NEXT[out.stage] };
  const uniq = new Map(E.map((e) => [`${e.code}|${e.detail || ''}`, e]));
  out.exceptions = [...uniq.values()];
  return out;
}

/**
 * Lee de Odoo (solo lecturas) los hechos de unas reservas. `odoo.searchRead(model, domain, fields)`.
 * Campos opcionales que aun no existen (enlace enviado, acceso entregado) se tratan como "sin registro".
 */
export async function loadFlowFacts(odoo, orderIds, { optional = {} } = {}) {
  const orders = await odoo.searchRead('sale.order', [['id', 'in', orderIds]], ['id', 'state', 'client_order_ref', 'partner_id', 'amount_total', 'x_checkin', 'x_checkout', 'x_reservation_status', ...(optional.access ? ['x_access_sent_at'] : [])]);
  const [state] = await odoo.searchRead('x_ath_state', [['id', '=', 1]], ['x_emergency']).catch(() => []);
  const ests = await odoo.searchRead('x_establishment', [], ['id', 'x_tra_mode']);
  const facts = [];
  for (const o of orders) {
    const ref = o.client_order_ref || '';
    const same = ref ? await odoo.searchRead('sale.order', [['client_order_ref', '=', ref]], ['id']) : [];
    const pid = o.partner_id && o.partner_id[0];
    const [p] = pid ? await odoo.searchRead('res.partner', [['id', '=', pid]], ['id', 'phone', 'email']) : [];
    const invites = await odoo.searchRead('survey.user_input', [['x_sale_order_id', '=', o.id]], ['id', 'x_ath_state', ...(optional.linkSent ? ['x_sent_at'] : [])]);
    const lines = await odoo.searchRead('x_guests_line', [['x_sale_order_id', '=', o.id]], ['id', 'x_is_main', 'x_data_state', 'x_is_foreign', 'x_arrival_date', 'x_departure_date', 'x_tra_state', 'x_sire_in_state', 'x_sire_out_state', 'x_last_error', 'x_establishment_id', 'write_date']);
    // ultimo intento TRA por ficha: si tiene resultado y la ficha sigue "en envio", el resultado no se aplico
    const attempts = lines.length ? await odoo.searchRead('x_report_attempt', [['x_guest_line_id', 'in', lines.map((l) => l.id)], ['x_system', '=', 'tra']], ['x_guest_line_id', 'x_result']) : [];
    const lastResult = new Map(attempts.map((a) => [a.x_guest_line_id && a.x_guest_line_id[0], a.x_result]));
    const pays = pid ? await odoo.searchRead('account.payment', [['partner_id', '=', pid], ['payment_type', '=', 'inbound']], ['id', 'amount', 'date', 'state', 'is_reconciled']) : [];
    const [amt] = await odoo.searchRead('x_tra_amount', [['x_sale_order_id', '=', o.id], ['x_state', '!=', 'anulado']], ['id', 'x_state', 'x_excludes_taxes']);
    const estId = lines.find((l) => l.x_establishment_id)?.x_establishment_id?.[0];
    facts.push({
      order: { id: o.id, ref, state: o.state, total: o.amount_total, checkin: o.x_checkin || null, checkout: o.x_checkout || null, cancelled: ['cancelled', 'no_show'].includes(o.x_reservation_status) || o.state === 'cancel', access_sent_at: o.x_access_sent_at || null },
      duplicates: { orders_same_ref: same.length || 1 },
      contact: p ? { phone: !!p.phone, email: !!p.email, duplicates: 0 } : null,
      invites: invites.map((i) => ({ id: i.id, state: i.x_ath_state, sent_at: i.x_sent_at || null })),
      lines: lines.map((l) => ({ id: l.id, is_main: l.x_is_main, data_state: l.x_data_state, foreign: l.x_is_foreign, arrival_date: l.x_arrival_date || null, departure_date: l.x_departure_date || null, tra_state: l.x_tra_state, sire_in: l.x_sire_in_state, sire_out: l.x_sire_out_state, last_error: !!l.x_last_error,
        // el reclamo escribe la ficha: su ultima escritura marca desde cuando esta "en envio"
        claimed_at: l.x_tra_state === 'en_envio' && l.write_date ? `${String(l.write_date).replace(' ', 'T')}Z` : null,
        tra_result: ['aceptado', 'rechazado', 'incierto'].includes(lastResult.get(l.id)) ? lastResult.get(l.id) : null })),
      payments: pays.filter((x) => ['paid', 'in_process', 'posted'].includes(x.state)).map((x) => ({ id: x.id, amount: x.amount, date: x.date, posted: true, evidence: true, reconciled: !!x.is_reconciled })),
      tra_amount: amt ? { state: amt.x_state || 'borrador', excludes_taxes: !!amt.x_excludes_taxes } : null,
      establishment: { tra_mode: (ests.find((e) => e.id === estId) || ests[0] || {}).x_tra_mode || null },
      switches: { emergency: !!state?.x_emergency },
    });
  }
  return facts;
}
