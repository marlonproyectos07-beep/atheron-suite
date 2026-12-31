def contact_gap(order):
    p = order.partner_id
    miss = []
    name = ' '.join(('%s' % (p.name or '')).split())
    if len(name.split()) < 2:
        miss.append('nombre completo')
    if not (p.phone or ''):
        miss.append('teléfono')
    if not (p.email or ''):
        miss.append('correo')
    return ('Falta: %s' % ', '.join(miss)) if miss else False

def message_for(order, url):
    name = ' '.join(('%s' % (order.partner_id.name or '')).split()) or 'huésped'
    return ('Hola %s. Para su estadía en Atheron Suite (Zipaquirá) del %s al %s necesitamos el registro obligatorio de huéspedes '
            '(Migración Colombia y Tarjeta de Registro de Alojamiento del MinCIT). Por favor diligéncielo antes de llegar, '
            'para usted y sus acompañantes: %s . Gracias.') % (name, order.x_checkin or '-', order.x_checkout or '-', url)

def refresh(order, s):
    gap = contact_gap(order)
    msg = message_for(order, s.x_ath_url) if s.x_ath_url else False
    vals = {}
    if (s.x_ath_contact_gap or False) != gap:
        vals['x_ath_contact_gap'] = gap
    if (s.x_ath_message or False) != msg:
        vals['x_ath_message'] = msg
    if vals:
        s.write(vals)

def prepare(order, survey, UI, base, today):
    slots = UI.search([('x_sale_order_id', '=', order.id)])
    done = False
    pending = None
    for s in slots:
        if s.x_ath_state == 'invitado':
            refresh(order, s)
        if s.x_ath_state in ('invitado', 'procesado', 'revocado'):
            done = True
        elif s.x_ath_state == 'error' and not pending:
            pending = s
    if done:
        return
    end = order.x_checkout or (order.rental_return_date and order.rental_return_date.date())
    cause = False
    if not order.x_checkin and not end:
        cause = 'Faltan las fechas de entrada y salida de la reserva. Complételas en la reserva y el enlace se preparará solo.'
    elif not order.x_checkin:
        cause = 'Falta la fecha de entrada de la reserva. Complétela en la reserva y el enlace se preparará solo.'
    elif not end:
        cause = 'Falta la fecha de salida de la reserva. Complétela en la reserva y el enlace se preparará solo.'
    elif end < today:
        cause = 'La estancia ya terminó (salida %s): no se preparó enlace. Si hace falta, use «Generar enlace de registro».' % end
    if cause:
        if pending and pending.x_ath_error == cause:
            return
        if pending:
            pending.write({'x_ath_error': cause})
        else:
            UI.create({'survey_id': survey.id, 'x_sale_order_id': order.id, 'deadline': datetime.datetime.now(), 'x_ath_state': 'error', 'x_ath_error': cause})
        order.message_post(body='Registro SIRE/TRA: no se preparó el enlace de registro. %s' % cause, message_type='comment', subtype_xmlid='mail.mt_note')
        return
    deadline = datetime.datetime.combine(end + datetime.timedelta(days=1), datetime.time(4, 59))
    token = UI.default_get(['access_token'])['access_token']
    if pending:
        ui = pending
        ui.write({'access_token': token, 'deadline': deadline, 'x_ath_state': 'invitado', 'x_ath_error': False})
    else:
        ui = UI.create({'survey_id': survey.id, 'x_sale_order_id': order.id, 'deadline': deadline, 'x_ath_state': 'invitado'})
    url = '%s/survey/%s/%s' % (base, survey.access_token, ui.access_token)
    gap = contact_gap(order)
    ui.write({'x_ath_url': url, 'x_ath_contact_gap': gap, 'x_ath_message': message_for(order, url)})
    order.message_post(body='Registro SIRE/TRA: enlace de registro y mensaje preparados (no enviados). Están en Registro SIRE/TRA > Enlaces de registro; envíelos al huésped principal por el canal de la reserva.%s' % ((' Excepción: %s.' % gap) if gap else ''), message_type='comment', subtype_xmlid='mail.mt_note')

def revoke(order, UI):
    n = 0
    for s in UI.search([('x_sale_order_id', '=', order.id), ('x_ath_state', '=', 'invitado')]):
        if s.state == 'done':
            continue
        s.write({'access_token': UI.default_get(['access_token'])['access_token'], 'x_ath_state': 'revocado', 'x_ath_url': False, 'x_ath_message': False})
        n += 1
    if n:
        order.message_post(body='Registro SIRE/TRA: la reserva se canceló; el enlace de registro quedó revocado (la URL anterior ya no recibe datos). Los formularios ya recibidos se conservan.', message_type='comment', subtype_xmlid='mail.mt_note')

def process(order, survey, UI, base, today):
    if 'SMOOBU-' not in (order.x_pms_reference or ''):
        return
    if order.state == 'cancel' or order.x_reservation_status in ('cancelled', 'no_show'):
        revoke(order, UI)
    elif order.state in ('draft', 'sent', 'sale'):
        prepare(order, survey, UI, base, today)

survey = env.ref('__ath_sire_tra__.survey_registro', raise_if_not_found=False)
if survey:
    UI = env['survey.user_input']
    base = env['ir.config_parameter'].sudo().get_param('web.base.url')
    today = (datetime.datetime.now() - datetime.timedelta(hours=5)).date()
    for order in records:
        env.flush_all()
        env.cr.execute('SAVEPOINT ath_invite_sp')
        try:
            process(order, survey, UI, base, today)
            env.cr.execute('RELEASE SAVEPOINT ath_invite_sp')
        except Exception as e:
            env.cr.execute('ROLLBACK TO SAVEPOINT ath_invite_sp')
            env.invalidate_all(flush=False)
            log('SIRE/TRA puente: reserva %s sin procesar: %s' % (order.id, e), level='warning')