// Draft-only bridge for one explicitly selected Booking reservation in the hotel pilot.
// It performs only search_read calls. There is no publisher, sender, or production trigger.
import { BOOKING_SOURCE } from './booking-amounts.mjs';
import { AUTHORIZED_TEST_PHONES, maskPhone } from './whatsapp-agent-runner.mjs';

const relationId = value => Array.isArray(value) ? value[0] : value;
const digits = value => String(value ?? '').replace(/\D/g,'');
const orderFields = ['id','state','x_reservation_status','x_pms_reference','x_booking_source','partner_id'];
const bookingRef = value => /^SMOOBU-\d+ \/ Booking ([A-Za-z0-9-]+)$/.exec(String(value ?? ''))?.[1];
const blocked = code => ({ code, draft: null, sent: false, writes: 0 });
const liveOrder = row => ['draft','sent','sale'].includes(row.state) && !['cancelled','no_show'].includes(row.x_reservation_status);
function validInvitation(invite, baseUrl, now) {
  if (invite.x_ath_state !== 'invitado' || invite.state === 'done') return false;
  if (typeof invite.deadline !== 'string' || !Number.isFinite(Date.parse(invite.deadline.replace(' ', 'T') + (invite.deadline.endsWith('Z') ? '' : 'Z')))) return false;
  if (Date.parse(invite.deadline.replace(' ', 'T') + (invite.deadline.endsWith('Z') ? '' : 'Z')) <= now.getTime()) return false;
  if (typeof invite.x_ath_message !== 'string' || !invite.x_ath_message.trim() || !invite.x_ath_message.includes(invite.x_ath_url)) return false;
  try {
    const url = new URL(invite.x_ath_url);
    const base = new URL(baseUrl);
    return url.protocol === 'https:' && !url.username && !url.password && !url.search && !url.hash
      && url.origin === base.origin && /^\/survey\/[\w-]+\/[\w-]+$/.test(url.pathname);
  } catch { return false; }
}

/** No data is logged. Supply a Set per run, or seed it with previously recorded draft keys. */
export async function planBookingWelcome({odoo, orderId, baseUrl, consent = false, seen, now = new Date()}) {
  if (!odoo || typeof odoo.searchRead !== 'function' || !Number.isSafeInteger(orderId) || orderId < 1 ||
      !(seen instanceof Set) || !Number.isFinite(now.getTime())) return blocked('INVALID_PILOT_INPUT');
  const selected = await odoo.searchRead('sale.order',[['id','=',orderId]],orderFields,{limit:2});
  const order = selected.length === 1 && selected[0].id === orderId ? selected[0] : null;
  const ref = order?.x_booking_source === BOOKING_SOURCE ? bookingRef(order.x_pms_reference) : null;
  if (!order || !ref || !liveOrder(order)) return blocked('BOOKING_ORDER_NOT_ELIGIBLE');
  const key = 'booking:' + ref + ':welcome:v1';
  if (seen.has(key)) return blocked('DUPLICATE_DRAFT');
  const peers = await odoo.searchRead('sale.order',[['x_booking_source','=',BOOKING_SOURCE],['x_pms_reference','ilike',' / Booking '+ref]],orderFields,{limit:50});
  const exact = peers.filter(row => bookingRef(row.x_pms_reference) === ref);
  if (peers.length === 50 || exact.length !== 1 || exact[0].id !== orderId) return blocked('BOOKING_REFERENCE_AMBIGUOUS');
  const invitations = await odoo.searchRead('survey.user_input',[['x_sale_order_id','=',orderId],['x_ath_state','=','invitado']],
    ['x_sale_order_id','x_ath_state','state','deadline','x_ath_url','x_ath_message'],{limit:2});
  if (invitations.length !== 1 || relationId(invitations[0].x_sale_order_id) !== orderId ||
      !validInvitation(invitations[0],baseUrl,now)) return blocked('CHECKIN_INVITATION_NOT_USABLE');
  let channel='booking', recipient=null;
  if (consent === true) {
    const partnerId = relationId(order.partner_id);
    if (!Number.isSafeInteger(partnerId) || partnerId < 1) return blocked('PILOT_RECIPIENT_UNVERIFIED');
    const partners = await odoo.searchRead('res.partner',[['id','=',partnerId]],['id','phone','mobile'],{limit:2});
    if (partners.length !== 1 || partners[0].id !== partnerId) return blocked('PILOT_RECIPIENT_UNVERIFIED');
    const numbers = [...new Set([partners[0].phone,partners[0].mobile].map(digits).filter(Boolean))];
    if (numbers.length) {
      if (numbers.length !== 1 || !AUTHORIZED_TEST_PHONES.includes(numbers[0])) return blocked('PILOT_RECIPIENT_NOT_ALLOWED');
      channel='whatsapp'; recipient=maskPhone(numbers[0]);
    }
  }
  if (seen.has(key)) return blocked('DUPLICATE_DRAFT');
  seen.add(key);
  return { code:'DRAFT_READY', draft:{ key, channel, recipient, text:invitations[0].x_ath_message }, sent:false, writes:0 };
}
