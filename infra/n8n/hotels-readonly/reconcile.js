// Source for the n8n Code node. Monetary values are integer centavos.
function reconcile(input) {
  const { asOf, evidence = [], reservations = [], odoo = [], balances = [], sources = {} } = input;
  if (typeof asOf !== 'string' || !Number.isFinite(Date.parse(asOf))) {
    throw new Error('asOf must be a timestamp');
  }
  const day = new Intl.DateTimeFormat('sv-SE', {
    timeZone: 'America/Bogota', year: 'numeric', month: '2-digit', day: '2-digit',
  }).format(new Date(asOf));
  const groups = new Map();
  for (const item of evidence) {
    if (!item.id || !item.source || !item.reference) throw new Error('Evidence identity required');
    const key = item.bankRef && item.account
      ? JSON.stringify([item.account, item.bankRef])
      : JSON.stringify([item.source, item.id]);
    const group = groups.get(key) ?? [];
    if (!group.some(row => row.source === item.source && row.id === item.id)) group.push(item);
    groups.set(key, group);
  }

  const normalize = value => String(value ?? '').normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '').toLowerCase().trim().replace(/\s+/g, ' ');
  const movements = [];
  const questions = [];
  for (const group of groups.values()) {
    const bankItems = group.filter(item => ['extracto', 'alerta'].includes(item.source));
    const item = bankItems.find(row => row.source === 'extracto') ?? bankItems[0] ?? group[0];
    if (item.date !== day) continue;
    const movement = {
      date: item.date, amount: item.amount, direction: item.direction, thirdParty: item.payer ?? null,
      unit: 'Hotels', kind: item.kind ?? 'sin_clasificar',
      evidence: group.map(row => ({ source: row.source, reference: row.reference })),
      odoo: sources.odoo === 'ok' ? 'sin_coincidencia' : 'sin_verificar',
    };
    movements.push(movement);
    const review = (reason, question) => {
      movement.status = reason;
      movement.pending = questions.length + 1;
      questions.push({ number: movement.pending, reference: item.reference, question });
    };
    if (!bankItems.length) {
      review('solo_soporte', '¿Cuál es el movimiento bancario que corresponde a este soporte?');
      continue;
    }
    if (!Number.isSafeInteger(item.amount) || item.amount <= 0 ||
        group.some(row => row.amount !== item.amount || row.direction !== item.direction)) {
      review('evidencia_en_conflicto', '¿Qué importe y sentido confirma el extracto?');
      continue;
    }
    const posted = item.bankRef && item.account ? odoo.filter(row =>
      row.bankRef === item.bankRef && row.account === item.account) : [];
    if (posted.length) {
      if (posted.length === 1 && posted[0].amount === item.amount &&
          posted[0].direction === item.direction && posted[0].state === 'posted') {
        movement.odoo = 'publicado';
        movement.odooReference = posted[0].reference;
        movement.reservationId = posted[0].reservationId ?? null;
        movement.status = 'ya_registrado';
      } else {
        movement.odoo = 'requiere_revision';
        review('odoo_en_revision', '¿Qué registro de Odoo corresponde a esta referencia bancaria?');
      }
      continue;
    }
    if (item.direction !== 'entrada' ||
        !['sin_clasificar', 'anticipo', 'hospedaje'].includes(movement.kind)) {
      review('concepto_en_revision', '¿Cuál es el concepto y la contrapartida de este movimiento?');
      continue;
    }
    if (!item.bankRef || !item.account) {
      movement.odoo = 'sin_verificar';
      review('falta_referencia', '¿Cuál es la referencia bancaria y la cuenta de este abono?');
      continue;
    }
    if (sources.smoobu !== 'ok' || sources.odoo !== 'ok') {
      review('fuente_pendiente', '¿Podemos verificar la reserva y los registros previos cuando regresen las fuentes?');
      continue;
    }
    const candidates = reservations.filter(row => row.active === true && row.unit === 'Hotels' &&
      (item.reservationId ? row.id === item.reservationId :
        normalize(item.payer) && normalize(item.payer) === normalize(row.payer) &&
        row.expectedDate === item.date && row.expectedAmount === item.amount));
    if (candidates.length !== 1) {
      movement.candidateIds = candidates.map(row => row.id);
      review('reserva_por_confirmar', '¿A qué reserva corresponde este abono?');
      continue;
    }
    const [reservation] = candidates;
    movement.reservationId = reservation.id;
    movement.room = reservation.room;
    movement.evidence.push({ source: 'smoobu', reference: reservation.reference ?? reservation.id });
    if (!Number.isSafeInteger(reservation.total) || !Number.isSafeInteger(reservation.previouslyPaid) ||
        reservation.previouslyPaid < 0 || reservation.total - reservation.previouslyPaid < item.amount) {
      review('tarifa_o_saldo_en_revision', '¿Cuál es la tarifa confirmada y cuánto se había aplicado antes del abono?');
      continue;
    }
    movement.status = 'propuesta';
    movement.kind = movement.kind === 'hospedaje' ? 'hospedaje' : 'anticipo';
    movement.remaining = reservation.total - reservation.previouslyPaid - item.amount;
  }

  const proposedByReservation = new Map();
  for (const movement of movements.filter(row => row.status === 'propuesta')) {
    const related = proposedByReservation.get(movement.reservationId) ?? [];
    related.push(movement);
    proposedByReservation.set(movement.reservationId, related);
  }
  for (const related of proposedByReservation.values()) {
    if (related.length < 2) continue;
    const number = questions.length + 1;
    questions.push({
      number, reference: related[0].evidence[0].reference,
      question: '¿Cómo se aplican en conjunto los abonos de esta reserva?',
    });
    for (const movement of related) {
      movement.status = 'abonos_por_aplicar';
      movement.pending = number;
      delete movement.remaining;
    }
  }

  return {
    day, asOf, sources, movements, questions,
    balances: balances.filter(row => row.source === 'extracto' && row.asOf && row.reference &&
      Number.isSafeInteger(row.amount)),
    balanceStatus: 'Verificar las cuentas sin saldo de extracto para este corte',
    counts: {
      proposals: movements.filter(row => row.status === 'propuesta').length,
      alreadyPosted: movements.filter(row => row.status === 'ya_registrado').length,
      pending: questions.length,
    },
  };
}
