# Accion programada de Odoo "[TRA] Alertas de reporte pendiente" (cada hora). Solo crea y cierra actividades.
# Reversion: desactivar la accion programada. No envia nada al MinCIT ni cambia fichas.
lines = env['x_guests_line'].search([('x_tra_state', 'in', ['pendiente', 'incierto', 'rechazado']),
                                     ('x_departure_date', '!=', False), ('x_sale_order_id', '!=', False)])
want = {}
for l in lines:
    bad = l.x_tra_state != 'pendiente'
    want[l.x_sale_order_id.id] = want.get(l.x_sale_order_id.id) or bad
Act = env['mail.activity'].with_context(mail_activity_quick_update=True)
open_acts = Act.search([('res_model', '=', 'sale.order'), ('summary', '=like', '[TRA]%')])
have = {}
for a in open_acts:
    if a.res_id not in want:
        a.action_feedback(feedback='Ya no hay TRA pendiente en el pedido.')
    else:
        have[a.res_id] = a
model_id = env['ir.model']._get('sale.order').id
todo = env.ref('mail.mail_activity_data_todo').id
admin = env['res.users'].search([('name', '=ilike', 'Marlon Parra%')], limit=1).id or env.uid
for order_id, bad in want.items():
    summary = '[TRA] Revisar envio en el portal PMS' if bad else '[TRA] Reporte pendiente tras la salida'
    if order_id in have:
        if have[order_id].summary != summary:
            have[order_id].write({'summary': summary})
    else:
        Act.create({'res_model_id': model_id, 'res_id': order_id, 'activity_type_id': todo,
                    'summary': summary, 'user_id': admin})
