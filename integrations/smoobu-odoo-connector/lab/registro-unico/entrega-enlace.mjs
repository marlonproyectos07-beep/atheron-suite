// LABORATORIO: entrega del enlace unico por el chat de la reserva en Smoobu. Se niega a hablar con el Smoobu real.
import { hmacHeaders } from '../../src/smoobu-hmac.mjs';

export const textoMensaje = (url) =>
  `¡Hola! Gracias por reservar en Atheron Hotels. Complete el registro de huéspedes (usted y sus acompañantes) una sola vez aquí: ${url}`;

export const FUENTES = ['odoo', 'smoobu', 'whatsapp', 'booking'];

// Decide por reserva. `invite` = { url, estado, completo, pedido, revisado } leido de Odoo (`pedido`: ya anotada una
// solicitud; `revisado`: fuentes que Recepcion comprobo); `mensajes` = historial de Smoobu.
export function decidir({ reserva, invite, mensajes, hoy, diasAntes = 3 }) {
  if (reserva.cancelada || reserva.bloqueo) return 'NO_APLICA';
  if (invite?.completo || invite?.estado === 'procesado') return 'COMPLETO';
  if (!invite?.url || invite.estado !== 'invitado') return 'SIN_ENLACE';
  if ((mensajes || []).some((m) => `${m.message || ''} ${m.htmlMessage || ''}`.includes(invite.url))) return 'YA_ENVIADO';
  // anotada pero sin el enlace en el chat: pudo salir por otro canal o fallar el envio. Lo resuelve una persona.
  if (invite.pedido) return 'PEDIDO_SIN_CONFIRMAR';
  if (!FUENTES.every((f) => invite.revisado?.includes(f))) return 'REVISAR_FUENTES';
  // Smoobu tiene su propio registro en linea y lo envia solo: si ya salio por el chat, a esa reserva ya se le pidio.
  if ((mensajes || []).some((m) => `${m.message || ''} ${m.htmlMessage || ''}`.includes('/online-check-in/'))) return 'PEDIDO_POR_SMOOBU';
  const dias = Math.round((Date.parse(reserva.llegada) - Date.parse(hoy)) / 864e5);
  if (dias < 0 || dias > diasAntes) return 'FUERA_DE_VENTANA';
  return 'ENVIAR';
}

export function clienteLab({ baseUrl, apiKey, apiSecret, fetchImpl = fetch }) {
  const host = new URL(baseUrl).hostname;
  if (/(^|\.)smoobu\.com$/i.test(host)) throw new Error('Laboratorio: no se permite el Smoobu real');
  async function pedir(method, path, { query = {}, body } = {}) {
    const cuerpo = body ? JSON.stringify(body) : '';
    const headers = { accept: 'application/json', 'content-type': 'application/json', ...hmacHeaders({ apiKey, apiSecret, method, path, query, body: cuerpo }) };
    const qs = new URLSearchParams(query).toString();
    const res = await fetchImpl(`${baseUrl}${path}${qs ? `?${qs}` : ''}`, { method, headers, body: cuerpo || undefined, signal: AbortSignal.timeout(15000) });
    if (!res.ok) throw new Error(`SMOOBU_HTTP_${res.status}`);
    return res.json();
  }
  return {
    async mensajes(id) {
      const todos = [];
      for (let page = 1; page <= 20; page += 1) {
        const r = await pedir('GET', `/api/reservations/${Number(id)}/messages`, { query: { page: String(page) } });
        if (!Array.isArray(r.messages)) throw new Error('SMOOBU_RESPUESTA_INVALIDA');
        todos.push(...r.messages);
        if (page >= (r.page_count ?? 1)) return todos;
      }
      throw new Error('SMOOBU_PAGINAS');
    },
    enviar: (id, subject, messageBody) => pedir('POST', `/api/reservations/${Number(id)}/messages/send-message-to-guest`, { body: { subject, messageBody } }),
  };
}

// Un envio por reserva. `reservar` anota la solicitud en Odoo ANTES de enviar (la accion "Anotar solicitud enviada"
// rechaza la segunda de la misma reserva, tambien desde otra ejecucion). Si falla, no se envia. Si falla el envio,
// la anotacion queda y no se reintenta solo.
export async function entregar({ smoobu, reservas, invites, reservar, hoy, diasAntes }) {
  if (typeof reservar !== 'function') throw new Error('RESERVA_OBLIGATORIA');
  const informe = [];
  for (const reserva of reservas) {
    const invite = invites[reserva.id];
    try {
      const mensajes = invite?.url ? await smoobu.mensajes(reserva.id) : [];
      const decision = decidir({ reserva, invite, mensajes, hoy, diasAntes });
      if (decision === 'ENVIAR') {
        await reservar(invite, reserva);
        await smoobu.enviar(reserva.id, 'Registro de huéspedes', textoMensaje(invite.url));
      }
      informe.push({ id: reserva.id, resultado: decision === 'ENVIAR' ? 'ENVIADO' : decision });
    } catch (e) {
      informe.push({ id: reserva.id, resultado: 'REVISAR', detalle: e.message });
    }
  }
  return informe;
}
