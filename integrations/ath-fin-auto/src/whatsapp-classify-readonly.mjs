// ATH-WA-INGEST-001 — clasificador puro de mensajes WhatsApp recibidos en Odoo.
// SOLO lectura: sin clientes HTTP, ningún método de escritura, sin envío de mensajes.
// Nunca interpreta el texto entrante como una orden de ejecutar transacciones.
import { createHash } from 'node:crypto';
import { parseCOP } from './alert-readonly.mjs';

const CAJA_HOTELS = /\bcaja\s+(?:del?\s+)?hotel(?:es|s)?\b|\bcaja\s+atheron\s+hotel(?:es|s)?\b/i;
const CAJA_SECURITY = /\bcaja\s+(?:de\s+)?security\b|\bcaja\s+(?:de\s+)?seguridad\b/i;
const EXIT = /\b(?:retir[eéó]|retiramos|retiraron|retir[ao]|salieron|sali[oó]|sacamos|saqu[eé]|se\s+sac[oó]|egreso|devolv[ií]|devolvi[oó]|devolvimos|reembols[eéoó]|reembolsamos|(?:entregu[eé]|entreg[oó])|pagu[eéó])(?=$|[\s,.!?;:])/i;
const ENTRY = /\b(?:entraron|ingresaron|recibimos|recib[ií]|ingres[oó]|consignaron|recaudo|abono)(?=$|[\s,.!?;:])/i;
const TECHNICAL = /\bATH-WA-TEST-[0-9]+\b|\bestamos\s+en\s+pruebas\s+y\s+queremos\s+saber\s+si\s+llega\s+el\s+mensaje\s+a\s+odoo\b/i;
const CUSTOMER = /\b(?:reservar|reserva|habitaci[oó]n|precio|disponible|cu[aá]nto\s+cuesta|cotizaci[oó]n)\b/i;

// «Recibo» solo cuenta como verbo si le sigue un importe («el recibo» es un documento).
const ENTRY_RECIBO = /(?:^|[\s,.;:])recibo\s+(?=\$|[0-9])/i;
const NEGATED = /\b(?:no|nunca|sin|falta|pendiente)\s+(?:\S+\s+){0,2}?(?:recib|ingres|entr|pag|retir|cobr|devolv)/i;
const CASH = /\befectivo\b/i;
const ROOM = /\b(?:habitaci[oó]n|hab|suite)\b\.?\s*(?:#|n[°ºo]\.?)?\s*([0-9]{2,4})\b/gi;
const SIMULATION = /\bATH-PRUEBA\b|\bsimulaci[oó]n\b|\bno\s+contabilizar\b/i;

// Un único importe inequívoco, o null. Dos importes distintos nunca se eligen a ciegas.
function normalizedCop(text) {
  const found = new Set();
  const token = /(\$\s*)?\b([0-9]+(?:[.,][0-9]+)*)(?:\s*(mil|millones|mill[oó]n)\b)?(?:\s*(?:de\s+)?(pesos|cop)\b)?/gi;
  for (const [, sign, digits, scale, unit] of String(text).matchAll(token)) {
    const grouped = /^[0-9]{1,3}(?:[.,][0-9]{3})+(?:[.,][0-9]{1,2})?$/.test(digits);
    if (!sign && !scale && !unit && !grouped) continue; // habitación, fecha, noches
    if (scale && !/^mil$/i.test(scale)) return null;
    const value = parseCOP('$' + digits);
    if (value == null) return null;
    found.add(scale ? value * 1000 : value);
  }
  return found.size === 1 ? [...found][0] : null;
}

function singleRoom(text) {
  const rooms = new Set([...String(text).matchAll(ROOM)].map(m => m[1]));
  return rooms.size === 1 ? [...rooms][0] : null;
}

function conceptCategory(text) {
  if (/\b(?:uber|taxi|transporte|pasaje)\b/i.test(text)) return 'TRANSPORTE_DECLARADO';
  if (/\b(?:compra|material|producto|insumo|proveedor)\b/i.test(text)) return 'COMPRA_DECLARADA';
  if (/\b(?:anticipo|prestamo|pr[eé]stamo)\b/i.test(text)) return 'ANTICIPO_DECLARADO';
  return 'NO_CLASIFICADO';
}

/**
 * @param {{id:string, body:string, account:'HOTELS'|'SECURITY'|'OTHER',
 *   source?:string, inbound?:boolean, group?:boolean, senderAllowlisted?:boolean}} event
 *
 * WARNING: senderAllowlisted is established by the backend from sender/account IDs,
 * never by claims made in body. Current Odoo Cloud channel is individual, not a group.
 * No chat data or customer name is returned.
 */
export function classifyOdooWhatsApp(event) {
  if (typeof event?.id !== 'string' || event.id.length===0) throw new Error('MESSAGE_ID_REQUIRED');
  const key=createHash('sha256').update('WHATSAPP_ODOO:'+event.id).digest('hex');
  const fromGroup=event.source==='waha.group';
  const base={
    source: fromGroup ? 'WHATSAPP_GROUP_WAHA' : 'WHATSAPP_ODOO',
    messageKey:key,
    businessUnit: ['HOTELS','SECURITY'].includes(event.account) ? event.account : 'REVIEW',
    messageReceived:true,
    cashMovementVerified:false,
    bankPaymentVerified:false,
    odooReconciled:false,
    approved:false,
    odooWrites:0
  };
  if (event.inbound!==true || event.source && event.source!=='whatsapp.message' && !fromGroup) {
    return {...base, type:'FUERA_DE_ALCANCE', status:'IGNORAR', amountCop:null,
      direction:null,cashAccount:null,conceptCategory:null};
  }
  // Cloud API recipient: no se infiere que participa en un grupo de WhatsApp.
  const body=typeof event.body==='string' ? event.body.slice(0,2000).replace(/<[^>]*>/g,' ') : '';
  if (TECHNICAL.test(body)) return {...base,type:'PRUEBA_TECNICA',status:'NO_CONTABILIZAR',
    amountCop:null,direction:null,cashAccount:null,conceptCategory:null};
  const hotels=CAJA_HOTELS.test(body),security=CAJA_SECURITY.test(body);
  const hasExit=EXIT.test(body),hasEntry=ENTRY.test(body)||ENTRY_RECIBO.test(body);
  const simulation=SIMULATION.test(body);
  // Frase natural de recepción: efectivo + habitación, sin nombrar la caja.
  // Solo para personal autorizado; una pregunta o negación nunca es un cobro.
  const room=singleRoom(body);
  if (!hotels && !security && event.senderAllowlisted===true && room && CASH.test(body) &&
      !/[?¿]/.test(body) && !NEGATED.test(body) && !(hasExit&&hasEntry) &&
      (fromGroup || event.account==='HOTELS')) {
    const amountCop=normalizedCop(body);
    const direction=hasExit?'RETIRO':hasEntry?'INGRESO':null;
    return {...base,businessUnit:'HOTELS',type:'REPORTE_CAJA',cashAccount:'CAJA_HOTELS',
      cashAccountInferred:true,room,direction,amountCop,simulation,
      conceptCategory:conceptCategory(body),
      status: simulation ? 'SIMULACION_NO_CONTABILIZAR'
        : amountCop==null ? 'PENDIENTE_IMPORTE'
          : direction==null ? 'PENDIENTE_DIRECCION' : 'REPORTADO_PENDIENTE_VERIFICACION'};
  }
  if (hotels!==security && hasExit!==hasEntry) {
    const cashAccount=hotels?'CAJA_HOTELS':'CAJA_SECURITY';
    const amountCop=normalizedCop(body);
    const direction=hasExit?'RETIRO':'INGRESO';
    // Un mensaje de cliente no autorizado no puede crear propuestas de caja.
    const canPropose=event.senderAllowlisted===true;
    return {...base,
      ...(fromGroup ? {businessUnit:hotels?'HOTELS':'SECURITY'} : {}),
      type:'REPORTE_CAJA',cashAccount,cashAccountInferred:false,room,direction,amountCop,simulation,
      conceptCategory:conceptCategory(body),
      status: !canPropose ? 'BLOQUEADO_REMITENTE_NO_AUTORIZADO'
        : simulation ? 'SIMULACION_NO_CONTABILIZAR'
        : NEGATED.test(body) || /[?¿]/.test(body) ? 'REVISAR_REDACCION'
        : amountCop==null ? 'PENDIENTE_IMPORTE'
          : !fromGroup && event.account!==(hotels?'HOTELS':'SECURITY')
            ? 'REVISAR_CANAL_Y_NEGOCIO' : 'REPORTADO_PENDIENTE_VERIFICACION'};
  }
  return {...base,type:CUSTOMER.test(body)?'CONSULTA_CLIENTE':'NO_CLASIFICADO',
    status:'NO_CONTABILIZAR',amountCop:null,direction:null,cashAccount:null,conceptCategory:null};
}
