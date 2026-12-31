/**
 * Una reserva, un solo registro (30/12/2026). Sin imports: sirve tambien en la consola de Odoo.
 *
 * Una reserva de Booking con varias habitaciones entra como varios pedidos. Antes de este delta: un enlace por pedido
 * y el formulario solo comparaba personas dentro de su pedido (pedia dos veces y podia duplicar fichas).
 *  - enlace automatico y manual: no se crea si otro pedido de la MISMA referencia Booking ya tiene uno;
 *  - formulario: una persona que ya tiene ficha en otro pedido de la reserva se completa alli, no se duplica;
 *  - "Anotar solicitud enviada": una sola solicitud por reserva, sea WhatsApp, Booking o correo. Odoo no detecta los
 *    mensajes enviados por fuera: la proteccion vale si Recepcion anota el envio (o lo intenta antes de enviar).
 * No envia nada, no escribe pedidos, no toca la validacion ni el consentimiento.
 */
export const RES_ID = 'reserva-unica-2026-12-30';
export const RES_NS = '__ath_sire_tra__';
export const BACKUP_KEY = 'ath.respaldo.reserva_unica_2026_12_30';

export const PY_HERMANOS = String.raw`def reserva_booking(o):
    for texto in (o.client_order_ref, o.x_pms_reference):
        partes = ('%s' % (texto or '')).split('Booking ')
        if len(partes) > 1:
            num = ''
            for ch in partes[1].strip():
                if ch not in '0123456789':
                    break
                num += ch
            if len(num) >= 6:
                return num
    return False

def pedidos_hermanos(o):
    ref = reserva_booking(o)
    if not ref:
        return []
    found = env['sale.order'].search(['|', ('client_order_ref', 'ilike', 'Booking %s' % ref), ('x_pms_reference', 'ilike', 'Booking %s' % ref)])
    return [s for s in found if s.id != o.id and reserva_booking(s) == ref and s.state != 'cancel' and s.x_reservation_status not in ('cancelled', 'no_show')]

def otro_enlace(o):
    for s in pedidos_hermanos(o):
        if env['survey.user_input'].search([('x_sale_order_id', '=', s.id), ('x_ath_state', 'in', ['invitado', 'procesado'])], limit=1):
            return s.name
    return False

def fichas_hermanas(o):
    out = []
    for s in pedidos_hermanos(o):
        out.extend(s.x_guest_line_ids)
    return out

`;

const once = (code, anchor) => code.split(anchor).length === 2;
/** Aplica inserciones ancladas; el mismo codigo si ya esta parcheado; null si el vivo no es el esperado (deriva). */
function patch(code, edits) {
  if (code.includes('def reserva_booking(o):')) return code;
  if (!edits.every(([anchor]) => once(code, anchor))) return null;
  return PY_HERMANOS + edits.reduce((c, [anchor, next]) => c.replace(anchor, () => next), code);
}

const OLD = "    old = env['survey.user_input'].search([('x_sale_order_id', '=', order.id), ('x_ath_state', '=', 'invitado')])\n";
export const patchInvite = (code) => patch(code, [[OLD, "    ocupado = otro_enlace(order)\n    if ocupado:\n        raise UserError('Reserva %s: la misma reserva ya tiene enlace en %s. Use ese; no se pide dos veces.' % (order.name, ocupado))\n" + OLD]]);

const DONE = '    if done:\n        return\n';
export const patchInviteAuto = (code) => patch(code, [[DONE, DONE + `    ocupado = otro_enlace(order)
    if ocupado:
        cause = 'Misma reserva que %s, que ya tiene enlace: no se prepara otro.' % ocupado
        if pending and pending.x_ath_error == cause:
            return
        if pending:
            pending.write({'x_ath_error': cause})
        else:
            UI.create({'survey_id': survey.id, 'x_sale_order_id': order.id, 'deadline': datetime.datetime.now(), 'x_ath_state': 'error', 'x_ath_error': cause})
        return
`]]);

const LOOP = '    used = set()\n    for vals in guests:\n';
const FIND = '        same = find_line(order.x_guest_line_ids, used, vals, num)\n';
export const patchMap = (code) => patch(code, [
  [LOOP, '    used = set()\n    hermanas = fichas_hermanas(order)\n    for vals in guests:\n'],
  [FIND, FIND + '        if not same:\n            same = find_line(hermanas, used, vals, num)\n'],
]);

export const CHANNELS = [['whatsapp', 'WhatsApp'], ['booking', 'Booking'], ['correo', 'correo']];
export const requestCode = (key, label) => PY_HERMANOS + String.raw`for ui in records:
    order = ui.x_sale_order_id
    if not order or ui.x_ath_state != 'invitado':
        raise UserError('Solo se anota sobre un enlace vigente.')
    ids = [order.id] + [s.id for s in pedidos_hermanos(order)]
    # dos anotaciones a la vez escriben las mismas filas: Odoo repite una y esa ya ve la solicitud de la otra
    for otro in env['survey.user_input'].search([('x_sale_order_id', 'in', ids)]):
        otro.write({'x_ath_lock': (otro.x_ath_lock or 0) + 1})
    previo = env['survey.user_input'].search([('x_sale_order_id', 'in', ids), ('x_ath_requested_at', '!=', False)], limit=1)
    if previo:
        raise UserError('Ya se pidió el registro a esta reserva por %s el %s (UTC). No vuelva a pedirlo.' % (previo.x_ath_requested_via, previo.x_ath_requested_at))
    ui.write({'x_ath_requested_at': datetime.datetime.now(), 'x_ath_requested_via': '__KEY__'})
    order.message_post(body='Registro SIRE/TRA: solicitud enviada por __LABEL__ (anotada por Recepción).', message_type='comment', subtype_xmlid='mail.mt_note')`.replace('__KEY__', key).replace('__LABEL__', label);

export const NEW_FIELDS = [
  { name: 'x_ath_requested_at', ttype: 'datetime', field_description: 'Registro pedido el' },
  { name: 'x_ath_requested_via', ttype: 'char', field_description: 'Pedido por' },
];
const VIEW_ANCHOR = '<field name="x_ath_url"';
const VIEW_ADD = '<field name="x_ath_requested_at" optional="show"/><field name="x_ath_requested_via" optional="show"/>';
export const patchArch = (arch) => (arch.includes('x_ath_requested_at') ? arch : once(arch, VIEW_ANCHOR) ? arch.replace(VIEW_ANCHOR, () => VIEW_ADD + VIEW_ANCHOR) : null);

const PATCHES = [['sa_invite', patchInvite], ['sa_invite_auto', patchInviteAuto], ['sa_map', patchMap]];
const xid = async (odoo, name) => (await odoo.searchRead('ir.model.data', [['module', '=', RES_NS], ['name', '=', name]], ['res_id']))[0]?.res_id;

export async function planReserva(odoo) {
  const plan = { id: RES_ID, changes: [], blocked: [], backup: { delta: RES_ID, actions: [], view: null }, todo: { fields: [], actions: [] } };
  for (const [name, fn] of PATCHES) {
    const id = await xid(odoo, name);
    const a = id && (await odoo.searchRead('ir.actions.server', [['id', '=', id]], ['id', 'code']))[0];
    const next = a && fn(a.code);
    if (!next) plan.blocked.push(`DRIFT:${name}`);
    else if (next !== a.code) { plan.changes.push(`action:${name}`); plan.backup.actions.push({ id: a.id, code: a.code, next }); }
  }
  const [model] = await odoo.searchRead('ir.model', [['model', '=', 'survey.user_input']], ['id']);
  for (const f of NEW_FIELDS) {
    const [have] = await odoo.searchRead('ir.model.fields', [['model', '=', 'survey.user_input'], ['name', '=', f.name]], ['ttype']);
    if (!have) { plan.changes.push(`field:${f.name}`); plan.todo.fields.push({ ...f, model_id: model.id }); }
    else if (have.ttype !== f.ttype) plan.blocked.push(`FIELD_TYPE:${f.name}`);
  }
  for (const [key, label] of CHANNELS) {
    const name = `sa_requested_${key}`;
    if (!(await xid(odoo, name))) { plan.changes.push(`new:${name}`); plan.todo.actions.push({ name, values: { name: `[SIRE/TRA] Anotar solicitud enviada por ${label}`, model_id: model.id, binding_model_id: model.id, state: 'code', code: requestCode(key, label) } }); }
  }
  const viewId = await xid(odoo, 'view_invite_list');
  const v = viewId && (await odoo.searchRead('ir.ui.view', [['id', '=', viewId]], ['id', 'arch_db']))[0];
  const arch = v && patchArch(v.arch_db);
  if (!arch) plan.blocked.push('DRIFT:view_invite_list');
  else if (arch !== v.arch_db) { plan.changes.push('view:view_invite_list'); plan.backup.view = { id: v.id, arch: v.arch_db, next: arch }; }
  return plan;
}

export async function applyReserva(odoo, plan) {
  if (!plan || plan.id !== RES_ID || plan.blocked.length) throw new Error('PLAN_BLOCKED');
  const created = [];
  // respaldo recuperable dentro de Odoo ANTES de escribir nada
  await odoo.create('ir.config_parameter', { key: BACKUP_KEY, value: JSON.stringify(plan.backup) });
  const register = async (name, model, res_id) => { await odoo.create('ir.model.data', { module: RES_NS, name, model, res_id, noupdate: true }); };
  for (const f of plan.todo.fields) await register(`f_survey_user_input__${f.name}`, 'ir.model.fields', await odoo.create('ir.model.fields', { ...f, state: 'manual' }));
  for (const a of plan.backup.actions) await odoo.write('ir.actions.server', [a.id], { code: a.next });
  for (const a of plan.todo.actions) { const id = await odoo.create('ir.actions.server', a.values); await register(a.name, 'ir.actions.server', id); created.push(id); }
  if (plan.backup.view) await odoo.write('ir.ui.view', [plan.backup.view.id], { arch_db: plan.backup.view.next });
  return { id: RES_ID, applied: plan.changes, backup: { ...plan.backup, created } };
}

/** Restaura codigo y vista y retira las acciones nuevas. Los dos campos quedan (no se borran datos). */
export async function revertReserva(odoo, backup) {
  if (!backup || backup.delta !== RES_ID) throw new Error('BACKUP_REQUIRED');
  if (backup.view) await odoo.write('ir.ui.view', [backup.view.id], { arch_db: backup.view.arch });
  // el respaldo guardado en Odoo no trae los ids creados (y una instalacion a medias no los devuelve)
  const created = [];
  for (const [key] of CHANNELS) { const id = await xid(odoo, `sa_requested_${key}`); if (id) created.push(id); }
  if (created.length) await odoo.unlink('ir.actions.server', created);
  for (const a of backup.actions) await odoo.write('ir.actions.server', [a.id], { code: a.code });
  // el respaldo NO se borra: se renombra (la clave es unica) y queda para consulta; permite instalar de nuevo
  const [param] = await odoo.searchRead('ir.config_parameter', [['key', '=', BACKUP_KEY]], ['id']);
  if (param) await odoo.write('ir.config_parameter', [param.id], { key: `${BACKUP_KEY}.revertido.${Date.now()}` });
  return { id: RES_ID, reverted: true };
}
