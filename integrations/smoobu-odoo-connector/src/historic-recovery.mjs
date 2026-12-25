// ATH-HOTELS-SIRE-TRA-001 — RECUPERACION DE RESERVAS HISTORICAS (estancias terminadas sin pedido en Odoo).
// Puro: clasifica y PROPONE un unico pedido en borrador. No lee ni escribe en ningun sistema: quien lo ejecute aporta
// la reserva y las comprobaciones de duplicado y habitacion hechas en el momento, y la creacion exige autorizacion.
import { buildCreatePayload, PRODUCT_BY_UNIT } from './sync-intent.mjs';
import { assessBookingAmounts, amountsNote, BOOKING_SOURCE } from './booking-amounts.mjs';
import { assessGuestName } from './sync-contact.mjs';

export const BUCKETS = Object.freeze({ EN_COLA: 'EN_COLA', CON_PRECIO: 'TERMINADA_CON_PRECIO', SIN_PRECIO: 'TERMINADA_SIN_PRECIO' });

/** Clasifica las filas de la alerta de cobertura (sync-coverage). Sin precio nunca pasa a recuperable. */
export function classifyUncovered(rows) {
  const out = { [BUCKETS.EN_COLA]: [], [BUCKETS.CON_PRECIO]: [], [BUCKETS.SIN_PRECIO]: [] };
  for (const r of rows) {
    const ended = r.reasons.includes('ESTANCIA_TERMINADA');
    out[!ended ? BUCKETS.EN_COLA : r.reasons.includes('SIN_PRECIO') ? BUCKETS.SIN_PRECIO : BUCKETS.CON_PRECIO].push(r);
  }
  return out;
}

/**
 * Propuesta de UN pedido historico. `existingOrders` y `roomConflicts` son conteos leidos justo antes; si no se
 * aportan, se bloquea. Booking usa la regla ATH-DEV-137 (total del huesped, sin impuesto de Odoo).
 */
export function planRecovery({ booking, elements = null, unit, source, status, otaRef = null, today, existingOrders, roomConflicts }) {
  const blocks = [];
  const departure = String(booking?.departure ?? '');
  const price = Number(booking?.price);
  if (status !== 'ACTIVE') blocks.push('RESERVA_NO_VIGENTE');
  if (!departure || departure > today) blocks.push('ESTANCIA_NO_TERMINADA');
  if (!(price > 0)) blocks.push('SIN_PRECIO');
  if (!PRODUCT_BY_UNIT[unit]) blocks.push('PRODUCTO_NO_MAPEADO');
  if (!['direct', BOOKING_SOURCE, 'airbnb'].includes(source)) blocks.push('CANAL_DESCONOCIDO');
  if (!assessGuestName(booking?.['guest-name']).ok) blocks.push('NOMBRE_NO_IDENTIFICABLE');
  if (existingOrders !== 0) blocks.push('DUPLICADO_O_SIN_COMPROBAR');
  if (roomConflicts !== 0) blocks.push('HABITACION_OCUPADA_O_SIN_COMPROBAR');
  let amounts = null;
  if (source === BOOKING_SOURCE && price > 0) {
    amounts = assessBookingAmounts({ booking, elements });
    if (!amounts.ok) blocks.push(amounts.block);
  }
  if (blocks.length) return { ok: false, blocks };
  const payload = buildCreatePayload({
    smoobuId: booking.id, unit, arrival: booking.arrival, departure, source, otaRef,
    price: amounts ? amounts.total : price,
    guest: { name: booking['guest-name'], email: booking.email ?? null, phone: booking.phone ?? null },
  });
  const note = `Recuperacion historica (estancia terminada). Borrador sin confirmar; tratamiento tributario pendiente de validacion contable. Precio Smoobu ${price}${amounts ? amountsNote(amounts) : ''}`;
  return { ok: true, payload, note };
}
