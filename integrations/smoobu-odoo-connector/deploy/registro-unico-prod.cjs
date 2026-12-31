/*
 * Registro unico en PRODUCCION (atheron1). Instala sin asignar; la encuesta vigente sigue siendo la de siempre.
 * En la consola: cargar aplicar-lab.cjs y formulario-unico.cjs como modulos (solo funciones puras) y luego
 *   const p = registroProd(labPuro, unicoPuro); await p.plan(); await p.instalar(); await p.probar(); await p.revertir();
 */
(function (root) {
  'use strict';
  const HOST = 'atheron1.odoo.com';
  const MODULO = '__ath_unico__';
  const BASE = { sa_map: { largo: 13529, sha: '316a376e3d001fca' }, survey_registro: 2 };
  const VERSION = "'registro-unico v1 (2026-12-28) / aviso de tratamiento de datos v1'";
  const ANCLA_VERSION = "'x_ath_form_version': FORM_VERSION";
  const CLAVE_VISTA = 'ath.registro_unico';
  const REF_PRUEBA = 'PRUEBA-REGISTRO-UNICO (no cobrar, no reportar)';

  function codigoObjetivo(actual, lab, unico) {
    const c = unico.parchearProceso(lab.unirSegundoNombre(actual));
    if (!c.includes(ANCLA_VERSION)) throw new Error('Falta ancla de version');
    return c.replace(ANCLA_VERSION, "'x_ath_form_version': (" + VERSION + " if 'p_is_co' in answers else FORM_VERSION)");
  }

  // Todo queda limitado a la encuesta nueva: las demas paginas publicas no cambian.
  function vista(idEncuesta, idAcompanantes, lab) {
    const xml = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    return '<data inherit_id="survey.layout" name="Registro unico"><xpath expr="//div[@id=\'wrap\']" position="after">' +
      '<t t-if="survey and survey.id == ' + Number(idEncuesta) + '"><style>' + xml(lab.estilos(idAcompanantes)) + '</style>' +
      '<script type="text/javascript">' + xml(lab.ARRANQUE) + '</script></t></xpath></data>';
  }

  if (typeof module !== 'undefined' && module.exports) module.exports = { codigoObjetivo, vista, BASE, HOST };
  if (typeof window === 'undefined') return;

  root.registroProd = function (lab, unico) {
    async function q(model, method, args, kwargs = {}) {
      const r = await fetch('/web/dataset/call_kw/' + model + '/' + method, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', method: 'call', params: { model, method, args, kwargs } }) });
      const j = await r.json();
      if (j.error) throw new Error(j.error.data.message);
      return j.result;
    }
    const uno = (x) => [].concat(x)[0];
    const crear = async (m, v, kw) => uno(await q(m, 'create', [v], kw));
    const ES = { context: { lang: 'es_419' } };
    const xid = async (module, name) => (await q('ir.model.data', 'search_read', [[['module', '=', module], ['name', '=', name]]], { fields: ['res_id'] }))[0];
    const sha = async (s) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)))].map((b) => b.toString(16).padStart(2, '0')).join('').slice(0, 16);
    const marcar = (name, model, res_id) => q('ir.model.data', 'create', [{ module: MODULO, name, model, res_id }]);

    async function plan() {
      if (location.hostname !== HOST) throw new Error('Este script es solo para ' + HOST);
      const proc = (await xid('__ath_sire_tra__', 'sa_map')).res_id;
      const code = (await q('ir.actions.server', 'read', [[proc], ['code']]))[0].code;
      const instalado = code.includes('__ath_unico__');
      if (!instalado && (code.length !== BASE.sa_map.largo || (await sha(code)) !== BASE.sa_map.sha)) throw new Error('CONFLICTO: el procesamiento cambio desde el respaldo');
      const registro = (await xid('__ath_sire_tra__', 'survey_registro')).res_id;
      if (registro !== BASE.survey_registro) throw new Error('CONFLICTO: survey_registro apunta a ' + registro);
      return { proc, code, instalado, encuesta: (await xid(MODULO, 'survey_unico'))?.res_id || null };
    }

    async function crearEncuesta() {
      let id = (await xid(MODULO, 'survey_unico'))?.res_id;
      if (id) return id;
      if (await q('ir.model.data', 'search_count', [[['module', '=', MODULO]]])) throw new Error('Instalacion a medias: revisar antes de repetir');
      const titulo = 'Registro de huéspedes';
      const aviso = '<p>Un solo registro por reserva, para usted y sus acompañantes. Los datos se usan para los reportes legales a Migración Colombia (extranjeros) y MinCIT. Tenga a mano los documentos.</p>';
      const fin = '<p>Gracias. Su registro quedó completo.</p>';
      id = await crear('survey.survey', { title: titulo, access_mode: 'token', users_login_required: false, questions_layout: 'one_page', users_can_go_back: true, is_attempts_limited: true, attempts_limit: 1, description: aviso, description_done: fin }, ES);
      await q('survey.survey', 'write', [[id], { title: titulo, description: aviso, description_done: fin }], ES);
      await marcar('survey_unico', 'survey.survey', id);
      const spec = unico.especificacion();
      const ids = {}; const resp = {};
      for (let i = 0; i < spec.length; i += 1) {
        const s = spec[i];
        const v = { survey_id: id, sequence: i + 1, title: s.title, question_type: s.type, constr_mandatory: s.mandatory };
        if (s.answers) v.suggested_answer_ids = s.answers.map((value, j) => [0, 0, { value, sequence: j + 1 }]);
        if (s.when) v.triggering_answer_ids = [[6, 0, s.when.map(([k, a]) => resp[k][a])]];
        ids[s.key] = await crear('survey.question', v, ES);
        if (s.answers) resp[s.key] = Object.fromEntries((await q('survey.question.answer', 'search_read', [[['question_id', '=', ids[s.key]]]], Object.assign({ fields: ['value'] }, ES))).map((x) => [x.value, x.id]));
        await marcar('q_' + s.key, 'survey.question', ids[s.key]);
      }
      return id;
    }

    async function instalar() {
      const p = await plan();
      const nuevo = p.instalado ? p.code : codigoObjetivo(p.code, lab, unico);
      if (!await q('ir.model.fields', 'search_count', [[['model', '=', 'sale.order'], ['name', '=', 'x_eta_declared']]])) {
        const model = uno(await q('ir.model', 'search', [[['model', '=', 'sale.order']]]));
        await crear('ir.model.fields', { model_id: model, name: 'x_eta_declared', ttype: 'char', field_description: 'Llegada prevista (declarada por el huésped)', state: 'manual' });
      }
      const encuesta = await crearEncuesta();
      const comp = (await xid(MODULO, 'q_p_companions')).res_id;
      if (!await q('ir.ui.view', 'search_count', [[['key', '=', CLAVE_VISTA]]])) {
        const base = uno(await q('ir.ui.view', 'search', [[['key', '=', 'survey.layout']]]));
        await crear('ir.ui.view', { name: 'Registro unico: texto visible y arranque', type: 'qweb', key: CLAVE_VISTA, inherit_id: base, mode: 'extension', arch_db: vista(encuesta, comp, lab) });
      }
      if (!p.instalado) await q('ir.actions.server', 'write', [[p.proc], { code: nuevo }]);
      return { encuesta, procesamiento: await sha(nuevo) };
    }

    // Enlace de la encuesta nueva para UNA reserva. Devuelve la URL sin enviarla a nadie.
    async function invitar(orden) {
      const encuesta = (await xid(MODULO, 'survey_unico')).res_id;
      const previas = await q('survey.user_input', 'search_read', [[['x_sale_order_id', '=', orden], ['x_ath_state', 'in', ['invitado', 'procesado']]]], { fields: ['survey_id', 'x_ath_state', 'x_ath_url'] });
      const mia = previas.find((u) => u.survey_id[0] === encuesta);
      if (mia) return { ui: mia.id, url: mia.x_ath_url };
      if (previas.some((u) => u.x_ath_state === 'procesado')) throw new Error('La reserva ya tiene un registro completo');
      const fin = new Date(Date.now() + 3 * 864e5).toISOString().slice(0, 10) + ' 04:59:00';
      const ui = await crear('survey.user_input', { survey_id: encuesta, x_sale_order_id: orden, deadline: fin, x_ath_state: 'invitado' });
      const a = (await q('survey.user_input', 'read', [[ui], ['access_token']]))[0].access_token;
      const s = (await q('survey.survey', 'read', [[encuesta], ['access_token']]))[0].access_token;
      const url = location.origin + '/survey/' + s + '/' + a;
      await q('survey.user_input', 'write', [[ui], { x_ath_url: url }]);
      return { ui, url, anteriores: previas.map((u) => u.id) };
    }

    // Reserva de prueba identificada: borrador, sin fechas, lineas, referencia PMS ni datos de contacto.
    async function reservaPrueba() {
      const ya = await q('sale.order', 'search', [[['client_order_ref', '=', REF_PRUEBA], ['state', '=', 'draft']]]);
      if (ya.length) return ya[0];
      const partner = await crear('res.partner', { name: 'PRUEBA REGISTRO (ficticio)' });
      return crear('sale.order', { partner_id: partner, client_order_ref: REF_PRUEBA });
    }

    async function revertir() {
      const p = await plan();
      const vistas = await q('ir.ui.view', 'search', [[['key', '=', CLAVE_VISTA]]]);
      if (vistas.length) await q('ir.ui.view', 'write', [vistas, { active: false }]);
      if (p.encuesta) {
        const inv = await q('survey.user_input', 'search', [[['survey_id', '=', p.encuesta], ['x_ath_state', '=', 'invitado']]]);
        if (inv.length) await q('survey.user_input', 'write', [inv, { x_ath_state: 'revocado', deadline: '2000-01-01 00:00:00' }]);
        await q('survey.survey', 'write', [[p.encuesta], { active: false }]);
      }
      return 'revertido: vista y encuesta nueva desactivadas; el procesamiento parcheado no afecta a la encuesta anterior';
    }

    return { plan, instalar, invitar, reservaPrueba, revertir };
  };
})(typeof window !== 'undefined' ? window : globalThis);
