/*
 * Formulario UNICO por reserva (titular y acompanantes). Solo copia neutralizada.
 * Requiere haber pegado antes aplicar-lab.cjs y ejecutado lab.aplicar().
 *   await unico.aplicar()   await unico.probar()
 * No toca la encuesta anterior: revertir = volver a apuntar survey_registro a ella.
 */
(function (root) {
  'use strict';
  const MODULO = '__ath_unico__';
  const MAX = 21;
  const DOCS = ['Cédula de ciudadanía (Colombia)', 'Tarjeta de identidad (Colombia)', 'Registro civil (Colombia)', 'Cédula de extranjería (Colombia)', 'Pasaporte', 'PEP', 'PPT'];
  const MOTIVOS = ['Vacaciones, recreación u ocio', 'Visita a familiares o amigos', 'Negocios o motivos profesionales', 'Salud', 'Educación', 'Religión', 'Trabajo', 'Otro'];
  const HORAS = ['Antes de las 3 p. m.', 'Entre 3 y 6 p. m.', 'Entre 6 y 9 p. m.', 'Después de las 9 p. m.', 'Todavía no sé'];
  const CONSENT = 'Autorizo el tratamiento de mis datos y los de mis acompañantes para el registro obligatorio de huéspedes (Migración Colombia y Tarjeta de Registro de Alojamiento del MinCIT).';
  const AVISO = '<p>Un solo registro por reserva, para usted y sus acompañantes. Los datos se usan para los reportes legales a Migración Colombia (extranjeros) y MinCIT. Tenga a mano los documentos.</p>';

  // Especificacion pura: {key, title, type, answers?, mandatory, when?: [[clave, respuesta]]} (when = cualquiera).
  function especificacion() {
    const q = [];
    const add = (key, title, type, extra = {}) => q.push(Object.assign({ key, title, type, mandatory: true }, extra));
    const persona = (p, pre, when) => {
      const w = when ? { when } : {};
      add(p + 'given', pre + 'Primer nombre', 'char_box', w);
      add(p + 'given2', pre + 'Segundo nombre (si tiene)', 'char_box', Object.assign({ mandatory: false }, w));
      add(p + 'surname1', pre + 'Primer apellido', 'char_box', w);
      add(p + 'surname2', pre + 'Segundo apellido (si tiene)', 'char_box', Object.assign({ mandatory: false }, w));
      add(p + 'doc_type', pre + 'Tipo de documento', 'simple_choice', Object.assign({ answers: DOCS }, w));
      add(p + 'doc_num', pre + 'Número de documento', 'char_box', w);
      add(p + 'birth', pre + 'Fecha de nacimiento (día/mes/año)', 'date', w);
      add(p + 'is_co', pre + '¿Tiene nacionalidad colombiana?', 'simple_choice', Object.assign({ answers: ['Sí', 'No'] }, w));
      add(p + 'nationality', pre + '¿Cuál es su nacionalidad? (país)', 'char_box', { when: [[p + 'is_co', 'No']] });
    };
    persona('p_', '');
    add('p_res_city', '¿En qué ciudad vive?', 'char_box');
    add('p_companions', '¿Cuántas personas vienen con usted?', 'simple_choice', { answers: Array.from({ length: MAX + 1 }, (_, i) => String(i)) });
    for (let k = 1; k <= MAX; k += 1) {
      const when = [];
      for (let n = k; n <= MAX; n += 1) when.push(['p_companions', String(n)]);
      persona('c' + k + '_', 'Acompañante ' + k + ': ', when);
    }
    const extranjero = ['p_'].concat(Array.from({ length: MAX }, (_, i) => 'c' + (i + 1) + '_')).map((p) => [p + 'is_co', 'No']);
    add('p_origin_city', '¿De qué ciudad viene?', 'char_box');
    add('p_origin_country', '¿De qué país viene?', 'char_box', { when: extranjero });
    add('p_dest_known', '¿Ya sabe a qué país irá después?', 'simple_choice', { answers: ['Sí', 'Todavía no'], when: extranjero });
    add('p_dest_country', '¿A qué país irá después?', 'char_box', { when: [['p_dest_known', 'Sí']] });
    add('p_reason', 'Motivo del viaje', 'simple_choice', { answers: MOTIVOS });
    add('p_eta', '¿A qué hora piensa llegar? (aproximada)', 'simple_choice', { answers: HORAS, mandatory: false });
    add('p_consent', CONSENT, 'simple_choice', { answers: ['Sí, autorizo'] });
    return q;
  }

  const ANCLA_N = "    n = int(v.get('p_companions') or 0)";
  const ANCLA_NOTAS = '    stay_notes = [x for x in (res_note, org_note) if x]\n';
  const ANCLA_APPLY = '    lines = []\n';
  const DOMINIO = "('module', '=', '__ath_sire_tra__'), ('model', '=', 'survey.question')";

  function parchearProceso(codigo) {
    if (codigo.includes('__ath_unico__')) return codigo;
    for (const a of [ANCLA_N, ANCLA_NOTAS, ANCLA_APPLY, DOMINIO]) if (!codigo.includes(a)) throw new Error('Falta ancla en el procesamiento: ' + a.trim());
    return codigo
      .replace(DOMINIO, "('module', 'in', ['__ath_sire_tra__', '__ath_unico__']), ('model', '=', 'survey.question')")
      .replace(ANCLA_N, "    for pre in ['p_'] + ['c%s_' % i for i in range(1, 22)]:\n        if v.get(pre + 'is_co') == 'Sí':\n            v[pre + 'nationality'] = 'Colombia'\n        if pre != 'p_' and v.get(pre + 'given2'):\n            v[pre + 'given'] = clean('%s %s' % (v.get(pre + 'given') or '', v[pre + 'given2']))\n" + ANCLA_N)
      .replace(ANCLA_NOTAS, ANCLA_NOTAS + "    if v.get('p_dest_known') == 'Todavía no':\n        stay_notes.append('país de destino pendiente: confirmarlo en Recepción')\n")
      .replace(ANCLA_APPLY, "    if answers.get('p_eta'):\n        order.write({'x_eta_declared': answers['p_eta']})\n" + ANCLA_APPLY);
  }

  // No preparar enlace si la reserva ya tiene completas tantas fichas como personas registradas.
  const ANCLA_HECHO = '    if done:\n        return\n';
  const YA_COMPLETO = "    ya = order.x_guest_line_ids\n    if ya and ya.filtered(lambda g: g.x_is_main) and len(ya) >= ((order.x_num_adults + order.x_num_children) or 99) and all(g.x_doc_type_id and g.x_identity_number and g.x_birth_date and g.x_nationality and g.x_travel_reason and g.x_consent for g in ya):\n        return\n";
  function parchearInvitacion(codigo) {
    if (codigo.includes('ya = order.x_guest_line_ids')) return codigo;
    if (!codigo.includes(ANCLA_HECHO)) throw new Error('Falta ancla en la preparacion del enlace');
    return codigo.replace(ANCLA_HECHO, ANCLA_HECHO + YA_COMPLETO);
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { especificacion, parchearProceso, parchearInvitacion, ANCLA_N, ANCLA_NOTAS, ANCLA_APPLY, ANCLA_HECHO, DOMINIO };
    return;
  }

  async function q(model, method, args, kwargs = {}) {
    const r = await fetch('/web/dataset/call_kw/' + model + '/' + method, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', method: 'call', params: { model, method, args, kwargs } }) });
    const j = await r.json();
    if (j.error) throw new Error(j.error.data.message);
    return j.result;
  }
  const xid = async (module, name) => (await q('ir.model.data', 'search_read', [[['module', '=', module], ['name', '=', name]]], { fields: ['res_id'] }))[0];
  const ES = { context: { lang: 'es_419' } };

  async function crearEncuesta() {
    const hay = await xid(MODULO, 'survey_unico');
    if (hay) return hay.res_id;
    const vals = { title: 'Registro de huéspedes', access_mode: 'token', users_login_required: false, questions_layout: 'one_page', users_can_go_back: true, is_attempts_limited: true, attempts_limit: 1, description: AVISO, description_done: '<p>Gracias. Su registro quedó completo.</p>' };
    const survey = [].concat(await q('survey.survey', 'create', [vals], ES))[0];
    await q('survey.survey', 'write', [[survey], { title: vals.title, description: AVISO, description_done: vals.description_done }], ES);
    const spec = especificacion();
    const ids = {};
    const respuestas = {};
    for (let i = 0; i < spec.length; i += 1) {
      const s = spec[i];
      const v = { survey_id: survey, sequence: i + 1, title: s.title, question_type: s.type, constr_mandatory: s.mandatory };
      if (s.answers) v.suggested_answer_ids = s.answers.map((value, j) => [0, 0, { value, sequence: j + 1 }]);
      if (s.when) v.triggering_answer_ids = [[6, 0, s.when.map(([k, a]) => respuestas[k][a])]];
      ids[s.key] = [].concat(await q('survey.question', 'create', [v], ES))[0];
      if (s.answers) {
        const a = await q('survey.question.answer', 'search_read', [[['question_id', '=', ids[s.key]]]], Object.assign({ fields: ['value'] }, ES));
        respuestas[s.key] = Object.fromEntries(a.map((x) => [x.value, x.id]));
      }
      await q('ir.model.data', 'create', [{ module: MODULO, name: 'q_' + s.key, model: 'survey.question', res_id: ids[s.key] }]);
    }
    await q('ir.model.data', 'create', [{ module: MODULO, name: 'survey_unico', model: 'survey.survey', res_id: survey }]);
    return survey;
  }

  async function campoLlegadaPrevista() {
    if (await q('ir.model.fields', 'search_count', [[['model', '=', 'sale.order'], ['name', '=', 'x_eta_declared']]])) return;
    const model = [].concat(await q('ir.model', 'search', [[['model', '=', 'sale.order']]]))[0];
    await q('ir.model.fields', 'create', [{ model_id: model, name: 'x_eta_declared', ttype: 'char', field_description: 'Llegada prevista (declarada por el huésped)', state: 'manual' }]);
  }

  async function aplicar() {
    await root.lab.guardia();
    await campoLlegadaPrevista();
    const survey = await crearEncuesta();
    const proc = (await xid('__ath_sire_tra__', 'sa_map')).res_id;
    const code = (await q('ir.actions.server', 'read', [[proc], ['code']]))[0].code;
    await q('ir.actions.server', 'write', [[proc], { code: parchearProceso(code) }]);
    const auto = (await xid('__ath_sire_tra__', 'sa_invite_auto')).res_id;
    const prep = (await q('ir.actions.server', 'read', [[auto], ['code']]))[0].code;
    await q('ir.actions.server', 'write', [[auto], { code: parchearInvitacion(prep) }]);
    const registro = await xid('__ath_sire_tra__', 'survey_registro');
    const anterior = registro.res_id;
    if (anterior !== survey) await q('ir.model.data', 'write', [[registro.id], { res_id: survey }]);
    const comp = (await xid(MODULO, 'q_p_companions')).res_id;
    const vista = await q('ir.ui.view', 'search', [[['key', '=', 'ath_lab.survey_simple']]]);
    const arch = (await q('ir.ui.view', 'read', [vista, ['arch_db']]))[0].arch_db;
    await q('ir.ui.view', 'write', [vista, { arch_db: arch.replace(/\[id="\d+"\]/g, '[id="' + comp + '"]') }]);
    return { survey, anterior, aislamiento: await root.lab.aislar() };
  }

  root.unico = { especificacion, aplicar };
})(typeof window !== 'undefined' ? window : globalThis);
