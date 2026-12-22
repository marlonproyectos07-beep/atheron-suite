// ATH-HOTELS-SIRE-TRA-001 — ALERTA DE COBERTURA: reservas vigentes de Smoobu que no tienen pedido en Odoo.
// La sincronizacion solo mira desde HOY: una estancia que termina antes de su turno no se vuelve a intentar y
// quedaba invisible (y fuera de las alertas SIRE, que parten del pedido). Esta vigilancia mira tambien hacia atras.
// Solo lectura de Smoobu y Odoo; la unica escritura es UNA incidencia de GitHub, sin datos personales.
import { ConnectorError } from './errors.mjs';
import { readSmoobuWindow, readOdooWindow } from './reconcile-ids-run.mjs';
import { reconcileByIds, VERDICTS } from './id-reconcile.mjs';
import { maskSmoobu } from './public-report.mjs';
import { resolveWindow, addDays } from './window.mjs';

export const COVERAGE_BACK_DAYS = 30;
export const COVERAGE_AHEAD_DAYS = 60;
export const ISSUE_TITLE = 'ALERTA-COBERTURA-SMOOBU';
const BOT = 'github-actions[bot]';

export const coverageWindow = (today) => resolveWindow({ RECONCILE_FROM: addDays(today, -COVERAGE_BACK_DAYS), RECONCILE_TO: addDays(today, COVERAGE_AHEAD_DAYS - 1) });

/** Motivos de una reserva sin pedido (pueden coincidir varios). */
export function reasonsFor(r, booking, today) {
  const out = [];
  const created = String(booking?.['created-at'] ?? booking?.createdAt ?? '').slice(0, 10);
  if (r.departure <= today) {
    out.push('ESTANCIA_TERMINADA');
    if (created && created >= r.departure) out.push('REGISTRADA_EL_DIA_DE_SALIDA_O_DESPUES');
  }
  if (!(Number(booking?.price) > 0)) out.push('SIN_PRECIO');
  if (!out.length) out.push('EN_COLA');
  return out;
}

/**
 * Smoobu fallo la paginacion con la ventana larga (mas de una pagina): se lee por tramos y, si un tramo vuelve a fallar,
 * se parte en dos. Una estancia que cruza dos tramos llega dos veces y se cuenta una.
 */
async function readBookings(smoobu, from, to, byId) {
  try {
    const s = await readSmoobuWindow(smoobu, resolveWindow({ RECONCILE_FROM: from, RECONCILE_TO: to }));
    if (!s.complete) throw new ConnectorError('SMOOBU_INCOMPLETE_READ');
    for (const b of s.bookings) byId.set(Number(b.id), b);
  } catch (e) {
    if (e.code !== 'SMOOBU_PAGINATION_INVALID' || from >= to) throw e;
    const mid = addDays(from, Math.floor((Date.parse(to) - Date.parse(from)) / 172800000));
    await readBookings(smoobu, from, mid, byId);
    await readBookings(smoobu, addDays(mid, 1), to, byId);
  }
}

export async function findUncovered({ smoobu, odoo, today }) {
  const window = coverageWindow(today);
  const byId = new Map();
  await readBookings(smoobu, window.from, window.to, byId);
  const bookings = [...byId.values()];
  const o = await readOdooWindow(odoo, window);
  const report = reconcileByIds({ bookings, window, orders: o.orders, slots: o.slots, dayuseSlots: o.dayuseSlots });
  const rows = report.perReservation
    .filter((r) => r.verdict === VERDICTS.MISSING_IN_ODOO && r.smoobuStatus === 'ACTIVE')
    .map((r) => ({ ref: maskSmoobu(r.smoobuId), unit: r.unit, arrival: r.arrival, departure: r.departure, reasons: reasonsFor(r, byId.get(r.smoobuId), today) }))
    .sort((a, b) => a.arrival.localeCompare(b.arrival) || a.ref.localeCompare(b.ref));
  return { window, rows };
}

const keyOf = (r) => `${r.ref}|${r.unit}|${r.arrival}|${r.departure}`;
const STATE_RE = /<!-- cobertura:(.*?) -->/;

export function renderIssue({ window, rows }, today) {
  const n = (code) => rows.filter((r) => r.reasons.includes(code)).length;
  return [
    `**${rows.length} reservas vigentes en Smoobu sin pedido en Odoo** (${window.from} a ${window.to}; revisado ${today}).`,
    '',
    `Estancia terminada: ${n('ESTANCIA_TERMINADA')} · sin precio en Smoobu: ${n('SIN_PRECIO')} · en cola: ${n('EN_COLA')}. Sin pedido no hay ficha ni alerta SIRE/TRA: revisar a mano.`,
    '',
    '| Reserva | Habitacion | Llegada | Salida | Motivo |', '| --- | --- | --- | --- | --- |',
    ...rows.map((r) => `| ${r.ref} | ${r.unit} | ${r.arrival} | ${r.departure} | ${r.reasons.join(', ')} |`),
    '',
    `<!-- cobertura:${rows.map(keyOf).join(';')} -->`,
  ].join('\n');
}

/**
 * Una sola incidencia: se abre (o reabre) cuando hay reservas sin pedido, se actualiza sin duplicarse, se comenta solo
 * cuando aparece una nueva y se cierra cuando no queda ninguna. `api(metodo, ruta, cuerpo)` es la REST de GitHub.
 */
export async function syncIssue({ api, found, today }) {
  const list = await api('GET', `/issues?state=all&creator=${encodeURIComponent(BOT)}&per_page=100`);
  if (!Array.isArray(list) || list.length >= 100) throw new ConnectorError('COBERTURA_INCIDENCIAS_NO_VERIFICABLES');
  const issue = list.find((i) => !i.pull_request && i.user?.login === BOT && i.title === ISSUE_TITLE);
  const { rows } = found;
  if (!rows.length) {
    if (issue?.state === 'open') { await api('PATCH', `/issues/${issue.number}`, { state: 'closed', body: renderIssue(found, today) }); return 'CERRADA'; }
    return 'SIN_PENDIENTES';
  }
  const body = renderIssue(found, today);
  if (!issue) { await api('POST', '/issues', { title: ISSUE_TITLE, body }); return 'ABIERTA'; }
  const before = new Set((STATE_RE.exec(issue.body ?? '')?.[1] ?? '').split(';').filter(Boolean));
  const fresh = rows.filter((r) => !before.has(keyOf(r)));
  await api('PATCH', `/issues/${issue.number}`, { state: 'open', body });
  if (fresh.length) await api('POST', `/issues/${issue.number}/comments`, { body: `Nuevas sin pedido: ${fresh.map((r) => `${r.ref} ${r.unit} ${r.arrival}`).join('; ')}` });
  return fresh.length ? 'ACTUALIZADA_CON_NUEVAS' : 'ACTUALIZADA';
}
