if not records:
    raise UserError('Seleccione al menos un registro.')
survey = env.ref('__ath_sire_tra__.survey_registro')
base = env['ir.config_parameter'].sudo().get_param('web.base.url')
ids = []
for order in records:
    if order.state == 'cancel' or order.x_reservation_status in ('cancelled', 'no_show'):
        raise UserError('Reserva %s cancelada o no-show: no se genera enlace.' % order.name)
    old = env['survey.user_input'].search([('x_sale_order_id', '=', order.id), ('x_ath_state', '=', 'invitado')])
    for o in old:
        o.write({'access_token': env['survey.user_input'].default_get(['access_token'])['access_token'], 'deadline': datetime.datetime.now(), 'x_ath_state': 'revocado', 'x_ath_url': False})
    end = order.x_checkout or (order.rental_return_date and order.rental_return_date.date())
    deadline = datetime.datetime.combine(end + datetime.timedelta(days=1), datetime.time(4, 59)) if end else datetime.datetime.now() + datetime.timedelta(days=3)
    ui = env['survey.user_input'].create({'survey_id': survey.id, 'x_sale_order_id': order.id, 'deadline': deadline, 'x_ath_state': 'invitado'})
    ui.write({'x_ath_url': '%s/survey/%s/%s' % (base, survey.access_token, ui.access_token)})
    ids.append(ui.id)
action = {'type': 'ir.actions.act_window', 'name': 'Enlace de registro', 'res_model': 'survey.user_input', 'domain': [('id', 'in', ids)], 'views': [[env.ref('__ath_sire_tra__.view_invite_list').id, 'list'], [env.ref('__ath_sire_tra__.view_invite_form').id, 'form']]}