DOC = {'Cédula de ciudadanía (Colombia)': 'national_citizen_id', 'Tarjeta de identidad (Colombia)': 'id_card', 'Registro civil (Colombia)': 'civil_registration', 'Cédula de extranjería (Colombia)': 'foreign_resident_card', 'Pasaporte': 'passport', 'PEP': 'PEP', 'PPT': 'PPT'}
now = datetime.datetime.now()
FORM_VERSION = 'registro-huespedes v2 (2026-11-08) / aviso de tratamiento de datos v1'

def clean(v):
    return ' '.join(('%s' % (v or '')).replace('\t', ' ').split()).strip()

def norm(text):
    t = clean(text).lower()
    for a, b in (('á', 'a'), ('é', 'e'), ('í', 'i'), ('ó', 'o'), ('ú', 'u'), ('ü', 'u'), ('ñ', 'n'), ('.', ''), (',', ' ')):
        t = t.replace(a, b)
    return ' '.join(t.split())

# Catalogo res.country (ISO): nombre en espanol o ingles, o codigo ISO de 2 letras. Alias explicitos y documentados.
# Nombres que corresponden a mas de un pais: nunca se infieren (Recepcion elige con el huesped).
AMBIGUOUS = {'congo', 'guinea', 'corea', 'korea', 'sudan', 'samoa', 'islas virgenes', 'virgin islands', 'macedonia'}
ALIAS = {'eeuu': 'US', 'ee uu': 'US', 'usa': 'US', 'estados unidos de america': 'US', 'united states of america': 'US', 'reino unido': 'GB', 'uk': 'GB'}
# Gentilicios inequivocos -> pais (ISO). Se usan cuando el texto no es un nombre ni un codigo de pais (p. ej.
# 'Colombiana' en la nacionalidad). Los ambiguos (coreana, congolena, guineana...) no estan: quedan para revision.
DEMONYM = {'colombiana': 'CO', 'colombiano': 'CO', 'venezolana': 'VE', 'venezolano': 'VE', 'ecuatoriana': 'EC', 'ecuatoriano': 'EC',
    'peruana': 'PE', 'peruano': 'PE', 'mexicana': 'MX', 'mexicano': 'MX', 'argentino': 'AR', 'chilena': 'CL', 'chileno': 'CL',
    'boliviana': 'BO', 'boliviano': 'BO', 'paraguaya': 'PY', 'paraguayo': 'PY', 'uruguaya': 'UY', 'uruguayo': 'UY',
    'brasilena': 'BR', 'brasileno': 'BR', 'brasilera': 'BR', 'brasilero': 'BR', 'panamena': 'PA', 'panameno': 'PA',
    'costarricense': 'CR', 'cubana': 'CU', 'cubano': 'CU', 'dominicana': 'DO', 'dominicano': 'DO', 'puertorriquena': 'PR',
    'puertorriqueno': 'PR', 'guatemalteca': 'GT', 'guatemalteco': 'GT', 'hondurena': 'HN', 'hondureno': 'HN',
    'salvadorena': 'SV', 'salvadoreno': 'SV', 'nicaraguense': 'NI', 'estadounidense': 'US', 'canadiense': 'CA',
    'espanola': 'ES', 'espanol': 'ES', 'francesa': 'FR', 'frances': 'FR', 'alemana': 'DE', 'aleman': 'DE', 'italiana': 'IT',
    'italiano': 'IT', 'portuguesa': 'PT', 'portugues': 'PT', 'neerlandesa': 'NL', 'neerlandes': 'NL', 'holandesa': 'NL',
    'holandes': 'NL', 'britanica': 'GB', 'britanico': 'GB', 'suizo': 'CH', 'belga': 'BE', 'austriaca': 'AT', 'austriaco': 'AT',
    'sueca': 'SE', 'sueco': 'SE', 'noruego': 'NO', 'danesa': 'DK', 'danes': 'DK', 'irlandesa': 'IE', 'irlandes': 'IE',
    'polaca': 'PL', 'polaco': 'PL', 'rusa': 'RU', 'ruso': 'RU', 'chino': 'CN', 'japonesa': 'JP', 'japones': 'JP',
    'australiana': 'AU', 'australiano': 'AU', 'israeli': 'IL', 'turca': 'TR', 'turco': 'TR'}
INDEX = {}
for lang in ('es_419', 'en_US'):
    for c in env['res.country'].with_context(lang=lang).search([]):
        for k in (norm(c.name), (c.code or '').lower()):
            if k:
                INDEX.setdefault(k, set()).add(c.id)

def lookup_country(text):
    # (id, via): via = 'nombre' (nombre o codigo ISO), 'alias' o 'gentilicio'. Ambiguo o desconocido: (False, None).
    k = norm(text)
    if not k or k in AMBIGUOUS:
        return False, None
    if k in ALIAS:
        return env['res.country'].search([('code', '=', ALIAS[k])], limit=1).id or False, 'alias'
    found = INDEX.get(k) or set()
    if len(found) == 1:
        return list(found)[0], 'nombre'
    if not found and k in DEMONYM:
        return env['res.country'].search([('code', '=', DEMONYM[k])], limit=1).id or False, 'gentilicio'
    return False, None

def country(text):
    return lookup_country(text)[0]

# Ciudades (res.city): sin tildes y SOLO dentro del pais declarado en el mismo bloque (residencia o procedencia). Nunca
# se elige entre varias ni se toma un pais por ciudad: si no hay una sola coincidencia, queda vacia para revision y el
# texto original sigue en x_residence_text / x_origin_text y en la copia de respuestas.
def city_key(name):
    k = norm(name)
    for suffix in (' distrito capital', ' dc', ' d c'):
        if k.endswith(suffix):
            k = k[:-len(suffix)].strip()
    return k

CITY_INDEX = {}
for c in env['res.city'].search([]):
    CITY_INDEX.setdefault(city_key(c.name), []).append(c)

def city(text, country_id, label):
    raw = clean(text)
    if not raw:
        return False, None
    parts = raw.replace('(', ',').replace(')', ' ').replace(' - ', ',').replace('/', ',').split(',')
    name = city_key(parts[0])
    dept = city_key(parts[1]) if len(parts) > 1 else ''
    if not name:
        return False, 'no se reconoció la %s (%s)' % (label, raw[:40])
    as_country = lookup_country(parts[0])[0]
    if as_country and not dept and (not country_id or as_country == country_id):
        return False, 'en la %s se indicó un país (%s), no una ciudad' % (label, raw[:40])
    cands = CITY_INDEX.get(name) or []
    if country_id:
        cands = [c for c in cands if not c.country_id or c.country_id.id == country_id]
    if dept:
        cands = [c for c in cands if c.state_id and city_key(c.state_id.name) == dept]
    ids = []
    for c in cands:
        if c.id not in ids:
            ids.append(c.id)
    if len(ids) == 1:
        return ids[0], None
    if not ids:
        return False, 'no se reconoció la %s (%s)' % (label, raw[:40])
    return False, '%s ambigua (%s): %s coincidencias; indique el departamento' % (label, raw[:40], len(ids))

def gtype(b):
    if not b:
        return 'adult'
    age = (now.date() - b).days / 365.25
    return 'infant' if age < 2 else ('child' if age < 12 else 'adult')

def parse(ui):
    keys = dict((d.res_id, d.name[2:]) for d in env['ir.model.data'].sudo().search([('module', 'in', ['__ath_sire_tra__', '__ath_unico__']), ('model', '=', 'survey.question'), ('name', '=like', 'q_%')]))
    v = {}
    for l in ui.user_input_line_ids:
        k = keys.get(l.question_id.id)
        if not k or l.skipped:
            continue
        if l.answer_type == 'suggestion':
            v[k] = l.suggested_answer_id.value
        elif l.answer_type == 'date':
            v[k] = l.value_date
        else:
            v[k] = clean(l.value_char_box)
    if v.get('p_given2'):
        v['p_given'] = clean('%s %s' % (v.get('p_given') or '', v['p_given2']))
    for pre in ['p_'] + ['c%s_' % i for i in range(1, 22)]:
        if v.get(pre + 'is_co') == 'Sí':
            v[pre + 'nationality'] = 'Colombia'
        if pre != 'p_' and v.get(pre + 'given2'):
            v[pre + 'given'] = clean('%s %s' % (v.get(pre + 'given') or '', v[pre + 'given2']))
    n = int(v.get('p_companions') or 0)
    consent = v.get('p_consent') == 'Sí, autorizo'
    res_country, res_via = lookup_country(v.get('p_res_country'))
    org_country, org_via = lookup_country(v.get('p_origin_country'))
    dst_country, dst_via = lookup_country(v.get('p_dest_country'))
    res_city, res_note = city(v.get('p_res_city'), res_country, 'ciudad de residencia')
    org_city, org_note = city(v.get('p_origin_city'), org_country, 'ciudad de procedencia')
    stay_notes = [x for x in (res_note, org_note) if x]
    if v.get('p_dest_known') == 'Todavía no':
        stay_notes.append('país de destino pendiente: confirmarlo en Recepción')
    for key, via, label in (('p_res_country', res_via, 'país de residencia'), ('p_origin_country', org_via, 'país de procedencia'), ('p_dest_country', dst_via, 'país de destino')):
        if via == 'gentilicio':
            stay_notes.append('%s tomado del gentilicio (%s)' % (label, clean(v.get(key))[:40]))
    common = {'x_residence_city_id': res_city, 'x_residence_text': v.get('p_res_city') or False, 'x_residence_country_id': res_country, 'x_origin_city_id': org_city, 'x_origin_text': v.get('p_origin_city') or False, 'x_origin_country_id': org_country, 'x_destination_text': v.get('p_dest') or False, 'x_destination_country_id': dst_country, 'x_travel_reason': v.get('p_reason') or False, 'x_consent': consent, 'x_consent_at': now if consent else False, 'x_data_state': 'recibido', 'x_data_source': 'formulario', 'x_user_input_id': ui.id}
    out = []
    for i in range(0, n + 1):
        p = 'p_' if i == 0 else 'c%s_' % i
        code = DOC.get(v.get(p + 'doc_type') or '', '-')
        dt = env['l10n_latam.identification.type'].search([('l10n_co_document_code', '=', code)], limit=1)
        num = clean(v.get(p + 'doc_num')).upper()
        vals = dict(common)
        vals.update({'x_is_main': i == 0, 'x_doc_type_id': dt.id or False, 'x_identity_number': num or False, 'x_given_names': v.get(p + 'given') or False, 'x_surname_1': v.get(p + 'surname1') or False, 'x_surname_2': v.get(p + 'surname2') or False, 'x_nationality': country(v.get(p + 'nationality')), 'x_birth_date': v.get(p + 'birth') or False, 'x_guest_type': gtype(v.get(p + 'birth'))})
        vals['x_name'] = clean('%s %s %s' % (vals['x_given_names'] or '', vals['x_surname_1'] or '', vals['x_surname_2'] or ''))
        notes = list(stay_notes)
        for key, field, label in ((p + 'nationality', 'x_nationality', 'nacionalidad'), ('p_res_country', 'x_residence_country_id', 'país de residencia'), ('p_origin_country', 'x_origin_country_id', 'país de procedencia'), ('p_dest_country', 'x_destination_country_id', 'país de destino')):
            if v.get(key) and not vals[field]:
                notes.append('no se reconoció %s (%s)' % (label, clean(v.get(key))[:40]))
        vals['x_last_error'] = ('Revisar: ' + '; '.join(notes)) if notes else False
        out.append(vals)
    return out, v

def docnum(text):
    return ''.join(ch for ch in ('%s' % (text or '')).upper() if ch.isalnum())

def same_person(r, vals):
    given = norm(vals['x_given_names']).split()
    surname = norm(vals['x_surname_1']).split()
    if not given or not surname:
        return False
    if r.x_birth_date and vals['x_birth_date'] and r.x_birth_date != vals['x_birth_date']:
        return False
    stored = norm('%s %s %s' % (r.x_given_names or '', r.x_surname_1 or '', r.x_surname_2 or '')).split() or norm(r.x_name).split()
    return given[0] in stored and surname[0] in stored

# Ficha que ya existe para la persona del formulario: mismo documento; si no, mismo nombre y apellido (una sola).
def find_line(lines, used, vals, num):
    free = [r for r in lines if r.id not in used]
    if num:
        hits = [r for r in free if docnum(r.x_identity_number) == num]
        exact = [r for r in hits if r.x_doc_type_id.id == vals['x_doc_type_id']]
        loose = [r for r in hits if not r.x_doc_type_id or same_person(r, vals)]
        if exact or loose:
            return (exact or loose)[0]
    named = [r for r in free if same_person(r, vals)]
    return named[0] if len(named) == 1 else None

# Completa una ficha existente: llena lo vacio y registra la autorizacion; no cambia lo ya escrito ni el principal.
def completion(r, vals):
    always = ('x_consent', 'x_consent_at', 'x_data_state', 'x_data_source', 'x_user_input_id')
    upd = {}
    differs = []
    for key, value in vals.items():
        if key in ('x_is_main', 'x_last_error', 'x_guest_type') or not value:
            continue
        if key in always or not r[key]:
            upd[key] = value
        elif key == 'x_identity_number' and docnum(r[key]) != docnum(value):
            differs.append('numero de documento')
        elif key == 'x_birth_date' and r[key] != value:
            differs.append('fecha de nacimiento')
    if 'x_birth_date' in upd:
        upd['x_guest_type'] = vals['x_guest_type']
    notes = [vals['x_last_error']] if vals['x_last_error'] else []
    if differs:
        notes.append('Revisar: el formulario difiere en ' + ', '.join(differs) + '; se conservo lo anterior')
    upd['x_last_error'] = '; '.join(notes) or False
    return upd

def apply(ui, guests, answers):
    order = ui.x_sale_order_id
    siblings = env['survey.user_input'].search([('x_sale_order_id', '=', order.id)])
    siblings.write({'x_ath_lock': (ui.x_ath_lock or 0) + 1})
    seen = set()
    used = set()
    for vals in guests:
        num = docnum(vals['x_identity_number'])
        if num and num in seen:
            continue
        seen.add(num)
        same = find_line(order.x_guest_line_ids, used, vals, num)
        if same:
            used.add(same.id)
            if same.x_data_state == 'validado' or same.x_arrived_at:
                same.write({'x_last_error': 'Formulario repetido: no se reemplazaron datos ya validados'})
            else:
                same.write(completion(same, vals))
        else:
            notes = [vals['x_last_error']] if vals['x_last_error'] else []
            if vals['x_is_main'] and any(r.x_is_main for r in order.x_guest_line_ids):
                vals['x_is_main'] = False
                notes.append('Revisar: ya habia huesped principal; esta ficha queda como acompanante')
            if order.x_guest_line_ids:
                notes.append('Revisar: ficha nueva; comprobar que no repita otra')
            vals['x_last_error'] = '; '.join(notes) or False
            vals['x_sale_order_id'] = order.id
            used.add(env['x_guests_line'].create(vals).id)
    if answers.get('p_eta'):
        order.write({'x_eta_declared': answers['p_eta']})
    lines = []
    for k in sorted(answers):
        lines.append('%s=%s' % (k, answers[k]))
    snapshot = '\n'.join(lines)
    ui.write({'x_ath_snapshot': snapshot, 'x_ath_form_version': ('registro-unico v1 (2026-12-28) / aviso de tratamiento de datos v1' if 'p_is_co' in answers else FORM_VERSION), 'x_ath_submitted_at': now})
    ui.user_input_line_ids.unlink()
    ui.write({'x_ath_state': 'procesado', 'x_ath_processed_at': now, 'x_ath_error': False})

for ui in records:
    if ui.x_ath_state != 'invitado' or not ui.x_sale_order_id:
        continue
    try:
        guests, answers = parse(ui)
    except Exception:
        ui.write({'x_ath_state': 'error', 'x_ath_error': 'No se pudo interpretar el formulario; respuestas conservadas para revision manual'})
        guests = None
    if guests is not None:
        apply(ui, guests, answers)