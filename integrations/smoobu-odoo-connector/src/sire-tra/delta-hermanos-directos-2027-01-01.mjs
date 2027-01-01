/**
 * Hermanos sin referencia Booking (01/01/2027). NO INSTALADO. Sin imports de red: sirve tambien en la consola de Odoo.
 * El delta del 30/12 solo reconoce varias habitaciones de Booking. Venta directa, Airbnb y grupo entran como varios
 * pedidos sin esa referencia: aqui son la misma reserva si coinciden titular, llegada y salida.
 * Tambien agrega "Anotar solicitud enviada por Airbnb". No envia nada ni escribe pedidos.
 */
import { BACKUP_KEY as BASE_BACKUP, RES_NS, requestCode } from './delta-reserva-unica-2026-12-30.mjs';

export const HD_ID = 'hermanos-directos-2027-01-01';
export const HD_BACKUP_KEY = BASE_BACKUP.replace('reserva_unica_2026_12_30', 'hermanos_directos_2027_01_01');
const NAMES = ['sa_invite', 'sa_invite_auto', 'sa_map', 'sa_requested_whatsapp', 'sa_requested_booking', 'sa_requested_correo'];

const OLD_HEAD = `    ref = reserva_booking(o)
    if not ref:
        return []
    found = env['sale.order'].search(['|', ('client_order_ref', 'ilike', 'Booking %s' % ref), ('x_pms_reference', 'ilike', 'Booking %s' % ref)])
    return [s for s in found if s.id != o.id and reserva_booking(s) == ref and s.state != 'cancel' and s.x_reservation_status not in ('cancelled', 'no_show')]
`;
const NEW_HEAD = `    ref = reserva_booking(o)
    if ref:
        found = env['sale.order'].search(['|', ('client_order_ref', 'ilike', 'Booking %s' % ref), ('x_pms_reference', 'ilike', 'Booking %s' % ref)])
    elif o.partner_id and o.x_checkin and o.x_checkout:
        found = env['sale.order'].search([('partner_id', '=', o.partner_id.id), ('x_checkin', '=', o.x_checkin), ('x_checkout', '=', o.x_checkout), ('x_pms_reference', 'ilike', 'SMOOBU-')])
    else:
        return []
    return [s for s in found if s.id != o.id and reserva_booking(s) == ref and s.state != 'cancel' and s.x_reservation_status not in ('cancelled', 'no_show')]
`;

/** Mismo codigo si ya esta parcheado; null si el bloque instalado no es exactamente el esperado (deriva). */
export function patchHermanos(code) {
  if (code.includes(NEW_HEAD)) return code;
  return code.split(OLD_HEAD).length === 2 ? code.replace(OLD_HEAD, () => NEW_HEAD) : null;
}

const xid = async (odoo, name) => (await odoo.searchRead('ir.model.data', [['module', '=', RES_NS], ['name', '=', name]], ['res_id']))[0]?.res_id;

export async function planHermanos(odoo) {
  const plan = { id: HD_ID, changes: [], blocked: [], backup: { delta: HD_ID, actions: [] }, airbnb: null };
  for (const name of NAMES) {
    const id = await xid(odoo, name);
    const a = id && (await odoo.searchRead('ir.actions.server', [['id', '=', id]], ['id', 'code']))[0];
    const next = a && patchHermanos(a.code);
    if (!next) plan.blocked.push(`DRIFT:${name}`);
    else if (next !== a.code) { plan.changes.push(`action:${name}`); plan.backup.actions.push({ id: a.id, code: a.code, next }); }
  }
  if (!(await xid(odoo, 'sa_requested_airbnb'))) {
    const [model] = await odoo.searchRead('ir.model', [['model', '=', 'survey.user_input']], ['id']);
    const [ref] = await odoo.searchRead('ir.actions.server', [['id', '=', await xid(odoo, 'sa_requested_booking')]], ['binding_model_id', 'binding_view_types']);
    plan.changes.push('new:sa_requested_airbnb');
    plan.airbnb = { name: '[SIRE/TRA] Anotar solicitud enviada por Airbnb', model_id: model.id, state: 'code', code: patchHermanos(requestCode('airbnb', 'Airbnb')), binding_model_id: ref?.binding_model_id?.[0] ?? model.id, binding_view_types: ref?.binding_view_types || 'list,form' };
  }
  return plan;
}

export async function applyHermanos(odoo, plan) {
  if (!plan || plan.id !== HD_ID || plan.blocked.length) throw new Error('PLAN_BLOCKED');
  if (!plan.changes.length) return { id: HD_ID, applied: [] };
  await odoo.create('ir.config_parameter', { key: HD_BACKUP_KEY, value: JSON.stringify(plan.backup) });
  for (const a of plan.backup.actions) await odoo.write('ir.actions.server', [a.id], { code: a.next });
  if (plan.airbnb) {
    const id = await odoo.create('ir.actions.server', plan.airbnb);
    await odoo.create('ir.model.data', { module: RES_NS, name: 'sa_requested_airbnb', model: 'ir.actions.server', res_id: id, noupdate: true });
  }
  return { id: HD_ID, applied: plan.changes, backup: plan.backup };
}

export async function revertHermanos(odoo, backup) {
  if (!backup || backup.delta !== HD_ID) throw new Error('BACKUP_REQUIRED');
  const airbnb = await xid(odoo, 'sa_requested_airbnb');
  if (airbnb) await odoo.unlink('ir.actions.server', [airbnb]);
  for (const a of backup.actions) await odoo.write('ir.actions.server', [a.id], { code: a.code });
  const [param] = await odoo.searchRead('ir.config_parameter', [['key', '=', HD_BACKUP_KEY]], ['id']);
  if (param) await odoo.write('ir.config_parameter', [param.id], { key: `${HD_BACKUP_KEY}.revertido.${Date.now()}` });
  return { id: HD_ID, reverted: true };
}
