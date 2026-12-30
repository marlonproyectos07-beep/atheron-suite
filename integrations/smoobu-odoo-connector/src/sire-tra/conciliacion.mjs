/**
 * Conciliacion de datos de un huesped entre canales, antes de pedir nada. Nucleo puro: no lee canales ni envia; quien
 * revisa anota lo visto en cada uno. Un canal no anotado como revisado figura "no_revisado", nunca "sin informacion".
 */
export const CHANNELS = Object.freeze(['whatsapp', 'booking', 'smoobu', 'odoo']);
export const REQUIRED = Object.freeze(['doc_type', 'doc_number', 'given_names', 'surname_1', 'nationality', 'birth_date']);
const DOCUMENT = 'documento';
const norm = (v) => String(v ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();

/**
 * @param {object} p
 * @param {string[]} p.reviewed  canales revisados
 * @param {object[]} p.evidence  {person, field, value, channel, date, kind: 'declarado'|'documento'}
 * @param {string[]} p.people    personas esperadas (claves estables)
 * @param {object[]} p.requests  solicitudes ya hechas a la reserva (cualquier pedido o canal)
 */
export function reconcile({ reviewed = [], evidence = [], people = [], requests = [], required = REQUIRED }) {
  const channels = Object.fromEntries(CHANNELS.map((c) => [c, reviewed.includes(c) ? 'revisado' : 'no_revisado']));
  const out = { channels, people: {}, missing: [], conflicts: [], mayRequest: false, reasons: [] };
  for (const person of people) {
    out.people[person] = {};
    for (const field of required) {
      const seen = evidence.filter((e) => e.person === person && e.field === field && norm(e.value));
      const byDoc = seen.filter((e) => e.kind === DOCUMENT);
      const values = new Set((byDoc.length ? byDoc : seen).map((e) => norm(e.value)));
      let state = 'faltante';
      if (values.size > 1) state = 'contradictorio';
      else if (values.size === 1) state = byDoc.length || new Set(seen.map((e) => e.channel)).size > 1 ? 'comprobado' : 'recibido';
      out.people[person][field] = { state, sources: seen.map((e) => ({ channel: e.channel, date: e.date, kind: e.kind || 'declarado' })) };
      if (state === 'faltante') out.missing.push(`${person}.${field}`);
      if (state === 'contradictorio') out.conflicts.push(`${person}.${field}`);
    }
  }
  if (Object.values(channels).includes('no_revisado')) out.reasons.push('CANAL_SIN_REVISAR');
  if (requests.length) out.reasons.push('YA_SE_PIDIO');
  if (!out.missing.length) out.reasons.push('NADA_FALTA');
  out.mayRequest = out.reasons.length === 0;
  return out;
}
