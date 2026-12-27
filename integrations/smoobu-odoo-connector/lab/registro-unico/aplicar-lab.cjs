/*
 * Laboratorio "registro unico". Se pega en la consola del navegador de una COPIA
 * NEUTRALIZADA de Odoo (sesion de administrador). Se niega a correr en otro sitio.
 *
 *   await lab.aplicar()            // formulario A (simplificado) y formulario B
 *   await lab.crearEscenarios()    // enlaces A y B con datos ficticios
 *   await lab.probarReintento()    // envio rechazado -> corregir -> reintentar
 */
(function (root) {
  'use strict';

  const HOST_PERMITIDO = /^atheron1-pruebas-[0-9]+\.odoo\.com$/;
  const MODULO = '__ath_sire_tra__';
  const ES = { context: { lang: 'es_419' } };

  // Orden y titulos de la primera pagina del formulario A (claves q_* del modulo).
  const PLAN_A = [
    ['pg_main', 1, 'Sus datos'],
    ['p_given', 2, 'Primer nombre'],
    ['p_given2', 3, 'Segundo nombre (si tiene)'],
    ['p_surname1', 4, 'Primer apellido'],
    ['p_surname2', 5, 'Segundo apellido (si tiene)'],
    ['p_doc_type', 6, 'Tipo de documento'],
    ['p_doc_num', 7, 'Número de documento'],
    ['p_nationality', 8, 'Nacionalidad (país)'],
    ['p_birth', 9, 'Fecha de nacimiento (día/mes/año)'],
    ['p_res_city', 10, '¿En qué ciudad vive?'],
    ['p_res_country', 11, '¿En qué país vive?'],
    ['p_origin_city', 12, '¿De qué ciudad viene?'],
    ['p_origin_country', 13, '¿De qué país viene?'],
    ['p_dest', 14, '¿A qué ciudad va después?'],
    ['p_dest_country', 15, '¿A qué país va después?'],
    ['p_reason', 16, 'Motivo del viaje'],
    ['p_companions', 17, '¿Cuántas personas vienen con usted?'],
    ['p_consent', 18, null],
  ];

  const DESCRIPCION_A = '<p style="font-size:18px">Son unos pocos datos. La ley nos los pide para el registro de alojamiento (MinCIT) y, si usted es extranjero, para Migración Colombia.</p>';

  const ANCLA = "    n = int(v.get('p_companions') or 0)";
  const UNION_NOMBRES = "    if v.get('p_given2'):\n        v['p_given'] = clean('%s %s' % (v.get('p_given') or '', v['p_given2']))\n";

  function estilos(idAcompanantes) {
    const q = '[id="' + idAcompanantes + '"]';
    return [
      '.o_survey_form .form-control,.o_survey_form .form-control:focus,.o_survey_form select,.o_survey_form textarea{color:#111!important;-webkit-text-fill-color:#111!important;caret-color:#111;background:#fff!important;border:2px solid #555!important;border-radius:8px!important;padding:10px!important;font-size:18px!important;color-scheme:light}',
      '.o_survey_form .o_survey_choice_btn,.o_survey_form .o_survey_choice_btn span{color:#111!important}',
      '.o_survey_form h3,.o_survey_form h2{font-size:19px!important}',
      '.o_survey_form h1{font-size:24px!important}',
      '.o_brand_promotion,.brand_promotion,.o_survey_brand_message,.o_survey_navigation_wrapper{display:none!important}',
      '.o_survey_form button[type=submit]{background:#0a6b3d!important;border-color:#0a6b3d!important;color:#fff!important;opacity:1!important;width:100%;font-size:20px!important;padding:14px!important}',
      '.o_survey_form button[type=submit].d-none{display:none!important}',
      '.modal-footer .btn-primary{background:#0a6b3d!important;border-color:#0a6b3d!important;color:#fff!important;opacity:1!important;font-size:18px!important}',
      'a[href*="/survey/retry"],a.o_survey_review{display:none!important}',
      q + ' .o_survey_form_choice>div{flex:0 0 33.33%!important;max-width:33.33%!important}',
      q + ' .o_survey_choice_btn{white-space:nowrap;word-break:keep-all!important;padding-left:8px!important;padding-right:8px!important}',
      q + ' .o_survey_choice_btn span{white-space:nowrap!important;word-break:keep-all!important}',
    ].join('\n');
  }

  // Arranque automatico: espera a que carguen los recursos diferidos y pulsa una vez.
  const ARRANQUE = "(function(){var n=0,ready=0,t=setInterval(function(){n++;var b=document.querySelector('.o_survey_form button[value=start]');if(document.querySelector('.js_question-wrapper')||n>120){clearInterval(t);return}var cargado=document.readyState==='complete'&&window.odoo&&window.odoo.loader&&window.odoo.loader.modules.size>500&&!document.querySelector('script[data-src]');ready=cargado?ready+1:0;if(b&&ready===6&&!b.disabled){b.click()}},300)})()";

  const xml = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

  function arquitectura(idAcompanantes) {
    return '<data inherit_id="survey.layout" name="LAB formulario simple"><xpath expr="//div[@id=\'wrap\']" position="after">' +
      '<style>' + xml(estilos(idAcompanantes)) + '</style>' +
      '<script type="text/javascript">' + xml(ARRANQUE) + '</script></xpath></data>';
  }

  function unirSegundoNombre(codigo) {
    if (codigo.includes('p_given2')) return codigo;
    if (!codigo.includes(ANCLA)) throw new Error('No se encontro el punto de insercion en el procesamiento');
    return codigo.replace(ANCLA, UNION_NOMBRES + ANCLA);
  }

  const PROCESO_B = `for ui in records:
    if ui.state != 'done' or ui.survey_id.title != 'Solo faltan 3 datos':
        continue
    v = {}
    for l in ui.user_input_line_ids:
        if not l.skipped:
            v[l.question_id.sequence] = l.suggested_answer_id.value if l.answer_type == 'suggestion' else l.value_char_box
    line = env['x_guests_line'].search([('x_sale_order_id', '=', ui.x_sale_order_id.id), ('x_is_main', '=', True)], limit=1)
    if not line:
        continue
    name = (v.get(2) or '').strip()
    country = env['res.country'].with_context(lang='es_419').search([('name', '=ilike', name)], limit=1)
    consent = v.get(3) == 'Sí, autorizo'
    line.write({'x_destination_text': v.get(1) or False, 'x_destination_country_id': country.id or False,
                'x_consent': consent, 'x_consent_at': datetime.datetime.now() if consent else False,
                'x_user_input_id': ui.id})
`;

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { HOST_PERMITIDO, PLAN_A, estilos, ARRANQUE, arquitectura, unirSegundoNombre, ANCLA, PROCESO_B };
    return;
  }

  async function q(model, method, args, kwargs = {}) {
    const r = await fetch('/web/dataset/call_kw/' + model + '/' + method, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ jsonrpc: '2.0', method: 'call', params: { model, method, args, kwargs } }),
    });
    const j = await r.json();
    if (j.error) throw new Error(j.error.data.message);
    return j.result;
  }
  const uno = (x) => [].concat(x)[0];
  const crear = async (m, v) => uno(await q(m, 'create', [v]));

  async function guardia() {
    if (!HOST_PERMITIDO.test(location.hostname)) throw new Error('Este script solo corre en una copia de pruebas');
    const p = await q('ir.config_parameter', 'search_read', [[['key', '=', 'database.is_neutralized']]], { fields: ['value'] });
    if (!p.length || String(p[0].value).toLowerCase() !== 'true') throw new Error('La base no esta neutralizada');
  }

  // Corta lo que pueda salir de la copia, ademas de la neutralizacion de Odoo.
  async function aislar() {
    await guardia();
    const apagar = async (m, dominio) => {
      const ids = await q(m, 'search', [dominio]);
      if (ids.length) await q(m, 'write', [ids, { active: false }]);
      return ids.length;
    };
    const whatsapp = await apagar('whatsapp.account', []);
    const webhooks = await apagar('base.automation', [['trigger', '=', 'on_webhook']]);
    const envios = await q('ir.cron', 'search_read', [[['active', '=', true]]], { fields: ['name'] });
    return { whatsapp, webhooks, cronsActivos: envios.map((c) => c.id) };
  }

  async function preguntas() {
    const d = await q('ir.model.data', 'search_read', [[['module', '=', MODULO], ['model', '=', 'survey.question'], ['name', '=like', 'q_%']]], { fields: ['res_id', 'name'] });
    return Object.fromEntries(d.map((x) => [x.name.slice(2), x.res_id]));
  }
  const encuestaDe = async (idPregunta) => (await q('survey.question', 'read', [[idPregunta]], { fields: ['survey_id'] }))[0].survey_id[0];

  async function aplicarA() {
    const ids = await preguntas();
    const survey = await encuestaDe(ids.pg_main);
    if (!ids.p_given2) {
      const resto = await q('survey.question', 'search_read', [[['survey_id', '=', survey], ['sequence', '>=', 18]]], { fields: ['sequence'] });
      for (const x of resto) await q('survey.question', 'write', [[x.id], { sequence: x.sequence + 2 }]);
      ids.p_given2 = await crear('survey.question', { survey_id: survey, title: 'Segundo nombre (si tiene)', question_type: 'char_box', sequence: 3, constr_mandatory: false });
      await q('ir.model.data', 'create', [{ module: MODULO, name: 'q_p_given2', model: 'survey.question', res_id: ids.p_given2 }]);
    }
    for (const [clave, sequence, title] of PLAN_A) {
      await q('survey.question', 'write', [[ids[clave]], title ? { sequence, title } : { sequence }], ES);
    }
    const acc = await q('ir.actions.server', 'search_read', [[['state', '=', 'code'], ['code', 'ilike', "v.get('p_companions')"]]], { fields: ['code'] });
    if (acc.length !== 1) throw new Error('Se esperaba una sola accion de procesamiento y hay ' + acc.length);
    await q('ir.actions.server', 'write', [[acc[0].id], { code: unirSegundoNombre(acc[0].code) }]);
    await q('survey.survey', 'write', [[survey], { users_can_go_back: true, title: 'Registro de huéspedes', description: DESCRIPCION_A }], ES);
    const base = await q('ir.ui.view', 'search', [[['key', '=', 'survey.layout']]]);
    const previa = await q('ir.ui.view', 'search', [[['key', '=', 'ath_lab.survey_simple']]]);
    const valores = { arch_db: arquitectura(ids.p_companions) };
    if (previa.length) await q('ir.ui.view', 'write', [previa, valores]);
    else await crear('ir.ui.view', Object.assign({ name: 'LAB formulario simple', type: 'qweb', key: 'ath_lab.survey_simple', inherit_id: base[0], mode: 'extension' }, valores));
    return survey;
  }

  async function encuestaB() {
    const hay = await q('survey.survey', 'search', [[['title', '=', 'Solo faltan 3 datos']]], ES);
    if (hay.length) return hay[0];
    const survey = await crear('survey.survey', { title: 'Solo faltan 3 datos', access_mode: 'token', users_login_required: false, questions_layout: 'one_page', users_can_go_back: true });
    await q('survey.survey', 'write', [[survey], { title: 'Solo faltan 3 datos' }], ES);
    const pregunta = (v) => crear('survey.question', Object.assign({ survey_id: survey, constr_mandatory: true }, v));
    await pregunta({ sequence: 1, question_type: 'char_box', title: '¿A qué ciudad va después?', description: '<p>Sus datos principales ya están registrados. Solo faltan estos 3.</p>' });
    await pregunta({ sequence: 2, question_type: 'char_box', title: '¿A qué país va después?' });
    await pregunta({ sequence: 3, question_type: 'simple_choice', title: '¿Autoriza el tratamiento de sus datos según el aviso de Atheron Suite?', suggested_answer_ids: [[0, 0, { value: 'Sí, autorizo', sequence: 1 }], [0, 0, { value: 'No autorizo', sequence: 2 }]] });
    const model = uno(await q('ir.model', 'search', [[['model', '=', 'survey.user_input']]]));
    const regla = await crear('base.automation', { name: 'LAB completar ficha', model_id: model, trigger: 'on_create_or_write', filter_domain: "[('state', '=', 'done'), ('survey_id', '=', " + survey + ')]' });
    await crear('ir.actions.server', { name: 'LAB completar ficha', model_id: model, state: 'code', code: PROCESO_B, base_automation_id: regla, usage: 'base_automation' });
    return survey;
  }

  async function aplicar() {
    await guardia();
    const a = await aplicarA();
    const b = await encuestaB();
    return { a, b, aislamiento: await aislar() };
  }

  const fecha = (dias) => new Date(Date.now() + dias * 864e5).toLocaleDateString('en-CA', { timeZone: 'America/Bogota' });

  async function pedido(nombre) {
    const partner = await crear('res.partner', { name: nombre + ' (ficticio)' });
    const llegada = fecha(1), salida = fecha(2);
    return crear('sale.order', { partner_id: partner, x_checkin: llegada, x_checkout: salida, rental_start_date: llegada + ' 20:00:00', rental_return_date: salida + ' 16:00:00', client_order_ref: 'LAB-FICTICIO' });
  }

  async function invitacionA(nombre) {
    await guardia();
    const orden = await pedido(nombre);
    const enlace = await q('ir.actions.server', 'search', [[['name', '=', '[SIRE/TRA] Generar enlace de registro'], ['model_name', '=', 'sale.order']]]);
    if (enlace.length !== 1) throw new Error('Se esperaba una sola accion que genera el enlace y hay ' + enlace.length);
    await q('ir.actions.server', 'run', [enlace], { context: { active_model: 'sale.order', active_ids: [orden], active_id: orden } });
    const u = (await q('survey.user_input', 'search_read', [[['x_sale_order_id', '=', orden]]], { fields: ['x_ath_url'] }))[0];
    return { orden, ui: u.id, url: u.x_ath_url };
  }

  // Datos cargados A MANO (no hay importacion automatica desde Smoobu).
  async function invitacionB(nombre) {
    await guardia();
    const survey = await encuestaB();
    const orden = await pedido(nombre);
    const tipo = uno(await q('l10n_latam.identification.type', 'search', [[['l10n_co_document_code', '=', 'passport']]]));
    const pais = uno(await q('res.country', 'search', [[['code', '=', 'FR']]]));
    const ficha = await crear('x_guests_line', { x_name: 'Prueba Beta Ficticio', x_sale_order_id: orden, x_is_main: true, x_data_state: 'recibido', x_data_source: 'recepcion', x_doc_type_id: tipo, x_identity_number: 'TEST000002', x_given_names: 'Prueba Beta', x_surname_1: 'Ficticio', x_nationality: pais, x_birth_date: '1990-01-01', x_residence_country_id: pais, x_residence_text: 'Ciudad de prueba', x_origin_country_id: pais, x_origin_text: 'Ciudad de prueba', x_travel_reason: 'Vacaciones, recreación u ocio' });
    const ui = await crear('survey.user_input', { survey_id: survey, x_sale_order_id: orden });
    const u = (await q('survey.user_input', 'read', [[ui]], { fields: ['access_token'] }))[0];
    const s = (await q('survey.survey', 'read', [[survey]], { fields: ['access_token'] }))[0];
    return { orden, ui, ficha, url: location.origin + '/survey/' + s.access_token + '/' + u.access_token };
  }

  async function crearEscenarios() {
    return { A: await invitacionA('PRUEBA LAB A'), B: await invitacionB('PRUEBA LAB B') };
  }

  // Peticiones SIN sesion, como las de un huesped.
  async function publico(ruta, params) {
    const r = await fetch(ruta, { method: 'POST', credentials: 'omit', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', method: 'call', params }) });
    const j = await r.json();
    return j.error ? { err: j.error.data.message } : j.result;
  }

  async function reintento(inv, preguntasEncuesta, completa, mala) {
    const [s, a] = new URL(inv.url).pathname.split('/').slice(2);
    await publico('/survey/begin/' + s + '/' + a, {});
    const rechazo = await publico('/survey/submit/' + s + '/' + a, Object.assign({}, completa, mala));
    const luego = await publico('/survey/submit/' + s + '/' + a, completa);
    const estado = (await q('survey.user_input', 'read', [[inv.ui]], { fields: ['state'] }))[0].state;
    const fichas = await q('x_guests_line', 'search_count', [[['x_sale_order_id', '=', inv.orden]]]);
    return { rechazado: !!(rechazo[1] && rechazo[1].error === 'validation'), aceptadoDespues: !luego.err && !(luego[1] && luego[1].error), estado, fichas };
  }

  async function probarReintento() {
    await guardia();
    const ids = await preguntas();
    const opcion = async (idPregunta) => (await q('survey.question', 'read', [[idPregunta]], { fields: ['suggested_answer_ids'] }))[0].suggested_answer_ids[0];

    const pagina = String(ids.pg_main);
    const completaA = { page_id: pagina };
    const textos = { p_given: 'Prueba', p_surname1: 'Ficticio', p_doc_num: 'TEST900100', p_nationality: 'Colombia', p_birth: '1990-01-01', p_res_city: 'Bogotá', p_res_country: 'Colombia', p_origin_city: 'Bogotá', p_origin_country: 'Colombia', p_dest_country: 'Colombia' };
    for (const [k, v] of Object.entries(textos)) completaA[ids[k]] = v;
    for (const k of ['p_doc_type', 'p_reason', 'p_companions', 'p_consent']) completaA[ids[k]] = String(await opcion(ids[k]));
    const A = await reintento(await invitacionA('PRUEBA REINTENTO A'), ids, completaA, { [ids.p_consent]: '0' });

    const survey = await encuestaB();
    const pb = await q('survey.question', 'search_read', [[['survey_id', '=', survey]]], { fields: ['sequence', 'suggested_answer_ids'], order: 'sequence' });
    const completaB = { page_id: '0', question_id: '0', [pb[0].id]: 'Ciudad de prueba', [pb[1].id]: 'Francia', [pb[2].id]: String(pb[2].suggested_answer_ids[0]) };
    const B = await reintento(await invitacionB('PRUEBA REINTENTO B'), pb, completaB, { [pb[2].id]: '0' });
    return { A, B };
  }

  root.lab = { guardia, aislar, aplicar, crearEscenarios, invitacionA, invitacionB, probarReintento };
})(typeof window !== 'undefined' ? window : globalThis);
