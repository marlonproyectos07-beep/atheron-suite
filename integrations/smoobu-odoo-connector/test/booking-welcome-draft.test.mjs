import test from 'node:test';
import assert from 'node:assert/strict';
import { planBookingWelcome } from '../src/booking-welcome-draft.mjs';
import { AUTHORIZED_TEST_PHONES } from '../src/whatsapp-agent-runner.mjs';
import { BOOKING_SOURCE } from '../src/booking-amounts.mjs';
const order = {id:42,state:'draft',x_reservation_status:'confirmed',x_booking_source:BOOKING_SOURCE,x_pms_reference:'SMOOBU-123 / Booking SIM123',partner_id:[2,'Piloto']};
const url = 'https://odoo.test/survey/fake-survey/fake-token';
const invite = {x_sale_order_id:[42,'Piloto'],x_ath_state:'invitado',state:'new',deadline:'2026-12-13 20:00:00',x_ath_url:url,x_ath_message:'Hola Marlon, completa tu check-in aquí: '+url};
function fixture({selected=[order],peers=selected,invites=[invite],partners=[{id:2,phone:AUTHORIZED_TEST_PHONES[0],mobile:false}],consent=true}={}) {
 const calls = [];
 const odoo = {searchRead:async (model,filter) => {
   calls.push(model);
   if (model==='sale.order') return filter[0][0]==='id'?selected:peers;
   if (model==='survey.user_input') return invites;
   if (model==='res.partner') return partners;
   throw Error('unexpected model');
 }};
 return {calls,args:{odoo,orderId:42,baseUrl:'https://odoo.test',consent,seen:new Set(),now:new Date('2026-12-07T12:00:00Z')}};
}
test('Booking imported draft uses the exact Odoo welcome and internal recipient only',async()=>{
 const f=fixture(); const a=await planBookingWelcome(f.args);
 assert.deepEqual(a,{code:'DRAFT_READY',draft:{key:'booking:SIM123:welcome:v1',channel:'whatsapp',recipient:'***9866',text:invite.x_ath_message},sent:false,writes:0});
 assert.deepEqual(f.calls,['sale.order','sale.order','survey.user_input','res.partner']);
 assert.equal((await planBookingWelcome(f.args)).code,'DUPLICATE_DRAFT');
});
test('missing consent or missing phone uses a Booking draft, without sending',async()=>{
 for(const f of [fixture({consent:false}),fixture({partners:[{id:2,phone:false,mobile:false}]})]) {
  const a=await planBookingWelcome(f.args); assert.equal(a.draft.channel,'booking'); assert.equal(a.draft.recipient,null);
  assert.equal(a.sent,false); assert.equal(a.writes,0);
 }
});
test('blocks canceled, duplicated Booking references, unsafe recipients and unusable invitations',async()=>{
 const faults=[
  [fixture({selected:[{...order,state:'cancel'}]}),'BOOKING_ORDER_NOT_ELIGIBLE'],
  [fixture({peers:[order,{...order,id:43,x_pms_reference:'SMOOBU-124 / Booking SIM123'}]}),'BOOKING_REFERENCE_AMBIGUOUS'],
  [fixture({partners:[{id:2,phone:'0000000000'}]}),'PILOT_RECIPIENT_NOT_ALLOWED'],
  [fixture({invites:[]}),'CHECKIN_INVITATION_NOT_USABLE'],
  [fixture({invites:[{...invite,deadline:'2026-12-06 00:00:00'}]}),'CHECKIN_INVITATION_NOT_USABLE'],
  [fixture({invites:[{...invite,x_ath_url:'https://outside.test/survey/x/y',x_ath_message:'https://outside.test/survey/x/y'}]}),'CHECKIN_INVITATION_NOT_USABLE']
 ];
 for(const [f,code] of faults) {
   const a=await planBookingWelcome(f.args); assert.deepEqual(a,{code,draft:null,sent:false,writes:0});
 }
});
test('concurrent reads share a deduplication key without storing guest data',async()=>{
 const f=fixture();
 const results=await Promise.all([planBookingWelcome(f.args),planBookingWelcome(f.args)]);
 assert.deepEqual(results.map(x=>x.code).sort(),['DRAFT_READY','DUPLICATE_DRAFT']);
 assert.equal(f.args.seen.size,1);
});
