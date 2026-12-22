/**
 * Alertas SIRE, 22/12/2026. Plazo: Resolucion 2357 de 2020 de Migracion Colombia, art. 6: los hoteles y demas
 * hospedajes reportan "el mismo dia" del registro de entrada o entrega de la habitacion (00:00 a 24:00). Para la SALIDA
 * se aplica el mismo dia como criterio de operacion (la tabla no la menciona aparte).
 *
 * Crea actividades en la reserva con fecha limite = dia del movimiento (nunca se cambia, el retraso queda visible) y las
 * cierra solas al resolverse. No envia nada a Migracion ni modifica reservas o fichas. Una reserva sin ficha no se
 * declara extranjera: se pide confirmarlo. Sin imports, para ejecutarlo tambien en la consola de Odoo.
 */
export const ALERT_ID = 'sire-alertas-2026-12-22';
export const ALERT_NS = '__ath_sire_tra__';
const CRON = '[SIRE] Alertas de plazo y reporte pendiente';

export const PY_ALERTS = `today = (datetime.datetime.utcnow() - datetime.timedelta(hours=5)).date()
P = env['ir.config_parameter'].sudo()
since = datetime.date.fromisoformat(P.get_param('ath_sire.alert_since') or today.isoformat())
user_id = int(P.get_param('ath_sire.alert_user_id') or env.uid)
kind = env.ref('mail.mail_activity_data_todo')
Ext = env['x_sire_external'].sudo()
Line = env['x_guests_line'].sudo()
wanted = {}


def norm(v):
    return ''.join(ch for ch in ('%s' % (v or '')).upper() if ch.isalnum())


def covered(line, system, day):
    doc = norm(line.x_identity_number)
    for e in Ext.search([('x_system', '=', system)]):
        other = norm(e.x_identity_number)
        if e.x_sale_order_id.id == line.x_sale_order_id.id and (not other or other == doc):
            return True
        if doc and other == doc and e.x_move_date == day:
            return True
    return False


def alert(order, key, day, text):
    late = (today - day).days
    wanted[(order.id, '[SIRE] %s' % key)] = (day, '%s Fecha: %s. %s' % (text, day, 'VENCIDO hace %s día(s).' % late if late > 0 else 'Vence hoy.'))


def real_day(order, flag, actual, planned):
    if order[actual]:
        return (order[actual] - datetime.timedelta(hours=5)).date()
    return order[planned] if order[flag] else False


orders = env['sale.order'].sudo().search([('state', '!=', 'cancel'), ('x_checkin', '<=', today), '|', ('x_checkout', '>=', since), ('x_checkin', '>=', since)])
line_orders = Line.search([('x_is_foreign', '=', True)]).mapped('x_sale_order_id')
for order in (orders | line_orders):
    if order.state == 'cancel' or order.x_reservation_status in ('cancelled', 'no_show'):
        continue
    lines = Line.search([('x_sale_order_id', '=', order.id)])
    done = Ext.search([('x_sale_order_id', '=', order.id)]).mapped('x_system') if not lines else []
    if 'sire_entrada' in done:
        if 'sire_salida' not in done and order.x_checkout and order.x_checkout <= today:
            alert(order, 'Salida sin reporte registrado', order.x_checkout, 'Hay entrada reportada por fuera y falta la salida.')
        continue
    if not lines or any(not l.x_nationality for l in lines):
        day = real_day(order, 'x_checkin_done', 'x_checkin_actual', 'x_checkin') or order.x_checkin
        if day and day >= since:
            alert(order, 'Falta ficha o nacionalidad', day, 'Confirmar si se hospedó y si es extranjero. La fecha es la prevista si no hay llegada registrada.')
    for line in lines.filtered(lambda l: l.x_is_foreign):
        arrival = line.x_arrival_date or real_day(order, 'x_checkin_done', 'x_checkin_actual', 'x_checkin')
        departure = line.x_departure_date or real_day(order, 'x_checkout_done', 'x_checkout_actual', 'x_checkout')
        if arrival and line.x_sire_in_state != 'aceptado' and not covered(line, 'sire_entrada', arrival):
            alert(order, 'Entrada sin reporte aceptado, ficha %s' % line.id, arrival, 'Reportar o conciliar la ENTRADA en SIRE.')
        if not arrival and order.x_checkin and since <= order.x_checkin <= today:
            alert(order, 'Confirmar llegada, ficha %s' % line.id, order.x_checkin, 'Extranjero con entrada prevista y sin llegada registrada.')
        if departure and line.x_sire_out_state != 'aceptado' and not covered(line, 'sire_salida', departure):
            alert(order, 'Salida sin reporte aceptado, ficha %s' % line.id, departure, 'Reportar o conciliar la SALIDA en SIRE.')
        if arrival and not departure and order.x_checkout and order.x_checkout <= today:
            alert(order, 'Confirmar salida, ficha %s' % line.id, order.x_checkout, 'Salida prevista sin salida real registrada.')

Activity = env['mail.activity'].sudo().with_context(mail_activity_quick_update=True)
current = Activity.search([('res_model', '=', 'sale.order'), ('summary', '=like', '[SIRE] %')])
seen = set()
for a in current:
    k = (a.res_id, a.summary)
    if k not in wanted or k in seen:
        a.action_feedback(feedback='Resuelto o sin objeto: cerrado por el control SIRE.')
        continue
    seen.add(k)
    day, note = wanted[k]
    if a.date_deadline != day:
        a.write({'date_deadline': day})
model_id = env['ir.model']._get_id('sale.order')
for k, (day, note) in wanted.items():
    if k not in seen:
        Activity.create({'res_model_id': model_id, 'res_id': k[0], 'activity_type_id': kind.id, 'summary': k[1], 'note': note, 'date_deadline': day, 'user_id': user_id})`;

const first = async (odoo, model, domain, fields = ['id']) => (await odoo.searchRead(model, domain, fields))[0];

export async function planAlerts(odoo) {
  const data = await first(odoo, 'ir.model.data', [['module', '=', ALERT_NS], ['name', '=', 'cron_sire_alerts']], ['res_id']);
  const model = await first(odoo, 'ir.model', [['model', '=', 'x_sire_external']]);
  return { id: ALERT_ID, blocked: model ? [] : ['FALTA_REGISTRO_EXTERNO'], changes: data ? [] : ['create_cron'] };
}

export async function applyAlerts(odoo, plan, { since, userId }) {
  if (!plan || plan.id !== ALERT_ID || plan.blocked.length) throw new Error('PLAN_BLOCKED');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(since || '') || !userId) throw new Error('SINCE_AND_USER_REQUIRED');
  if (!plan.changes.length) return { id: ALERT_ID, applied: [] };
  for (const [key, value] of [['ath_sire.alert_since', since], ['ath_sire.alert_user_id', String(userId)]]) {
    const p = await first(odoo, 'ir.config_parameter', [['key', '=', key]]);
    if (p) await odoo.write('ir.config_parameter', [p.id], { value });
    else await odoo.create('ir.config_parameter', { key, value });
  }
  const sale = await first(odoo, 'ir.model', [['model', '=', 'sale.order']]);
  const cron = await odoo.create('ir.cron', { name: CRON, model_id: sale.id, state: 'code', code: PY_ALERTS, interval_number: 1, interval_type: 'hours', active: true });
  await odoo.create('ir.model.data', { module: ALERT_NS, name: 'cron_sire_alerts', model: 'ir.cron', res_id: cron, noupdate: true });
  return { id: ALERT_ID, applied: plan.changes, cron };
}

/** Apaga el control. Las actividades ya creadas se conservan. */
export async function revertAlerts(odoo) {
  const d = await first(odoo, 'ir.model.data', [['module', '=', ALERT_NS], ['name', '=', 'cron_sire_alerts']], ['res_id']);
  if (d) await odoo.write('ir.cron', [d.res_id], { active: false });
  return { id: ALERT_ID, reverted: !!d };
}
