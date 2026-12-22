// ATH-CASH-PROPOSAL-001 — une un reporte de caja con la reserva y arma la vista previa.
// Función pura: sin red, sin escritura en Odoo. Las reservas y pagos los aporta quien llama.
// PAYMENT_REPORTED != PAYMENT_CONFIRMED != ACCOUNTED.
const DAY = /^20\d{2}-\d{2}-\d{2}$/;
const cop = n => n == null ? 'importe por confirmar' : '$' + String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '.');

/**
 * @param report salida de classifyOdooWhatsApp
 * @param {{date:string,
 *   reservations:{id:string,room:string,checkIn:string,checkOut:string,balanceCop:number}[],
 *   payments:{reservationId:string,amountCop:number,date:string}[]}} context
 *   date = día del mensaje en America/Bogota.
 */
export function buildCashProposal(report, { date, reservations, payments }) {
  if (!DAY.test(date) || !Array.isArray(reservations) || !Array.isArray(payments))
    throw new Error('PROPOSAL_CONTEXT_REQUIRED');
  if (report?.type !== 'REPORTE_CAJA' || report.status === 'BLOQUEADO_REMITENTE_NO_AUTORIZADO') return null;

  const matches = report.room == null ? [] : reservations.filter(r =>
    r.room === report.room && r.checkIn <= date && date <= r.checkOut);
  const reservation = matches.length === 1 ? matches[0] : null;
  const duplicate = reservation != null && payments.some(p =>
    p.reservationId === reservation.id && p.amountCop === report.amountCop && p.date === date);

  const blockers = [];
  if (report.simulation) blockers.push('SIMULACION');
  if (report.amountCop == null) blockers.push('FALTA_IMPORTE');
  if (report.direction == null) blockers.push('FALTA_DIRECCION');
  if (['REVISAR_REDACCION', 'REVISAR_CANAL_Y_NEGOCIO'].includes(report.status)) blockers.push(report.status);
  if (report.direction === 'INGRESO' || report.room != null) {
    if (matches.length === 0) blockers.push('RESERVA_NO_ENCONTRADA');
    if (matches.length > 1) blockers.push('VARIAS_RESERVAS_POSIBLES');
  }
  if (duplicate) blockers.push('POSIBLE_DUPLICADO');
  if (report.direction === 'INGRESO' && reservation && report.amountCop > reservation.balanceCop)
    blockers.push('SUPERA_SALDO_DE_LA_RESERVA');

  const preview = [
    report.room ? `Hab. ${report.room}` : 'Sin habitación',
    `${cop(report.amountCop)} en efectivo`,
    report.cashAccount === 'CAJA_HOTELS' ? 'Caja Hotels' : 'Caja Security',
    report.direction ?? 'dirección por confirmar',
    reservation ? `reserva ${reservation.id}` : 'reserva por identificar',
    ...(report.simulation ? ['SIMULACIÓN'] : [])
  ].join(' · ');

  return {
    proposalKey: report.messageKey,
    preview,
    reservationId: reservation?.id ?? null,
    candidateReservationIds: matches.map(r => r.id),
    blockers,
    status: blockers.length ? 'REQUIERE_REVISION' : 'LISTA_PARA_APROBAR',
    cashReceivedConfirmed: false,
    approved: false,
    odooWrites: 0
  };
}
