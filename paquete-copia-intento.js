(() => {
'use strict';
const SIRE_CATALOG = Object.freeze({"_fuente":"Portal SIRE de Migración Colombia, sesión de ATHERON SAS (código 119520), leído el 06/12/2026: paquete de guía 'CargarInformacionHoteles' (Pasos para reportar la información mediante archivo; Código Ciudades Colombia) y listas del formulario 'Alojamiento y Hospedaje' (tipo de documento, nacionalidad, procedencia y destino). Solo lectura; no se cargó nada.","_formato":"TXT delimitado por TAB, 13 columnas: código del hotel, código de ciudad, tipo de documento, número de identificación, código de nacionalidad, primer apellido, segundo apellido, nombres, tipo de movimiento (E o S), fecha del movimiento (día/mes/año), lugar de procedencia, lugar de destino, fecha de nacimiento. Sin encabezado.","_nota_codificacion":"La guía indica guardar desde Excel como texto delimitado por tabulaciones (ANSI en Windows). Se usa latin-1; se confirma con la primera carga real.","company":"119520","city":"25899","moveIn":"E","moveOut":"S","dateFormat":"%d/%m/%Y","encoding":"latin-1","docTypes":{"passport":"3","foreign_resident_card":"5","foreign_id_card":"10","PPT":"52","PEP":"55"},"_docTypesNota":"Guía: pasaporte 3, cédula de extranjería 5, carné diplomático 46, documento extranjero 10 (Mercosur y CAN), PPT 52. PEP 55 aparece en el formulario web oficial. Claves = l10n_co_document_code de Odoo. Carné diplomático (46) no tiene tipo en Odoo.","countries":{"AD":"37","AE":"244","AF":"13","AG":"43","AI":"895","AL":"17","AM":"65","AO":"40","AQ":"143","AR":"63","AS":"698","AT":"72","AU":"69","AW":"67","AX":"384","AZ":"75","BA":"99","BB":"83","BD":"81","BE":"87","BF":"113","BG":"111","BH":"80","BI":"115","BJ":"89","BL":"652","BM":"90","BN":"108","BO":"97","BQ":"535","BR":"105","BS":"77","BT":"117","BV":"173","BW":"101","BY":"85","BZ":"88","CA":"149","CC":"178","CD":"177","CF":"998","CG":"170","CH":"767","CI":"193","CK":"388","CL":"211","CM":"145","CN":"215","CO":"169","CR":"196","CU":"199","CV":"127","CW":"201","CX":"387","CY":"221","CZ":"207","DE":"23","DJ":"920","DK":"232","DM":"235","DO":"647","DZ":"59","EC":"239","EE":"251","EG":"240","EH":"680","ER":"246","ES":"245","ET":"253","FI":"271","FJ":"255","FK":"191","FM":"503","FO":"390","FR":"275","GA":"281","GB":"628","GD":"297","GE":"287","GF":"340","GG":"146","GH":"289","GI":"293","GL":"315","GM":"285","GN":"329","GP":"338","GQ":"331","GR":"301","GS":"904","GT":"317","GU":"339","GW":"334","GY":"325","HK":"347","HM":"186","HN":"345","HR":"198","HT":"341","HU":"355","ID":"365","IE":"375","IL":"383","IM":"380","IN":"361","IO":"779","IQ":"369","IR":"372","IS":"379","IT":"386","JE":"160","JM":"391","JO":"403","JP":"399","KE":"410","KG":"412","KH":"141","KI":"411","KM":"171","KN":"695","KP":"651","KR":"190","KW":"413","KY":"137","KZ":"406","LA":"420","LB":"431","LC":"715","LI":"441","LK":"750","LR":"434","LS":"426","LT":"429","LU":"442","LV":"428","LY":"438","MA":"474","MC":"496","MD":"495","ME":"499","MF":"663","MG":"450","MH":"475","MK":"448","ML":"464","MM":"507","MN":"497","MO":"447","MP":"392","MQ":"490","MR":"488","MS":"501","MT":"467","MU":"485","MV":"461","MW":"458","MX":"493","MY":"455","MZ":"505","NA":"512","NC":"539","NE":"528","NF":"163","NG":"525","NI":"521","NL":"573","NO":"538","NP":"517","NR":"508","NU":"531","NZ":"540","OM":"542","PA":"580","PE":"589","PF":"609","PG":"582","PH":"267","PK":"576","PL":"603","PM":"682","PN":"381","PR":"611","PS":"600","PT":"607","PW":"578","PY":"586","QA":"618","RE":"650","RO":"670","RS":"729","RU":"673","RW":"675","SA":"55","SB":"395","SC":"731","SD":"759","SE":"764","SG":"741","SH":"708","SI":"248","SJ":"730","SK":"247","SL":"735","SM":"701","SN":"728","SO":"748","SR":"770","SS":"903","ST":"720","SV":"242","SX":"534","SY":"744","SZ":"773","TC":"900","TD":"151","TF":"781","TG":"800","TH":"776","TJ":"775","TK":"812","TL":"783","TM":"829","TN":"820","TO":"810","TR":"827","TT":"815","TV":"828","TW":"218","TZ":"780","UA":"830","UG":"833","UM":"200","US":"249","UY":"845","UZ":"847","VA":"717","VC":"705","VE":"850","VG":"866","VI":"867","VN":"855","VU":"849","WF":"394","WS":"699","XK":"414","YE":"880","YT":"494","ZA":"756","ZM":"890","ZW":"892"},"_countriesNota":"Clave = código ISO de Odoo; valor = código SIRE. 250 de 251 países de Odoo; 'XI' (Irlanda del Norte) no tiene código propio en SIRE. Códigos SIRE sin país en Odoo: 44 Antillas Neerlandesas, 997 Apátrida, 981 Naciones Unidas, 996 No especificado (solo procedencia/destino), 778 Territorio británico en la Antártida. Colombia (169) solo aplica a procedencia y destino."});
/** Solo codigos: los cuerpos upstream pueden traer datos de huespedes o credenciales. */
class ConnectorError extends Error {
  constructor(code, { status = null, retryable = false } = {}) {
    super(code);
    this.name = 'ConnectorError';
    this.code = code;
    this.status = status;
    this.retryable = retryable;
  }
}

function httpError(prefix, status) {
  const retryable = status === 429 || (status >= 500 && status <= 599);
  const code = status === 401 || status === 403 ? `${prefix}_AUTH_REJECTED`
    : status === 404 ? `${prefix}_NOT_FOUND`
    : retryable ? `${prefix}_UPSTREAM_UNAVAILABLE`
    : `${prefix}_HTTP_ERROR`;
  return new ConnectorError(code, { status, retryable });
}

/**
 * Mensaje upstream de un 401/403 de autenticacion, saneado: sin caracteres de control,
 * con las credenciales redactadas y truncado. Solo se usa en errores de autenticacion
 * (no llevan datos de huespedes) para distinguir firma, marca de tiempo o cabecera.
 */
function sanitizeDetail(text, secrets = [], max = 160) {
  let out = String(text ?? '');
  for (const secret of secrets) if (typeof secret === 'string' && secret.length > 3) out = out.split(secret).join('[redacted]');
  return out.replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/https?:\/\/\S+/g, '[url]').replace(/\s+/g, ' ').trim().slice(0, max);
}


/** Produccion conocida: nunca es destino de pruebas, ni por URL, ni por nombre, ni por credencial. */
const PROD_DB = 'atheron1';
const PROD_HOST = 'atheron1.odoo.com';
/** Solo copias de pruebas creadas con este patron. La base staging antigua NO se acepta sin verificacion. */
const TEST_DB_RE = /^atheron1-pruebas-\d{8}$/;
const PRODUCTION_APPROVAL = 'si-aprobado-por-marlon';

function parseHttps(raw, code) {
  let url;
  try { url = new URL(raw); } catch { throw new ConnectorError(`${code}_INVALID`); }
  if (url.protocol !== 'https:') throw new ConnectorError(`${code}_NOT_HTTPS`);
  if (url.username || url.password || url.port || (url.pathname && url.pathname !== '/') || url.search || url.hash) throw new ConnectorError(`${code}_NOT_BARE_ORIGIN`);
  return url.hostname.toLowerCase();
}

/** Destino de pruebas (Node, JSON-2). Falla cerrado. No hace red. */
function assertTestTarget(env = process.env) {
  const { ODOO_TEST_BASE_URL: base, ODOO_TEST_DATABASE: db, ODOO_TEST_API_KEY: key } = env;
  if (!base || !db || !key) throw new ConnectorError('TARGET_INCOMPLETE');
  const host = parseHttps(base, 'TARGET_URL');
  let prodHost = null;
  if (env.ODOO_BASE_URL) { try { prodHost = new URL(env.ODOO_BASE_URL).hostname.toLowerCase(); } catch { prodHost = null; } }
  if (host === PROD_HOST || host.endsWith(`.${PROD_HOST}`) || db === PROD_DB || db === env.ODOO_DATABASE || host === prodHost) throw new ConnectorError('TARGET_IS_PRODUCTION');
  if (!TEST_DB_RE.test(db)) throw new ConnectorError('TARGET_DATABASE_NOT_ALLOWED');
  if (host !== `${db}.odoo.com`) throw new ConnectorError('TARGET_HOST_DATABASE_MISMATCH');
  if (key === env.ODOO_API_KEY) throw new ConnectorError('TARGET_USES_PRODUCTION_CREDENTIAL');
  return { baseUrl: `https://${host}`, database: db, apiKey: key, kind: 'test' };
}

/** Produccion: solo con aprobacion explicita escrita y para --apply. No se usa en esta mision. */
function assertProductionTarget(env = process.env) {
  if (env.ATH_DEPLOY_PRODUCTION !== PRODUCTION_APPROVAL) throw new ConnectorError('PRODUCTION_NOT_APPROVED');
  const host = parseHttps(env.ODOO_BASE_URL || '', 'PROD_URL');
  if (host !== PROD_HOST || env.ODOO_DATABASE !== PROD_DB || !env.ODOO_API_KEY) throw new ConnectorError('PRODUCTION_TARGET_INVALID');
  return { baseUrl: `https://${host}`, database: PROD_DB, apiKey: env.ODOO_API_KEY, kind: 'production' };
}

/**
 * Produccion en el navegador (sesion de administrador de atheron1). Procedimiento PROPIO, separado del de la copia:
 * solo en el host exacto de produccion y con la frase de aprobacion escrita. La copia sigue con assertBrowserTarget.
 */
function assertProductionBrowserTarget(hostname, approval) {
  if (approval !== PRODUCTION_APPROVAL) throw new ConnectorError('PRODUCTION_NOT_APPROVED');
  if (String(hostname || '').toLowerCase() !== PROD_HOST) throw new ConnectorError('BROWSER_TARGET_NOT_PRODUCTION');
  return PROD_DB;
}

/** Destino en el navegador (sesion de la propia copia). */
function assertBrowserTarget(hostname) {
  const h = String(hostname || '').toLowerCase();
  const db = h.endsWith('.odoo.com') ? h.slice(0, -'.odoo.com'.length) : '';
  if (h === PROD_HOST || !TEST_DB_RE.test(db)) throw new ConnectorError('BROWSER_TARGET_NOT_TEST_COPY');
  return db;
}

/**
 * ATH-HOTELS-SIRE-TRA-001 · Manifiesto declarativo de lo que se crea en Odoo (y NADA mas).
 * Reutiliza sale.order, resource.resource, survey y x_guests_line; crea solo x_establishment, x_report_attempt y x_tra_amount.
 * Todo registro lleva xmlid en el modulo NS (inventario, repeticion y reversion).
 * Sin valores por defecto de negocio: códigos SIRE, catalogos TRA y costo quedan vacios hasta verificarse.
 */
const NS = '__ath_sire_tra__';

const sel = (...pairs) => pairs.map(([value, name], i) => ({ value, name, sequence: i + 1 }));
const STATES = sel(['no_aplica', 'No aplica'], ['pendiente', 'Pendiente'], ['en_envio', 'En envío'], ['enviado', 'Enviado'], ['aceptado', 'Aceptado'], ['rechazado', 'Rechazado'], ['incierto', 'Incierto']);

const MODELS = [
  { model: 'x_establishment', name: 'Establecimiento SIRE/TRA' },
  { model: 'x_report_attempt', name: 'Intento de reporte SIRE/TRA' },
  { model: 'x_tra_amount', name: 'Importe pagado confirmado (TRA)' },
  // 10/12/2026: reclamo de envio TRA como registro propio, creado solo por la accion de reclamo (sudo). Nadie lo crea, edita
  // ni borra por la interfaz o por RPC (permiso solo de lectura): escribir campos de la ficha no basta para simular un envio.
  { model: 'x_report_claim', name: 'Reclamo de envío TRA (técnico)' },
];

/** [modelo, campo, tipo, etiqueta, extra] */
const FIELDS = [
  // --- x_establishment: PROPERTY_ID independiente del PMS; titular RNT, operador y reportante SIRE separados ---
  ['x_establishment', 'x_name', 'char', 'Nombre', { required: true }],
  ['x_establishment', 'x_code', 'char', 'Código de propiedad (PROPERTY_ID)', { required: true }],
  ['x_establishment', 'x_active', 'boolean', 'Activo', {}],
  ['x_establishment', 'x_address_partner_id', 'many2one', 'Dirección (contacto)', { relation: 'res.partner' }],
  ['x_establishment', 'x_rnt_number', 'char', 'Número RNT', {}],
  ['x_establishment', 'x_rnt_holder_id', 'many2one', 'Titular del RNT', { relation: 'res.partner' }],
  ['x_establishment', 'x_rnt_expiry', 'date', 'Vencimiento RNT', {}],
  ['x_establishment', 'x_operator_company_id', 'many2one', 'Operador (compañía)', { relation: 'res.company' }],
  ['x_establishment', 'x_sire_reporter_id', 'many2one', 'Quien reporta a SIRE', { relation: 'res.partner' }],
  ['x_establishment', 'x_sire_company_code', 'char', 'SIRE: código del hotel', {}],
  ['x_establishment', 'x_sire_city_code', 'char', 'SIRE: código de ciudad', {}],
  ['x_establishment', 'x_sire_move_in_code', 'char', 'SIRE: código movimiento entrada', {}],
  ['x_establishment', 'x_sire_move_out_code', 'char', 'SIRE: código movimiento salida', {}],
  ['x_establishment', 'x_sire_date_format', 'char', 'SIRE: formato de fecha (strftime)', {}],
  ['x_establishment', 'x_sire_encoding', 'selection', 'SIRE: codificación', { selection: sel(['utf-8', 'UTF-8'], ['latin-1', 'Latin-1']) }],
  ['x_establishment', 'x_sire_codes_verified', 'boolean', 'SIRE: códigos verificados con el paquete de guía', {}],
  ['x_establishment', 'x_sire_export_enabled', 'boolean', 'SIRE: exportador habilitado', {}],
  ['x_establishment', 'x_tra_mode', 'selection', 'TRA: modo', { selection: sel(['manual', 'Manual (portal)'], ['api', 'API PMS'], ['no_aplica', 'No aplica']) }],
  ['x_establishment', 'x_tra_accommodation_type', 'char', 'TRA: tipo de acomodación (valor oficial)', {}],
  ['x_establishment', 'x_tra_cost_basis', 'selection', 'TRA: base del costo', { selection: sel(['total_estancia', 'Total de la estancia'], ['por_noche', 'Por noche']) }],
  ['x_establishment', 'x_tra_config_verified', 'boolean', 'TRA: configuración verificada con MinCIT', {}],
  // Nombre que se envia a TRA segun el registro oficial (RNT), separado del nombre interno x_name, que no se envia.
  ['x_establishment', 'x_tra_establishment_name', 'char', 'TRA: nombre del establecimiento (registro oficial RNT)', {}],
  ['x_establishment', 'x_tra_establishment_name_source', 'char', 'TRA: fuente del nombre (documento y fecha)', {}],
  ['x_establishment', 'x_analytic_account_id', 'many2one', 'Cuenta analitica', { relation: 'account.analytic.account' }],
  // --- unidades: Casa Completa es derivada, nunca sexta habitación ---
  ['resource.resource', 'x_establishment_id', 'many2one', 'Establecimiento', { relation: 'x_establishment' }],
  ['resource.resource', 'x_unit_kind', 'selection', 'Tipo de unidad', { selection: sel(['fisica', 'Física'], ['derivada', 'Derivada']) }],
  ['resource.resource', 'x_component_ids', 'many2many', 'Unidades que la componen', { relation: 'resource.resource', relation_table: 'x_ath_resource_component_rel', column1: 'x_parent_id', column2: 'x_component_id' }],
  // --- catalogos oficiales: vacios hasta tener el paquete de guía SIRE ---
  ['l10n_latam.identification.type', 'x_sire_code', 'char', 'Código SIRE', {}],
  ['res.country', 'x_sire_code', 'char', 'Código SIRE', {}],
  // --- invitacion por reserva (reutiliza survey.user_input) ---
  ['survey.user_input', 'x_sale_order_id', 'many2one', 'Reserva', { relation: 'sale.order' }],
  ['survey.user_input', 'x_ath_state', 'selection', 'Estado del registro', { selection: sel(['invitado', 'Invitado'], ['procesado', 'Procesado'], ['error', 'Error'], ['revocado', 'Revocado']) }],
  ['survey.user_input', 'x_ath_error', 'char', 'Error de procesamiento', {}],
  ['survey.user_input', 'x_ath_processed_at', 'datetime', 'Procesado el', {}],
  ['survey.user_input', 'x_ath_url', 'char', 'Enlace para el huésped', {}],
  ['survey.user_input', 'x_ath_contact_gap', 'char', 'Datos de contacto faltantes', {}],
  ['survey.user_input', 'x_ath_message', 'text', 'Mensaje preparado para el huésped (no enviado)', {}],
  ['survey.user_input', 'x_ath_lock', 'integer', 'Bloqueo (técnico)', {}],
  // evidencia: version del formulario/aviso, fecha y respuestas tal como llegaron (solo administradores)
  ['survey.user_input', 'x_ath_form_version', 'char', 'Versión del formulario y aviso', {}],
  ['survey.user_input', 'x_ath_submitted_at', 'datetime', 'Recibido el', {}],
  ['survey.user_input', 'x_ath_snapshot', 'text', 'Respuestas recibidas (evidencia)', { groups: ['base.group_system'] }],
  // --- x_guests_line (existente, de booking_engine): participacion de cada huésped ---
  ['x_guests_line', 'x_doc_type_id', 'many2one', 'Tipo de documento', { relation: 'l10n_latam.identification.type' }],
  ['x_guests_line', 'x_given_names', 'char', 'Nombres', {}],
  ['x_guests_line', 'x_surname_1', 'char', 'Primer apellido', {}],
  ['x_guests_line', 'x_surname_2', 'char', 'Segundo apellido', {}],
  ['x_guests_line', 'x_residence_city_id', 'many2one', 'Ciudad de residencia', { relation: 'res.city' }],
  ['x_guests_line', 'x_residence_text', 'char', 'Residencia (texto)', {}],
  ['x_guests_line', 'x_residence_country_id', 'many2one', 'País de residencia', { relation: 'res.country' }],
  ['x_guests_line', 'x_origin_city_id', 'many2one', 'Ciudad de procedencia', { relation: 'res.city' }],
  ['x_guests_line', 'x_origin_text', 'char', 'Procedencia (texto)', {}],
  ['x_guests_line', 'x_origin_country_id', 'many2one', 'País de procedencia', { relation: 'res.country' }],
  ['x_guests_line', 'x_destination_text', 'char', 'Próximo destino (texto)', {}],
  ['x_guests_line', 'x_destination_country_id', 'many2one', 'País proximo destino', { relation: 'res.country' }],
  ['x_guests_line', 'x_travel_reason', 'char', 'Motivo de viaje (declarado)', {}],
  ['x_guests_line', 'x_is_main', 'boolean', 'Huésped principal', {}],
  ['x_guests_line', 'x_consent', 'boolean', 'Consentimiento de datos', {}],
  ['x_guests_line', 'x_consent_at', 'datetime', 'Consentimiento el', {}],
  ['x_guests_line', 'x_data_state', 'selection', 'Estado de los datos', { selection: sel(['borrador', 'Borrador'], ['recibido', 'Recibido'], ['validado', 'Validado'], ['rechazado', 'Rechazado']) }],
  ['x_guests_line', 'x_data_source', 'selection', 'Origen de los datos', { selection: sel(['formulario', 'Formulario'], ['recepcion', 'Recepción'], ['contingencia_smoobu', 'Contingencia Smoobu']) }],
  ['x_guests_line', 'x_validated_at', 'datetime', 'Validado el', {}],
  ['x_guests_line', 'x_user_input_id', 'many2one', 'Formulario de origen', { relation: 'survey.user_input' }],
  ['x_guests_line', 'x_establishment_id', 'many2one', 'Establecimiento', { relation: 'x_establishment' }],
  ['x_guests_line', 'x_arrived_at', 'datetime', 'Llegada real', {}],
  ['x_guests_line', 'x_departed_at', 'datetime', 'Salida real', {}],
  // Fecha OFICIAL del movimiento: TRA (check_in/check_out) y SIRE (fecha del movimiento) piden solo la fecha. La hora
  // exacta (x_arrived_at / x_departed_at) es opcional: si no esta acreditada queda vacia y la precision dice "Solo fecha".
  // La evidencia (fuente, o intervalo conocido) es obligatoria para registrar solo la fecha. Nunca se inventa la hora.
  ['x_guests_line', 'x_arrival_date', 'date', 'Fecha real de llegada', {}],
  ['x_guests_line', 'x_departure_date', 'date', 'Fecha real de salida', {}],
  ['x_guests_line', 'x_arrival_precision', 'selection', 'Precisión de la llegada', { selection: sel(['hora', 'Fecha y hora acreditadas'], ['fecha', 'Solo fecha (hora no acreditada)']) }],
  ['x_guests_line', 'x_departure_precision', 'selection', 'Precisión de la salida', { selection: sel(['hora', 'Fecha y hora acreditadas'], ['fecha', 'Solo fecha (hora no acreditada)']) }],
  ['x_guests_line', 'x_arrival_date_input', 'date', 'Fecha real de llegada sin hora (a registrar)', {}],
  ['x_guests_line', 'x_departure_date_input', 'date', 'Fecha real de salida sin hora (a registrar)', {}],
  ['x_guests_line', 'x_movement_evidence', 'char', 'Evidencia del movimiento (fuente o intervalo)', {}],
  // Registro tardio: la hora REAL del movimiento la escribe Recepcion; la hora y el usuario de CAPTURA los pone Odoo.
  ['x_guests_line', 'x_arrival_input', 'datetime', 'Hora real de llegada (a registrar)', {}],
  ['x_guests_line', 'x_departure_input', 'datetime', 'Hora real de salida (a registrar)', {}],
  ['x_guests_line', 'x_movement_reason', 'char', 'Motivo (registro tardío o corrección)', {}],
  ['x_guests_line', 'x_arrival_captured_at', 'datetime', 'Llegada capturada el', { readonly: true }],
  ['x_guests_line', 'x_arrival_captured_by', 'many2one', 'Llegada capturada por', { relation: 'res.users', readonly: true }],
  ['x_guests_line', 'x_departure_captured_at', 'datetime', 'Salida capturada el', { readonly: true }],
  ['x_guests_line', 'x_departure_captured_by', 'many2one', 'Salida capturada por', { relation: 'res.users', readonly: true }],
  ['x_guests_line', 'x_movement_log', 'text', 'Bitácora de llegada y salida', { readonly: true }],
  ['x_guests_line', 'x_is_foreign', 'boolean', 'Extranjero', { store: true, readonly: true, depends: 'x_nationality', compute: "for r in self:\n    r['x_is_foreign'] = bool(r.x_nationality) and r.x_nationality.code != 'CO'" }],
  ['x_guests_line', 'x_sire_in_state', 'selection', 'SIRE entrada', { selection: STATES }],
  ['x_guests_line', 'x_sire_out_state', 'selection', 'SIRE salida', { selection: STATES }],
  ['x_guests_line', 'x_tra_state', 'selection', 'TRA', { selection: STATES }],
  ['x_guests_line', 'x_tra_external_id', 'char', 'TRA: identificador devuelto', {}],
  ['x_guests_line', 'x_claim_ref', 'char', 'Reclamo (técnico)', {}],
  ['x_guests_line', 'x_lock_rev', 'integer', 'Bloqueo (técnico)', {}],
  ['x_guests_line', 'x_last_error', 'char', 'Último error u observación', {}],
  ['x_guests_line', 'x_tra_room', 'char', 'TRA: habitación', { store: false, readonly: true, depends: 'x_room_resource_id', compute: "for r in self:\n    n = (r.x_room_resource_id.name or '').split(' ')[0]\n    r['x_tra_room'] = n if n.isdigit() else ''" }],
  // fechas que TRA acepto (copia al momento de la aceptacion; solo lectura) y discrepancia con la estancia posterior
  ['x_guests_line', 'x_tra_rep_checkin', 'date', 'TRA: check-in aceptado', { readonly: true }],
  ['x_guests_line', 'x_tra_rep_checkout', 'date', 'TRA: check-out aceptado', { readonly: true }],
  ['x_guests_line', 'x_date_gap', 'selection', 'Discrepancia de fechas', { selection: sel(['prorroga', 'Prórroga'], ['anticipada', 'Salida anticipada']), store: true, readonly: true, depends: 'x_tra_state,x_tra_rep_checkout,x_departure_date,x_sale_order_id.x_checkout', compute: "for r in self:\n    gap = False\n    rep = r.x_tra_rep_checkout\n    if r.x_tra_state == 'aceptado' and rep:\n        cur = r.x_departure_date or r.x_sale_order_id.x_checkout\n        if cur and cur > rep:\n            gap = 'prorroga'\n        elif cur and cur < rep:\n            gap = 'anticipada'\n    r['x_date_gap'] = gap" }],
  ['x_guests_line', 'x_order_checkin', 'date', 'Check-in previsto', { related: 'x_sale_order_id.x_checkin', readonly: true }],
  ['x_guests_line', 'x_order_checkout', 'date', 'Check-out previsto', { related: 'x_sale_order_id.x_checkout', readonly: true }],
  // --- intentos: solo crear y leer (ACL); la evidencia se adjunta al crear ---
  ['x_report_attempt', 'x_name', 'char', 'Descripción', {}],
  ['x_report_attempt', 'x_guest_line_id', 'many2one', 'Huésped', { relation: 'x_guests_line', required: true, on_delete: 'restrict' }],
  ['x_report_attempt', 'x_sale_order_id', 'many2one', 'Reserva', { relation: 'sale.order', related: 'x_guest_line_id.x_sale_order_id', store: true, readonly: true }],
  ['x_report_attempt', 'x_system', 'selection', 'Sistema', { required: true, selection: sel(['sire_entrada', 'SIRE entrada'], ['sire_salida', 'SIRE salida'], ['tra', 'TRA']) }],
  ['x_report_attempt', 'x_channel', 'selection', 'Canal', { required: true, selection: sel(['portal_manual', 'Portal (manual)'], ['archivo_sire', 'Archivo SIRE'], ['api_tra', 'API TRA'], ['simulador', 'Simulador (pruebas)']) }],
  ['x_report_attempt', 'x_result', 'selection', 'Resultado', { required: true, selection: sel(['enviado', 'Enviado'], ['aceptado', 'Aceptado'], ['rechazado', 'Rechazado'], ['incierto', 'Incierto'], ['error_previo', 'Error antes de enviar'], ['no_recibido', 'Comprobado: no recibido']) }],
  ['x_report_attempt', 'x_external_id', 'char', 'Identificador oficial', {}],
  ['x_report_attempt', 'x_http_status', 'integer', 'Estado HTTP', {}],
  ['x_report_attempt', 'x_error_code', 'char', 'Código de error', {}],
  ['x_report_attempt', 'x_reported_checkin', 'date', 'Check-in reportado', {}],
  ['x_report_attempt', 'x_reported_checkout', 'date', 'Check-out reportado', {}],
  ['x_report_attempt', 'x_run_ref', 'char', 'Ejecución', {}],
  ['x_report_attempt', 'x_actor', 'char', 'Actor declarado (no autenticado)', {}],
  ['x_report_attempt', 'x_evidence', 'binary', 'Evidencia', {}],
  ['x_report_attempt', 'x_evidence_name', 'char', 'Nombre de la evidencia', {}],
  ['x_report_attempt', 'x_note', 'text', 'Nota', {}],
  ['x_report_claim', 'x_name', 'char', 'Descripción', {}],
  ['x_report_claim', 'x_guest_line_id', 'many2one', 'Huésped', { relation: 'x_guests_line', required: true, on_delete: 'restrict' }],
  ['x_report_claim', 'x_system', 'selection', 'Sistema', { required: true, selection: sel(['tra', 'TRA']) }],
  ['x_report_claim', 'x_run_ref', 'char', 'Ejecución', { required: true }],
  ['x_report_claim', 'x_user_id', 'many2one', 'Usuario que reclama', { relation: 'res.users', required: true, on_delete: 'restrict' }],
  ['x_report_claim', 'x_state', 'selection', 'Estado', { required: true, selection: sel(['abierto', 'Abierto'], ['cerrado', 'Cerrado por un resultado'], ['sustituido', 'Sustituido']) }],
  ['x_report_claim', 'x_attempt_id', 'many2one', 'Resultado que lo cierra', { relation: 'x_report_attempt' }],
  ['x_guests_line', 'x_attempt_ids', 'one2many', 'Intentos', { relation: 'x_report_attempt', relation_field: 'x_guest_line_id', readonly: true }],
  // --- importe pagado confirmado (campo "costo" de TRA). NO es un pago contable ni lo crea: registra lo efectivamente
  // pagado con su evidencia, moneda y fecha de corte. Sin estado confirmado (accion sa_amount_confirm) el emisor bloquea.
  ['x_tra_amount', 'x_name', 'char', 'Descripción', {}],
  ['x_tra_amount', 'x_sale_order_id', 'many2one', 'Reserva', { relation: 'sale.order', required: true, on_delete: 'restrict' }],
  ['x_tra_amount', 'x_amount', 'float', 'Importe pagado confirmado', {}],
  ['x_tra_amount', 'x_currency_id', 'many2one', 'Moneda', { relation: 'res.currency' }],
  ['x_tra_amount', 'x_cutoff_date', 'date', 'Fecha de corte (pagos recibidos hasta)', {}],
  ['x_tra_amount', 'x_evidence_kind', 'selection', 'Tipo de evidencia', { selection: sel(['comprobante_pago', 'Comprobante de pago (transferencia, datáfono, recibo de caja)'], ['liquidacion_canal', 'Liquidación o extracto del canal de venta'], ['factura_pagada', 'Factura con pago registrado'], ['extracto_bancario', 'Extracto bancario']) }],
  ['x_tra_amount', 'x_evidence_ref', 'char', 'Referencia de la evidencia', {}],
  ['x_tra_amount', 'x_evidence', 'binary', 'Evidencia (archivo)', {}],
  ['x_tra_amount', 'x_evidence_name', 'char', 'Nombre del archivo de evidencia', {}],
  // MinCIT, respuesta oficial 2-2026-039958, punto 7: costo total de alojamiento del principal y sus acompanantes, sin
  // impuestos. Constancias expresas de quien registra; sin ellas no se confirma ni se envia.
  ['x_tra_amount', 'x_excludes_taxes', 'boolean', 'El importe no incluye impuestos', {}],
  ['x_tra_amount', 'x_covers_all_guests', 'boolean', 'Cubre el alojamiento del principal y de todos sus acompañantes', {}],
  ['x_tra_amount', 'x_state', 'selection', 'Estado', { selection: sel(['borrador', 'Reportado, sin confirmar'], ['confirmado', 'Confirmado con evidencia'], ['anulado', 'Anulado']) }],
  ['x_tra_amount', 'x_confirmed_by', 'many2one', 'Confirmado por', { relation: 'res.users', readonly: true }],
  ['x_tra_amount', 'x_confirmed_at', 'datetime', 'Confirmado el', { readonly: true }],
  ['x_tra_amount', 'x_note', 'text', 'Nota', {}],
];

const ACLS = [
  { xmlid: 'acl_establishment_user', model: 'x_establishment', group: 'base.group_user', perms: [1, 0, 0, 0] },
  { xmlid: 'acl_establishment_admin', model: 'x_establishment', group: 'base.group_system', perms: [1, 1, 1, 0] },
  // solo leer y crear: el historial no se edita ni se borra desde la interfaz (el administrador puede cambiar esta regla)
  { xmlid: 'acl_attempt_user', model: 'x_report_attempt', group: 'base.group_user', perms: [1, 0, 1, 0] },
  // reclamos: solo lectura para todos (tambien el administrador); los crea y cierra el codigo de servidor con sudo
  { xmlid: 'acl_claim_user', model: 'x_report_claim', group: 'base.group_user', perms: [1, 0, 0, 0] },
  // importes: leer y crear; confirmar o anular solo por sus acciones (dejan quien y cuando). Nadie edita ni borra,
  // tampoco el administrador (defecto D2 demostrado en la copia el 18/11/2026: el admin podia cambiar un confirmado).
  { xmlid: 'acl_amount_user', model: 'x_tra_amount', group: 'base.group_user', perms: [1, 0, 1, 0] },
  { xmlid: 'acl_amount_admin', model: 'x_tra_amount', group: 'base.group_system', perms: [1, 0, 1, 0] },
];

// ---------------------------------------------------------------- acciones de servidor (Python, safe_eval)
const PY_INVITE = String.raw`if not records:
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
action = {'type': 'ir.actions.act_window', 'name': 'Enlace de registro', 'res_model': 'survey.user_input', 'domain': [('id', 'in', ids)], 'views': [[env.ref('__ath_sire_tra__.view_invite_list').id, 'list'], [env.ref('__ath_sire_tra__.view_invite_form').id, 'form']]}`;

// Puente Smoobu -> Odoo -> enlace de registro. Lo dispara la automatizacion au_invite (reserva Smoobu confirmada, o cancelada
// despues de haber tenido enlace). Es UNA sola regla sobre reservas; solo escribe en los registros de enlace, nunca en la reserva.
// Reglas: NUNCA confirma, escribe ni cancela el pedido; NUNCA envia el enlace; NUNCA deja escapar un error (SAVEPOINT de PostgreSQL + try/except por
// reserva: un fallo de Python o de base de datos se deshace solo en esa reserva y no bloquea la confirmacion ni la cancelacion del pedido); idempotente.
// Confirmada: si la reserva ya tiene enlace (vigente, usado o retirado) no hace nada, asi que una prorroga NO mueve el vencimiento
// original. Si faltan datos deja UN registro "error" con la causa y una nota interna; al completarse pasa a enlace vigente.
// Cancelada (state cancel, o estado de reserva cancelled / no_show): revoca los enlaces vigentes rotando su token (la URL anterior
// y cualquier formulario ya abierto dejan de aceptar datos). No toca el vencimiento, los formularios recibidos ni el historial.
// 2026-11-18: se prepara al INGRESAR la reserva de Smoobu (borrador, cotizacion enviada o confirmada), sin esperar la
// confirmacion manual; nunca confirma ni cobra. Si faltan nombre, telefono o correo del huesped deja la excepcion visible
// (x_ath_contact_gap) y sigue. El mensaje para el huesped queda redactado (x_ath_message) para que Recepcion lo envie por
// el canal de la reserva; Odoo no lo envia.
const PY_INVITE_AUTO = String.raw`def contact_gap(order):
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
            log('SIRE/TRA puente: reserva %s sin procesar: %s' % (order.id, e), level='warning')`;

const PY_REVOKE = String.raw`if not records:
    raise UserError('Seleccione al menos un registro.')
for ui in records:
    if ui.x_ath_state != 'invitado':
        raise UserError('Solo se revocan enlaces vigentes.')
    ui.write({'access_token': env['survey.user_input'].default_get(['access_token'])['access_token'], 'deadline': datetime.datetime.now(), 'x_ath_state': 'revocado', 'x_ath_url': False})`;

const PY_MAP = String.raw`DOC = {'Cédula de ciudadanía (Colombia)': 'national_citizen_id', 'Tarjeta de identidad (Colombia)': 'id_card', 'Registro civil (Colombia)': 'civil_registration', 'Cédula de extranjería (Colombia)': 'foreign_resident_card', 'Pasaporte': 'passport', 'PEP': 'PEP', 'PPT': 'PPT'}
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
    keys = dict((d.res_id, d.name[2:]) for d in env['ir.model.data'].sudo().search([('module', '=', '__ath_sire_tra__'), ('model', '=', 'survey.question'), ('name', '=like', 'q_%')]))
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
    n = int(v.get('p_companions') or 0)
    consent = v.get('p_consent') == 'Sí, autorizo'
    res_country, res_via = lookup_country(v.get('p_res_country'))
    org_country, org_via = lookup_country(v.get('p_origin_country'))
    dst_country, dst_via = lookup_country(v.get('p_dest_country'))
    res_city, res_note = city(v.get('p_res_city'), res_country, 'ciudad de residencia')
    org_city, org_note = city(v.get('p_origin_city'), org_country, 'ciudad de procedencia')
    stay_notes = [x for x in (res_note, org_note) if x]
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

def apply(ui, guests, answers):
    order = ui.x_sale_order_id
    siblings = env['survey.user_input'].search([('x_sale_order_id', '=', order.id)])
    siblings.write({'x_ath_lock': (ui.x_ath_lock or 0) + 1})
    for vals in guests:
        same = None
        for r in order.x_guest_line_ids:
            if r.x_doc_type_id.id == vals['x_doc_type_id'] and (r.x_identity_number or '').upper() == (vals['x_identity_number'] or ''):
                same = r
                break
        if same and (same.x_data_state == 'validado' or same.x_arrived_at):
            same.write({'x_last_error': 'Formulario repetido: no se reemplazaron datos ya validados'})
        elif same:
            same.write(vals)
        else:
            vals['x_sale_order_id'] = order.id
            env['x_guests_line'].create(vals)
    lines = []
    for k in sorted(answers):
        lines.append('%s=%s' % (k, answers[k]))
    snapshot = '\n'.join(lines)
    ui.write({'x_ath_snapshot': snapshot, 'x_ath_form_version': FORM_VERSION, 'x_ath_submitted_at': now})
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
        apply(ui, guests, answers)`;

const PY_VALIDATE = String.raw`if not records:
    raise UserError('Seleccione al menos un registro.')
DIGITS = ('national_citizen_id', 'id_card', 'civil_registration', 'foreign_resident_card')
COLOMBIAN = ('national_citizen_id', 'id_card', 'civil_registration')
now = datetime.datetime.now()
errors = []
for r in records:
    o = r.x_sale_order_id
    miss = []
    if r.x_data_state not in ('recibido', 'rechazado', 'borrador') and r.x_data_state:
        miss.append('estado %s' % r.x_data_state)
    for f, lbl in (('x_doc_type_id', 'tipo de documento'), ('x_identity_number', 'número'), ('x_given_names', 'nombres'), ('x_surname_1', 'primer apellido'), ('x_nationality', 'nacionalidad'), ('x_birth_date', 'fecha de nacimiento'), ('x_room_resource_id', 'habitación')):
        if not r[f]:
            miss.append(lbl)
    code = r.x_doc_type_id.l10n_co_document_code
    num = r.x_identity_number or ''
    if code in DIGITS and num and not num.isdigit():
        miss.append('número solo con dígitos')
    if num and not num.replace('-', '').isalnum():
        miss.append('número con caracteres no válidos')
    if r.x_birth_date and r.x_birth_date > now.date():
        miss.append('fecha de nacimiento futura')
    if r.x_is_foreign and code in COLOMBIAN:
        miss.append('extranjero con documento colombiano')
    room = r.x_room_resource_id
    if room and room.x_unit_kind != 'fisica':
        miss.append('asignar habitación fisica (Casa Completa es derivada)')
    if room and not room.x_establishment_id:
        miss.append('habitación sin establecimiento')
    if not o.x_guest_line_ids.filtered(lambda x: x.x_is_main):
        miss.append('la reserva no tiene huésped principal')
    if len(o.x_guest_line_ids.filtered(lambda x: x.x_is_main)) > 1:
        miss.append('más de un huésped principal')
    if o.x_guest_line_ids.filtered(lambda x: x.id != r.id and x.x_doc_type_id == r.x_doc_type_id and (x.x_identity_number or '').upper() == num.upper()):
        miss.append('documento repetido en la reserva')
    if not r.x_consent:
        miss.append('sin consentimiento')
    if miss:
        errors.append('%s (linea %s): %s' % (o.name or '-', r.id, ', '.join(miss)))
if errors:
    raise UserError('No se validó ningún huésped.\n' + '\n'.join(errors))
for r in records:
    r.write({'x_data_state': 'validado', 'x_validated_at': now, 'x_last_error': False, 'x_establishment_id': r.x_room_resource_id.x_establishment_id.id})`;

const PY_REJECT = String.raw`if not records:
    raise UserError('Seleccione al menos un registro.')
for r in records:
    if r.x_arrival_date:
        raise UserError('No se puede invalidar: la llegada ya fue registrada (linea %s).' % r.id)
records.write({'x_data_state': 'rechazado'})`;

// Llegada y salida reales: la hora REAL la escribe Recepcion (x_arrival_input / x_departure_input); Odoo nunca usa la hora
// actual por defecto. Hora y usuario de CAPTURA quedan aparte; si la captura es mas de 1 h posterior exige motivo. Cada
// movimiento queda en la bitacora de la linea y en una nota interna de la reserva. Lo ya registrado no se cambia aqui:
// para eso esta "Corregir hora" (con motivo, valor anterior y bloqueo si ya se reporto).
const PY_MOVE_LIB = String.raw`now = datetime.datetime.now()
LATE = datetime.timedelta(hours=1)
SLACK = datetime.timedelta(minutes=5)
today = (now - datetime.timedelta(hours=5)).date()

def bog(dt):
    return (dt - datetime.timedelta(hours=5)).strftime('%Y-%m-%d %H:%M') if dt else '-'

def reason_of(r):
    return ' '.join(('%s' % (r.x_movement_reason or '')).split())

def evidence_of(r):
    return ' '.join(('%s' % (r.x_movement_evidence or '')).split())

def bogday(dt):
    return (dt - datetime.timedelta(hours=5)).date()

def log_line(r, text):
    entry = '%s | %s | %s' % (bog(now), env.user.name, text)
    return ((r.x_movement_log + '\n') if r.x_movement_log else '') + entry

def note(r, text):
    r.x_sale_order_id.message_post(body='Registro SIRE/TRA (linea %s): %s' % (r.id, text), message_type='comment', subtype_xmlid='mail.mt_note')
`;

const PY_ARRIVE = PY_MOVE_LIB + String.raw`if not records:
    raise UserError('Seleccione al menos un registro.')
errors = []
for r in records:
    o = r.x_sale_order_id
    when, day = r.x_arrival_input, r.x_arrival_date_input
    if when:
        day = bogday(when)
    if r.x_data_state != 'validado':
        errors.append('linea %s: datos no validados' % r.id)
    elif r.x_arrival_date:
        errors.append('linea %s: llegada ya registrada (para cambiarla use «Corregir llegada/salida»)' % r.id)
    elif o.state != 'sale' or o.x_reservation_status in ('cancelled', 'no_show'):
        errors.append('linea %s: reserva no confirmada, cancelada o no-show' % r.id)
    elif not day:
        errors.append('linea %s: escriba la llegada REAL: fecha y hora en «Hora real de llegada» o, si la hora no está acreditada, solo la fecha en «Fecha real de llegada sin hora» con su evidencia; no se usa la fecha ni la hora actual por defecto' % r.id)
    elif when and r.x_arrival_date_input and r.x_arrival_date_input != day:
        errors.append('linea %s: la fecha sin hora (%s) no coincide con la fecha y hora de llegada (%s)' % (r.id, r.x_arrival_date_input, bog(when)))
    elif (when and when > now + SLACK) or day > today:
        errors.append('linea %s: la llegada real (%s) es futura' % (r.id, bog(when) if when else day))
    elif not (o.x_checkin and o.x_checkout and o.x_checkin - datetime.timedelta(days=1) <= day <= o.x_checkout):
        errors.append('linea %s: la llegada real (%s) está fuera de las fechas de la reserva %s' % (r.id, bog(when) if when else day, o.name))
    elif not when and not evidence_of(r):
        errors.append('linea %s: llegada solo con fecha: escriba la evidencia (fuente o intervalo conocido) en «Evidencia del movimiento»' % r.id)
    elif when and now - when > LATE and not reason_of(r):
        errors.append('linea %s: registro tardío (llegada %s, captura %s): escriba el motivo' % (r.id, bog(when), bog(now)))
if errors:
    raise UserError('No se registró ninguna llegada.\n' + '\n'.join(errors))
for r in records:
    when, day = r.x_arrival_input, r.x_arrival_date_input
    ev = evidence_of(r)
    if when:
        day = bogday(when)
        late = now - when > LATE
        text = 'llegada real %s (hora Bogotá), capturada %s por %s%s%s' % (bog(when), bog(now), env.user.name, (' - registro tardío: %s' % reason_of(r)) if late else '', (' - evidencia: %s' % ev) if ev else '')
        vals = {'x_arrived_at': when, 'x_arrival_date': day, 'x_arrival_precision': 'hora'}
    else:
        text = 'llegada real FECHA %s (hora no acreditada), capturada %s por %s - evidencia: %s' % (day, bog(now), env.user.name, ev)
        vals = {'x_arrived_at': False, 'x_arrival_date': day, 'x_arrival_precision': 'fecha'}
    tra = 'pendiente' if r.x_establishment_id.x_tra_mode in ('manual', 'api') else 'no_aplica'
    vals.update({'x_arrival_captured_at': now, 'x_arrival_captured_by': env.user.id, 'x_arrival_input': False, 'x_arrival_date_input': False, 'x_movement_reason': False, 'x_movement_evidence': False, 'x_movement_log': log_line(r, text), 'x_sire_in_state': 'pendiente' if r.x_is_foreign else 'no_aplica', 'x_sire_out_state': 'no_aplica', 'x_tra_state': tra})
    r.write(vals)
    note(r, text)`;

const PY_DEPART = PY_MOVE_LIB + String.raw`if not records:
    raise UserError('Seleccione al menos un registro.')
errors = []
for r in records:
    when, day = r.x_departure_input, r.x_departure_date_input
    if when:
        day = bogday(when)
    if not r.x_arrival_date or r.x_departure_date:
        errors.append('linea %s: sin llegada o ya con salida' % r.id)
    elif not day:
        errors.append('linea %s: escriba la salida REAL: fecha y hora en «Hora real de salida» o, si la hora no está acreditada, solo la fecha en «Fecha real de salida sin hora» con su evidencia; no se usa la fecha ni la hora actual por defecto' % r.id)
    elif when and r.x_departure_date_input and r.x_departure_date_input != day:
        errors.append('linea %s: la fecha sin hora (%s) no coincide con la fecha y hora de salida (%s)' % (r.id, r.x_departure_date_input, bog(when)))
    elif (when and when > now + SLACK) or day > today:
        errors.append('linea %s: la salida real (%s) es futura' % (r.id, bog(when) if when else day))
    elif day < r.x_arrival_date or (when and r.x_arrived_at and when < r.x_arrived_at):
        errors.append('linea %s: la salida (%s) es anterior a la llegada (%s)' % (r.id, bog(when) if when else day, bog(r.x_arrived_at) if r.x_arrived_at else r.x_arrival_date))
    elif not when and not evidence_of(r):
        errors.append('linea %s: salida solo con fecha: escriba la evidencia (fuente o intervalo conocido) en «Evidencia del movimiento»' % r.id)
    elif when and now - when > LATE and not reason_of(r):
        errors.append('linea %s: registro tardío (salida %s, captura %s): escriba el motivo' % (r.id, bog(when), bog(now)))
if errors:
    raise UserError('Salida no registrada.\n' + '\n'.join(errors))
for r in records:
    when, day = r.x_departure_input, r.x_departure_date_input
    ev = evidence_of(r)
    if when:
        day = bogday(when)
        late = now - when > LATE
        text = 'salida real %s (hora Bogotá), capturada %s por %s%s%s' % (bog(when), bog(now), env.user.name, (' - registro tardío: %s' % reason_of(r)) if late else '', (' - evidencia: %s' % ev) if ev else '')
        vals = {'x_departed_at': when, 'x_departure_date': day, 'x_departure_precision': 'hora'}
    else:
        text = 'salida real FECHA %s (hora no acreditada), capturada %s por %s - evidencia: %s' % (day, bog(now), env.user.name, ev)
        vals = {'x_departed_at': False, 'x_departure_date': day, 'x_departure_precision': 'fecha'}
    vals.update({'x_departure_captured_at': now, 'x_departure_captured_by': env.user.id, 'x_departure_input': False, 'x_departure_date_input': False, 'x_movement_reason': False, 'x_movement_evidence': False, 'x_movement_log': log_line(r, text), 'x_sire_out_state': 'pendiente' if r.x_is_foreign else 'no_aplica'})
    r.write(vals)
    note(r, text)`;

// Correccion explicita de una hora ya registrada: motivo obligatorio, valor anterior en bitacora y nota; nunca toca estados
// de reporte; se niega si ese movimiento ya esta en envio, enviado o aceptado (se corrige en el portal, segun gerencia).
const PY_FIX_MOVE = PY_MOVE_LIB + String.raw`if not records:
    raise UserError('Seleccione al menos un registro.')
SENT = ('en_envio', 'enviado', 'aceptado', 'incierto')
errors = []
for r in records:
    a, ad, d, dd = r.x_arrival_input, r.x_arrival_date_input, r.x_departure_input, r.x_departure_date_input
    if a:
        ad = bogday(a) if not ad or ad == bogday(a) else 'x'
    if d:
        dd = bogday(d) if not dd or dd == bogday(d) else 'x'
    if not ad and not dd:
        errors.append('linea %s: escriba la llegada o la salida corregida (fecha y hora, o solo fecha con evidencia)' % r.id)
        continue
    if ad == 'x' or dd == 'x':
        errors.append('linea %s: la fecha sin hora no coincide con la fecha y hora escritas' % r.id)
        continue
    if not reason_of(r):
        errors.append('linea %s: escriba el motivo de la corrección' % r.id)
        continue
    if ((ad and not a) or (dd and not d)) and not evidence_of(r):
        errors.append('linea %s: corrección solo con fecha: escriba la evidencia en «Evidencia del movimiento»' % r.id)
        continue
    new_ad = ad or r.x_arrival_date
    if ad:
        if not r.x_arrival_date:
            errors.append('linea %s: no hay llegada que corregir (use «Registrar llegada real»)' % r.id)
        elif r.x_tra_state in SENT or r.x_sire_in_state in SENT:
            errors.append('linea %s: la llegada ya está en reporte (TRA %s / SIRE %s): no se corrige aquí' % (r.id, r.x_tra_state, r.x_sire_in_state))
        elif (a and a > now + SLACK) or ad > today or (r.x_departure_date and not dd and ad > r.x_departure_date):
            errors.append('linea %s: llegada corregida no válida (%s)' % (r.id, bog(a) if a else ad))
    if dd:
        if not r.x_departure_date:
            errors.append('linea %s: no hay salida que corregir (use «Registrar salida real»)' % r.id)
        elif r.x_sire_out_state in SENT:
            errors.append('linea %s: la salida ya está en reporte SIRE (%s): no se corrige aquí' % (r.id, r.x_sire_out_state))
        elif (d and d > now + SLACK) or dd > today or dd < new_ad or (d and (a or r.x_arrived_at)) and d < (a or r.x_arrived_at):
            errors.append('linea %s: salida corregida no válida (%s)' % (r.id, bog(d) if d else dd))
if errors:
    raise UserError('No se corrigió ninguna llegada ni salida.\n' + '\n'.join(errors))
for r in records:
    a, ad, d, dd = r.x_arrival_input, r.x_arrival_date_input, r.x_departure_input, r.x_departure_date_input
    vals = {'x_arrival_input': False, 'x_departure_input': False, 'x_arrival_date_input': False, 'x_departure_date_input': False, 'x_movement_reason': False, 'x_movement_evidence': False}
    parts = []
    old_a = bog(r.x_arrived_at) if r.x_arrived_at else '%s (solo fecha)' % r.x_arrival_date
    old_d = bog(r.x_departed_at) if r.x_departed_at else '%s (solo fecha)' % r.x_departure_date
    if a:
        parts.append('llegada %s -> %s' % (old_a, bog(a)))
        vals.update({'x_arrived_at': a, 'x_arrival_date': bogday(a), 'x_arrival_precision': 'hora'})
    elif ad:
        parts.append('llegada %s -> %s (solo fecha)' % (old_a, ad))
        vals.update({'x_arrived_at': False, 'x_arrival_date': ad, 'x_arrival_precision': 'fecha'})
    if d:
        parts.append('salida %s -> %s' % (old_d, bog(d)))
        vals.update({'x_departed_at': d, 'x_departure_date': bogday(d), 'x_departure_precision': 'hora'})
    elif dd:
        parts.append('salida %s -> %s (solo fecha)' % (old_d, dd))
        vals.update({'x_departed_at': False, 'x_departure_date': dd, 'x_departure_precision': 'fecha'})
    ev = evidence_of(r)
    text = 'CORRECCIÓN %s por %s - motivo: %s%s' % ('; '.join(parts), env.user.name, reason_of(r), (' - evidencia: %s' % ev) if ev else '')
    vals['x_movement_log'] = log_line(r, text)
    r.write(vals)
    note(r, text)`;

// Reclamo TRA del emisor (solo administradores: groups base.group_system). Crea un registro x_report_claim (sudo) con la
// ejecucion y el usuario; la ficha pasa a "en envio". Ya no escribe x_claim_ref: ese campo queda solo para el archivo SIRE,
// asi un reclamo TRA y un archivo SIRE de la misma ficha no se pisan (ensayo 10/12).
const PY_CLAIM = String.raw`F = {'tra': 'x_tra_state'}
system = env.context.get('ath_system')
ref = env.context.get('ath_run_ref') or ''
if system not in F or not ref:
    raise UserError('Parametros de reclamo inválidos')
f = F[system]
Claim = env['x_report_claim'].sudo()
claimed = []
for r in records:
    r.write({'x_lock_rev': (r.x_lock_rev or 0) + 1})
    ok = r[f] == 'pendiente' and bool(r.x_arrival_date)
    if ok and not r.x_is_main:
        main = r.x_sale_order_id.x_guest_line_ids.filtered(lambda x: x.x_is_main)
        ok = bool(main) and main[0].x_tra_state == 'aceptado' and bool(main[0].x_tra_external_id)
    if ok:
        Claim.search([('x_guest_line_id', '=', r.id), ('x_system', '=', system), ('x_state', '=', 'abierto')]).write({'x_state': 'sustituido'})
        Claim.create({'x_name': 'Reclamo %s %s' % (system, ref), 'x_guest_line_id': r.id, 'x_system': system, 'x_run_ref': ref, 'x_user_id': env.uid, 'x_state': 'abierto'})
        r.write({f: 'en_envio'})
        claimed.append(r.id)
action = {'claimed': claimed}`;

// Aplicar un resultado registrado (automatizacion au_attempt, al crear). Endurecido el 10/12/2026 tras el ensayo en copia
// del 09/12: un intento creado a mano con canal "API TRA" llevaba un acompanante de incierto a aceptado solo con fechas.
// Reglas: canal propio de cada sistema; un resultado por API solo vale si existe el reclamo ABIERTO (registro x_report_claim,
// que solo crea la accion de reclamo) de esa ficha, con la misma ejecucion y el mismo usuario administrador que registra el
// resultado, y trae la respuesta prevista en el contrato (2xx con codigo numerico para aceptar). Con el emisor y el
// administrador en el mismo usuario esto NO autentica al emisor: impide falsificar escribiendo campos, no a quien ejecuta
// las dos llamadas del emisor; el simulador solo en copias neutralizadas. Una resolucion manual exige soporte real
// (PDF, PNG o JPG por su contenido, no por el nombre) y su referencia. Toda aceptacion corresponde al movimiento real de
// la ficha (fechas) y, en TRA, a un codigo coherente con el huesped y con su principal. Un error previo de TRA solo lo
// registra el emisor: a mano no se puede devolver una linea a "pendiente" sin "Comprobado: no recibido" con soporte.
const PY_APPLY_ATTEMPT = String.raw`F = {'sire_entrada': 'x_sire_in_state', 'sire_salida': 'x_sire_out_state', 'tra': 'x_tra_state'}
ALLOWED = {'enviado': ('pendiente', 'en_envio'), 'aceptado': ('en_envio', 'enviado', 'incierto'), 'rechazado': ('en_envio', 'enviado', 'incierto'), 'incierto': ('en_envio', 'enviado'), 'error_previo': ('en_envio',), 'no_recibido': ('incierto', 'rechazado')}
TARGET = {'enviado': 'enviado', 'aceptado': 'aceptado', 'rechazado': 'rechazado', 'incierto': 'incierto', 'error_previo': 'pendiente', 'no_recibido': 'pendiente'}
CHANNELS = {'sire_entrada': ('portal_manual', 'archivo_sire'), 'sire_salida': ('portal_manual', 'archivo_sire'), 'tra': ('portal_manual', 'api_tra', 'simulador')}
AUTO = ('api_tra', 'simulador')
SIGNATURES = (('JVBER', ('pdf',)), ('iVBORw0KGgo', ('png',)), ('/9j/', ('jpg', 'jpeg')))
neutral = env['ir.config_parameter'].sudo().get_param('database.is_neutralized')
Claim = env['x_report_claim'].sudo()


def evidence_ok(a):
    data = a.x_evidence or ''
    if isinstance(data, bytes):
        data = data.decode('ascii', 'ignore')
    name = (a.x_evidence_name or '').strip().lower()
    ext = name.rsplit('.', 1)[-1] if '.' in name else ''
    if len(data) < 1400:
        return False
    for sig, exts in SIGNATURES:
        if data.startswith(sig) and ext in exts:
            return True
    return False


def problem(a, line, cur):
    system, ch, res = a.x_system, a.x_channel, a.x_result
    if ch not in CHANNELS[system]:
        return 'el canal %s no corresponde a %s' % (ch, system)
    if cur not in ALLOWED[res]:
        return 'Transición no permitida: %s -> %s' % (cur or 'vacío', res)
    if res not in ('error_previo', 'no_recibido'):
        if system != 'sire_salida' and not line.x_arrival_date:
            return 'la ficha no tiene la llegada real registrada'
        if system != 'sire_entrada' and not line.x_departure_date:
            return 'la ficha no tiene la salida real registrada'
    if ch in AUTO:
        if ch == 'simulador' and not neutral:
            return 'el simulador solo se admite en una copia de pruebas neutralizada'
        if not a.create_uid.has_group('base.group_system'):
            return 'solo el emisor (usuario administrador) registra resultados por API'
        claim = Claim.search([('x_guest_line_id', '=', line.id), ('x_system', '=', system)], order='id desc', limit=1)
        if cur != 'en_envio' or not a.x_run_ref or not claim or claim.x_state != 'abierto' or claim.x_run_ref != a.x_run_ref or claim.x_user_id.id != a.create_uid.id:
            return 'no corresponde al reclamo abierto del emisor para esta ficha (misma ejecución y mismo usuario)'
        status, code, ext = a.x_http_status or 0, (a.x_error_code or '').strip(), a.x_external_id or ''
        if res == 'aceptado':
            if not (200 <= status < 300) or not ext.isdigit() or code:
                return 'un aceptado por API exige HTTP 2xx y el código numérico devuelto por TRA'
        elif res == 'rechazado':
            if not (400 <= status < 500) or status == 429 or not code or ext:
                return 'un rechazado por API exige HTTP 4xx (salvo 429) y su código de error'
        elif res == 'incierto':
            if not code or ext:
                return 'un incierto por API exige su código de error y ningún identificador'
        elif res == 'error_previo':
            if status or not code or ext:
                return 'un error previo no tiene respuesta HTTP ni identificador y lleva su código'
        else:
            return 'el resultado %s no se registra por API' % res
        if res != 'error_previo' and (a.x_reported_checkin != line.x_arrival_date or a.x_reported_checkout != line.x_departure_date):
            return 'las fechas enviadas no coinciden con la llegada y la salida reales de la ficha'
    else:
        if res == 'error_previo' and system == 'tra':
            return 'un error previo de TRA solo lo registra el emisor; registre Incierto y, tras consultar el portal, Comprobado: no recibido con su soporte'
        if res in ('aceptado', 'rechazado', 'no_recibido'):
            if not evidence_ok(a):
                return 'adjunte el soporte de la consulta oficial (PDF, PNG o JPG legible, con su nombre de archivo)'
            if res == 'aceptado':
                if system == 'tra' and not (a.x_external_id or '').isdigit():
                    return 'escriba en Identificador oficial el código numérico que muestra TRA'
                if len((a.x_external_id or '').strip()) < 3:
                    return 'escriba en Identificador oficial la referencia de la consulta oficial'
            elif len((a.x_note or '').strip()) < 10:
                return 'escriba en Nota la referencia de la consulta (fecha, pantalla o radicado)'
    if res == 'aceptado':
        if system == 'tra' and (a.x_reported_checkin != line.x_arrival_date or a.x_reported_checkout != line.x_departure_date):
            return 'las fechas de TRA (check-in y check-out reportados) deben ser la llegada y la salida reales de la ficha'
        if system == 'sire_entrada' and a.x_reported_checkin != line.x_arrival_date:
            return 'la fecha reportada a SIRE (Check-in reportado) debe ser la llegada real'
        if system == 'sire_salida' and a.x_reported_checkout != line.x_departure_date:
            return 'la fecha reportada a SIRE (Check-out reportado) debe ser la salida real'
        if system == 'tra' and line.x_is_main:
            if line.x_tra_external_id and line.x_tra_external_id != a.x_external_id:
                return 'el código no coincide con el ya registrado para este huésped'
            if env['x_guests_line'].sudo().search_count([('x_tra_external_id', '=', a.x_external_id), ('id', '!=', line.id)]):
                return 'el código ya está registrado en otro huésped'
        if system == 'tra' and not line.x_is_main:
            mains = line.x_sale_order_id.x_guest_line_ids.filtered(lambda x: x.x_is_main)
            if len(mains) != 1 or mains.x_tra_state != 'aceptado' or not mains.x_tra_external_id:
                return 'el huésped principal de la estancia aún no está aceptado en TRA'
    return False


for a in records:
    line = a.x_guest_line_id
    f = F[a.x_system]
    why = problem(a, line, line[f])
    if why:
        raise UserError('Resultado no aplicado (%s, huésped %s): %s.' % (a.x_system, line.id, why))
    vals = {f: TARGET[a.x_result], 'x_last_error': a.x_error_code or False}
    if a.x_system == 'tra' and a.x_result == 'aceptado':
        vals['x_tra_rep_checkin'] = a.x_reported_checkin
        vals['x_tra_rep_checkout'] = a.x_reported_checkout
        if line.x_is_main:
            vals['x_tra_external_id'] = a.x_external_id
    line.write(vals)
    Claim.search([('x_guest_line_id', '=', line.id), ('x_system', '=', a.x_system), ('x_state', '=', 'abierto')]).write({'x_state': 'cerrado', 'x_attempt_id': a.id})`;

// Guardia de la ficha (automatizacion au_line_guard, al crear o al cambiar estos campos): nadie, tampoco el administrador
// por RPC, puede poner a mano un estado SIRE/TRA, el codigo TRA o las fechas aceptadas. Cada estado reportado debe ser el
// del ULTIMO resultado registrado de ese sistema; volver a pendiente o en envio solo tras "error previo" o "no recibido";
// nunca se sale de un estado abierto o reportado hacia vacio o "no aplica"; y salir de "en envio" o de un estado reportado
// exige un resultado registrado en ESTA transaccion (ensayo en copia 10/12: el administrador devolvia a mano una ficha "en
// envio" a "pendiente", lo que permitiria reenviar). Usa old_values (valor anterior, Odoo 17+) y la hora de la transaccion.
const PY_LINE_GUARD = String.raw`F = (('sire_entrada', 'x_sire_in_state'), ('sire_salida', 'x_sire_out_state'), ('tra', 'x_tra_state'))
TARGET = {'enviado': 'enviado', 'aceptado': 'aceptado', 'rechazado': 'rechazado', 'incierto': 'incierto', 'error_previo': 'pendiente', 'no_recibido': 'pendiente'}
REPORTED = ('enviado', 'aceptado', 'rechazado', 'incierto')
OPEN = ('pendiente', 'en_envio')
BACK = ('error_previo', 'no_recibido')
old_values = env.context.get('old_values') or {}
Attempt = env['x_report_attempt'].sudo()
Claim = env['x_report_claim'].sudo()
now = env.cr.now()
errors = []
for r in records:
    old = old_values.get(r.id) or {}
    for system, f in F:
        st = r[f]
        prev = old.get(f, st)
        last = Attempt.search([('x_guest_line_id', '=', r.id), ('x_system', '=', system)], order='id desc', limit=1)
        if prev != st and prev in ('en_envio',) + REPORTED and not (last and last.create_date == now and TARGET[last.x_result] == st):
            errors.append('linea %s, %s: %s -> %s sin un resultado registrado ahora' % (r.id, system, prev, st or 'vacío'))
        elif prev != st and prev in OPEN + REPORTED and st not in OPEN + REPORTED:
            errors.append('linea %s, %s: %s -> %s' % (r.id, system, prev, st or 'vacío'))
        elif st in REPORTED and (not last or TARGET[last.x_result] != st):
            errors.append('linea %s, %s = %s sin un resultado registrado que lo respalde' % (r.id, system, st))
        elif st in OPEN and last and last.x_result not in BACK:
            errors.append('linea %s, %s = %s contradice el último resultado registrado (%s)' % (r.id, system, st, last.x_result))
        elif st not in OPEN + REPORTED and last:
            errors.append('linea %s, %s = %s con resultados ya registrados' % (r.id, system, st or 'vacío'))
        elif st == 'en_envio' and system == 'tra' and not Claim.search_count([('x_guest_line_id', '=', r.id), ('x_system', '=', 'tra'), ('x_state', '=', 'abierto')]):
            errors.append('linea %s, tra en envío sin un reclamo abierto de la acción de reclamo' % r.id)
        elif st == 'en_envio' and system != 'tra' and r.x_claim_ref != 'archivo-sire':
            errors.append('linea %s, %s en envío sin archivo SIRE generado' % (r.id, system))
    acc = Attempt
    if r.x_tra_state == 'aceptado':
        acc = Attempt.search([('x_guest_line_id', '=', r.id), ('x_system', '=', 'tra'), ('x_result', '=', 'aceptado')], order='id desc', limit=1)
    if (r.x_tra_external_id or False) != ((acc.x_external_id if r.x_is_main else False) or False):
        errors.append('linea %s: el código TRA solo lo escribe un resultado aceptado' % r.id)
    if (r.x_tra_rep_checkin or False) != (acc.x_reported_checkin or False) or (r.x_tra_rep_checkout or False) != (acc.x_reported_checkout or False):
        errors.append('linea %s: las fechas aceptadas por TRA solo las escribe un resultado aceptado' % r.id)
if errors:
    raise UserError('Cambio no permitido: los estados SIRE/TRA, el código TRA y las fechas aceptadas solo cambian registrando un resultado con su soporte.\n' + '\n'.join(errors))`;

const PY_SIRE_EXPORT = String.raw`lines = records
if not lines:
    raise UserError('Seleccione huéspedes.')
est = lines.mapped('x_establishment_id')
if len(est) != 1:
    raise UserError('Seleccione huéspedes de un solo establecimiento.')
if not (est.x_sire_export_enabled and est.x_sire_codes_verified):
    raise UserError('Exportador SIRE deshabilitado: faltan los códigos oficiales del paquete de guía del portal SIRE. Use la Hoja guíada SIRE.')
fmt = est.x_sire_date_format
if not (fmt and est.x_sire_company_code and est.x_sire_city_code and est.x_sire_move_in_code and est.x_sire_move_out_code):
    raise UserError('Faltan en el establecimiento: código de hotel, código de ciudad, códigos de movimiento o formato de fecha.')
# Guia oficial del portal SIRE ("Pasos para reportar la informacion mediante archivo"): movimiento E/S y fechas dia/mes/ano.
if (est.x_sire_move_in_code, est.x_sire_move_out_code) != ('E', 'S') or fmt != '%d/%m/%Y':
    raise UserError('Configuración SIRE distinta de la guía oficial: movimiento debe ser E/S y la fecha día/mes/año (%d/%m/%Y).')
enc = est.x_sire_encoding or 'utf-8'
tz = timezone('America/Bogota')

def local(dt):
    return timezone('UTC').localize(dt).astimezone(tz)

def clean(v):
    return ' '.join(('%s' % (v or '')).replace('\t', ' ').split()).strip()

rows, errs, claim = [], [], {}
for r in lines:
    if not r.x_is_foreign:
        errs.append('linea %s: no es extranjero' % r.id)
        continue
    if r.x_sire_in_state == 'pendiente':
        mov, day, f = est.x_sire_move_in_code, r.x_arrival_date, 'x_sire_in_state'
    elif r.x_sire_out_state == 'pendiente':
        mov, day, f = est.x_sire_move_out_code, r.x_departure_date, 'x_sire_out_state'
    else:
        errs.append('linea %s: sin movimiento SIRE pendiente' % r.id)
        continue
    cols = [est.x_sire_company_code, est.x_sire_city_code, r.x_doc_type_id.x_sire_code, r.x_identity_number, r.x_nationality.x_sire_code, r.x_surname_1, r.x_surname_2 or '', r.x_given_names, mov, day and day.strftime(fmt), r.x_origin_country_id.x_sire_code, r.x_destination_country_id.x_sire_code, r.x_birth_date and r.x_birth_date.strftime(fmt)]
    missing = [str(i + 1) for i in (0, 1, 2, 3, 4, 5, 7, 8, 9, 10, 11, 12) if not cols[i]]
    if missing:
        errs.append('linea %s: faltan columnas %s' % (r.id, ','.join(missing)))
        continue
    # Guia oficial: codigos solo numeros; documento alfanumerico; apellidos y nombres solo letras. Nunca se corrige el
    # dato: la linea se detiene para que Recepcion la revise contra el documento.
    vals = [clean(c) for c in cols]
    bad = ['%s solo números' % (i + 1) for i in (0, 1, 2, 4, 10, 11) if not vals[i].isdigit()]
    if not vals[3].isalnum():
        bad.append('4 solo letras y números')
    elif len(vals[3]) > 20:
        bad.append('4 máximo 20 caracteres')
    bad += ['%s solo letras' % (i + 1) for i in (5, 6, 7) if vals[i] and not all(ch.isalpha() or ch == ' ' for ch in vals[i])]
    bad += ['%s caracteres no representables en %s' % (i + 1, enc) for i in range(len(vals)) if vals[i].encode(enc, 'replace').decode(enc) != vals[i]]
    if bad:
        errs.append('linea %s: columna %s' % (r.id, '; '.join(bad)))
        continue
    rows.append('\t'.join(vals))
    claim[r.id] = f
if errs:
    raise UserError('Archivo no generado.\n' + '\n'.join(errs))
for r in lines:
    r.write({'x_lock_rev': (r.x_lock_rev or 0) + 1})
    if r[claim[r.id]] != 'pendiente':
        raise UserError('Otro proceso tomó la linea %s; vuelva a intentarlo.' % r.id)
    r.write({claim[r.id]: 'en_envio', 'x_claim_ref': 'archivo-sire'})
data = ('\r\n'.join(rows) + '\r\n').encode(enc)
att = env['ir.attachment'].create({'name': 'SIRE_%s_%s.txt' % (est.x_code, datetime.datetime.now().strftime('%Y%m%d_%H%M%S')), 'datas': b64encode(data), 'res_model': 'x_establishment', 'res_id': est.id, 'mimetype': 'text/plain'})
action = {'type': 'ir.actions.act_url', 'url': '/web/content/%s?download=true' % att.id, 'target': 'self'}`;

const PY_SIRE_MARK = String.raw`if not records:
    raise UserError('Seleccione al menos un registro.')
n = 0
for r in records:
    for system, f in (('sire_entrada', 'x_sire_in_state'), ('sire_salida', 'x_sire_out_state')):
        if r[f] in ('pendiente', 'en_envio'):
            env['x_report_attempt'].create({'x_name': 'Carga en portal SIRE', 'x_guest_line_id': r.id, 'x_system': system, 'x_channel': 'archivo_sire' if r[f] == 'en_envio' else 'portal_manual', 'x_result': 'enviado', 'x_actor': 'Recepción (usuario compartido)'})
            n += 1
            break
if not n:
    raise UserError('Ningún huésped de la seleccion tiene SIRE pendiente.')`;

const PY_AMOUNT_CONFIRM = String.raw`if not records:
    raise UserError('Seleccione un importe.')
if len(records) != 1:
    raise UserError('Confirme un importe a la vez.')
r = records
today = (datetime.datetime.utcnow() - datetime.timedelta(hours=5)).date()
# salida de la estancia en Bogota (UTC-5): la mas tardia; el costo es definitivo solo despues del check-out
stay_lines = env['x_guests_line'].sudo().search([('x_sale_order_id', '=', r.x_sale_order_id.id)])
not_departed = False
last_departure = False
for gl in stay_lines:
    if not gl.x_departure_date:
        not_departed = True
    else:
        dd = gl.x_departure_date
        if not last_departure or dd > last_departure:
            last_departure = dd
err = False
if r.x_state == 'confirmado':
    err = 'ya está confirmado'
elif r.x_state == 'anulado':
    err = 'está anulado; registre uno nuevo'
elif not r.x_amount or r.x_amount <= 0:
    err = 'falta el importe efectivamente pagado'
elif not r.x_currency_id:
    err = 'falta la moneda'
elif r.x_currency_id.name != 'COP':
    err = 'TRA exige el valor en pesos colombianos (COP)'
elif not r.x_cutoff_date:
    err = 'falta la fecha de corte'
elif r.x_cutoff_date > today:
    err = 'la fecha de corte no puede ser futura'
elif not r.x_evidence_kind or not (r.x_evidence_ref or '').strip() or not r.x_evidence or not (r.x_evidence_name or '').strip():
    err = 'falta la evidencia: tipo, referencia y archivo'
elif not r.x_excludes_taxes:
    err = 'falta la constancia de que el importe no incluye impuestos (MinCIT, 2-2026-039958)'
elif not r.x_covers_all_guests:
    err = 'falta la constancia de que cubre el alojamiento del principal y de todos sus acompañantes'
elif not stay_lines or not_departed:
    err = 'la estancia no tiene registrada la salida real de todos los huéspedes; el costo se confirma después del check-out'
elif r.x_cutoff_date < last_departure:
    err = 'la fecha de corte es anterior a la salida real de la estancia'
elif env['x_tra_amount'].search_count([('x_sale_order_id', '=', r.x_sale_order_id.id), ('x_state', '=', 'confirmado'), ('id', '!=', r.id)]):
    err = 'la reserva ya tiene un importe confirmado; anúlelo antes'
if err:
    raise UserError('No se confirmó el importe: %s.' % err)
r.sudo().write({'x_state': 'confirmado', 'x_confirmed_by': env.user.id, 'x_confirmed_at': datetime.datetime.now()})`;

const PY_AMOUNT_VOID = String.raw`if not records:
    raise UserError('Seleccione un importe.')
if len(records) != 1:
    raise UserError('Anule un importe a la vez.')
r = records
if r.x_state == 'anulado':
    raise UserError('El importe ya está anulado.')
note = ((r.x_note or '') + '\nAnulado por %s el %s (UTC)' % (env.user.name, datetime.datetime.now().strftime('%Y-%m-%d %H:%M'))).strip()
r.sudo().write({'x_state': 'anulado', 'x_note': note})`;

// Defecto D1 (demostrado en la copia el 18/11/2026): por el ORM se podia CREAR un importe ya confirmado, sin evidencia y con
// confirmador falso. Esta accion, disparada al crear (au_amount_guard), rechaza cualquier estado o confirmacion de origen.
const PY_AMOUNT_GUARD = String.raw`raise UserError('Los importes se registran sin estado ni confirmación. Solo la acción "Confirmar con evidencia" confirma y deja quién y cuándo.')`;

const SERVER_ACTIONS = [
  { xmlid: 'sa_invite', name: '[SIRE/TRA] Generar enlace de registro', model: 'sale.order', bind: true, code: PY_INVITE },
  { xmlid: 'sa_invite_auto', name: '[SIRE/TRA] Preparar enlace de registro (automático)', model: 'sale.order', code: PY_INVITE_AUTO },
  { xmlid: 'sa_revoke', name: '[SIRE/TRA] Revocar enlace', model: 'survey.user_input', bind: true, code: PY_REVOKE },
  { xmlid: 'sa_map', name: '[SIRE/TRA] Procesar formulario recibido', model: 'survey.user_input', code: PY_MAP },
  { xmlid: 'sa_validate', name: '[SIRE/TRA] Validar datos', model: 'x_guests_line', bind: true, code: PY_VALIDATE },
  { xmlid: 'sa_reject', name: '[SIRE/TRA] Marcar datos no válidos', model: 'x_guests_line', bind: true, code: PY_REJECT },
  { xmlid: 'sa_arrive', name: '[SIRE/TRA] Registrar llegada real', model: 'x_guests_line', bind: true, code: PY_ARRIVE },
  { xmlid: 'sa_depart', name: '[SIRE/TRA] Registrar salida real', model: 'x_guests_line', bind: true, code: PY_DEPART },
  { xmlid: 'sa_fix_move', name: '[SIRE/TRA] Corregir llegada/salida', model: 'x_guests_line', bind: true, code: PY_FIX_MOVE },
  { xmlid: 'sa_claim', name: '[SIRE/TRA] Reclamar obligación (emisor)', model: 'x_guests_line', groups: ['base.group_system'], code: PY_CLAIM },
  { xmlid: 'sa_apply_attempt', name: '[SIRE/TRA] Aplicar intento', model: 'x_report_attempt', code: PY_APPLY_ATTEMPT },
  { xmlid: 'sa_line_guard', name: '[SIRE/TRA] Guardia: estados solo por resultados registrados', model: 'x_guests_line', code: PY_LINE_GUARD },
  { xmlid: 'sa_sire_export', name: '[SIRE/TRA] Generar archivo SIRE', model: 'x_guests_line', bind: true, code: PY_SIRE_EXPORT },
  { xmlid: 'sa_sire_mark', name: '[SIRE/TRA] Marcar cargado en portal SIRE', model: 'x_guests_line', bind: true, code: PY_SIRE_MARK },
  // groups: sin grupo, Odoo exige permiso de escritura sobre el modelo para ejecutar la accion, y nadie lo tiene
  // (defecto D3 demostrado en la copia: el usuario no podia confirmar ni anular). Con grupo, la escritura va por sudo.
  { xmlid: 'sa_amount_confirm', name: '[SIRE/TRA] Confirmar importe pagado (con evidencia)', model: 'x_tra_amount', bind: true, groups: ['base.group_user'], code: PY_AMOUNT_CONFIRM },
  { xmlid: 'sa_amount_void', name: '[SIRE/TRA] Anular importe', model: 'x_tra_amount', bind: true, groups: ['base.group_user'], code: PY_AMOUNT_VOID },
  { xmlid: 'sa_amount_guard', name: '[SIRE/TRA] Rechazar importe creado con estado o confirmación', model: 'x_tra_amount', groups: ['base.group_user'], code: PY_AMOUNT_GUARD },
];

const AUTOMATIONS = [
  { xmlid: 'au_map', name: '[SIRE/TRA] Formulario terminado', model: 'survey.user_input', trigger: 'on_create_or_write', triggerFields: ['state'], domain: "[('state', '=', 'done'), ('x_sale_order_id', '!=', False), ('x_ath_state', '=', 'invitado')]", action: 'sa_map' },
  // Reserva confirmada (state = sale) que viene de Smoobu. Dispara al confirmarse o al completar fechas; un borrador no la activa.
  { xmlid: 'au_invite', name: '[SIRE/TRA] Preparar enlace al ingresar la reserva Smoobu y revocarlo al cancelar', model: 'sale.order', trigger: 'on_create_or_write', triggerFields: ['state', 'x_reservation_status', 'x_checkin', 'x_checkout', 'partner_id'], domain: "['&', ('x_pms_reference', 'ilike', 'SMOOBU-'), '|', ('state', 'in', ['draft', 'sent', 'sale', 'cancel']), ('x_reservation_status', 'in', ['cancelled', 'no_show'])]", action: 'sa_invite_auto' },
  { xmlid: 'au_attempt', name: '[SIRE/TRA] Aplicar intento registrado', model: 'x_report_attempt', trigger: 'on_create', triggerFields: [], domain: '', action: 'sa_apply_attempt' },
  // Guardia de la ficha (10/12/2026): sin ella, cualquiera con escritura sobre x_guests_line podia poner "aceptado" o un codigo TRA
  // a mano y eludir la aplicacion de resultados. Al crear se evaluan todos los campos (old_values vacio).
  { xmlid: 'au_line_guard', name: '[SIRE/TRA] Guardia: estados solo por resultados registrados', model: 'x_guests_line', trigger: 'on_create_or_write', triggerFields: ['x_tra_state', 'x_sire_in_state', 'x_sire_out_state', 'x_tra_external_id', 'x_tra_rep_checkin', 'x_tra_rep_checkout'], domain: '', action: 'sa_line_guard' },
  { xmlid: 'au_amount_guard', name: '[SIRE/TRA] Importe: rechazar estado o confirmación al crear', model: 'x_tra_amount', trigger: 'on_create', triggerFields: [], domain: "['|', '|', ('x_state', '!=', False), ('x_confirmed_by', '!=', False), ('x_confirmed_at', '!=', False)]", action: 'sa_amount_guard' },
];

// ---------------------------------------------------------------- encuesta (captura unica, por invitacion)
const MAX_COMPANIONS = 21; // grupo de hasta 22 personas
const DOC_CHOICES = ['Cédula de ciudadanía (Colombia)', 'Tarjeta de identidad (Colombia)', 'Registro civil (Colombia)', 'Cédula de extranjería (Colombia)', 'Pasaporte', 'PEP', 'PPT'];
// Lista de captura. 'Trabajo' (26/11/2026) es el valor del ejemplo oficial del manual Grupo 1 y se envia tal cual; las
// demas opciones no tienen equivalencia respaldada (tra-catalog.json). 'Negocios o motivos profesionales' NO se asigna a
// 'Trabajo': en estadistica de turismo (RIET 2008) designa viajes por negocios o actividad profesional y excluye el empleo
// en una entidad del lugar visitado; el MinCIT no publica que significa 'Trabajo'. Sin opcion por defecto.
// Las opciones existentes conservan id, texto y orden relativo; 'Trabajo' se inserta antes de 'Otro'.
const REASONS = Object.freeze(['Vacaciones, recreación u ocio', 'Visita a familiares o amigos', 'Negocios o motivos profesionales', 'Salud', 'Educación', 'Religión', 'Trabajo', 'Otro']);

function guestQuestions(prefix, label, trigger) {
  const t = trigger ? { triggerKey: 'p_companions', triggerMin: trigger } : {};
  return [
    { key: `${prefix}doc_type`, title: `${label}: tipo de documento`, type: 'simple_choice', mandatory: true, answers: DOC_CHOICES, ...t },
    { key: `${prefix}doc_num`, title: `${label}: número de documento (sin puntos ni espacios)`, type: 'char_box', mandatory: true, ...t },
    { key: `${prefix}given`, title: `${label}: nombres`, type: 'char_box', mandatory: true, ...t },
    { key: `${prefix}surname1`, title: `${label}: primer apellido`, type: 'char_box', mandatory: true, ...t },
    { key: `${prefix}surname2`, title: `${label}: segundo apellido (si tiene)`, type: 'char_box', mandatory: false, ...t },
    { key: `${prefix}nationality`, title: `${label}: país de nacionalidad (ej.: Colombia, España, Estados Unidos o su código: CO, ES, US)`, type: 'char_box', mandatory: true, ...t },
    { key: `${prefix}birth`, title: `${label}: fecha de nacimiento`, type: 'date', mandatory: true, ...t },
  ];
}

function surveyQuestions() {
  const q = [{ key: 'pg_main', title: 'Huésped principal', page: true }];
  q.push(...guestQuestions('p_', 'Huésped principal'));
  q.push(
    { key: 'p_res_city', title: 'Ciudad de residencia', type: 'char_box', mandatory: true },
    { key: 'p_res_country', title: 'País de residencia (nombre o código: CO, US...)', type: 'char_box', mandatory: true },
    { key: 'p_origin_city', title: 'Ciudad de procedencia (última ciudad antes de llegar)', type: 'char_box', mandatory: true },
    { key: 'p_origin_country', title: 'País de procedencia', type: 'char_box', mandatory: true },
    { key: 'p_dest', title: 'Próximo destino (ciudad)', type: 'char_box', mandatory: false },
    { key: 'p_dest_country', title: 'País del proximo destino', type: 'char_box', mandatory: true },
    { key: 'p_reason', title: 'Motivo principal del viaje', type: 'simple_choice', mandatory: true, answers: REASONS },
    { key: 'p_companions', title: 'Número de acompañantes', type: 'simple_choice', mandatory: true, answers: Array.from({ length: MAX_COMPANIONS + 1 }, (_, i) => String(i)) },
    { key: 'p_consent', title: 'Autorizo el tratamiento de mis datos y los de mis acompañantes para el registro obligatorio de huéspedes (Migración Colombia y Tarjeta de Registro de Alojamiento del MinCIT).', type: 'simple_choice', mandatory: true, answers: ['Sí, autorizo'] },
  );
  for (let k = 1; k <= MAX_COMPANIONS; k += 1) {
    q.push({ key: `pg_c${k}`, title: `Acompañante ${k}`, page: true });
    q.push(...guestQuestions(`c${k}_`, `Acompañante ${k}`, k));
  }
  return q;
}

const SURVEY = {
  xmlid: 'survey_registro',
  vals: {
    title: 'Registro de huéspedes - Atheron',
    access_mode: 'token',
    questions_layout: 'page_per_section',
    questions_selection: 'all',
    users_login_required: false,
    is_attempts_limited: true,
    attempts_limit: 1,
    certification: false,
    scoring_type: 'no_scoring',
    description: '<p>Registro obligatorio de huéspedes. El huésped principal registra sus datos y los de sus acompañantes. Los datos se usan solo para los reportes legales (Migración Colombia para extranjeros y Tarjeta de Registro de Alojamiento del MinCIT).</p>',
    description_done: '<p>Gracias. Recepción revisará los datos a su llegada.</p>',
  },
};

// ---------------------------------------------------------------- vistas, acciones y menus
const R = (x) => `{{ref:${x}}}`;
const LOCKED = "readonly=\"x_data_state == 'validado'\"";

const VIEWS = [
  { xmlid: 'view_guest_form', name: 'ath.sire.tra.guest.form', model: 'x_guests_line', type: 'form', priority: 90, arch: `<form string="Huésped SIRE/TRA">
<header>
<button name="${R('sa_validate')}" type="action" string="Validar datos" class="btn-primary" invisible="x_data_state not in ('recibido', 'rechazado', 'borrador', False)"/>
<button name="${R('sa_reject')}" type="action" string="Marcar no valido" invisible="x_data_state != 'recibido'"/>
<button name="${R('sa_arrive')}" type="action" string="Registrar llegada real" class="btn-primary" invisible="x_data_state != 'validado' or x_arrival_date"/>
<button name="${R('sa_depart')}" type="action" string="Registrar salida real" invisible="not x_arrival_date or x_departure_date"/>
<button name="${R('sa_fix_move')}" type="action" string="Corregir llegada/salida" invisible="not x_arrival_date"/>
<button name="${R('act_attempt_new')}" type="action" string="Registrar resultado de reporte" context="{'default_x_guest_line_id': id}" invisible="not x_arrival_date"/>
<field name="x_data_state" widget="statusbar" statusbar_visible="recibido,validado"/>
</header>
<sheet>
<div class="alert alert-warning" role="alert" invisible="not x_date_gap"><strong>Discrepancia de fechas.</strong> Las fechas que TRA aceptó (entrada <field name="x_tra_rep_checkin" readonly="1" nolabel="1" class="oe_inline"/>, salida <field name="x_tra_rep_checkout" readonly="1" nolabel="1" class="oe_inline"/>) ya no coinciden con la estancia. La aceptación y su comprobante se conservan sin cambios y no se reenvía nada. El procedimiento lo define gerencia.</div>
<group>
<group string="Identificación">
<field name="x_sale_order_id" readonly="1"/>
<field name="x_is_main" ${LOCKED}/>
<field name="x_doc_type_id" options="{'no_create': True}" ${LOCKED}/>
<field name="x_identity_number" ${LOCKED}/>
<field name="x_given_names" ${LOCKED}/>
<field name="x_surname_1" ${LOCKED}/>
<field name="x_surname_2" ${LOCKED}/>
<field name="x_nationality" options="{'no_create': True}" ${LOCKED}/>
<field name="x_birth_date" ${LOCKED}/>
<field name="x_is_foreign"/>
</group>
<group string="Viaje y habitación">
<field name="x_room_resource_id" options="{'no_create': True}" ${LOCKED}/>
<field name="x_establishment_id" readonly="1"/>
<field name="x_residence_city_id" options="{'no_create': True}"/>
<field name="x_residence_text"/>
<field name="x_residence_country_id" options="{'no_create': True}"/>
<field name="x_origin_city_id" options="{'no_create': True}"/>
<field name="x_origin_text"/>
<field name="x_origin_country_id" options="{'no_create': True}"/>
<field name="x_destination_text"/>
<field name="x_destination_country_id" options="{'no_create': True}"/>
<field name="x_travel_reason"/>
<field name="x_consent" readonly="1"/>
<field name="x_consent_at" readonly="1"/>
</group>
<group string="Estancia real">
<field name="x_arrival_input" invisible="x_data_state != 'validado'" help="Fecha y hora en que el huésped llegó de verdad. Se escribe antes de pulsar «Registrar llegada real» (o para corregirla)."/>
<field name="x_arrival_date_input" invisible="x_data_state != 'validado'" help="Solo si la hora de llegada no está acreditada: la fecha real, con su evidencia. Nunca se escribe una hora supuesta."/>
<field name="x_departure_input" invisible="not x_arrival_date" help="Fecha y hora en que el huésped salió de verdad. Se escribe antes de pulsar «Registrar salida real» (o para corregirla)."/>
<field name="x_departure_date_input" invisible="not x_arrival_date" help="Solo si la hora de salida no está acreditada: la fecha real, con su evidencia. Nunca se escribe una hora supuesta."/>
<field name="x_movement_evidence" invisible="x_data_state != 'validado'" help="Obligatoria al registrar solo la fecha: fuente (mensaje, cámara, cerradura, Recepción) o intervalo conocido."/>
<field name="x_movement_reason" invisible="x_data_state != 'validado'" help="Obligatorio si se registra más de 1 hora después del movimiento, y en toda corrección."/>
<field name="x_arrival_date" readonly="1"/>
<field name="x_arrival_precision" readonly="1" invisible="not x_arrival_date"/>
<field name="x_arrived_at" readonly="1" invisible="not x_arrived_at"/>
<field name="x_arrival_captured_at" readonly="1" invisible="not x_arrival_date"/>
<field name="x_arrival_captured_by" readonly="1" invisible="not x_arrival_date"/>
<field name="x_departure_date" readonly="1"/>
<field name="x_departure_precision" readonly="1" invisible="not x_departure_date"/>
<field name="x_departed_at" readonly="1" invisible="not x_departed_at"/>
<field name="x_departure_captured_at" readonly="1" invisible="not x_departure_date"/>
<field name="x_departure_captured_by" readonly="1" invisible="not x_departure_date"/>
<field name="x_movement_log" readonly="1" invisible="not x_movement_log"/>
</group>
<group string="Reportes">
<field name="x_sire_in_state" readonly="1"/>
<field name="x_sire_out_state" readonly="1"/>
<field name="x_tra_state" readonly="1"/>
<field name="x_tra_external_id" readonly="1"/>
<field name="x_tra_rep_checkin" readonly="1"/>
<field name="x_tra_rep_checkout" readonly="1"/>
<field name="x_order_checkout" readonly="1"/>
<field name="x_date_gap" readonly="1"/>
<field name="x_last_error" readonly="1"/>
</group>
</group>
<field name="x_attempt_ids" readonly="1"><list><field name="create_date"/><field name="x_system"/><field name="x_channel"/><field name="x_result"/><field name="x_external_id"/><field name="x_error_code"/><field name="x_evidence_name"/></list></field>
</sheet>
</form>` },
  { xmlid: 'view_guest_list', name: 'ath.sire.tra.guest.list', model: 'x_guests_line', type: 'list', priority: 90, arch: `<list string="Huéspedes SIRE/TRA" create="0" decoration-danger="x_tra_state in ('incierto', 'rechazado') or x_sire_in_state in ('incierto', 'rechazado') or x_sire_out_state in ('incierto', 'rechazado')" decoration-warning="x_date_gap != False" decoration-muted="x_data_state == 'rechazado'">
<field name="x_sale_order_id"/><field name="x_is_main"/><field name="x_given_names"/><field name="x_surname_1"/><field name="x_doc_type_id"/><field name="x_identity_number"/><field name="x_nationality"/><field name="x_room_resource_id"/><field name="x_data_state"/><field name="x_arrival_date"/><field name="x_departure_date"/><field name="x_sire_in_state"/><field name="x_sire_out_state"/><field name="x_tra_state"/><field name="x_date_gap"/><field name="x_last_error" optional="hide"/>
</list>` },
  { xmlid: 'view_guest_search', name: 'ath.sire.tra.guest.search', model: 'x_guests_line', type: 'search', priority: 90, arch: `<search>
<field name="x_sale_order_id"/><field name="x_identity_number"/><field name="x_surname_1"/>
<filter name="f_recibidos" string="Por validar" domain="[('x_data_state', '=', 'recibido')]"/>
<filter name="f_validados" string="Validados sin llegada" domain="[('x_data_state', '=', 'validado'), ('x_arrival_date', '=', False)]"/>
<filter name="f_alojados" string="Alojados" domain="[('x_arrival_date', '!=', False), ('x_departure_date', '=', False)]"/>
<separator/>
<filter name="f_sire_in" string="SIRE entrada por reportar" domain="[('x_sire_in_state', 'in', ('pendiente', 'en_envio', 'enviado'))]"/>
<filter name="f_sire_out" string="SIRE salida por reportar" domain="[('x_sire_out_state', 'in', ('pendiente', 'en_envio', 'enviado'))]"/>
<filter name="f_tra" string="TRA por reportar" domain="[('x_tra_state', 'in', ('pendiente', 'en_envio', 'enviado'))]"/>
<filter name="f_date_gap" string="Discrepancia de fechas" domain="[('x_date_gap', '!=', False)]"/>
<filter name="f_alerta" string="Incierto o rechazado" domain="['|', '|', ('x_sire_in_state', 'in', ('incierto', 'rechazado')), ('x_sire_out_state', 'in', ('incierto', 'rechazado')), ('x_tra_state', 'in', ('incierto', 'rechazado'))]"/>
<group><filter name="g_order" string="Reserva" context="{'group_by': 'x_sale_order_id'}"/></group>
</search>` },
  { xmlid: 'view_sire_sheet', name: 'ath.sire.tra.sire.sheet', model: 'x_guests_line', type: 'list', priority: 91, arch: `<list string="Hoja guíada SIRE (orden del formulario del portal)" create="0">
<field name="x_sire_in_state" string="Entrada"/><field name="x_arrival_date" string="Fecha entrada"/><field name="x_sire_out_state" string="Salida"/><field name="x_departure_date" string="Fecha salida"/>
<field name="x_doc_type_id"/><field name="x_identity_number"/><field name="x_birth_date"/><field name="x_surname_1"/><field name="x_surname_2"/><field name="x_given_names"/><field name="x_nationality"/><field name="x_origin_country_id" string="País de procedencia"/><field name="x_destination_country_id" string="País proximo destino"/>
</list>` },
  { xmlid: 'view_tra_sheet', name: 'ath.sire.tra.tra.sheet', model: 'x_guests_line', type: 'list', priority: 92, arch: `<list string="Hoja guíada TRA" create="0">
<field name="x_sale_order_id"/><field name="x_is_main"/><field name="x_doc_type_id"/><field name="x_identity_number"/><field name="x_given_names"/><field name="x_surname_1"/><field name="x_surname_2"/><field name="x_residence_city_id"/><field name="x_residence_text"/><field name="x_origin_city_id"/><field name="x_origin_text"/><field name="x_tra_room"/><field name="x_travel_reason"/><field name="x_order_checkin"/><field name="x_order_checkout"/><field name="x_tra_state"/><field name="x_tra_external_id"/>
</list>` },
  { xmlid: 'view_attempt_form', name: 'ath.sire.tra.attempt.form', model: 'x_report_attempt', type: 'form', priority: 90, arch: `<form string="Resultado de reporte" edit="0">
<sheet><group>
<field name="x_guest_line_id" options="{'no_create': True, 'no_open': True}"/>
<field name="x_system"/><field name="x_channel"/><field name="x_result"/>
<field name="x_external_id"/><field name="x_error_code"/>
<field name="x_reported_checkin"/><field name="x_reported_checkout"/>
<field name="x_evidence" filename="x_evidence_name"/><field name="x_evidence_name" invisible="1"/>
<field name="x_actor" placeholder="Quien registra (declarado)"/><field name="x_note"/>
<field name="x_sale_order_id" readonly="1"/><field name="x_http_status" readonly="1"/><field name="x_run_ref" readonly="1"/>
</group></sheet>
</form>` },
  { xmlid: 'view_attempt_list', name: 'ath.sire.tra.attempt.list', model: 'x_report_attempt', type: 'list', priority: 90, arch: `<list string="Intentos y evidencia" create="0"><field name="create_date"/><field name="x_sale_order_id"/><field name="x_guest_line_id"/><field name="x_system"/><field name="x_channel"/><field name="x_result"/><field name="x_external_id"/><field name="x_http_status"/><field name="x_error_code"/><field name="x_reported_checkin" optional="show"/><field name="x_reported_checkout" optional="show"/><field name="x_run_ref"/><field name="x_actor"/><field name="x_evidence_name"/></list>` },
  { xmlid: 'view_est_form', name: 'ath.sire.tra.establishment.form', model: 'x_establishment', type: 'form', priority: 90, arch: `<form string="Establecimiento">
<sheet><group>
<group string="Identificación"><field name="x_name"/><field name="x_code"/><field name="x_active"/><field name="x_address_partner_id"/><field name="x_analytic_account_id"/></group>
<group string="RNT y operador"><field name="x_rnt_number"/><field name="x_rnt_holder_id"/><field name="x_rnt_expiry"/><field name="x_operator_company_id"/></group>
<group string="SIRE"><field name="x_sire_reporter_id"/><field name="x_sire_company_code"/><field name="x_sire_city_code"/><field name="x_sire_move_in_code"/><field name="x_sire_move_out_code"/><field name="x_sire_date_format"/><field name="x_sire_encoding"/><field name="x_sire_codes_verified"/><field name="x_sire_export_enabled"/></group>
<group string="TRA"><field name="x_tra_mode"/><field name="x_tra_establishment_name"/><field name="x_tra_establishment_name_source"/><field name="x_tra_accommodation_type"/><field name="x_tra_cost_basis"/><field name="x_tra_config_verified"/></group>
</group></sheet>
</form>` },
  { xmlid: 'view_amount_form', name: 'ath.sire.tra.amount.form', model: 'x_tra_amount', type: 'form', priority: 90, arch: `<form string="Importe pagado (TRA)">
<header><button name="${R('sa_amount_confirm')}" type="action" string="Confirmar con evidencia" class="btn-primary" invisible="x_state in ('confirmado', 'anulado')"/><button name="${R('sa_amount_void')}" type="action" string="Anular" invisible="x_state == 'anulado'"/><field name="x_state" widget="statusbar" readonly="1"/></header>
<sheet>
<div class="alert alert-info" role="status">Costo total del alojamiento del huésped principal y de todos sus acompañantes, sin impuestos (MinCIT, respuesta 2-2026-039958). Regla interna: se confirma después de registrar la salida real, con fecha de corte igual o posterior a esa salida; una tarifa o un anticipo no son el importe definitivo.</div>
<group>
<group string="Importe"><field name="x_sale_order_id" options="{'no_create': True}"/><field name="x_amount"/><field name="x_currency_id" options="{'no_create': True}"/><field name="x_cutoff_date"/><field name="x_excludes_taxes"/><field name="x_covers_all_guests"/></group>
<group string="Evidencia"><field name="x_evidence_kind"/><field name="x_evidence_ref"/><field name="x_evidence" filename="x_evidence_name"/><field name="x_evidence_name" invisible="1"/></group>
<group string="Confirmación"><field name="x_confirmed_by" readonly="1"/><field name="x_confirmed_at" readonly="1"/><field name="x_name"/><field name="x_note"/></group>
</group></sheet>
</form>` },
  { xmlid: 'view_amount_list', name: 'ath.sire.tra.amount.list', model: 'x_tra_amount', type: 'list', priority: 90, arch: '<list string="Importes pagados (TRA)"><field name="x_sale_order_id"/><field name="x_amount"/><field name="x_currency_id"/><field name="x_cutoff_date"/><field name="x_excludes_taxes" optional="show"/><field name="x_covers_all_guests" optional="show"/><field name="x_evidence_kind"/><field name="x_evidence_ref"/><field name="x_state"/><field name="x_confirmed_by"/><field name="x_confirmed_at"/></list>' },
  { xmlid: 'view_est_list', name: 'ath.sire.tra.establishment.list', model: 'x_establishment', type: 'list', priority: 90, arch: '<list><field name="x_code"/><field name="x_name"/><field name="x_rnt_number"/><field name="x_tra_mode"/><field name="x_sire_export_enabled"/><field name="x_active"/></list>' },
  { xmlid: 'view_invite_list', name: 'ath.sire.tra.invite.list', model: 'survey.user_input', type: 'list', priority: 90, arch: '<list string="Enlaces de registro" create="0"><field name="create_date"/><field name="x_sale_order_id"/><field name="x_ath_state"/><field name="deadline"/><field name="x_ath_url" widget="CopyClipboardChar"/><field name="x_ath_contact_gap" optional="show" decoration-warning="x_ath_contact_gap"/><field name="x_ath_message" widget="CopyClipboardText" optional="hide"/><field name="x_ath_error" optional="show"/></list>' },
  { xmlid: 'view_invite_form', name: 'ath.sire.tra.invite.form', model: 'survey.user_input', type: 'form', priority: 90, arch: `<form string="Enlace de registro" create="0" edit="0">
<header><button name="${R('sa_revoke')}" type="action" string="Revocar enlace" invisible="x_ath_state != 'invitado'"/></header>
<sheet><group><field name="x_sale_order_id"/><field name="x_ath_state"/><field name="deadline"/><field name="x_ath_url" widget="CopyClipboardChar"/><field name="x_ath_contact_gap" invisible="not x_ath_contact_gap"/><field name="x_ath_message" widget="CopyClipboardText" invisible="not x_ath_message"/><field name="x_ath_processed_at"/><field name="x_ath_error"/><field name="x_ath_form_version"/><field name="x_ath_submitted_at"/><field name="x_ath_snapshot" groups="base.group_system"/></group></sheet>
</form>` },
];

const W = (model, name, views, extra = {}) => ({ model, name, views, ...extra });
const WINDOW_ACTIONS = [
  { xmlid: 'act_guests', ...W('x_guests_line', 'Huéspedes', ['view_guest_list', 'view_guest_form'], { search: 'view_guest_search', domain: "[('x_data_state', '!=', False)]" }) },
  { xmlid: 'act_sire_sheet', ...W('x_guests_line', 'Hoja guíada SIRE', ['view_sire_sheet', 'view_guest_form'], { search: 'view_guest_search', domain: "[('x_is_foreign', '=', True), '|', ('x_sire_in_state', 'in', ('pendiente', 'en_envio', 'enviado', 'incierto')), ('x_sire_out_state', 'in', ('pendiente', 'en_envio', 'enviado', 'incierto'))]" }) },
  { xmlid: 'act_tra_sheet', ...W('x_guests_line', 'Hoja guíada TRA', ['view_tra_sheet', 'view_guest_form'], { search: 'view_guest_search', domain: "[('x_tra_state', 'in', ('pendiente', 'en_envio', 'enviado', 'incierto', 'rechazado'))]" }) },
  { xmlid: 'act_date_gap', ...W('x_guests_line', 'Discrepancia de fechas', ['view_guest_list', 'view_guest_form'], { search: 'view_guest_search', domain: "[('x_date_gap', '!=', False)]" }) },
  { xmlid: 'act_attempts', ...W('x_report_attempt', 'Intentos y evidencia', ['view_attempt_list', 'view_attempt_form']) },
  { xmlid: 'act_attempt_new', ...W('x_report_attempt', 'Registrar resultado de reporte', ['view_attempt_form'], { target: 'new', view_mode: 'form' }) },
  { xmlid: 'act_invites', ...W('survey.user_input', 'Enlaces de registro', ['view_invite_list', 'view_invite_form'], { domain: "[('x_sale_order_id', '!=', False)]" }) },
  { xmlid: 'act_establishments', ...W('x_establishment', 'Establecimientos', ['view_est_list', 'view_est_form']) },
  { xmlid: 'act_amounts', ...W('x_tra_amount', 'Importes pagados (TRA)', ['view_amount_list', 'view_amount_form']) },
  { xmlid: 'act_orders', ...W('sale.order', 'Reservas', [], { domain: "[('is_rental_order', '=', True)]" }) },
];

const MENUS = [
  { xmlid: 'menu_root', name: 'Registro SIRE/TRA', sequence: 95 },
  { xmlid: 'menu_orders', name: 'Reservas', parent: 'menu_root', action: 'act_orders', sequence: 1 },
  { xmlid: 'menu_invites', name: 'Enlaces de registro', parent: 'menu_root', action: 'act_invites', sequence: 2 },
  { xmlid: 'menu_guests', name: 'Huéspedes', parent: 'menu_root', action: 'act_guests', sequence: 3 },
  { xmlid: 'menu_sire', name: 'Hoja guíada SIRE', parent: 'menu_root', action: 'act_sire_sheet', sequence: 4 },
  { xmlid: 'menu_tra', name: 'Hoja guíada TRA', parent: 'menu_root', action: 'act_tra_sheet', sequence: 5 },
  { xmlid: 'menu_date_gap', name: 'Discrepancia de fechas', parent: 'menu_root', action: 'act_date_gap', sequence: 6 },
  { xmlid: 'menu_attempts', name: 'Intentos y evidencia', parent: 'menu_root', action: 'act_attempts', sequence: 7 },
  { xmlid: 'menu_est', name: 'Establecimientos', parent: 'menu_root', action: 'act_establishments', sequence: 8 },
  { xmlid: 'menu_amounts', name: 'Importes pagados (TRA)', parent: 'menu_root', action: 'act_amounts', sequence: 9 },
];

/** Modelos técnicos que el aplicador puede tocar. Nada de datos de negocio. */
const WRITABLE_MODELS = Object.freeze(['ir.model', 'ir.model.fields', 'ir.model.access', 'ir.model.data', 'ir.actions.server', 'base.automation', 'ir.ui.view', 'ir.actions.act_window', 'ir.actions.act_window.view', 'ir.ui.menu', 'survey.survey', 'survey.question']);
/** Modelos existentes de los que depende (deben existir antes). */
const REQUIRED_MODELS = Object.freeze(['sale.order', 'resource.resource', 'x_guests_line', 'survey.survey', 'survey.question', 'survey.user_input', 'l10n_latam.identification.type', 'res.country', 'res.city', 'res.partner', 'res.company', 'account.analytic.account', 'ir.attachment', 'res.currency', 'res.users']);


/**
 * Aplicador repetible del manifiesto. Independiente del transporte: recibe `odoo` con
 *   searchRead(model, domain, fields, opts) · count(model, domain) · create(model, vals)->id
 *   write(model, ids, vals) · unlink(model, ids)
 * Por defecto SIMULA (solo lecturas). Nunca escribe en registros que no tengan xmlid del modulo NS
 * o que no haya creado en esta ejecucion. Los errores y la bitacora solo llevan nombres tecnicos.
 */
class ApplyError extends Error {
  constructor(code, detail = null) { super(code); this.name = 'ApplyError'; this.code = code; this.detail = detail; }
}

const INTERNAL_CRONS = ['Base: Auto-vacuum internal data', 'Post Upgrade: certificate: recompute PEM keys content', 'Publisher: Update Notification'];

/** Comprobacion de aislamiento de una copia de pruebas. Separa lo automatico de Odoo de lo adicional nuestro. */
async function checkIsolation(odoo) {
  const checks = [];
  const add = (id, group, ok, detail) => checks.push({ id, group, ok: ok === true, detail: String(detail ?? '') });
  const safe = async (fn) => { try { return await fn(); } catch (e) { return { error: e.code || e.message || 'ERROR' }; } };
  const p = await safe(() => odoo.searchRead('ir.config_parameter', [['key', '=', 'database.is_neutralized']], ['value']));
  add('E1_base_neutralizada', 'odoo_automatico', Array.isArray(p) && ['true', '1'].includes(String(p[0]?.value).toLowerCase()), Array.isArray(p) ? p[0]?.value : p.error);
  const crons = await safe(() => odoo.searchRead('ir.cron', [['active', '=', true]], ['cron_name']));
  const extra = Array.isArray(crons) ? crons.filter((c) => !INTERNAL_CRONS.includes(c.cron_name)).length : -1;
  add('A1_crons_no_internos_activos_0', 'adicional_nuestro', extra === 0, extra);
  const mail = await safe(() => odoo.searchRead('ir.mail_server', [['active', '=', true]], ['smtp_host']));
  add('A2_correo_saliente_solo_invalido', 'adicional_nuestro', Array.isArray(mail) && mail.every((m) => m.smtp_host === 'invalid'), Array.isArray(mail) ? mail.length : mail.error);
  const counts = [
    ['A3_webhooks_entrantes_activos_0', 'base.automation', [['active', '=', true], ['trigger', '=', 'on_webhook']]],
    ['A4_automatizaciones_con_salida_externa_0', 'base.automation', [['active', '=', true], ['action_server_ids.state', 'in', ['webhook', 'whatsapp', 'sms']]]],
    ['A5_whatsapp_activas_0', 'whatsapp.account', [['active', '=', true]]],
    ['A6_pagos_habilitados_0', 'payment.provider', [['state', '!=', 'disabled']]],
    ['A7_correo_entrante_activo_0', 'fetchmail.server', [['active', '=', true]]],
  ];
  for (const [id, model, domain] of counts) {
    const n = await safe(() => odoo.count(model, domain));
    add(id, 'adicional_nuestro', n === 0, typeof n === 'number' ? n : n.error);
  }
  return { isolated: checks.every((c) => c.ok), checks };
}

function fieldSpec([model, name, ttype, label, extra]) { return { model, name, ttype, label, ...extra }; }
const xmlidOfField = (model, name) => `field_${model.replace(/\./g, '_')}__${name}`;

/** Compatibilidad real de un campo existente con la especificacion (no solo el nombre). */
function fieldCompatibility(spec, existing) {
  if (!existing) return { ok: true, reason: 'NEW' };
  if (existing.ttype !== spec.ttype) return { ok: false, reason: `TTYPE ${existing.ttype}!=${spec.ttype}` };
  if (['many2one', 'one2many', 'many2many'].includes(spec.ttype) && existing.relation !== spec.relation) return { ok: false, reason: `RELATION ${existing.relation}!=${spec.relation}` };
  if (spec.related && (existing.related || '') !== spec.related) return { ok: false, reason: 'RELATED_DIFFERS' };
  if (spec.selection) {
    const have = new Set(existing.selection_keys || []);
    const missing = spec.selection.map((s) => s.value).filter((v) => !have.has(v));
    if (missing.length) return { ok: false, reason: `SELECTION_MISSING ${missing.join('/')}` };
  }
  return { ok: true, reason: 'COMPATIBLE' };
}

const refsIn = (v) => [...JSON.stringify(v ?? '').matchAll(/\{\{ref:([a-z0-9_]+)\}\}|"ref":"([a-z0-9_]+)"/g)].map((m) => m[1] || m[2]);

/**
 * automationsActive: true (copia de pruebas, comportamiento historico) crea y deja activas las automatizaciones.
 * false (produccion): las crea APAGADAS y, al repetir, nunca toca su estado activo (no reapaga lo que se habilito a mano).
 */
async function applyManifest(odoo, { apply = false, log = () => {}, automationsActive = true } = {}) {
  const plan = { mode: apply ? 'apply' : 'dry-run', create: [], update: [], adopt: [], reuse: [], blocked: [], warnings: [] };
  const ids = new Map(); // xmlid NS -> id
  const ours = new Set(); // `${model}:${id}`
  let fakeId = 0;

  // 1. dependencias
  const present = new Set((await odoo.searchRead('ir.model', [['model', 'in', [...REQUIRED_MODELS, ...MODELS.map((m) => m.model)]]], ['model'])).map((m) => m.model));
  for (const m of REQUIRED_MODELS) if (!present.has(m)) plan.blocked.push({ item: m, reason: 'REQUIRED_MODEL_MISSING' });
  const qFields = await odoo.searchRead('ir.model.fields', [['model', '=', 'survey.question'], ['name', 'in', ['triggering_answer_ids', 'is_page', 'constr_mandatory']]], ['name']);
  if (qFields.length < 3) plan.blocked.push({ item: 'survey.question', reason: 'SURVEY_CAPABILITY_MISSING' });

  // 2. inventario propio
  for (const d of await odoo.searchRead('ir.model.data', [['module', '=', NS]], ['name', 'model', 'res_id'])) { ids.set(d.name, d.res_id); ours.add(`${d.model}:${d.res_id}`); }

  // 3. modelos
  for (const m of MODELS) if (!ids.has(`model_${m.model}`) && present.has(m.model)) plan.blocked.push({ item: m.model, reason: 'MODEL_EXISTS_NOT_OURS' });

  // 4. campos: compatibilidad real
  const pairs = FIELDS.map(fieldSpec);
  const existing = await odoo.searchRead('ir.model.fields', [['model', 'in', [...new Set(pairs.map((f) => f.model))]], ['name', 'in', [...new Set(pairs.map((f) => f.name))]]], ['id', 'model', 'name', 'ttype', 'relation', 'related', 'state', 'selection_ids']);
  const selIds = existing.flatMap((f) => f.selection_ids || []);
  const selRows = selIds.length ? await odoo.searchRead('ir.model.fields.selection', [['id', 'in', selIds]], ['field_id', 'value']) : [];
  const byKey = new Map(existing.map((f) => [`${f.model}.${f.name}`, { ...f, selection_keys: selRows.filter((s) => (Array.isArray(s.field_id) ? s.field_id[0] : s.field_id) === f.id).map((s) => s.value) }]));
  const fieldPlan = [];
  for (const spec of pairs) {
    const ex = byKey.get(`${spec.model}.${spec.name}`);
    const xid = xmlidOfField(spec.model, spec.name);
    const comp = fieldCompatibility(spec, ex);
    if (!comp.ok) { plan.blocked.push({ item: `${spec.model}.${spec.name}`, reason: `FIELD_INCOMPATIBLE ${comp.reason}` }); continue; }
    if (!ex) fieldPlan.push({ spec, action: 'create' });
    else if (ids.has(xid)) fieldPlan.push({ spec, action: 'ok', id: ex.id });
    else if (ex.state === 'manual') fieldPlan.push({ spec, action: 'adopt', id: ex.id });
    else fieldPlan.push({ spec, action: 'reuse', id: ex.id });
  }
  if (plan.blocked.length) { log({ event: 'blocked', blocked: plan.blocked }); return plan; }

  // --- escritura acotada ---
  const guardModel = (model) => { if (!WRITABLE_MODELS.includes(model)) throw new ApplyError('MODEL_NOT_WRITABLE', model); };
  const create = async (model, vals, xmlid) => {
    guardModel(model);
    plan.create.push(xmlid ? `${model}:${xmlid}` : model);
    if (!apply) { fakeId -= 1; if (xmlid) ids.set(xmlid, fakeId); return fakeId; }
    const id = await odoo.create(model, vals);
    ours.add(`${model}:${id}`);
    if (xmlid) { await odoo.create('ir.model.data', { module: NS, name: xmlid, model, res_id: id, noupdate: true }); ids.set(xmlid, id); }
    log({ event: 'created', model, xmlid: xmlid || null, id });
    return id;
  };
  const write = async (model, id, vals, xmlid) => {
    guardModel(model);
    if (!ours.has(`${model}:${id}`)) throw new ApplyError('WRITE_NOT_OURS', `${model}:${id}`);
    plan.update.push(`${model}:${xmlid}`);
    if (apply) await odoo.write(model, [id], vals);
  };
  const adopt = async (model, id, xmlid) => {
    plan.adopt.push(`${model}:${xmlid}`);
    if (apply) await odoo.create('ir.model.data', { module: NS, name: xmlid, model, res_id: id, noupdate: true });
    ids.set(xmlid, id); ours.add(`${model}:${id}`);
  };
  const ext = new Map();
  const extRef = async (full) => {
    if (!ext.has(full)) { const [module, name] = full.split('.'); const r = await odoo.searchRead('ir.model.data', [['module', '=', module], ['name', '=', name]], ['res_id']); if (!r.length) throw new ApplyError('EXTERNAL_REF_MISSING', full); ext.set(full, r[0].res_id); }
    return ext.get(full);
  };
  const modelIds = new Map((await odoo.searchRead('ir.model', [['model', 'in', [...new Set([...pairs.map((f) => f.model), ...SERVER_ACTIONS.map((s) => s.model), ...VIEWS.map((v) => v.model), 'x_report_attempt', 'x_establishment'])]]], ['id', 'model'])).map((m) => [m.model, m.id]));
  const resolve = (s) => s.replace(/\{\{ref:([a-z0-9_]+)\}\}/g, (_, x) => { if (!ids.has(x)) throw new ApplyError('REF_UNRESOLVED', x); return String(ids.get(x)); });
  /** upsert por xmlid; si falta el xmlid adopta un unico registro por clave natural (recuperacion de ejecucion parcial). */
  const upsert = async (model, xmlid, vals, natural) => {
    if (ids.has(xmlid)) { await write(model, ids.get(xmlid), vals, xmlid); return ids.get(xmlid); }
    const found = natural ? await odoo.searchRead(model, natural, ['id']) : [];
    if (found.length > 1) throw new ApplyError('NATURAL_KEY_AMBIGUOUS', `${model}:${xmlid}`);
    if (found.length === 1) { await adopt(model, found[0].id, xmlid); await write(model, found[0].id, vals, xmlid); return found[0].id; }
    return create(model, vals, xmlid);
  };

  // modelos
  const createdModels = [];
  for (const m of MODELS) {
    const xid = `model_${m.model}`;
    if (!ids.has(xid)) { const id = await create('ir.model', { name: m.name, model: m.model, state: 'manual' }, xid); modelIds.set(m.model, id); createdModels.push(m.model); }
  }
  // Odoo crea x_name automaticamente en cada modelo nuevo: se adopta (si es compatible) en lugar de duplicarlo
  if (apply && createdModels.length) {
    const auto = await odoo.searchRead('ir.model.fields', [['model', 'in', createdModels]], ['id', 'model', 'name', 'ttype', 'relation', 'related', 'state']);
    for (const f of fieldPlan) {
      const ex = f.action === 'create' && auto.find((a) => a.model === f.spec.model && a.name === f.spec.name);
      if (!ex) continue;
      const comp = fieldCompatibility(f.spec, ex);
      if (!comp.ok) throw new ApplyError('AUTO_FIELD_INCOMPATIBLE', `${f.spec.model}.${f.spec.name} ${comp.reason}`);
      Object.assign(f, { action: 'adopt', id: ex.id });
    }
  }
  // campos
  for (const f of fieldPlan) {
    const xid = xmlidOfField(f.spec.model, f.spec.name);
    if (f.action === 'reuse') { plan.reuse.push(`${f.spec.model}.${f.spec.name}`); continue; }
    if (f.action === 'ok') continue;
    if (f.action === 'adopt') { await adopt('ir.model.fields', f.id, xid); await write('ir.model.fields', f.id, { field_description: f.spec.label, required: !!f.spec.required }, xid); continue; }
    const s = f.spec;
    const vals = { model_id: modelIds.get(s.model), name: s.name, ttype: s.ttype, field_description: s.label, state: 'manual' };
    for (const k of ['relation', 'relation_field', 'relation_table', 'column1', 'column2', 'related', 'compute', 'depends', 'on_delete']) if (s[k]) vals[k] = s[k];
    if (s.required) vals.required = true;
    if (s.readonly) vals.readonly = true;
    if (s.store !== undefined) vals.store = s.store;
    if (s.selection) vals.selection_ids = s.selection.map((x) => [0, 0, x]);
    if (s.groups) vals.groups = [[6, 0, await Promise.all(s.groups.map(extRef))]];
    await create('ir.model.fields', vals, xid);
  }
  // permisos
  for (const a of ACLS) {
    await upsert('ir.model.access', a.xmlid, { name: `ath_${a.xmlid}`, model_id: modelIds.get(a.model), group_id: await extRef(a.group), perm_read: !!a.perms[0], perm_write: !!a.perms[1], perm_create: !!a.perms[2], perm_unlink: !!a.perms[3] }, [['name', '=', `ath_${a.xmlid}`]]);
  }
  // encuesta: se crea antes de las acciones (sa_invite la busca por xmlid en tiempo de ejecucion)
  const surveyId = await upsert('survey.survey', SURVEY.xmlid, SURVEY.vals, [['title', '=', SURVEY.vals.title]]);
  const questions = surveyQuestions();
  const qIds = new Map();
  let seq = 0;
  for (const q of questions) {
    seq += 1;
    const xid = `q_${q.key}`;
    const base = { title: q.title, sequence: seq };
    if (q.page) Object.assign(base, { is_page: true });
    else Object.assign(base, { question_type: q.type, constr_mandatory: !!q.mandatory });
    if (ids.has(xid)) {
      const qid = ids.get(xid);
      const vals = { ...base };
      if (q.answers && apply) {
        const cur = await odoo.searchRead('survey.question.answer', [['question_id', '=', qid]], ['id', 'value', 'sequence'], { order: 'sequence, id' });
        if (cur.length !== q.answers.length) throw new ApplyError('ANSWERS_DRIFT', q.key);
        const cmds = cur.map((c, i) => (c.value !== q.answers[i] ? [1, c.id, { value: q.answers[i], sequence: i + 1 }] : null)).filter(Boolean);
        if (cmds.length) vals.suggested_answer_ids = cmds;
      }
      await write('survey.question', qid, vals, xid); qIds.set(q.key, qid); continue;
    }
    const vals = { ...base, survey_id: surveyId };
    if (q.answers) vals.suggested_answer_ids = q.answers.map((v, i) => [0, 0, { value: v, sequence: i + 1 }]);
    qIds.set(q.key, await upsert('survey.question', xid, vals, apply && surveyId > 0 ? [['survey_id', '=', surveyId], ['title', '=', q.title]] : null));
  }
  // condiciones: acompanante k visible si "Numero de acompanantes" >= k
  if (apply) {
    const countAnswers = await odoo.searchRead('survey.question.answer', [['question_id', '=', qIds.get('p_companions')]], ['id', 'value']);
    const byMin = new Map();
    for (const q of questions.filter((x) => x.triggerKey)) {
      if (!byMin.has(q.triggerMin)) byMin.set(q.triggerMin, []);
      byMin.get(q.triggerMin).push(qIds.get(q.key));
    }
    for (const [min, qs] of byMin) {
      const trig = countAnswers.filter((a) => Number(a.value) >= min).map((a) => a.id);
      if (trig.length !== 22 - min) throw new ApplyError('TRIGGER_ANSWERS_UNEXPECTED', String(min));
      for (const id of qs) if (!ours.has(`survey.question:${id}`)) throw new ApplyError('WRITE_NOT_OURS', `survey.question:${id}`);
      plan.update.push(`survey.question:triggers>=${min}`);
      await odoo.write('survey.question', qs, { triggering_answer_ids: [[6, 0, trig]] });
    }
  } else plan.update.push('survey.question:triggers');

  // acciones de servidor
  for (const s of SERVER_ACTIONS) {
    const vals = { name: s.name, model_id: modelIds.get(s.model), state: 'code', code: s.code };
    if (s.bind) Object.assign(vals, { binding_model_id: modelIds.get(s.model), binding_type: 'action', binding_view_types: 'list,form' });
    // grupos que pueden ejecutarla (Odoo 19: group_ids). Sin grupo, Odoo exige escritura sobre el modelo.
    if (s.groups) vals.group_ids = [[6, 0, await Promise.all(s.groups.map(extRef))]];
    await upsert('ir.actions.server', s.xmlid, vals, [['name', '=', s.name]]);
  }
  // automatizaciones
  for (const a of AUTOMATIONS) {
    const trig = a.triggerFields.length ? (await odoo.searchRead('ir.model.fields', [['model', '=', a.model], ['name', 'in', a.triggerFields]], ['id'])).map((f) => f.id) : [];
    const vals = { name: a.name, model_id: modelIds.get(a.model), trigger: a.trigger, trigger_field_ids: [[6, 0, trig]], filter_domain: a.domain || false, action_server_ids: [[6, 0, [ids.get(a.action)]]] };
    if (automationsActive) vals.active = true;
    else if (!ids.has(a.xmlid)) {
      // apagada al nacer; si existe por nombre sin xmlid (ejecucion parcial) se adopta sin tocar su estado
      const byName = await odoo.searchRead('base.automation', [['name', '=', a.name], ['active', 'in', [true, false]]], ['id']);
      if (!byName.length) vals.active = false;
    }
    await upsert('base.automation', a.xmlid, vals, [['name', '=', a.name]]);
  }
  // vistas, ventanas y menus con orden por dependencias
  const items = [
    ...VIEWS.map((v) => ({ xmlid: v.xmlid, deps: refsIn(v.arch), run: () => upsert('ir.ui.view', v.xmlid, { name: v.name, model: v.model, type: v.type, mode: 'primary', priority: v.priority, arch: resolve(v.arch) }, [['name', '=', v.name], ['model', '=', v.model]]) })),
    ...WINDOW_ACTIONS.map((w) => ({ xmlid: w.xmlid, deps: [...w.views, ...(w.search ? [w.search] : [])], run: () => upsert('ir.actions.act_window', w.xmlid, {
      name: w.name, res_model: w.model, view_mode: w.view_mode || 'list,form', target: w.target || 'current', domain: w.domain || false,
      search_view_id: w.search ? ids.get(w.search) : false,
      view_ids: [[5, 0, 0], ...w.views.map((v, i) => [0, 0, { sequence: i + 1, view_mode: VIEWS.find((x) => x.xmlid === v).type, view_id: ids.get(v) }])],
    }, [['name', '=', w.name], ['res_model', '=', w.model]]) })),
    ...MENUS.map((m) => ({ xmlid: m.xmlid, deps: [m.parent, m.action].filter(Boolean), run: async () => upsert('ir.ui.menu', m.xmlid, { name: m.name, sequence: m.sequence, parent_id: m.parent ? ids.get(m.parent) : false, action: m.action ? `ir.actions.act_window,${ids.get(m.action)}` : false }, [['name', '=', m.name], ['parent_id', '=', m.parent ? ids.get(m.parent) : false]]) })),
  ];
  let pending = items;
  while (pending.length) {
    const ready = pending.filter((it) => it.deps.every((d) => ids.has(d)));
    if (!ready.length) throw new ApplyError('DEPENDENCY_CYCLE', pending.map((p) => p.xmlid).join(','));
    for (const it of ready) await it.run();
    pending = pending.filter((it) => !ready.includes(it));
  }
  log({ event: 'done', mode: plan.mode, created: plan.create.length, updated: plan.update.length, adopted: plan.adopt.length, reused: plan.reuse.length });
  return plan;
}

/** Datos guardados en lo que se instalo (campos propios en modelos existentes y registros de modelos propios). */
async function dataPresence(odoo) {
  const data = await odoo.searchRead('ir.model.data', [['module', '=', NS], ['model', 'in', ['ir.model.fields', 'ir.model']]], ['model', 'res_id']);
  const fields = await odoo.searchRead('ir.model.fields', [['id', 'in', data.filter((d) => d.model === 'ir.model.fields').map((d) => d.res_id)]], ['model', 'name', 'ttype', 'store']);
  const ownModels = MODELS.map((m) => m.model);
  const out = [];
  for (const m of ownModels) { const n = await odoo.count(m, []).catch(() => 0); if (n) out.push({ model: m, field: '*', records: n }); }
  for (const f of fields) {
    if (ownModels.includes(f.model) || f.store === false || f.ttype === 'one2many') continue;
    const n = await odoo.count(f.model, [[f.name, '!=', false]]).catch(() => 0);
    if (n) out.push({ model: f.model, field: f.name, records: n });
  }
  return out;
}

/** Reversion suave (recomendada): apaga automatizaciones y menus y quita acciones del menu Accion. No borra nada. */
async function disableManifest(odoo, { apply = false } = {}) {
  const data = await odoo.searchRead('ir.model.data', [['module', '=', NS], ['model', 'in', ['base.automation', 'ir.ui.menu', 'ir.actions.server']]], ['model', 'res_id']);
  const by = (m) => data.filter((d) => d.model === m).map((d) => d.res_id);
  const ops = [['base.automation', by('base.automation'), { active: false }], ['ir.ui.menu', by('ir.ui.menu'), { active: false }], ['ir.actions.server', by('ir.actions.server'), { binding_model_id: false }]];
  if (apply) for (const [m, ids, v] of ops) if (ids.length) await odoo.write(m, ids, v);
  return { mode: apply ? 'disable' : 'disable-dry-run', changes: ops.map(([m, ids]) => ({ model: m, count: ids.length })) };
}

/**
 * Reversion dura: borra SOLO registros con xmlid NS, en orden inverso. Si hay datos, exige `preserve`
 * (exportacion previa) y la llama ANTES de borrar; sin ella se detiene (no borra historicos sin respaldo).
 */
async function rollbackManifest(odoo, { apply = false, log = () => {}, preserve = null } = {}) {
  const order = ['ir.ui.menu', 'ir.actions.act_window', 'ir.ui.view', 'base.automation', 'ir.actions.server', 'survey.question', 'survey.survey', 'ir.model.access', 'ir.model.fields', 'ir.model'];
  const data = await odoo.searchRead('ir.model.data', [['module', '=', NS]], ['id', 'name', 'model', 'res_id']);
  const present = await dataPresence(odoo);
  if (apply && present.length) {
    if (!preserve) throw new ApplyError('ROLLBACK_DATA_PRESENT', present.map((p) => `${p.model}.${p.field}:${p.records}`).join(','));
    await preserve(present);
  }
  const out = [];
  for (const model of order) {
    const rows = data.filter((d) => d.model === model);
    if (!rows.length) continue;
    const live = (await odoo.searchRead(model, [['id', 'in', rows.map((r) => r.res_id)]], ['id'])).map((r) => r.id);
    out.push({ model, count: live.length });
    if (apply && live.length) { await odoo.unlink(model, live); log({ event: 'unlinked', model, count: live.length }); }
  }
  if (apply && data.length) await odoo.unlink('ir.model.data', data.map((d) => d.id));
  return { mode: apply ? 'rollback' : 'rollback-dry-run', remove: out, dataPresent: present };
}

/** Respaldo de configuracion antes de desplegar (sin datos personales). */
async function snapshotConfig(odoo) {
  const models = [...new Set(FIELDS.map((f) => f[0]))];
  const fields = await odoo.searchRead('ir.model.fields', [['model', 'in', models], ['name', '=like', 'x_%']], ['model', 'name', 'ttype', 'relation', 'state']);
  const autos = await odoo.searchRead('base.automation', [['active', '=', true], ['model_name', 'in', models]], ['id', 'name', 'model_name', 'trigger']);
  const ns = await odoo.searchRead('ir.model.data', [['module', '=', NS]], ['name', 'model', 'res_id']);
  return { takenAt: new Date().toISOString(), customFields: fields, activeAutomations: autos, inventory: ns };
}

/** Validacion posterior: la simulacion no debe crear nada y todo lo propio debe estar activo. */
async function verifyDeployment(odoo, { expectActive = true } = {}) {
  const plan = await applyManifest(odoo, { automationsActive: expectActive });
  const autos = await odoo.searchRead('base.automation', [['active', 'in', [true, false]], ['name', 'in', AUTOMATIONS.map((a) => a.name)]], ['name', 'active']);
  const checks = [
    { id: 'V1_sin_creaciones_pendientes', ok: plan.create.length === 0 && plan.blocked.length === 0, detail: `${plan.create.length}/${plan.blocked.length}` },
    expectActive
      ? { id: 'V2_automatizaciones_activas', ok: autos.length === AUTOMATIONS.length && autos.every((a) => a.active), detail: autos.length }
      : { id: 'V2_automatizaciones_presentes', ok: autos.length === AUTOMATIONS.length, detail: autos.map((a) => `${a.name}:${a.active ? 'activa' : 'apagada'}`).join(' | ') },
  ];
  return { ok: checks.every((c) => c.ok), checks };
}

/**
 * Contenido de PRODUCCION antes del despliegue minimo TRA Grupo 1 (2026-11-24): exactamente lo que instalo el
 * manifiesto de main e93ea57 (huella 6ead35ac6e33321f) en los tres objetos que cambian. Comprobado el 24/11/2026 en
 * atheron1 por sha256 (accion 2040, vistas 6872 y 6873). Sirve para detectar deriva antes de escribir y como
 * contenido de reversion. Generado desde deploy/sire-tra-manifest.json de e93ea57; no editar a mano.
 */
const DELTA_BASE = Object.freeze({
 "manifestFingerprint": "6ead35ac6e33321f",
 "commit": "e93ea57",
 "serverActions": {
  "sa_amount_confirm": "if not records:\n    raise UserError('Seleccione un importe.')\nif len(records) != 1:\n    raise UserError('Confirme un importe a la vez.')\nr = records\ntoday = (datetime.datetime.utcnow() - datetime.timedelta(hours=5)).date()\nerr = False\nif r.x_state == 'confirmado':\n    err = 'ya está confirmado'\nelif r.x_state == 'anulado':\n    err = 'está anulado; registre uno nuevo'\nelif not r.x_amount or r.x_amount <= 0:\n    err = 'falta el importe efectivamente pagado'\nelif not r.x_currency_id:\n    err = 'falta la moneda'\nelif r.x_currency_id.name != 'COP':\n    err = 'TRA exige el valor en pesos colombianos (COP)'\nelif not r.x_cutoff_date:\n    err = 'falta la fecha de corte'\nelif r.x_cutoff_date > today:\n    err = 'la fecha de corte no puede ser futura'\nelif not r.x_evidence_kind or not (r.x_evidence_ref or '').strip() or not r.x_evidence or not (r.x_evidence_name or '').strip():\n    err = 'falta la evidencia: tipo, referencia y archivo'\nelif env['x_tra_amount'].search_count([('x_sale_order_id', '=', r.x_sale_order_id.id), ('x_state', '=', 'confirmado'), ('id', '!=', r.id)]):\n    err = 'la reserva ya tiene un importe confirmado; anúlelo antes'\nif err:\n    raise UserError('No se confirmó el importe: %s.' % err)\nr.sudo().write({'x_state': 'confirmado', 'x_confirmed_by': env.user.id, 'x_confirmed_at': datetime.datetime.now()})"
 },
 "views": {
  "view_amount_form": "<form string=\"Importe pagado (TRA)\">\n<header><button name=\"{{ref:sa_amount_confirm}}\" type=\"action\" string=\"Confirmar con evidencia\" class=\"btn-primary\" invisible=\"x_state in ('confirmado', 'anulado')\"/><button name=\"{{ref:sa_amount_void}}\" type=\"action\" string=\"Anular\" invisible=\"x_state == 'anulado'\"/><field name=\"x_state\" widget=\"statusbar\" readonly=\"1\"/></header>\n<sheet><group>\n<group string=\"Importe\"><field name=\"x_sale_order_id\" options=\"{'no_create': True}\"/><field name=\"x_amount\"/><field name=\"x_currency_id\" options=\"{'no_create': True}\"/><field name=\"x_cutoff_date\"/></group>\n<group string=\"Evidencia\"><field name=\"x_evidence_kind\"/><field name=\"x_evidence_ref\"/><field name=\"x_evidence\" filename=\"x_evidence_name\"/><field name=\"x_evidence_name\" invisible=\"1\"/></group>\n<group string=\"Confirmación\"><field name=\"x_confirmed_by\" readonly=\"1\"/><field name=\"x_confirmed_at\" readonly=\"1\"/><field name=\"x_name\"/><field name=\"x_note\"/></group>\n</group></sheet>\n</form>",
  "view_amount_list": "<list string=\"Importes pagados (TRA)\"><field name=\"x_sale_order_id\"/><field name=\"x_amount\"/><field name=\"x_currency_id\"/><field name=\"x_cutoff_date\"/><field name=\"x_evidence_kind\"/><field name=\"x_evidence_ref\"/><field name=\"x_state\"/><field name=\"x_confirmed_by\"/><field name=\"x_confirmed_at\"/></list>"
 }
});


/**
 * Despliegue MINIMO TRA Grupo 1 (2026-11-24, PR #124): solo los cinco objetos que cambian frente a produccion.
 *  - crear 2 campos: x_tra_amount.x_excludes_taxes y x_tra_amount.x_covers_all_guests (booleanos);
 *  - reescribir el codigo de la accion sa_amount_confirm;
 *  - reescribir la arquitectura de las vistas view_amount_form y view_amount_list.
 * No toca nada mas. El aplicador completo reescribe tambien las automatizaciones, y Odoo recalcula su cron al
 * escribirlas; este procedimiento lo evita.
 *
 * planDelta: solo lecturas. Bloquea si algun objeto no es el esperado (ni el contenido de main ni el de la rama):
 *   deriva = alguien lo cambio; no se escribe encima. Devuelve el respaldo exacto de lo que se va a reemplazar.
 * applyDelta: exige un plan limpio de la misma sesion. Orden: campos, accion, vistas (las vistas usan los campos).
 * revertDelta: devuelve accion y vistas al respaldo si siguen con el contenido de la rama. Los dos campos no se borran
 *   (quedan sin uso); borrarlos solo con orden expresa y sin importes registrados.
 */
const DELTA_ID = 'tra-grupo1-2026-11-24';
const DELTA = Object.freeze({
  model: 'x_tra_amount',
  fields: Object.freeze(['x_excludes_taxes', 'x_covers_all_guests']),
  serverActions: Object.freeze(['sa_amount_confirm']),
  views: Object.freeze(['view_amount_form', 'view_amount_list']),
});

class DeltaError extends Error { constructor(code, detail) { super(code); this.code = code; this.detail = detail; } }

const REF_RE = /\{\{ref:([a-z0-9_]+)\}\}/g;
const refsOf = (s) => [...s.matchAll(REF_RE)].map((m) => m[1]);
const targetAction = (x) => SERVER_ACTIONS.find((s) => s.xmlid === x).code;
const targetView = (x) => VIEWS.find((v) => v.xmlid === x).arch;

async function planDelta(odoo) {
  const plan = { id: DELTA_ID, base: DELTA_BASE.commit, changes: [], done: [], blocked: [], backup: { delta: DELTA_ID, takenAt: new Date().toISOString(), actions: [], views: [], fieldsAbsent: [] } };
  const block = (item, reason) => plan.blocked.push({ item, reason });
  const viewRefs = DELTA.views.flatMap((v) => [...refsOf(targetView(v)), ...refsOf(DELTA_BASE.views[v])]);
  const names = [...new Set([`model_${DELTA.model}`, ...DELTA.fields.map((f) => xmlidOfField(DELTA.model, f)), ...DELTA.serverActions, ...DELTA.views, ...viewRefs])];
  const imd = await odoo.searchRead('ir.model.data', [['module', '=', NS], ['name', 'in', names]], ['name', 'model', 'res_id']);
  const ids = new Map(imd.map((d) => [d.name, d.res_id]));
  if (!ids.has(`model_${DELTA.model}`)) block(DELTA.model, 'MODEL_NOT_OURS');

  // 1. campos
  const existing = await odoo.searchRead('ir.model.fields', [['model', '=', DELTA.model], ['name', 'in', [...DELTA.fields]]], ['id', 'name', 'ttype']);
  for (const name of DELTA.fields) {
    const spec = FIELDS.find((f) => f[0] === DELTA.model && f[1] === name);
    if (!spec) { block(name, 'FIELD_NOT_IN_MANIFEST'); continue; }
    const ex = existing.find((f) => f.name === name);
    const xmlid = xmlidOfField(DELTA.model, name);
    if (!ex) { plan.changes.push({ kind: 'create_field', model: DELTA.model, name, ttype: spec[2], label: spec[3], xmlid }); plan.backup.fieldsAbsent.push(name); }
    else if (ids.get(xmlid) === ex.id && ex.ttype === spec[2]) plan.done.push(`field:${name}`);
    else block(`${DELTA.model}.${name}`, 'FIELD_EXISTS_NOT_OURS');
  }
  // 2. accion
  for (const xmlid of DELTA.serverActions) {
    if (!ids.has(xmlid)) { block(xmlid, 'NOT_INSTALLED'); continue; }
    const [rec] = await odoo.searchRead('ir.actions.server', [['id', '=', ids.get(xmlid)]], ['id', 'code']);
    if (!rec) block(xmlid, 'NOT_FOUND');
    else if (rec.code === targetAction(xmlid)) plan.done.push(`action:${xmlid}`);
    else if (rec.code === DELTA_BASE.serverActions[xmlid]) { plan.changes.push({ kind: 'write_action', xmlid, id: rec.id }); plan.backup.actions.push({ xmlid, id: rec.id, code: rec.code }); }
    else block(xmlid, 'DRIFT');
  }
  // 3. vistas (arch_db se guarda tal cual: se compara con la plantilla resuelta con los ids de produccion)
  const resolve = (s) => s.replace(REF_RE, (_, x) => { if (!ids.has(x)) throw new DeltaError('REF_MISSING', x); return String(ids.get(x)); });
  for (const xmlid of DELTA.views) {
    if (!ids.has(xmlid)) { block(xmlid, 'NOT_INSTALLED'); continue; }
    let base; let target;
    try { base = resolve(DELTA_BASE.views[xmlid]); target = resolve(targetView(xmlid)); } catch (e) { block(xmlid, `${e.code || 'REF'}:${e.detail || ''}`); continue; }
    const [rec] = await odoo.searchRead('ir.ui.view', [['id', '=', ids.get(xmlid)]], ['id', 'arch_db']);
    if (!rec) block(xmlid, 'NOT_FOUND');
    else if (rec.arch_db === target) plan.done.push(`view:${xmlid}`);
    else if (rec.arch_db === base) { plan.changes.push({ kind: 'write_view', xmlid, id: rec.id, arch: target }); plan.backup.views.push({ xmlid, id: rec.id, arch: rec.arch_db }); }
    else block(xmlid, 'DRIFT');
  }
  plan.modelId = ids.get(`model_${DELTA.model}`) || null;
  return plan;
}

async function applyDelta(odoo, plan, { log = () => {} } = {}) {
  if (!plan || plan.id !== DELTA_ID) throw new DeltaError('PLAN_REQUIRED');
  if (plan.blocked.length) throw new DeltaError('PLAN_BLOCKED', plan.blocked);
  const order = { create_field: 0, write_action: 1, write_view: 2 };
  const applied = [];
  for (const c of [...plan.changes].sort((a, b) => order[a.kind] - order[b.kind])) {
    if (c.kind === 'create_field') {
      const id = await odoo.create('ir.model.fields', { model_id: plan.modelId, name: c.name, ttype: c.ttype, field_description: c.label, state: 'manual' });
      await odoo.create('ir.model.data', { module: NS, name: c.xmlid, model: 'ir.model.fields', res_id: id, noupdate: true });
      applied.push(`field:${c.name}:${id}`);
    } else if (c.kind === 'write_action') {
      await odoo.write('ir.actions.server', [c.id], { code: targetAction(c.xmlid) });
      applied.push(`action:${c.xmlid}:${c.id}`);
    } else if (c.kind === 'write_view') {
      await odoo.write('ir.ui.view', [c.id], { arch: c.arch });
      applied.push(`view:${c.xmlid}:${c.id}`);
    }
    log({ event: 'delta_applied', item: applied[applied.length - 1] });
  }
  return { id: DELTA_ID, applied };
}

/** Comprobacion posterior: nada pendiente ni bloqueado. */
async function verifyDelta(odoo) {
  const plan = await planDelta(odoo);
  return { ok: plan.changes.length === 0 && plan.blocked.length === 0, done: plan.done, changes: plan.changes.map((c) => `${c.kind}:${c.kind === 'create_field' ? c.name : c.xmlid}`), blocked: plan.blocked };
}

/** Reversion: solo si cada objeto sigue con el contenido de la rama (si no, se detiene sin escribir nada). */
async function revertDelta(odoo, backup) {
  if (!backup || backup.delta !== DELTA_ID) throw new DeltaError('BACKUP_REQUIRED');
  const current = await planDelta(odoo);
  if (current.blocked.length) throw new DeltaError('REVERT_BLOCKED', current.blocked);
  const expected = [...backup.actions.map((a) => `action:${a.xmlid}`), ...backup.views.map((v) => `view:${v.xmlid}`)];
  const notTarget = expected.filter((x) => !current.done.includes(x));
  if (notTarget.length) throw new DeltaError('REVERT_NOT_AT_TARGET', notTarget);
  const reverted = [];
  for (const v of backup.views) { await odoo.write('ir.ui.view', [v.id], { arch: v.arch }); reverted.push(`view:${v.xmlid}`); }
  for (const a of backup.actions) { await odoo.write('ir.actions.server', [a.id], { code: a.code }); reverted.push(`action:${a.xmlid}`); }
  return { id: DELTA_ID, reverted, fieldsKept: backup.fieldsAbsent };
}


/**
 * Cambio minimo del formulario de registro (26/11/2026): anadir la opcion 'Trabajo' a "Motivo principal del viaje".
 *  - Las 7 opciones existentes conservan id y texto. Solo 'Otro' cambia de posicion para seguir siendo la ultima
 *    (secuencia +1).
 *  - 'Trabajo' se crea sin marcar como correcta ni por defecto: el formulario no preselecciona respuestas.
 *  - No toca respuestas ya recibidas.
 * planMotivo: solo lecturas; bloquea si las opciones actuales no son exactamente las esperadas (deriva).
 * applyMotivo: una sola escritura sobre la pregunta (crear 'Trabajo' + secuencia de 'Otro').
 * revertMotivo: devuelve 'Otro' a su secuencia y borra 'Trabajo' SOLO si ninguna respuesta lo usa. Solo con orden expresa.
 */
const MOTIVO_DELTA_ID = 'tra-motivo-trabajo-2026-11-26';
const MOTIVO_NEW = 'Trabajo';
const MOTIVO_BASE = Object.freeze(REASONS.filter((r) => r !== MOTIVO_NEW));
const MOTIVO_TARGET = REASONS;

class MotivoError extends Error { constructor(code, detail) { super(code); this.code = code; this.detail = detail; } }

async function readQuestion(odoo) {
  const [d] = await odoo.searchRead('ir.model.data', [['module', '=', NS], ['name', '=', 'q_p_reason']], ['res_id']);
  if (!d) return { qid: null, answers: [] };
  const answers = await odoo.searchRead('survey.question.answer', [['question_id', '=', d.res_id]], ['id', 'value', 'sequence', 'is_correct'], { order: 'sequence, id' });
  return { qid: d.res_id, answers };
}

async function planMotivo(odoo) {
  const { qid, answers } = await readQuestion(odoo);
  const plan = { id: MOTIVO_DELTA_ID, qid, status: null, blocked: null, change: null, backup: { delta: MOTIVO_DELTA_ID, takenAt: new Date().toISOString(), qid, answers: answers.map(({ id, value, sequence }) => ({ id, value, sequence })) } };
  if (!qid) { plan.blocked = 'PREGUNTA_NO_INSTALADA'; return plan; }
  const values = answers.map((a) => a.value);
  const same = (a, b) => a.length === b.length && a.every((v, i) => v === b[i]);
  if (same(values, MOTIVO_TARGET)) { plan.status = 'ya_aplicado'; return plan; }
  if (!same(values, MOTIVO_BASE)) { plan.blocked = 'DERIVA_OPCIONES'; return plan; }
  const otro = answers[answers.length - 1];
  if (otro.value !== 'Otro') { plan.blocked = 'DERIVA_OPCIONES'; return plan; }
  if (answers.some((a, i) => i > 0 && a.sequence <= answers[i - 1].sequence)) { plan.blocked = 'SECUENCIAS_NO_ORDENADAS'; return plan; }
  plan.status = 'pendiente';
  plan.change = { createValue: MOTIVO_NEW, createSequence: otro.sequence, otroId: otro.id, otroSequence: otro.sequence + 1 };
  return plan;
}

async function applyMotivo(odoo, plan) {
  if (!plan || plan.id !== MOTIVO_DELTA_ID) throw new MotivoError('PLAN_REQUIRED');
  if (plan.blocked) throw new MotivoError('PLAN_BLOCKED', plan.blocked);
  if (plan.status !== 'pendiente') return { id: MOTIVO_DELTA_ID, applied: [] };
  const c = plan.change;
  await odoo.write('survey.question', [plan.qid], { suggested_answer_ids: [[0, 0, { value: c.createValue, sequence: c.createSequence }], [1, c.otroId, { sequence: c.otroSequence }]] });
  return { id: MOTIVO_DELTA_ID, applied: [`answer:${c.createValue}@${c.createSequence}`, `answer:${c.otroId}:sequence=${c.otroSequence}`] };
}

/** Comprobacion posterior. Con el respaldo previo, ademas exige que las 7 opciones anteriores sigan con su id y texto. */
async function verifyMotivo(odoo, backup = null) {
  const plan = await planMotivo(odoo);
  const { answers } = await readQuestion(odoo);
  const trabajo = answers.find((a) => a.value === MOTIVO_NEW);
  const keptIds = !backup || backup.answers.every((b) => answers.some((a) => a.id === b.id && a.value === b.value));
  return { ok: plan.status === 'ya_aplicado' && !plan.blocked && keptIds && !!trabajo && trabajo.is_correct !== true, keptIds, order: answers.map((a) => a.value), trabajoId: trabajo?.id ?? null };
}

/** Reversion (solo con orden expresa): exige que nadie haya respondido 'Trabajo'; no toca ninguna otra opcion. */
async function revertMotivo(odoo, backup) {
  if (!backup || backup.delta !== MOTIVO_DELTA_ID) throw new MotivoError('BACKUP_REQUIRED');
  const { qid, answers } = await readQuestion(odoo);
  if (qid !== backup.qid) throw new MotivoError('PREGUNTA_DISTINTA');
  const trabajo = answers.find((a) => a.value === MOTIVO_NEW);
  const otro = backup.answers.find((a) => a.value === 'Otro');
  if (!trabajo || !otro) throw new MotivoError('REVERT_NOT_AT_TARGET');
  const used = await odoo.searchRead('survey.user_input.line', [['suggested_answer_id', '=', trabajo.id]], ['id'], { limit: 1 });
  if (used.length) throw new MotivoError('TRABAJO_YA_RESPONDIDO');
  await odoo.write('survey.question', [qid], { suggested_answer_ids: [[2, trabajo.id, 0], [1, otro.id, { sequence: otro.sequence }]] });
  return { id: MOTIVO_DELTA_ID, reverted: [`answer:${trabajo.id}:borrada`, `answer:${otro.id}:sequence=${otro.sequence}`] };
}

/** Contenido EXACTO de sa_sire_export en produccion (= main ae56f1c; sha256 0ea6e929...; leido el 06/12/2026). Base de la deriva y de la reversion. */
const BASE_SIRE_EXPORT = "lines = records\nif not lines:\n    raise UserError('Seleccione huéspedes.')\nest = lines.mapped('x_establishment_id')\nif len(est) != 1:\n    raise UserError('Seleccione huéspedes de un solo establecimiento.')\nif not (est.x_sire_export_enabled and est.x_sire_codes_verified):\n    raise UserError('Exportador SIRE deshabilitado: faltan los códigos oficiales del paquete de guía del portal SIRE. Use la Hoja guíada SIRE.')\nfmt = est.x_sire_date_format\nif not (fmt and est.x_sire_company_code and est.x_sire_city_code and est.x_sire_move_in_code and est.x_sire_move_out_code):\n    raise UserError('Faltan en el establecimiento: código de hotel, código de ciudad, códigos de movimiento o formato de fecha.')\ntz = timezone('America/Bogota')\n\ndef local(dt):\n    return timezone('UTC').localize(dt).astimezone(tz)\n\ndef clean(v):\n    return ' '.join(('%s' % (v or '')).replace('\\t', ' ').split()).strip()\n\nrows, errs, claim = [], [], {}\nfor r in lines:\n    if not r.x_is_foreign:\n        errs.append('linea %s: no es extranjero' % r.id)\n        continue\n    if r.x_sire_in_state == 'pendiente':\n        mov, when, f = est.x_sire_move_in_code, r.x_arrived_at, 'x_sire_in_state'\n    elif r.x_sire_out_state == 'pendiente':\n        mov, when, f = est.x_sire_move_out_code, r.x_departed_at, 'x_sire_out_state'\n    else:\n        errs.append('linea %s: sin movimiento SIRE pendiente' % r.id)\n        continue\n    cols = [est.x_sire_company_code, est.x_sire_city_code, r.x_doc_type_id.x_sire_code, r.x_identity_number, r.x_nationality.x_sire_code, r.x_surname_1, r.x_surname_2 or '', r.x_given_names, mov, when and local(when).strftime(fmt), r.x_origin_country_id.x_sire_code, r.x_destination_country_id.x_sire_code, r.x_birth_date and r.x_birth_date.strftime(fmt)]\n    missing = [str(i + 1) for i in (0, 1, 2, 3, 4, 5, 7, 8, 9, 10, 11, 12) if not cols[i]]\n    if missing:\n        errs.append('linea %s: faltan columnas %s' % (r.id, ','.join(missing)))\n        continue\n    rows.append('\\t'.join(clean(c) for c in cols))\n    claim[r.id] = f\nif errs:\n    raise UserError('Archivo no generado.\\n' + '\\n'.join(errs))\nfor r in lines:\n    r.write({'x_lock_rev': (r.x_lock_rev or 0) + 1})\n    if r[claim[r.id]] != 'pendiente':\n        raise UserError('Otro proceso tomó la linea %s; vuelva a intentarlo.' % r.id)\n    r.write({claim[r.id]: 'en_envio', 'x_claim_ref': 'archivo-sire'})\ndata = ('\\r\\n'.join(rows) + '\\r\\n').encode(est.x_sire_encoding or 'utf-8', 'replace')\natt = env['ir.attachment'].create({'name': 'SIRE_%s_%s.txt' % (est.x_code, datetime.datetime.now().strftime('%Y%m%d_%H%M%S')), 'datas': b64encode(data), 'res_model': 'x_establishment', 'res_id': est.id, 'mimetype': 'text/plain'})\naction = {'type': 'ir.actions.act_url', 'url': '/web/content/%s?download=true' % att.id, 'target': 'self'}";


/**
 * Despliegue MINIMO del exportador SIRE (guia oficial del portal, leida el 06/12/2026). Solo toca:
 *  1. el codigo de la accion sa_sire_export (de la version de main a la de esta rama);
 *  2. la configuracion SIRE del establecimiento RNT-235267 (movimiento E/S, fecha dia/mes/ano, codificacion);
 *  3. el codigo SIRE de 5 tipos de documento y de 250 paises (catalogo sire-catalog.json);
 *  4. al final, las banderas "codigos verificados" y "exportador habilitado".
 * No toca el reportante, el titular, automatizaciones, fichas ni reservas. No carga nada al portal SIRE.
 *
 * planSire: solo lecturas. Cada valor actual debe ser el de produccion (vacio o el de main) o ya el objetivo; cualquier
 *   otro valor es deriva y bloquea sin escribir. Devuelve el respaldo exacto de lo que se reemplazaria.
 * applySire: exige un plan limpio. Orden: accion, configuracion, documentos, paises y, por ultimo, banderas.
 * revertSire: solo si todo sigue en el objetivo; apaga primero las banderas y devuelve cada valor del respaldo.
 * El catalogo (sire-catalog.json) se pasa como dato: este modulo va concatenado en el paquete del navegador, sin node:fs.
 */
const SIRE_DELTA_ID = 'sire-exportador-guia-2026-12-07';
class SireDeltaError extends Error { constructor(code, detail) { super(code); this.code = code; this.detail = detail; } }

const SIRE_TARGET_CODE = SERVER_ACTIONS.find((s) => s.xmlid === 'sa_sire_export').code;
const SIRE_EST_CODE = 'RNT-235267';
const SIRE_CONFIG_FIELDS = ['x_sire_move_in_code', 'x_sire_move_out_code', 'x_sire_date_format', 'x_sire_encoding'];
const SIRE_FLAGS = ['x_sire_codes_verified', 'x_sire_export_enabled'];
const sireVal = (x) => (x === false || x === null || x === undefined ? '' : String(x));

async function planSire(odoo, catalog) {
  if (!catalog || !catalog.countries || !catalog.docTypes || !catalog.company || !catalog.city) throw new SireDeltaError('CATALOG_REQUIRED');
  const plan = { id: SIRE_DELTA_ID, changes: [], done: [], blocked: [], backup: { delta: SIRE_DELTA_ID, takenAt: new Date().toISOString(), action: null, est: null, docTypes: [], countries: [] } };
  const block = (item, reason) => plan.blocked.push({ item, reason });
  // 1. accion
  const [imd] = await odoo.searchRead('ir.model.data', [['module', '=', NS], ['name', '=', 'sa_sire_export']], ['res_id']);
  if (!imd) block('sa_sire_export', 'NOT_INSTALLED');
  else {
    const [a] = await odoo.searchRead('ir.actions.server', [['id', '=', imd.res_id]], ['id', 'code']);
    if (!a) block('sa_sire_export', 'NOT_FOUND');
    else if (a.code === SIRE_TARGET_CODE) plan.done.push('action');
    else if (a.code === BASE_SIRE_EXPORT) { plan.changes.push({ kind: 'action', id: a.id }); plan.backup.action = { id: a.id, code: a.code }; }
    else block('sa_sire_export', 'DRIFT');
  }
  // 2. establecimiento
  const ests = await odoo.searchRead('x_establishment', [['x_code', '=', SIRE_EST_CODE]], ['id', 'x_sire_company_code', 'x_sire_city_code', ...SIRE_CONFIG_FIELDS, ...SIRE_FLAGS]);
  if (ests.length !== 1) block(SIRE_EST_CODE, 'ESTABLISHMENT_NOT_UNIQUE');
  else {
    const e = ests[0];
    if (sireVal(e.x_sire_company_code) !== catalog.company || sireVal(e.x_sire_city_code) !== catalog.city) block(SIRE_EST_CODE, 'COMPANY_OR_CITY_DIFFERS');
    const target = { x_sire_move_in_code: catalog.moveIn, x_sire_move_out_code: catalog.moveOut, x_sire_date_format: catalog.dateFormat, x_sire_encoding: catalog.encoding };
    const vals = {};
    for (const f of SIRE_CONFIG_FIELDS) {
      if (sireVal(e[f]) === target[f]) continue;
      if (sireVal(e[f]) !== '') block(`${SIRE_EST_CODE}.${f}`, 'DRIFT');
      else vals[f] = target[f];
    }
    if (Object.keys(vals).length) plan.changes.push({ kind: 'est_config', id: e.id, vals });
    else plan.done.push('est_config');
    const flags = Object.fromEntries(SIRE_FLAGS.filter((f) => e[f] !== true).map((f) => [f, true]));
    if (Object.keys(flags).length) plan.changes.push({ kind: 'est_flags', id: e.id, vals: flags });
    else plan.done.push('est_flags');
    plan.backup.est = { id: e.id, ...Object.fromEntries([...SIRE_CONFIG_FIELDS, ...SIRE_FLAGS].map((f) => [f, e[f] ?? false])) };
  }
  // 3. tipos de documento (por l10n_co_document_code)
  const docs = await odoo.searchRead('l10n_latam.identification.type', [['l10n_co_document_code', 'in', Object.keys(catalog.docTypes)]], ['id', 'l10n_co_document_code', 'x_sire_code']);
  for (const [k, code] of Object.entries(catalog.docTypes)) {
    const found = docs.filter((d) => d.l10n_co_document_code === k);
    if (found.length !== 1) { block(`doc:${k}`, found.length ? 'NOT_UNIQUE' : 'NOT_FOUND'); continue; }
    const d = found[0];
    if (sireVal(d.x_sire_code) === code) plan.done.push(`doc:${k}`);
    else if (sireVal(d.x_sire_code) !== '') block(`doc:${k}`, 'DRIFT');
    else { plan.changes.push({ kind: 'doc', id: d.id, key: k, code }); plan.backup.docTypes.push({ id: d.id, key: k, x_sire_code: d.x_sire_code ?? false }); }
  }
  // 4. paises (por codigo ISO)
  const cs = await odoo.searchRead('res.country', [['code', 'in', Object.keys(catalog.countries)]], ['id', 'code', 'x_sire_code']);
  const byIso = new Map(cs.map((c) => [c.code, c]));
  let pending = 0;
  for (const [iso, code] of Object.entries(catalog.countries)) {
    const c = byIso.get(iso);
    if (!c) { block(`country:${iso}`, 'NOT_FOUND'); continue; }
    if (sireVal(c.x_sire_code) === code) continue;
    if (sireVal(c.x_sire_code) !== '') { block(`country:${iso}`, 'DRIFT'); continue; }
    plan.changes.push({ kind: 'country', id: c.id, iso, code }); plan.backup.countries.push({ id: c.id, iso, x_sire_code: c.x_sire_code ?? false }); pending += 1;
  }
  if (!pending) plan.done.push('countries');
  return plan;
}

async function applySire(odoo, plan, { log = () => {} } = {}) {
  if (!plan || plan.id !== SIRE_DELTA_ID) throw new SireDeltaError('PLAN_REQUIRED');
  if (plan.blocked.length) throw new SireDeltaError('PLAN_BLOCKED', plan.blocked);
  const order = { action: 0, est_config: 1, doc: 2, country: 3, est_flags: 4 };
  const applied = [];
  for (const c of [...plan.changes].sort((a, b) => order[a.kind] - order[b.kind])) {
    if (c.kind === 'action') await odoo.write('ir.actions.server', [c.id], { code: SIRE_TARGET_CODE });
    else if (c.kind === 'est_config' || c.kind === 'est_flags') await odoo.write('x_establishment', [c.id], c.vals);
    else if (c.kind === 'doc') await odoo.write('l10n_latam.identification.type', [c.id], { x_sire_code: c.code });
    else if (c.kind === 'country') await odoo.write('res.country', [c.id], { x_sire_code: c.code });
    applied.push(`${c.kind}:${c.key || c.iso || c.id}`);
    log({ event: 'sire_delta_applied', item: applied[applied.length - 1] });
  }
  return { id: SIRE_DELTA_ID, applied: applied.length, kinds: applied.reduce((m, x) => { const k = x.split(':')[0]; m[k] = (m[k] || 0) + 1; return m; }, {}) };
}

async function verifySire(odoo, catalog) {
  const plan = await planSire(odoo, catalog);
  return { ok: plan.changes.length === 0 && plan.blocked.length === 0, changes: plan.changes.length, blocked: plan.blocked };
}

/** Reversion: solo si todo esta en el objetivo. Apaga primero las banderas y devuelve cada valor del respaldo. */
async function revertSire(odoo, catalog, backup) {
  if (!backup || backup.delta !== SIRE_DELTA_ID) throw new SireDeltaError('BACKUP_REQUIRED');
  const now = await verifySire(odoo, catalog);
  if (!now.ok) throw new SireDeltaError('REVERT_NOT_AT_TARGET', now);
  const done = [];
  if (backup.est) {
    const { id, ...vals } = backup.est;
    await odoo.write('x_establishment', [id], { x_sire_codes_verified: vals.x_sire_codes_verified, x_sire_export_enabled: vals.x_sire_export_enabled });
    await odoo.write('x_establishment', [id], Object.fromEntries(SIRE_CONFIG_FIELDS.map((f) => [f, vals[f]])));
    done.push('est');
  }
  for (const c of backup.countries) await odoo.write('res.country', [c.id], { x_sire_code: c.x_sire_code });
  for (const d of backup.docTypes) await odoo.write('l10n_latam.identification.type', [d.id], { x_sire_code: d.x_sire_code });
  if (backup.action) { await odoo.write('ir.actions.server', [backup.action.id], { code: backup.action.code }); done.push('action'); }
  return { id: SIRE_DELTA_ID, reverted: done, countries: backup.countries.length, docTypes: backup.docTypes.length };
}

/** Codigo EXACTO de sa_map ([SIRE/TRA] Procesar formulario recibido) en main/produccion antes de la correccion de pais y ciudad (08/12/2026). Base de deriva y de reversion. */
const BASE_FORM_MAP = "DOC = {'Cédula de ciudadanía (Colombia)': 'national_citizen_id', 'Tarjeta de identidad (Colombia)': 'id_card', 'Registro civil (Colombia)': 'civil_registration', 'Cédula de extranjería (Colombia)': 'foreign_resident_card', 'Pasaporte': 'passport', 'PEP': 'PEP', 'PPT': 'PPT'}\nnow = datetime.datetime.now()\nFORM_VERSION = 'registro-huespedes v2 (2026-11-08) / aviso de tratamiento de datos v1'\n\ndef clean(v):\n    return ' '.join(('%s' % (v or '')).replace('\\t', ' ').split()).strip()\n\ndef norm(text):\n    t = clean(text).lower()\n    for a, b in (('á', 'a'), ('é', 'e'), ('í', 'i'), ('ó', 'o'), ('ú', 'u'), ('ü', 'u'), ('ñ', 'n'), ('.', ''), (',', ' ')):\n        t = t.replace(a, b)\n    return ' '.join(t.split())\n\n# Catalogo res.country (ISO): nombre en espanol o ingles, o codigo ISO de 2 letras. Alias explicitos y documentados.\n# Nombres que corresponden a mas de un pais: nunca se infieren (Recepcion elige con el huesped).\nAMBIGUOUS = {'congo', 'guinea', 'corea', 'korea', 'sudan', 'samoa', 'islas virgenes', 'virgin islands', 'macedonia'}\nALIAS = {'eeuu': 'US', 'ee uu': 'US', 'usa': 'US', 'estados unidos de america': 'US', 'united states of america': 'US', 'reino unido': 'GB', 'uk': 'GB'}\nINDEX = {}\nfor lang in ('es_419', 'en_US'):\n    for c in env['res.country'].with_context(lang=lang).search([]):\n        for k in (norm(c.name), (c.code or '').lower()):\n            if k:\n                INDEX.setdefault(k, set()).add(c.id)\n\ndef country(text):\n    k = norm(text)\n    if not k:\n        return False\n    if k in AMBIGUOUS:\n        return False\n    if k in ALIAS:\n        return env['res.country'].search([('code', '=', ALIAS[k])], limit=1).id or False\n    found = INDEX.get(k) or set()\n    return list(found)[0] if len(found) == 1 else False\n\ndef city(name):\n    name = clean(name)\n    if not name:\n        return False\n    return env['res.city'].search([('name', '=ilike', name)], limit=1).id or False\n\ndef gtype(b):\n    if not b:\n        return 'adult'\n    age = (now.date() - b).days / 365.25\n    return 'infant' if age < 2 else ('child' if age < 12 else 'adult')\n\ndef parse(ui):\n    keys = dict((d.res_id, d.name[2:]) for d in env['ir.model.data'].sudo().search([('module', '=', '__ath_sire_tra__'), ('model', '=', 'survey.question'), ('name', '=like', 'q_%')]))\n    v = {}\n    for l in ui.user_input_line_ids:\n        k = keys.get(l.question_id.id)\n        if not k or l.skipped:\n            continue\n        if l.answer_type == 'suggestion':\n            v[k] = l.suggested_answer_id.value\n        elif l.answer_type == 'date':\n            v[k] = l.value_date\n        else:\n            v[k] = clean(l.value_char_box)\n    n = int(v.get('p_companions') or 0)\n    consent = v.get('p_consent') == 'Sí, autorizo'\n    common = {'x_residence_city_id': city(v.get('p_res_city')), 'x_residence_text': v.get('p_res_city') or False, 'x_residence_country_id': country(v.get('p_res_country')), 'x_origin_city_id': city(v.get('p_origin_city')), 'x_origin_text': v.get('p_origin_city') or False, 'x_origin_country_id': country(v.get('p_origin_country')), 'x_destination_text': v.get('p_dest') or False, 'x_destination_country_id': country(v.get('p_dest_country')), 'x_travel_reason': v.get('p_reason') or False, 'x_consent': consent, 'x_consent_at': now if consent else False, 'x_data_state': 'recibido', 'x_data_source': 'formulario', 'x_user_input_id': ui.id}\n    out = []\n    for i in range(0, n + 1):\n        p = 'p_' if i == 0 else 'c%s_' % i\n        code = DOC.get(v.get(p + 'doc_type') or '', '-')\n        dt = env['l10n_latam.identification.type'].search([('l10n_co_document_code', '=', code)], limit=1)\n        num = clean(v.get(p + 'doc_num')).upper()\n        vals = dict(common)\n        vals.update({'x_is_main': i == 0, 'x_doc_type_id': dt.id or False, 'x_identity_number': num or False, 'x_given_names': v.get(p + 'given') or False, 'x_surname_1': v.get(p + 'surname1') or False, 'x_surname_2': v.get(p + 'surname2') or False, 'x_nationality': country(v.get(p + 'nationality')), 'x_birth_date': v.get(p + 'birth') or False, 'x_guest_type': gtype(v.get(p + 'birth'))})\n        vals['x_name'] = clean('%s %s %s' % (vals['x_given_names'] or '', vals['x_surname_1'] or '', vals['x_surname_2'] or ''))\n        notes = []\n        for key, field, label in ((p + 'nationality', 'x_nationality', 'nacionalidad'), ('p_res_country', 'x_residence_country_id', 'país de residencia'), ('p_origin_country', 'x_origin_country_id', 'país de procedencia'), ('p_dest_country', 'x_destination_country_id', 'país de destino')):\n            if v.get(key) and not vals[field]:\n                notes.append('no se reconoció %s (%s)' % (label, clean(v.get(key))[:40]))\n        vals['x_last_error'] = ('Revisar: ' + '; '.join(notes)) if notes else False\n        out.append(vals)\n    return out, v\n\ndef apply(ui, guests, answers):\n    order = ui.x_sale_order_id\n    siblings = env['survey.user_input'].search([('x_sale_order_id', '=', order.id)])\n    siblings.write({'x_ath_lock': (ui.x_ath_lock or 0) + 1})\n    for vals in guests:\n        same = None\n        for r in order.x_guest_line_ids:\n            if r.x_doc_type_id.id == vals['x_doc_type_id'] and (r.x_identity_number or '').upper() == (vals['x_identity_number'] or ''):\n                same = r\n                break\n        if same and (same.x_data_state == 'validado' or same.x_arrived_at):\n            same.write({'x_last_error': 'Formulario repetido: no se reemplazaron datos ya validados'})\n        elif same:\n            same.write(vals)\n        else:\n            vals['x_sale_order_id'] = order.id\n            env['x_guests_line'].create(vals)\n    lines = []\n    for k in sorted(answers):\n        lines.append('%s=%s' % (k, answers[k]))\n    snapshot = '\\n'.join(lines)\n    ui.write({'x_ath_snapshot': snapshot, 'x_ath_form_version': FORM_VERSION, 'x_ath_submitted_at': now})\n    ui.user_input_line_ids.unlink()\n    ui.write({'x_ath_state': 'procesado', 'x_ath_processed_at': now, 'x_ath_error': False})\n\nfor ui in records:\n    if ui.x_ath_state != 'invitado' or not ui.x_sale_order_id:\n        continue\n    try:\n        guests, answers = parse(ui)\n    except Exception:\n        ui.write({'x_ath_state': 'error', 'x_ath_error': 'No se pudo interpretar el formulario; respuestas conservadas para revision manual'})\n        guests = None\n    if guests is not None:\n        apply(ui, guests, answers)";


/**
 * Correccion del importador del formulario (sa_map, "[SIRE/TRA] Procesar formulario recibido"), 08/12/2026: pais,
 * departamento y ciudad no se intercambian; gentilicios inequivocos ("Colombiana") se reconocen; ciudades ambiguas,
 * de otro pais o que en realidad son un pais quedan vacias para revision, con el texto original conservado.
 * Solo cambia el CODIGO de esa accion. No reprocesa formularios ya recibidos ni toca fichas existentes.
 *
 * planFormMap: solo lecturas. Base (codigo de main) -> cambio; objetivo -> hecho; otro codigo -> deriva (bloquea).
 * applyFormMap: exige plan limpio con cambio. verifyFormMap: plan sin cambios ni bloqueos.
 * revertFormMap(respaldo): solo si la accion sigue en el objetivo; devuelve el codigo anterior exacto.
 */
const FORM_MAP_DELTA_ID = 'importador-pais-ciudad-2026-12-08';
class FormMapDeltaError extends Error { constructor(code, detail) { super(code); this.code = code; this.detail = detail; } }
const FORM_MAP_TARGET = SERVER_ACTIONS.find((s) => s.xmlid === 'sa_map').code;

async function planFormMap(odoo) {
  const plan = { id: FORM_MAP_DELTA_ID, changes: [], done: [], blocked: [], backup: { delta: FORM_MAP_DELTA_ID, takenAt: new Date().toISOString(), action: null } };
  const [imd] = await odoo.searchRead('ir.model.data', [['module', '=', NS], ['name', '=', 'sa_map']], ['res_id']);
  if (!imd) { plan.blocked.push({ item: 'sa_map', reason: 'NOT_INSTALLED' }); return plan; }
  const [a] = await odoo.searchRead('ir.actions.server', [['id', '=', imd.res_id]], ['id', 'code']);
  if (!a) plan.blocked.push({ item: 'sa_map', reason: 'NOT_FOUND' });
  else if (a.code === FORM_MAP_TARGET) plan.done.push('sa_map');
  else if (a.code === BASE_FORM_MAP) { plan.changes.push({ kind: 'action', id: a.id }); plan.backup.action = { id: a.id, code: a.code }; }
  else plan.blocked.push({ item: 'sa_map', reason: 'DRIFT' });
  return plan;
}

async function applyFormMap(odoo, plan) {
  if (!plan || plan.id !== FORM_MAP_DELTA_ID) throw new FormMapDeltaError('PLAN_REQUIRED');
  if (plan.blocked.length) throw new FormMapDeltaError('PLAN_BLOCKED', plan.blocked);
  for (const c of plan.changes) await odoo.write('ir.actions.server', [c.id], { code: FORM_MAP_TARGET });
  return { id: FORM_MAP_DELTA_ID, applied: plan.changes.length };
}

async function verifyFormMap(odoo) {
  const plan = await planFormMap(odoo);
  return { ok: plan.changes.length === 0 && plan.blocked.length === 0 && plan.done.includes('sa_map'), blocked: plan.blocked };
}

async function revertFormMap(odoo, backup) {
  if (!backup || backup.delta !== FORM_MAP_DELTA_ID || !backup.action) throw new FormMapDeltaError('BACKUP_REQUIRED');
  const now = await verifyFormMap(odoo);
  if (!now.ok) throw new FormMapDeltaError('REVERT_NOT_AT_TARGET', now);
  await odoo.write('ir.actions.server', [backup.action.id], { code: backup.action.code });
  return { id: FORM_MAP_DELTA_ID, reverted: ['sa_map'] };
}

// Generado desde main (manifest.mjs) para detectar deriva. No editar a mano.
const BASE_MOVE_DATE = {"actions":{"sa_reject":{"name":"[SIRE/TRA] Marcar datos no válidos","code":"if not records:\n    raise UserError('Seleccione al menos un registro.')\nfor r in records:\n    if r.x_arrived_at:\n        raise UserError('No se puede invalidar: la llegada ya fue registrada (linea %s).' % r.id)\nrecords.write({'x_data_state': 'rechazado'})"},"sa_arrive":{"name":"[SIRE/TRA] Registrar llegada real","code":"now = datetime.datetime.now()\nLATE = datetime.timedelta(hours=1)\nSLACK = datetime.timedelta(minutes=5)\n\ndef bog(dt):\n    return (dt - datetime.timedelta(hours=5)).strftime('%Y-%m-%d %H:%M') if dt else '-'\n\ndef reason_of(r):\n    return ' '.join(('%s' % (r.x_movement_reason or '')).split())\n\ndef log_line(r, text):\n    entry = '%s | %s | %s' % (bog(now), env.user.name, text)\n    return ((r.x_movement_log + '\\n') if r.x_movement_log else '') + entry\n\ndef note(r, text):\n    r.x_sale_order_id.message_post(body='Registro SIRE/TRA (linea %s): %s' % (r.id, text), message_type='comment', subtype_xmlid='mail.mt_note')\nif not records:\n    raise UserError('Seleccione al menos un registro.')\nerrors = []\nfor r in records:\n    o = r.x_sale_order_id\n    when = r.x_arrival_input\n    if r.x_data_state != 'validado':\n        errors.append('linea %s: datos no validados' % r.id)\n    elif r.x_arrived_at:\n        errors.append('linea %s: llegada ya registrada (para cambiarla use «Corregir hora de llegada/salida»)' % r.id)\n    elif o.state != 'sale' or o.x_reservation_status in ('cancelled', 'no_show'):\n        errors.append('linea %s: reserva no confirmada, cancelada o no-show' % r.id)\n    elif not when:\n        errors.append('linea %s: escriba la hora REAL de llegada (campo «Hora real de llegada»); no se usa la hora actual por defecto' % r.id)\n    elif when > now + SLACK:\n        errors.append('linea %s: la hora real de llegada (%s) es futura' % (r.id, bog(when)))\n    elif not (o.x_checkin and o.x_checkout and o.x_checkin - datetime.timedelta(days=1) <= (when - datetime.timedelta(hours=5)).date() <= o.x_checkout):\n        errors.append('linea %s: la llegada real (%s) está fuera de las fechas de la reserva %s' % (r.id, bog(when), o.name))\n    elif now - when > LATE and not reason_of(r):\n        errors.append('linea %s: registro tardío (llegada %s, captura %s): escriba el motivo' % (r.id, bog(when), bog(now)))\nif errors:\n    raise UserError('No se registró ninguna llegada.\\n' + '\\n'.join(errors))\nfor r in records:\n    when = r.x_arrival_input\n    late = now - when > LATE\n    text = 'llegada real %s (hora Bogotá), capturada %s por %s%s' % (bog(when), bog(now), env.user.name, (' - registro tardío: %s' % reason_of(r)) if late else '')\n    tra = 'pendiente' if r.x_establishment_id.x_tra_mode in ('manual', 'api') else 'no_aplica'\n    r.write({'x_arrived_at': when, 'x_arrival_captured_at': now, 'x_arrival_captured_by': env.user.id, 'x_arrival_input': False, 'x_movement_reason': False, 'x_movement_log': log_line(r, text), 'x_sire_in_state': 'pendiente' if r.x_is_foreign else 'no_aplica', 'x_sire_out_state': 'no_aplica', 'x_tra_state': tra})\n    note(r, text)"},"sa_depart":{"name":"[SIRE/TRA] Registrar salida real","code":"now = datetime.datetime.now()\nLATE = datetime.timedelta(hours=1)\nSLACK = datetime.timedelta(minutes=5)\n\ndef bog(dt):\n    return (dt - datetime.timedelta(hours=5)).strftime('%Y-%m-%d %H:%M') if dt else '-'\n\ndef reason_of(r):\n    return ' '.join(('%s' % (r.x_movement_reason or '')).split())\n\ndef log_line(r, text):\n    entry = '%s | %s | %s' % (bog(now), env.user.name, text)\n    return ((r.x_movement_log + '\\n') if r.x_movement_log else '') + entry\n\ndef note(r, text):\n    r.x_sale_order_id.message_post(body='Registro SIRE/TRA (linea %s): %s' % (r.id, text), message_type='comment', subtype_xmlid='mail.mt_note')\nif not records:\n    raise UserError('Seleccione al menos un registro.')\nerrors = []\nfor r in records:\n    when = r.x_departure_input\n    if not r.x_arrived_at or r.x_departed_at:\n        errors.append('linea %s: sin llegada o ya con salida' % r.id)\n    elif not when:\n        errors.append('linea %s: escriba la hora REAL de salida (campo «Hora real de salida»); no se usa la hora actual por defecto' % r.id)\n    elif when > now + SLACK:\n        errors.append('linea %s: la hora real de salida (%s) es futura' % (r.id, bog(when)))\n    elif when < r.x_arrived_at:\n        errors.append('linea %s: la salida (%s) es anterior a la llegada (%s)' % (r.id, bog(when), bog(r.x_arrived_at)))\n    elif now - when > LATE and not reason_of(r):\n        errors.append('linea %s: registro tardío (salida %s, captura %s): escriba el motivo' % (r.id, bog(when), bog(now)))\nif errors:\n    raise UserError('Salida no registrada.\\n' + '\\n'.join(errors))\nfor r in records:\n    when = r.x_departure_input\n    late = now - when > LATE\n    text = 'salida real %s (hora Bogotá), capturada %s por %s%s' % (bog(when), bog(now), env.user.name, (' - registro tardío: %s' % reason_of(r)) if late else '')\n    r.write({'x_departed_at': when, 'x_departure_captured_at': now, 'x_departure_captured_by': env.user.id, 'x_departure_input': False, 'x_movement_reason': False, 'x_movement_log': log_line(r, text), 'x_sire_out_state': 'pendiente' if r.x_is_foreign else 'no_aplica'})\n    note(r, text)"},"sa_fix_move":{"name":"[SIRE/TRA] Corregir hora de llegada/salida","code":"now = datetime.datetime.now()\nLATE = datetime.timedelta(hours=1)\nSLACK = datetime.timedelta(minutes=5)\n\ndef bog(dt):\n    return (dt - datetime.timedelta(hours=5)).strftime('%Y-%m-%d %H:%M') if dt else '-'\n\ndef reason_of(r):\n    return ' '.join(('%s' % (r.x_movement_reason or '')).split())\n\ndef log_line(r, text):\n    entry = '%s | %s | %s' % (bog(now), env.user.name, text)\n    return ((r.x_movement_log + '\\n') if r.x_movement_log else '') + entry\n\ndef note(r, text):\n    r.x_sale_order_id.message_post(body='Registro SIRE/TRA (linea %s): %s' % (r.id, text), message_type='comment', subtype_xmlid='mail.mt_note')\nif not records:\n    raise UserError('Seleccione al menos un registro.')\nSENT = ('en_envio', 'enviado', 'aceptado', 'incierto')\nerrors = []\nplan = []\nfor r in records:\n    a, d = r.x_arrival_input, r.x_departure_input\n    if not a and not d:\n        errors.append('linea %s: escriba la hora corregida en «Hora real de llegada» o «Hora real de salida»' % r.id)\n        continue\n    if not reason_of(r):\n        errors.append('linea %s: escriba el motivo de la corrección' % r.id)\n        continue\n    if a:\n        if not r.x_arrived_at:\n            errors.append('linea %s: no hay llegada que corregir (use «Registrar llegada real»)' % r.id)\n        elif r.x_tra_state in SENT or r.x_sire_in_state in SENT:\n            errors.append('linea %s: la llegada ya está en reporte (TRA %s / SIRE %s): no se corrige aquí' % (r.id, r.x_tra_state, r.x_sire_in_state))\n        elif a > now + SLACK or (r.x_departed_at and a > r.x_departed_at):\n            errors.append('linea %s: hora de llegada corregida no válida (%s)' % (r.id, bog(a)))\n    if d:\n        if not r.x_departed_at:\n            errors.append('linea %s: no hay salida que corregir (use «Registrar salida real»)' % r.id)\n        elif r.x_sire_out_state in SENT:\n            errors.append('linea %s: la salida ya está en reporte SIRE (%s): no se corrige aquí' % (r.id, r.x_sire_out_state))\n        elif d > now + SLACK or d < (a or r.x_arrived_at):\n            errors.append('linea %s: hora de salida corregida no válida (%s)' % (r.id, bog(d)))\nif errors:\n    raise UserError('No se corrigió ninguna hora.\\n' + '\\n'.join(errors))\nfor r in records:\n    a, d = r.x_arrival_input, r.x_departure_input\n    vals = {'x_arrival_input': False, 'x_departure_input': False, 'x_movement_reason': False}\n    parts = []\n    if a:\n        parts.append('llegada %s -> %s' % (bog(r.x_arrived_at), bog(a)))\n        vals['x_arrived_at'] = a\n    if d:\n        parts.append('salida %s -> %s' % (bog(r.x_departed_at), bog(d)))\n        vals['x_departed_at'] = d\n    text = 'CORRECCIÓN %s por %s - motivo: %s' % ('; '.join(parts), env.user.name, reason_of(r))\n    vals['x_movement_log'] = log_line(r, text)\n    r.write(vals)\n    note(r, text)"},"sa_claim":{"name":"[SIRE/TRA] Reclamar obligación (emisor)","code":"F = {'sire_entrada': 'x_sire_in_state', 'sire_salida': 'x_sire_out_state', 'tra': 'x_tra_state'}\nsystem = env.context.get('ath_system')\nref = env.context.get('ath_run_ref') or ''\nif system not in F or not ref:\n    raise UserError('Parametros de reclamo inválidos')\nf = F[system]\nclaimed = []\nfor r in records:\n    r.write({'x_lock_rev': (r.x_lock_rev or 0) + 1})\n    ok = r[f] == 'pendiente' and bool(r.x_arrived_at)\n    if ok and system == 'tra' and not r.x_is_main:\n        main = r.x_sale_order_id.x_guest_line_ids.filtered(lambda x: x.x_is_main)\n        ok = bool(main) and main[0].x_tra_state == 'aceptado' and bool(main[0].x_tra_external_id)\n    if ok:\n        r.write({f: 'en_envio', 'x_claim_ref': ref})\n        claimed.append(r.id)\naction = {'claimed': claimed}"},"sa_sire_export":{"name":"[SIRE/TRA] Generar archivo SIRE","code":"lines = records\nif not lines:\n    raise UserError('Seleccione huéspedes.')\nest = lines.mapped('x_establishment_id')\nif len(est) != 1:\n    raise UserError('Seleccione huéspedes de un solo establecimiento.')\nif not (est.x_sire_export_enabled and est.x_sire_codes_verified):\n    raise UserError('Exportador SIRE deshabilitado: faltan los códigos oficiales del paquete de guía del portal SIRE. Use la Hoja guíada SIRE.')\nfmt = est.x_sire_date_format\nif not (fmt and est.x_sire_company_code and est.x_sire_city_code and est.x_sire_move_in_code and est.x_sire_move_out_code):\n    raise UserError('Faltan en el establecimiento: código de hotel, código de ciudad, códigos de movimiento o formato de fecha.')\n# Guia oficial del portal SIRE (\"Pasos para reportar la informacion mediante archivo\"): movimiento E/S y fechas dia/mes/ano.\nif (est.x_sire_move_in_code, est.x_sire_move_out_code) != ('E', 'S') or fmt != '%d/%m/%Y':\n    raise UserError('Configuración SIRE distinta de la guía oficial: movimiento debe ser E/S y la fecha día/mes/año (%d/%m/%Y).')\nenc = est.x_sire_encoding or 'utf-8'\ntz = timezone('America/Bogota')\n\ndef local(dt):\n    return timezone('UTC').localize(dt).astimezone(tz)\n\ndef clean(v):\n    return ' '.join(('%s' % (v or '')).replace('\\t', ' ').split()).strip()\n\nrows, errs, claim = [], [], {}\nfor r in lines:\n    if not r.x_is_foreign:\n        errs.append('linea %s: no es extranjero' % r.id)\n        continue\n    if r.x_sire_in_state == 'pendiente':\n        mov, when, f = est.x_sire_move_in_code, r.x_arrived_at, 'x_sire_in_state'\n    elif r.x_sire_out_state == 'pendiente':\n        mov, when, f = est.x_sire_move_out_code, r.x_departed_at, 'x_sire_out_state'\n    else:\n        errs.append('linea %s: sin movimiento SIRE pendiente' % r.id)\n        continue\n    cols = [est.x_sire_company_code, est.x_sire_city_code, r.x_doc_type_id.x_sire_code, r.x_identity_number, r.x_nationality.x_sire_code, r.x_surname_1, r.x_surname_2 or '', r.x_given_names, mov, when and local(when).strftime(fmt), r.x_origin_country_id.x_sire_code, r.x_destination_country_id.x_sire_code, r.x_birth_date and r.x_birth_date.strftime(fmt)]\n    missing = [str(i + 1) for i in (0, 1, 2, 3, 4, 5, 7, 8, 9, 10, 11, 12) if not cols[i]]\n    if missing:\n        errs.append('linea %s: faltan columnas %s' % (r.id, ','.join(missing)))\n        continue\n    # Guia oficial: codigos solo numeros; documento alfanumerico; apellidos y nombres solo letras. Nunca se corrige el\n    # dato: la linea se detiene para que Recepcion la revise contra el documento.\n    vals = [clean(c) for c in cols]\n    bad = ['%s solo números' % (i + 1) for i in (0, 1, 2, 4, 10, 11) if not vals[i].isdigit()]\n    if not vals[3].isalnum():\n        bad.append('4 solo letras y números')\n    elif len(vals[3]) > 20:\n        bad.append('4 máximo 20 caracteres')\n    bad += ['%s solo letras' % (i + 1) for i in (5, 6, 7) if vals[i] and not all(ch.isalpha() or ch == ' ' for ch in vals[i])]\n    bad += ['%s caracteres no representables en %s' % (i + 1, enc) for i in range(len(vals)) if vals[i].encode(enc, 'replace').decode(enc) != vals[i]]\n    if bad:\n        errs.append('linea %s: columna %s' % (r.id, '; '.join(bad)))\n        continue\n    rows.append('\\t'.join(vals))\n    claim[r.id] = f\nif errs:\n    raise UserError('Archivo no generado.\\n' + '\\n'.join(errs))\nfor r in lines:\n    r.write({'x_lock_rev': (r.x_lock_rev or 0) + 1})\n    if r[claim[r.id]] != 'pendiente':\n        raise UserError('Otro proceso tomó la linea %s; vuelva a intentarlo.' % r.id)\n    r.write({claim[r.id]: 'en_envio', 'x_claim_ref': 'archivo-sire'})\ndata = ('\\r\\n'.join(rows) + '\\r\\n').encode(enc)\natt = env['ir.attachment'].create({'name': 'SIRE_%s_%s.txt' % (est.x_code, datetime.datetime.now().strftime('%Y%m%d_%H%M%S')), 'datas': b64encode(data), 'res_model': 'x_establishment', 'res_id': est.id, 'mimetype': 'text/plain'})\naction = {'type': 'ir.actions.act_url', 'url': '/web/content/%s?download=true' % att.id, 'target': 'self'}"},"sa_amount_confirm":{"name":"[SIRE/TRA] Confirmar importe pagado (con evidencia)","code":"if not records:\n    raise UserError('Seleccione un importe.')\nif len(records) != 1:\n    raise UserError('Confirme un importe a la vez.')\nr = records\ntoday = (datetime.datetime.utcnow() - datetime.timedelta(hours=5)).date()\n# salida de la estancia en Bogota (UTC-5): la mas tardia; el costo es definitivo solo despues del check-out\nstay_lines = env['x_guests_line'].sudo().search([('x_sale_order_id', '=', r.x_sale_order_id.id)])\nnot_departed = False\nlast_departure = False\nfor gl in stay_lines:\n    if not gl.x_departed_at:\n        not_departed = True\n    else:\n        dd = (gl.x_departed_at - datetime.timedelta(hours=5)).date()\n        if not last_departure or dd > last_departure:\n            last_departure = dd\nerr = False\nif r.x_state == 'confirmado':\n    err = 'ya está confirmado'\nelif r.x_state == 'anulado':\n    err = 'está anulado; registre uno nuevo'\nelif not r.x_amount or r.x_amount <= 0:\n    err = 'falta el importe efectivamente pagado'\nelif not r.x_currency_id:\n    err = 'falta la moneda'\nelif r.x_currency_id.name != 'COP':\n    err = 'TRA exige el valor en pesos colombianos (COP)'\nelif not r.x_cutoff_date:\n    err = 'falta la fecha de corte'\nelif r.x_cutoff_date > today:\n    err = 'la fecha de corte no puede ser futura'\nelif not r.x_evidence_kind or not (r.x_evidence_ref or '').strip() or not r.x_evidence or not (r.x_evidence_name or '').strip():\n    err = 'falta la evidencia: tipo, referencia y archivo'\nelif not r.x_excludes_taxes:\n    err = 'falta la constancia de que el importe no incluye impuestos (MinCIT, 2-2026-039958)'\nelif not r.x_covers_all_guests:\n    err = 'falta la constancia de que cubre el alojamiento del principal y de todos sus acompañantes'\nelif not stay_lines or not_departed:\n    err = 'la estancia no tiene registrada la salida real de todos los huéspedes; el costo se confirma después del check-out'\nelif r.x_cutoff_date < last_departure:\n    err = 'la fecha de corte es anterior a la salida real de la estancia'\nelif env['x_tra_amount'].search_count([('x_sale_order_id', '=', r.x_sale_order_id.id), ('x_state', '=', 'confirmado'), ('id', '!=', r.id)]):\n    err = 'la reserva ya tiene un importe confirmado; anúlelo antes'\nif err:\n    raise UserError('No se confirmó el importe: %s.' % err)\nr.sudo().write({'x_state': 'confirmado', 'x_confirmed_by': env.user.id, 'x_confirmed_at': datetime.datetime.now()})"}},"views":{"view_guest_form":"<form string=\"Huésped SIRE/TRA\">\n<header>\n<button name=\"{{ref:sa_validate}}\" type=\"action\" string=\"Validar datos\" class=\"btn-primary\" invisible=\"x_data_state not in ('recibido', 'rechazado', 'borrador', False)\"/>\n<button name=\"{{ref:sa_reject}}\" type=\"action\" string=\"Marcar no valido\" invisible=\"x_data_state != 'recibido'\"/>\n<button name=\"{{ref:sa_arrive}}\" type=\"action\" string=\"Registrar llegada real\" class=\"btn-primary\" invisible=\"x_data_state != 'validado' or x_arrived_at\"/>\n<button name=\"{{ref:sa_depart}}\" type=\"action\" string=\"Registrar salida real\" invisible=\"not x_arrived_at or x_departed_at\"/>\n<button name=\"{{ref:sa_fix_move}}\" type=\"action\" string=\"Corregir hora de llegada/salida\" invisible=\"not x_arrived_at\"/>\n<button name=\"{{ref:act_attempt_new}}\" type=\"action\" string=\"Registrar resultado de reporte\" context=\"{'default_x_guest_line_id': id}\" invisible=\"not x_arrived_at\"/>\n<field name=\"x_data_state\" widget=\"statusbar\" statusbar_visible=\"recibido,validado\"/>\n</header>\n<sheet>\n<div class=\"alert alert-warning\" role=\"alert\" invisible=\"not x_date_gap\"><strong>Discrepancia de fechas.</strong> Las fechas que TRA aceptó (entrada <field name=\"x_tra_rep_checkin\" readonly=\"1\" nolabel=\"1\" class=\"oe_inline\"/>, salida <field name=\"x_tra_rep_checkout\" readonly=\"1\" nolabel=\"1\" class=\"oe_inline\"/>) ya no coinciden con la estancia. La aceptación y su comprobante se conservan sin cambios y no se reenvía nada. El procedimiento lo define gerencia.</div>\n<group>\n<group string=\"Identificación\">\n<field name=\"x_sale_order_id\" readonly=\"1\"/>\n<field name=\"x_is_main\" readonly=\"x_data_state == 'validado'\"/>\n<field name=\"x_doc_type_id\" options=\"{'no_create': True}\" readonly=\"x_data_state == 'validado'\"/>\n<field name=\"x_identity_number\" readonly=\"x_data_state == 'validado'\"/>\n<field name=\"x_given_names\" readonly=\"x_data_state == 'validado'\"/>\n<field name=\"x_surname_1\" readonly=\"x_data_state == 'validado'\"/>\n<field name=\"x_surname_2\" readonly=\"x_data_state == 'validado'\"/>\n<field name=\"x_nationality\" options=\"{'no_create': True}\" readonly=\"x_data_state == 'validado'\"/>\n<field name=\"x_birth_date\" readonly=\"x_data_state == 'validado'\"/>\n<field name=\"x_is_foreign\"/>\n</group>\n<group string=\"Viaje y habitación\">\n<field name=\"x_room_resource_id\" options=\"{'no_create': True}\" readonly=\"x_data_state == 'validado'\"/>\n<field name=\"x_establishment_id\" readonly=\"1\"/>\n<field name=\"x_residence_city_id\" options=\"{'no_create': True}\"/>\n<field name=\"x_residence_text\"/>\n<field name=\"x_residence_country_id\" options=\"{'no_create': True}\"/>\n<field name=\"x_origin_city_id\" options=\"{'no_create': True}\"/>\n<field name=\"x_origin_text\"/>\n<field name=\"x_origin_country_id\" options=\"{'no_create': True}\"/>\n<field name=\"x_destination_text\"/>\n<field name=\"x_destination_country_id\" options=\"{'no_create': True}\"/>\n<field name=\"x_travel_reason\"/>\n<field name=\"x_consent\" readonly=\"1\"/>\n<field name=\"x_consent_at\" readonly=\"1\"/>\n</group>\n<group string=\"Estancia real\">\n<field name=\"x_arrival_input\" invisible=\"x_data_state != 'validado'\" help=\"Fecha y hora en que el huésped llegó de verdad. Se escribe antes de pulsar «Registrar llegada real» (o para corregirla).\"/>\n<field name=\"x_departure_input\" invisible=\"not x_arrived_at\" help=\"Fecha y hora en que el huésped salió de verdad. Se escribe antes de pulsar «Registrar salida real» (o para corregirla).\"/>\n<field name=\"x_movement_reason\" invisible=\"x_data_state != 'validado'\" help=\"Obligatorio si se registra más de 1 hora después del movimiento, y en toda corrección.\"/>\n<field name=\"x_arrived_at\" readonly=\"1\"/>\n<field name=\"x_arrival_captured_at\" readonly=\"1\" invisible=\"not x_arrived_at\"/>\n<field name=\"x_arrival_captured_by\" readonly=\"1\" invisible=\"not x_arrived_at\"/>\n<field name=\"x_departed_at\" readonly=\"1\"/>\n<field name=\"x_departure_captured_at\" readonly=\"1\" invisible=\"not x_departed_at\"/>\n<field name=\"x_departure_captured_by\" readonly=\"1\" invisible=\"not x_departed_at\"/>\n<field name=\"x_movement_log\" readonly=\"1\" invisible=\"not x_movement_log\"/>\n</group>\n<group string=\"Reportes\">\n<field name=\"x_sire_in_state\" readonly=\"1\"/>\n<field name=\"x_sire_out_state\" readonly=\"1\"/>\n<field name=\"x_tra_state\" readonly=\"1\"/>\n<field name=\"x_tra_external_id\" readonly=\"1\"/>\n<field name=\"x_tra_rep_checkin\" readonly=\"1\"/>\n<field name=\"x_tra_rep_checkout\" readonly=\"1\"/>\n<field name=\"x_order_checkout\" readonly=\"1\"/>\n<field name=\"x_date_gap\" readonly=\"1\"/>\n<field name=\"x_last_error\" readonly=\"1\"/>\n</group>\n</group>\n<field name=\"x_attempt_ids\" readonly=\"1\"><list><field name=\"create_date\"/><field name=\"x_system\"/><field name=\"x_channel\"/><field name=\"x_result\"/><field name=\"x_external_id\"/><field name=\"x_error_code\"/><field name=\"x_evidence_name\"/></list></field>\n</sheet>\n</form>","view_guest_list":"<list string=\"Huéspedes SIRE/TRA\" create=\"0\" decoration-danger=\"x_tra_state in ('incierto', 'rechazado') or x_sire_in_state in ('incierto', 'rechazado') or x_sire_out_state in ('incierto', 'rechazado')\" decoration-warning=\"x_date_gap != False\" decoration-muted=\"x_data_state == 'rechazado'\">\n<field name=\"x_sale_order_id\"/><field name=\"x_is_main\"/><field name=\"x_given_names\"/><field name=\"x_surname_1\"/><field name=\"x_doc_type_id\"/><field name=\"x_identity_number\"/><field name=\"x_nationality\"/><field name=\"x_room_resource_id\"/><field name=\"x_data_state\"/><field name=\"x_arrived_at\"/><field name=\"x_departed_at\"/><field name=\"x_sire_in_state\"/><field name=\"x_sire_out_state\"/><field name=\"x_tra_state\"/><field name=\"x_date_gap\"/><field name=\"x_last_error\" optional=\"hide\"/>\n</list>","view_guest_search":"<search>\n<field name=\"x_sale_order_id\"/><field name=\"x_identity_number\"/><field name=\"x_surname_1\"/>\n<filter name=\"f_recibidos\" string=\"Por validar\" domain=\"[('x_data_state', '=', 'recibido')]\"/>\n<filter name=\"f_validados\" string=\"Validados sin llegada\" domain=\"[('x_data_state', '=', 'validado'), ('x_arrived_at', '=', False)]\"/>\n<filter name=\"f_alojados\" string=\"Alojados\" domain=\"[('x_arrived_at', '!=', False), ('x_departed_at', '=', False)]\"/>\n<separator/>\n<filter name=\"f_sire_in\" string=\"SIRE entrada por reportar\" domain=\"[('x_sire_in_state', 'in', ('pendiente', 'en_envio', 'enviado'))]\"/>\n<filter name=\"f_sire_out\" string=\"SIRE salida por reportar\" domain=\"[('x_sire_out_state', 'in', ('pendiente', 'en_envio', 'enviado'))]\"/>\n<filter name=\"f_tra\" string=\"TRA por reportar\" domain=\"[('x_tra_state', 'in', ('pendiente', 'en_envio', 'enviado'))]\"/>\n<filter name=\"f_date_gap\" string=\"Discrepancia de fechas\" domain=\"[('x_date_gap', '!=', False)]\"/>\n<filter name=\"f_alerta\" string=\"Incierto o rechazado\" domain=\"['|', '|', ('x_sire_in_state', 'in', ('incierto', 'rechazado')), ('x_sire_out_state', 'in', ('incierto', 'rechazado')), ('x_tra_state', 'in', ('incierto', 'rechazado'))]\"/>\n<group><filter name=\"g_order\" string=\"Reserva\" context=\"{'group_by': 'x_sale_order_id'}\"/></group>\n</search>","view_sire_sheet":"<list string=\"Hoja guíada SIRE (orden del formulario del portal)\" create=\"0\">\n<field name=\"x_sire_in_state\" string=\"Entrada\"/><field name=\"x_arrived_at\" string=\"Fecha entrada\"/><field name=\"x_sire_out_state\" string=\"Salida\"/><field name=\"x_departed_at\" string=\"Fecha salida\"/>\n<field name=\"x_doc_type_id\"/><field name=\"x_identity_number\"/><field name=\"x_birth_date\"/><field name=\"x_surname_1\"/><field name=\"x_surname_2\"/><field name=\"x_given_names\"/><field name=\"x_nationality\"/><field name=\"x_origin_country_id\" string=\"País de procedencia\"/><field name=\"x_destination_country_id\" string=\"País proximo destino\"/>\n</list>"},"computes":{"x_date_gap":{"compute":"for r in self:\n    gap = False\n    rep = r.x_tra_rep_checkout\n    if r.x_tra_state == 'aceptado' and rep:\n        d = r.x_departed_at\n        if d:\n            day = d.date()\n            cur = day if d.hour >= 5 else day.fromordinal(day.toordinal() - 1)\n        else:\n            cur = r.x_sale_order_id.x_checkout\n        if cur and cur > rep:\n            gap = 'prorroga'\n        elif cur and cur < rep:\n            gap = 'anticipada'\n    r['x_date_gap'] = gap","depends":"x_tra_state,x_tra_rep_checkout,x_departed_at,x_sale_order_id.x_checkout"}}};


/**
 * Llegada/salida con FECHA oficial y hora opcional (09/12/2026). TRA (check_in/check_out) y SIRE (fecha del movimiento)
 * piden solo la fecha; el control interno exigia escribir una hora. Ahora se registra la fecha real y, si la hora no esta
 * acreditada, queda "Solo fecha" con evidencia obligatoria. Nunca se inventa una hora; el control no se retira: cambia
 * de "hora obligatoria" a "fecha obligatoria + hora o evidencia".
 *
 * Cambios (solo estos): 7 campos nuevos en x_guests_line; calculo de x_date_gap; 7 acciones; 4 vistas; respaldo de la
 * fecha en fichas que ya tienen hora exacta (fecha de Bogota, precision "hora"). No toca reservas, pagos, TRA ni SIRE.
 *
 * planMoveDate: solo lecturas. Cada objeto: objetivo -> hecho; base de main -> cambio; otro valor -> DERIVA (bloquea).
 * applyMoveDate: exige plan limpio. verifyMoveDate: sin cambios ni bloqueos. revertMoveDate(respaldo): devuelve codigo,
 * vistas y calculo anteriores; los campos nuevos y sus datos se conservan (el codigo anterior no los usa).
 */
const MOVE_DATE_DELTA_ID = 'movimiento-fecha-2026-12-09';
class MoveDateDeltaError extends Error { constructor(code, detail) { super(code); this.code = code; this.detail = detail; } }

const MOVE_DATE_NEW_FIELDS = Object.freeze(['x_arrival_date', 'x_departure_date', 'x_arrival_precision', 'x_departure_precision', 'x_arrival_date_input', 'x_departure_date_input', 'x_movement_evidence']);
const ACTION_IDS = Object.keys(BASE_MOVE_DATE.actions);
const VIEW_IDS = Object.keys(BASE_MOVE_DATE.views);
const target = {
  action: (x) => SERVER_ACTIONS.find((s) => s.xmlid === x),
  view: (x) => VIEWS.find((v) => v.xmlid === x).arch,
  field: (n) => FIELDS.find((f) => f[0] === 'x_guests_line' && f[1] === n),
};
/** Comparacion de vistas tolerante a espacios entre etiquetas (Odoo puede reformatear); cualquier otra diferencia = deriva. */
const norm = (s) => String(s || '').replace(/>\s+</g, '><').replace(/\s+/g, ' ').trim();

async function refIds(odoo) {
  const rows = await odoo.searchRead('ir.model.data', [['module', '=', NS]], ['name', 'model', 'res_id']);
  return new Map(rows.map((r) => [r.name, r]));
}
const resolve = (arch, ids) => arch.replace(/\{\{ref:([a-z0-9_]+)\}\}/g, (_, x) => { if (!ids.has(x)) throw new MoveDateDeltaError('REF_UNRESOLVED', x); return String(ids.get(x).res_id); });

async function planMoveDate(odoo) {
  const plan = { id: MOVE_DATE_DELTA_ID, changes: [], done: [], blocked: [], backfill: 0, backup: { delta: MOVE_DATE_DELTA_ID, takenAt: new Date().toISOString(), actions: [], views: [], computes: [] } };
  const block = (item, reason) => plan.blocked.push({ item, reason });
  const ids = await refIds(odoo);
  // 1. campos nuevos
  const [model] = await odoo.searchRead('ir.model', [['model', '=', 'x_guests_line']], ['id']);
  if (!model) { block('x_guests_line', 'MODEL_NOT_FOUND'); return plan; }
  const existing = await odoo.searchRead('ir.model.fields', [['model', '=', 'x_guests_line'], ['name', 'in', [...MOVE_DATE_NEW_FIELDS, 'x_date_gap', 'x_arrived_at', 'x_departed_at']]], ['id', 'name', 'ttype', 'compute', 'depends']);
  const byName = new Map(existing.map((f) => [f.name, f]));
  for (const n of ['x_arrived_at', 'x_departed_at']) if (!byName.has(n)) block(n, 'NOT_INSTALLED');
  for (const n of MOVE_DATE_NEW_FIELDS) {
    const spec = target.field(n);
    const ex = byName.get(n);
    if (!ex) plan.changes.push({ kind: 'field', name: n, modelId: model.id });
    else if (ex.ttype === spec[2] && ids.has(xmlidOfField('x_guests_line', n))) plan.done.push(`field:${n}`);
    else block(`field:${n}`, 'FIELD_EXISTS_NOT_OURS_OR_INCOMPATIBLE');
  }
  // 2. calculo de x_date_gap
  const gap = byName.get('x_date_gap');
  const gapT = target.field('x_date_gap')[4];
  const gapB = BASE_MOVE_DATE.computes.x_date_gap;
  if (!gap) block('x_date_gap', 'NOT_INSTALLED');
  else if (gap.compute === gapT.compute && gap.depends === gapT.depends) plan.done.push('compute:x_date_gap');
  else if (gap.compute === gapB.compute && gap.depends === gapB.depends) { plan.changes.push({ kind: 'compute', id: gap.id }); plan.backup.computes.push({ id: gap.id, compute: gap.compute, depends: gap.depends }); }
  else block('compute:x_date_gap', 'DRIFT');
  // 3. acciones
  for (const x of ACTION_IDS) {
    const d = ids.get(x);
    if (!d) { block(x, 'NOT_INSTALLED'); continue; }
    const [a] = await odoo.searchRead('ir.actions.server', [['id', '=', d.res_id]], ['id', 'name', 'code']);
    const t = target.action(x);
    if (!a) block(x, 'NOT_FOUND');
    else if (a.code === t.code && a.name === t.name) plan.done.push(`action:${x}`);
    else if (a.code === BASE_MOVE_DATE.actions[x].code || a.code === t.code) { plan.changes.push({ kind: 'action', xmlid: x, id: a.id }); plan.backup.actions.push({ id: a.id, xmlid: x, name: a.name, code: a.code }); }
    else block(`action:${x}`, 'DRIFT');
  }
  // 4. vistas (refs resueltas con los ids reales)
  for (const x of VIEW_IDS) {
    const d = ids.get(x);
    if (!d) { block(x, 'NOT_INSTALLED'); continue; }
    const [v] = await odoo.searchRead('ir.ui.view', [['id', '=', d.res_id]], ['id', 'arch_db']);
    let tArch, bArch;
    try { tArch = resolve(target.view(x), ids); bArch = resolve(BASE_MOVE_DATE.views[x], ids); } catch (e) { block(x, e.code || 'REF'); continue; }
    if (!v) block(x, 'NOT_FOUND');
    else if (norm(v.arch_db) === norm(tArch)) plan.done.push(`view:${x}`);
    else if (norm(v.arch_db) === norm(bArch)) { plan.changes.push({ kind: 'view', xmlid: x, id: v.id, arch: tArch }); plan.backup.views.push({ id: v.id, xmlid: x, arch: v.arch_db }); }
    else block(`view:${x}`, 'DRIFT');
  }
  // 5. respaldo de fechas (solo cuenta; se calcula al aplicar)
  if (byName.has('x_arrival_date')) {
    plan.backfill = (await odoo.searchRead('x_guests_line', ['|', '&', ['x_arrived_at', '!=', false], ['x_arrival_date', '=', false], '&', ['x_departed_at', '!=', false], ['x_departure_date', '=', false]], ['id'])).length;
  } else plan.backfill = (await odoo.searchRead('x_guests_line', ['|', ['x_arrived_at', '!=', false], ['x_departed_at', '!=', false]], ['id'])).length;
  return plan;
}

const bogDay = (utc) => (utc ? new Date(Date.parse(String(utc).replace(' ', 'T') + 'Z') - 5 * 3600e3).toISOString().slice(0, 10) : false);

async function applyMoveDate(odoo, plan, { log = () => {} } = {}) {
  if (!plan || plan.id !== MOVE_DATE_DELTA_ID) throw new MoveDateDeltaError('PLAN_REQUIRED');
  if (plan.blocked.length) throw new MoveDateDeltaError('PLAN_BLOCKED', plan.blocked);
  const applied = [];
  for (const c of plan.changes.filter((x) => x.kind === 'field')) {
    const spec = target.field(c.name);
    const vals = { model_id: c.modelId, name: c.name, ttype: spec[2], field_description: spec[3], state: 'manual' };
    if (spec[4].selection) vals.selection_ids = spec[4].selection.map((s) => [0, 0, s]);
    const id = await odoo.create('ir.model.fields', vals);
    await odoo.create('ir.model.data', { module: NS, name: xmlidOfField('x_guests_line', c.name), model: 'ir.model.fields', res_id: id, noupdate: true });
    applied.push(`field:${c.name}`); log({ event: 'move_date_field', name: c.name, id });
  }
  // respaldo: la fecha de Bogota de cada hora exacta ya registrada (precision "hora"); no se toca ninguna otra cosa
  const rows = await odoo.searchRead('x_guests_line', ['|', '&', ['x_arrived_at', '!=', false], ['x_arrival_date', '=', false], '&', ['x_departed_at', '!=', false], ['x_departure_date', '=', false]], ['id', 'x_arrived_at', 'x_departed_at', 'x_arrival_date', 'x_departure_date']);
  for (const r of rows) {
    const vals = {};
    if (r.x_arrived_at && !r.x_arrival_date) Object.assign(vals, { x_arrival_date: bogDay(r.x_arrived_at), x_arrival_precision: 'hora' });
    if (r.x_departed_at && !r.x_departure_date) Object.assign(vals, { x_departure_date: bogDay(r.x_departed_at), x_departure_precision: 'hora' });
    await odoo.write('x_guests_line', [r.id], vals);
  }
  applied.push(`backfill:${rows.length}`);
  for (const c of plan.changes.filter((x) => x.kind === 'compute')) {
    const t = target.field('x_date_gap')[4];
    await odoo.write('ir.model.fields', [c.id], { depends: t.depends, compute: t.compute });
    applied.push('compute:x_date_gap');
  }
  for (const c of plan.changes.filter((x) => x.kind === 'action')) {
    const t = target.action(c.xmlid);
    await odoo.write('ir.actions.server', [c.id], { name: t.name, code: t.code });
    applied.push(`action:${c.xmlid}`);
  }
  for (const c of plan.changes.filter((x) => x.kind === 'view')) {
    await odoo.write('ir.ui.view', [c.id], { arch: c.arch });
    applied.push(`view:${c.xmlid}`);
  }
  log({ event: 'move_date_applied', applied });
  return { id: MOVE_DATE_DELTA_ID, applied };
}

async function verifyMoveDate(odoo) {
  const plan = await planMoveDate(odoo);
  return { ok: plan.changes.length === 0 && plan.blocked.length === 0 && plan.backfill === 0, changes: plan.changes.length, blocked: plan.blocked, backfill: plan.backfill };
}

async function revertMoveDate(odoo, backup) {
  if (!backup || backup.delta !== MOVE_DATE_DELTA_ID) throw new MoveDateDeltaError('BACKUP_REQUIRED');
  const now = await verifyMoveDate(odoo);
  if (!now.ok) throw new MoveDateDeltaError('REVERT_NOT_AT_TARGET', now);
  for (const v of backup.views) await odoo.write('ir.ui.view', [v.id], { arch: v.arch });
  for (const a of backup.actions) await odoo.write('ir.actions.server', [a.id], { name: a.name, code: a.code });
  for (const c of backup.computes) await odoo.write('ir.model.fields', [c.id], { depends: c.depends, compute: c.compute });
  return { id: MOVE_DATE_DELTA_ID, reverted: { views: backup.views.length, actions: backup.actions.length, computes: backup.computes.length }, kept: 'campos nuevos y sus datos' };
}

// Base de main 7b0a18d (produccion verificada el 09/12 y el 10/12/2026): codigo y grupos actuales de sa_apply_attempt y sa_claim.
// Generado, no editar a mano: cualquier otro valor en Odoo es DERIVA y bloquea el delta.
const BASE_ATTEMPT = {"actions":{"sa_apply_attempt":{"name":"[SIRE/TRA] Aplicar intento","code":"F = {'sire_entrada': 'x_sire_in_state', 'sire_salida': 'x_sire_out_state', 'tra': 'x_tra_state'}\nALLOWED = {'enviado': ('pendiente', 'en_envio'), 'aceptado': ('en_envio', 'enviado', 'incierto'), 'rechazado': ('en_envio', 'enviado', 'incierto'), 'incierto': ('en_envio', 'enviado'), 'error_previo': ('en_envio',), 'no_recibido': ('incierto', 'rechazado')}\nTARGET = {'enviado': 'enviado', 'aceptado': 'aceptado', 'rechazado': 'rechazado', 'incierto': 'incierto', 'error_previo': 'pendiente', 'no_recibido': 'pendiente'}\nfor a in records:\n    line = a.x_guest_line_id\n    f = F[a.x_system]\n    cur = line[f]\n    if cur not in ALLOWED[a.x_result]:\n        raise UserError('Transición no permitida (%s): %s -> %s' % (a.x_system, cur, a.x_result))\n    if a.x_result == 'aceptado' and a.x_channel in ('portal_manual', 'archivo_sire') and not a.x_evidence:\n        raise UserError('Para marcar aceptado adjunte la evidencia de la consulta oficial.')\n    if a.x_system == 'tra' and a.x_result == 'aceptado' and line.x_is_main and not a.x_external_id and a.x_channel in ('api_tra', 'simulador'):\n        raise UserError('Falta el identificador devuelto por TRA para el huésped principal.')\n    if a.x_system == 'tra' and a.x_result == 'aceptado' and not (a.x_reported_checkin and a.x_reported_checkout):\n        raise UserError('Falta registrar las fechas de check-in y check-out reportadas a TRA.')\n    vals = {f: TARGET[a.x_result], 'x_last_error': a.x_error_code or False}\n    if a.x_system == 'tra' and a.x_result == 'aceptado':\n        vals['x_tra_rep_checkin'] = a.x_reported_checkin\n        vals['x_tra_rep_checkout'] = a.x_reported_checkout\n    if a.x_system == 'tra' and a.x_external_id and line.x_is_main:\n        vals['x_tra_external_id'] = a.x_external_id\n    line.write(vals)","groups":[]},"sa_claim":{"name":"[SIRE/TRA] Reclamar obligación (emisor)","code":"F = {'sire_entrada': 'x_sire_in_state', 'sire_salida': 'x_sire_out_state', 'tra': 'x_tra_state'}\nsystem = env.context.get('ath_system')\nref = env.context.get('ath_run_ref') or ''\nif system not in F or not ref:\n    raise UserError('Parametros de reclamo inválidos')\nf = F[system]\nclaimed = []\nfor r in records:\n    r.write({'x_lock_rev': (r.x_lock_rev or 0) + 1})\n    ok = r[f] == 'pendiente' and bool(r.x_arrival_date)\n    if ok and system == 'tra' and not r.x_is_main:\n        main = r.x_sale_order_id.x_guest_line_ids.filtered(lambda x: x.x_is_main)\n        ok = bool(main) and main[0].x_tra_state == 'aceptado' and bool(main[0].x_tra_external_id)\n    if ok:\n        r.write({f: 'en_envio', 'x_claim_ref': ref})\n        claimed.append(r.id)\naction = {'claimed': claimed}","groups":[]}}};


/**
 * Endurecimiento de la automatizacion 212 ("[SIRE/TRA] Aplicar intento registrado"), 10/12/2026.
 *
 * Cambios (solo estos):
 *  1. modelo nuevo x_report_claim (reclamo de envio TRA) con 7 campos y permiso SOLO de lectura para todos: los reclamos los
 *     crea y cierra el codigo de servidor (sudo); nadie los crea, edita ni borra por la interfaz o por RPC.
 *  2. codigo de sa_apply_attempt (Aplicar intento): un resultado por API exige el reclamo ABIERTO de la ficha con la misma
 *     ejecucion y el mismo usuario administrador, y la respuesta del contrato; resolucion manual con soporte real y
 *     referencia; correspondencia con movimiento y codigo. Cierra el reclamo al aplicar.
 *  3. codigo y grupo de sa_claim (Reclamar obligacion): solo administradores; crea el reclamo y ya no escribe x_claim_ref
 *     (que queda para el archivo SIRE: SIRE y TRA de una misma ficha no se pisan).
 *  4. accion nueva sa_line_guard + automatizacion nueva au_line_guard (ACTIVA).
 * NO activa la 212 (paso aparte), no toca fichas, intentos, reservas, pagos ni envios.
 *
 * planAttempt: solo lecturas. Objetivo -> hecho; base de main -> cambio; otro valor -> DERIVA (bloquea).
 * applyAttempt: exige plan limpio. verifyAttempt: sin cambios ni bloqueos.
 * revertAttempt(respaldo): apaga la 212 si estuviera activa, devuelve codigo y grupos anteriores exactos y apaga la guardia.
 * No borra nada: modelo de reclamos (y sus registros), accion y automatizacion de guardia quedan, inactivos o sin uso.
 */
const ATTEMPT_DELTA_ID = 'aplicar-intento-2026-12-10';
class AttemptDeltaError extends Error { constructor(code, detail) { super(code); this.code = code; this.detail = detail; } }

const ATT_ACTIONS = Object.keys(BASE_ATTEMPT.actions);
const ATT_CLAIM_MODEL = 'x_report_claim';
const ATT_CLAIM_META = MODELS.find((m) => m.model === ATT_CLAIM_MODEL);
const ATT_CLAIM_FIELDS = FIELDS.filter((f) => f[0] === ATT_CLAIM_MODEL);
const ATT_CLAIM_ACL = ACLS.find((a) => a.model === ATT_CLAIM_MODEL);
const ATT_GUARD_ACTION = SERVER_ACTIONS.find((s) => s.xmlid === 'sa_line_guard');
const ATT_GUARD_AUTO = AUTOMATIONS.find((a) => a.xmlid === 'au_line_guard');
const attTarget = (x) => SERVER_ACTIONS.find((s) => s.xmlid === x);
const attIdOf = (v) => (Array.isArray(v) ? v[0] : v || false);
const attFieldXmlid = (name) => `field_${ATT_CLAIM_MODEL}__${name}`;
const attSorted = (a) => JSON.stringify([...(a || [])].sort((x, y) => x - y));

async function attRefIds(odoo) {
  const rows = await odoo.searchRead('ir.model.data', [['module', '=', NS]], ['name', 'model', 'res_id']);
  return new Map(rows.map((r) => [r.name, r]));
}
async function attExtRef(odoo, full) {
  const [module, name] = full.split('.');
  const r = await odoo.searchRead('ir.model.data', [['module', '=', module], ['name', '=', name]], ['res_id']);
  if (r.length !== 1) throw new AttemptDeltaError('EXTERNAL_REF_MISSING', full);
  return r[0].res_id;
}

async function planAttempt(odoo) {
  const plan = { id: ATTEMPT_DELTA_ID, changes: [], done: [], blocked: [], info: {}, backup: { delta: ATTEMPT_DELTA_ID, takenAt: new Date().toISOString(), actions: [], guard: null, attemptAutomation: null } };
  const block = (item, reason) => plan.blocked.push({ item, reason });
  const ids = await attRefIds(odoo);
  const groupSystem = await attExtRef(odoo, 'base.group_system');
  const groupUser = await attExtRef(odoo, 'base.group_user');
  // 1. modelo de reclamos, campos y permiso
  const [cm] = await odoo.searchRead('ir.model', [['model', '=', ATT_CLAIM_MODEL]], ['id']);
  if (!cm) plan.changes.push({ kind: 'create_model' });
  else if (!ids.has(`model_${ATT_CLAIM_MODEL}`)) block(ATT_CLAIM_MODEL, 'MODEL_EXISTS_NOT_OURS');
  else {
    plan.done.push(`model:${ATT_CLAIM_MODEL}`);
    const ex = await odoo.searchRead('ir.model.fields', [['model', '=', ATT_CLAIM_MODEL], ['name', 'in', ATT_CLAIM_FIELDS.map((f) => f[1])]], ['id', 'name', 'ttype', 'relation']);
    for (const f of ATT_CLAIM_FIELDS) {
      const e = ex.find((x) => x.name === f[1]);
      if (!e) plan.changes.push({ kind: 'create_field', name: f[1] });
      else if (e.ttype !== f[2] || (f[4].relation && e.relation !== f[4].relation) || !ids.has(attFieldXmlid(f[1]))) block(`field:${f[1]}`, 'DRIFT');
      else plan.done.push(`field:${f[1]}`);
    }
  }
  const acl = ids.get(ATT_CLAIM_ACL.xmlid);
  if (acl) {
    const [a] = await odoo.searchRead('ir.model.access', [['id', '=', acl.res_id]], ['perm_read', 'perm_write', 'perm_create', 'perm_unlink', 'group_id']);
    const ok = a && [a.perm_read, a.perm_write, a.perm_create, a.perm_unlink].map(Number).join() === ATT_CLAIM_ACL.perms.join() && attIdOf(a.group_id) === groupUser;
    if (ok) plan.done.push('acl:claim'); else block('acl:claim', 'DRIFT');
  } else if (cm && (await odoo.searchRead('ir.model.access', [['model_id', '=', cm.id]], ['id'])).length) block('acl:claim', 'ACL_EXISTS_NOT_OURS');
  else plan.changes.push({ kind: 'create_acl' });
  // 2-3. codigo (y grupos) de las dos acciones existentes
  for (const x of ATT_ACTIONS) {
    const d = ids.get(x);
    if (!d) { block(x, 'NOT_INSTALLED'); continue; }
    const [a] = await odoo.searchRead('ir.actions.server', [['id', '=', d.res_id]], ['id', 'name', 'code', 'group_ids']);
    if (!a) { block(x, 'NOT_FOUND'); continue; }
    const tGroups = attSorted((attTarget(x).groups || []).map(() => groupSystem));
    const bGroups = attSorted(BASE_ATTEMPT.actions[x].groups.map(() => groupSystem));
    const groups = attSorted(a.group_ids);
    if (a.code === attTarget(x).code && groups === tGroups) plan.done.push(`action:${x}`);
    else if ([BASE_ATTEMPT.actions[x].code, attTarget(x).code].includes(a.code) && [bGroups, tGroups].includes(groups)) {
      plan.changes.push({ kind: 'action', xmlid: x, id: a.id, groupIds: JSON.parse(tGroups) });
      plan.backup.actions.push({ id: a.id, xmlid: x, code: a.code, groupIds: a.group_ids || [] });
    } else block(`action:${x}`, 'DRIFT');
  }
  // 4. guardia: modelo, campos disparadores, accion y automatizacion propias (nunca adopta registros ajenos)
  const [model] = await odoo.searchRead('ir.model', [['model', '=', ATT_GUARD_AUTO.model]], ['id']);
  if (!model) { block(ATT_GUARD_AUTO.model, 'MODEL_NOT_FOUND'); return plan; }
  const trig = await odoo.searchRead('ir.model.fields', [['model', '=', ATT_GUARD_AUTO.model], ['name', 'in', ATT_GUARD_AUTO.triggerFields]], ['id', 'name']);
  if (trig.length !== ATT_GUARD_AUTO.triggerFields.length) block('au_line_guard', 'TRIGGER_FIELDS_MISSING');
  const trigIds = trig.map((f) => f.id).sort((a, b) => a - b);
  const ga = ids.get(ATT_GUARD_ACTION.xmlid);
  let guardActionId = null;
  if (ga) {
    const [a] = await odoo.searchRead('ir.actions.server', [['id', '=', ga.res_id]], ['id', 'code', 'model_id', 'state']);
    if (a && attIdOf(a.model_id) === model.id && a.state === 'code' && a.code === ATT_GUARD_ACTION.code) { plan.done.push('action:sa_line_guard'); guardActionId = a.id; }
    else block('action:sa_line_guard', 'DRIFT');
  } else if ((await odoo.searchRead('ir.actions.server', [['name', '=', ATT_GUARD_ACTION.name]], ['id'])).length) block('action:sa_line_guard', 'NAME_TAKEN_NOT_OURS');
  else plan.changes.push({ kind: 'create_action', modelId: model.id });
  const gu = ids.get(ATT_GUARD_AUTO.xmlid);
  if (gu) {
    const [a] = await odoo.searchRead('base.automation', [['id', '=', gu.res_id], ['active', 'in', [true, false]]], ['id', 'active', 'trigger', 'model_id', 'trigger_field_ids', 'filter_domain', 'filter_pre_domain', 'action_server_ids']);
    const same = a && a.trigger === ATT_GUARD_AUTO.trigger && attIdOf(a.model_id) === model.id && !a.filter_domain && !a.filter_pre_domain
      && attSorted(a.trigger_field_ids) === JSON.stringify(trigIds) && a.action_server_ids.length === 1 && a.action_server_ids[0] === guardActionId;
    if (!same) block('automation:au_line_guard', 'DRIFT');
    else if (a.active) plan.done.push('automation:au_line_guard');
    else plan.changes.push({ kind: 'activate_guard', id: a.id });
    if (a) plan.backup.guard = { automationId: a.id, active: a.active, actionId: guardActionId };
  } else if ((await odoo.searchRead('base.automation', [['name', '=', ATT_GUARD_AUTO.name], ['active', 'in', [true, false]]], ['id'])).length) block('automation:au_line_guard', 'NAME_TAKEN_NOT_OURS');
  else { plan.changes.push({ kind: 'create_automation', modelId: model.id, trigIds }); plan.backup.guard = { automationId: null, active: false, actionId: guardActionId }; }
  // 212: solo se lee (su activacion es un paso aparte)
  const au = ids.get('au_attempt');
  if (!au) block('au_attempt', 'NOT_INSTALLED');
  else {
    const [a] = await odoo.searchRead('base.automation', [['id', '=', au.res_id], ['active', 'in', [true, false]]], ['id', 'active']);
    plan.info.au_attempt = a ? { id: a.id, active: a.active } : null;
    plan.backup.attemptAutomation = plan.info.au_attempt;
  }
  return plan;
}

async function attCreateField(odoo, modelId, f) {
  const [, name, ttype, label, extra] = f;
  const vals = { model_id: modelId, name, ttype, field_description: label, state: 'manual' };
  for (const k of ['relation', 'on_delete']) if (extra[k]) vals[k] = extra[k];
  if (extra.required) vals.required = true;
  if (extra.selection) vals.selection_ids = extra.selection.map((x) => [0, 0, x]);
  const id = await odoo.create('ir.model.fields', vals);
  await odoo.create('ir.model.data', { module: NS, name: attFieldXmlid(name), model: 'ir.model.fields', res_id: id, noupdate: true });
  return id;
}

async function applyAttempt(odoo, plan, { log = () => {} } = {}) {
  if (!plan || plan.id !== ATTEMPT_DELTA_ID) throw new AttemptDeltaError('PLAN_REQUIRED');
  if (plan.blocked.length) throw new AttemptDeltaError('PLAN_BLOCKED', plan.blocked);
  const applied = [];
  // 1. modelo, campos y permiso de reclamos
  let modelId = null;
  if (plan.changes.some((c) => c.kind === 'create_model')) {
    modelId = await odoo.create('ir.model', { name: ATT_CLAIM_META.name, model: ATT_CLAIM_MODEL, state: 'manual' });
    await odoo.create('ir.model.data', { module: NS, name: `model_${ATT_CLAIM_MODEL}`, model: 'ir.model', res_id: modelId, noupdate: true });
    applied.push(`create_model:${modelId}`);
    // Odoo crea x_name al crear el modelo: se adopta con su xmlid y etiqueta
    const auto = await odoo.searchRead('ir.model.fields', [['model', '=', ATT_CLAIM_MODEL], ['name', 'in', ATT_CLAIM_FIELDS.map((f) => f[1])]], ['id', 'name', 'ttype']);
    for (const f of ATT_CLAIM_FIELDS) {
      const e = auto.find((x) => x.name === f[1]);
      if (e) {
        if (e.ttype !== f[2]) throw new AttemptDeltaError('AUTO_FIELD_INCOMPATIBLE', f[1]);
        await odoo.create('ir.model.data', { module: NS, name: attFieldXmlid(f[1]), model: 'ir.model.fields', res_id: e.id, noupdate: true });
        await odoo.write('ir.model.fields', [e.id], { field_description: f[3] });
        applied.push(`adopt_field:${f[1]}`);
      } else { await attCreateField(odoo, modelId, f); applied.push(`create_field:${f[1]}`); }
    }
  } else if (plan.changes.some((c) => c.kind === 'create_field' || c.kind === 'create_acl')) {
    [{ id: modelId }] = await odoo.searchRead('ir.model', [['model', '=', ATT_CLAIM_MODEL]], ['id']);
    for (const c of plan.changes.filter((x) => x.kind === 'create_field')) { await attCreateField(odoo, modelId, ATT_CLAIM_FIELDS.find((f) => f[1] === c.name)); applied.push(`create_field:${c.name}`); }
  }
  if (plan.changes.some((c) => c.kind === 'create_acl')) {
    const p = ATT_CLAIM_ACL.perms;
    const id = await odoo.create('ir.model.access', { name: `ath_${ATT_CLAIM_ACL.xmlid}`, model_id: modelId, group_id: await attExtRef(odoo, ATT_CLAIM_ACL.group), perm_read: !!p[0], perm_write: !!p[1], perm_create: !!p[2], perm_unlink: !!p[3] });
    await odoo.create('ir.model.data', { module: NS, name: ATT_CLAIM_ACL.xmlid, model: 'ir.model.access', res_id: id, noupdate: true });
    applied.push(`create_acl:${id}`);
  }
  // 2-3. acciones existentes
  for (const c of plan.changes.filter((x) => x.kind === 'action')) {
    await odoo.write('ir.actions.server', [c.id], { code: attTarget(c.xmlid).code, group_ids: [[6, 0, c.groupIds]] });
    applied.push(`action:${c.xmlid}`);
  }
  // 4. guardia
  let guardActionId = plan.backup.guard?.actionId || null;
  const ca = plan.changes.find((x) => x.kind === 'create_action');
  if (ca) {
    guardActionId = await odoo.create('ir.actions.server', { name: ATT_GUARD_ACTION.name, model_id: ca.modelId, state: 'code', code: ATT_GUARD_ACTION.code });
    await odoo.create('ir.model.data', { module: NS, name: ATT_GUARD_ACTION.xmlid, model: 'ir.actions.server', res_id: guardActionId, noupdate: true });
    applied.push(`create_action:${guardActionId}`);
  }
  const cu = plan.changes.find((x) => x.kind === 'create_automation');
  if (cu) {
    if (!guardActionId) throw new AttemptDeltaError('GUARD_ACTION_MISSING');
    const id = await odoo.create('base.automation', { name: ATT_GUARD_AUTO.name, model_id: cu.modelId, trigger: ATT_GUARD_AUTO.trigger, trigger_field_ids: [[6, 0, cu.trigIds]], filter_domain: false, action_server_ids: [[6, 0, [guardActionId]]], active: true });
    await odoo.create('ir.model.data', { module: NS, name: ATT_GUARD_AUTO.xmlid, model: 'base.automation', res_id: id, noupdate: true });
    applied.push(`create_automation:${id}`);
  }
  for (const c of plan.changes.filter((x) => x.kind === 'activate_guard')) {
    await odoo.write('base.automation', [c.id], { active: true });
    applied.push(`activate_guard:${c.id}`);
  }
  log({ event: 'attempt_delta_applied', applied });
  return { id: ATTEMPT_DELTA_ID, applied };
}

async function verifyAttempt(odoo) {
  const plan = await planAttempt(odoo);
  return { ok: plan.changes.length === 0 && plan.blocked.length === 0, changes: plan.changes, blocked: plan.blocked, au_attempt: plan.info.au_attempt };
}

async function revertAttempt(odoo, backup) {
  if (!backup || backup.delta !== ATTEMPT_DELTA_ID) throw new AttemptDeltaError('BACKUP_REQUIRED');
  const now = await verifyAttempt(odoo);
  if (!now.ok) throw new AttemptDeltaError('REVERT_NOT_AT_TARGET', now);
  const ids = await attRefIds(odoo);
  const done = [];
  // 1. sin la 212 activa, ningun resultado se aplica con el codigo anterior (el hueco del 09/12)
  const au = ids.get('au_attempt');
  const [a212] = await odoo.searchRead('base.automation', [['id', '=', au.res_id], ['active', 'in', [true, false]]], ['id', 'active']);
  if (a212.active) { await odoo.write('base.automation', [a212.id], { active: false }); done.push(`au_attempt:off:${a212.id}`); }
  // 2. codigo y grupos anteriores exactos
  for (const x of backup.actions) { await odoo.write('ir.actions.server', [x.id], { code: x.code, group_ids: [[6, 0, x.groupIds || []]] }); done.push(`action:${x.xmlid}`); }
  // 3. guardia apagada (no se borra)
  const gu = ids.get(ATT_GUARD_AUTO.xmlid);
  if (gu && !backup.guard?.active) { await odoo.write('base.automation', [gu.res_id], { active: false }); done.push(`au_line_guard:off:${gu.res_id}`); }
  return { id: ATTEMPT_DELTA_ID, reverted: done, kept: 'modelo de reclamos y sus registros; accion y automatizacion de guardia inactivas; intentos y fichas sin cambios' };
}

/** Inventario de solo lectura antes de activar la 212: que procesaria y que bloquearia la guardia. Sin datos personales. */
async function inventoryAttempts(odoo) {
  const count = (m, d) => odoo.count(m, d);
  const F = { sire_entrada: 'x_sire_in_state', sire_salida: 'x_sire_out_state', tra: 'x_tra_state' };
  const out = { attempts: await count('x_report_attempt', []), byState: {}, claimRefs: await count('x_guests_line', [['x_claim_ref', '!=', false]]), traCodes: await count('x_guests_line', [['x_tra_external_id', '!=', false]]), traAcceptedDates: await count('x_guests_line', ['|', ['x_tra_rep_checkin', '!=', false], ['x_tra_rep_checkout', '!=', false]]) };
  for (const [system, f] of Object.entries(F)) {
    out.byState[system] = {};
    for (const st of ['pendiente', 'en_envio', 'enviado', 'aceptado', 'rechazado', 'incierto']) out.byState[system][st] = await count('x_guests_line', [[f, '=', st]]);
  }
  const [cm] = await odoo.searchRead('ir.model', [['model', '=', ATT_CLAIM_MODEL]], ['id']);
  out.openClaims = cm ? await count(ATT_CLAIM_MODEL, [['x_state', '=', 'abierto']]) : null;
  const p = await odoo.searchRead('ir.config_parameter', [['key', '=', 'database.is_neutralized']], ['value']);
  out.neutralized = p.length ? String(p[0].value) : null;
  const ids = await attRefIds(odoo);
  const au = ids.get('au_attempt');
  const [a] = au ? await odoo.searchRead('base.automation', [['id', '=', au.res_id], ['active', 'in', [true, false]]], ['id', 'active']) : [];
  out.au_attempt = a ? { id: a.id, active: a.active } : null;
  // la 212 solo procesa intentos NUEVOS (al crear): los existentes no se reaplican al activarla
  out.wouldProcessOnActivation = 0;
  return out;
}

/**
 * ATH-HOTELS-SIRE-TRA-001 · Maquina de estados del recorrido hotelero (reserva -> reporte aceptado).
 *
 * El estado NO se guarda aparte: se DERIVA de hechos ya persistidos en Odoo (pedido, contacto, enlaces, fichas, pagos,
 * importe TRA, intentos de reporte e interruptor de emergencia). Asi es persistente por construccion, se recupera solo
 * tras cualquier interrupcion (volver a leer = mismo resultado) y no puede duplicar nada: esta funcion no escribe.
 * Las escrituras siguen en sus pasos idempotentes ya instalados (sincronizacion con referencia unica, enlace por reserva,
 * importador del formulario, validacion, movimientos con bitacora, reclamo por linea del emisor TRA, exportador SIRE).
 *
 * Cada excepcion lleva un responsable. Un resultado incierto o un reclamo sin resultado nunca se reintenta: se revisa.
 * TRA y SIRE tienen disparadores distintos: TRA al check-out de TODA la estancia (MinCIT 2-2026-039958, punto 15);
 * SIRE por movimiento (entrada al llegar, salida al salir) y solo para extranjeros.
 */

const STAGES = Object.freeze([
  'RESERVA_RECIBIDA', 'PEDIDO_CREADO', 'CONTACTO_VERIFICADO', 'ENLACE_PREPARADO', 'ENLACE_ENVIADO', 'FORMULARIO_RECIBIDO',
  'DATOS_VALIDADOS', 'PAGO_ACREDITADO', 'RESERVA_CONFIRMADA', 'ACCESO_ENTREGADO', 'LLEGADA_REAL', 'SALIDA_REAL', 'REPORTES_CERRADOS',
]);

const OWNERS = Object.freeze({ recepcion: 'Recepción', finanzas: 'Finanzas', contador: 'Contador', gerencia: 'Gerencia (Marlon)', mincit: 'MinCIT (externo)', migracion: 'Migración Colombia (externo)', sistema: 'Sistema (revisión técnica)' });

const SENT = new Set(['en_envio', 'enviado']);
const REVIEW = new Set(['rechazado', 'incierto']);
const ex = (code, owner, detail = null) => ({ code, owner, ...(detail ? { detail } : {}) });

/** Hechos minimos de una reserva (ver loadFlowFacts). Solo ids, estados, fechas y banderas: ningun dato personal. */
function deriveFlow(f, { today, stuckHours = 2, now = null } = {}) {
  const out = { order: f.order?.id ?? null, stage: null, done: [], next: null, exceptions: [], tra: 'no_aplica', sire: 'no_aplica', halted: false };
  const E = out.exceptions;
  const lines = f.lines || [];
  const active = (f.invites || []).filter((i) => i.state !== 'revocado');
  const credited = (f.payments || []).filter((p) => p.posted && p.evidence);
  const creditedSum = credited.reduce((s, p) => s + (Number(p.amount) || 0), 0);
  const main = lines.find((l) => l.is_main);
  const allDeparted = lines.length > 0 && lines.every((l) => l.departure_date);

  if (f.switches?.emergency) { out.halted = true; E.push(ex('PARADA_DE_EMERGENCIA', 'gerencia')); }
  if (f.order?.cancelled) E.push(ex('RESERVA_CANCELADA_O_NO_SHOW', 'recepcion'));

  const done = {
    RESERVA_RECIBIDA: !!f.order?.ref,
    PEDIDO_CREADO: !!f.order?.id && (f.duplicates?.orders_same_ref ?? 1) === 1,
    CONTACTO_VERIFICADO: !!f.contact && (f.contact.phone || f.contact.email) && !(f.contact.duplicates > 0),
    ENLACE_PREPARADO: active.length === 1,
    ENLACE_ENVIADO: active.length === 1 && !!active[0].sent_at,
    FORMULARIO_RECIBIDO: lines.some((l) => ['recibido', 'validado'].includes(l.data_state)),
    DATOS_VALIDADOS: lines.length > 0 && !!main && lines.every((l) => l.data_state === 'validado') && (f.companions_declared == null || lines.length === 1 + Number(f.companions_declared)),
    PAGO_ACREDITADO: credited.length > 0,
    RESERVA_CONFIRMADA: f.order?.state === 'sale',
    ACCESO_ENTREGADO: !!f.order?.access_sent_at,
    LLEGADA_REAL: lines.length > 0 && lines.every((l) => l.arrival_date),
    SALIDA_REAL: allDeparted,
  };

  // excepciones por tramo (cada una con responsable)
  if (!f.order?.ref) E.push(ex('SIN_REFERENCIA_UNICA', 'recepcion'));
  if ((f.duplicates?.orders_same_ref ?? 1) > 1) { out.halted = true; E.push(ex('PEDIDO_DUPLICADO', 'recepcion', `${f.duplicates.orders_same_ref} pedidos con la misma referencia`)); }
  if (f.contact && !(f.contact.phone || f.contact.email)) E.push(ex('CONTACTO_SIN_CANAL', 'recepcion'));
  if (f.contact?.duplicates > 0) E.push(ex('CONTACTO_AMBIGUO', 'recepcion', `${f.contact.duplicates} contactos coinciden`));
  if (active.length > 1) E.push(ex('ENLACE_DUPLICADO', 'sistema', `${active.length} enlaces activos`));
  if (active.some((i) => i.state === 'error')) E.push(ex('FORMULARIO_CON_ERROR', 'recepcion'));
  for (const l of lines) if (l.last_error && l.data_state !== 'validado') E.push(ex('FICHA_POR_REVISAR', 'recepcion', `ficha ${l.id}`));
  if (main && f.companions_declared != null && lines.length !== 1 + Number(f.companions_declared)) E.push(ex('ACOMPANANTES_INCOMPLETOS', 'recepcion', `declarados ${Number(f.companions_declared)}, fichas ${lines.length - 1}`));
  if (f.payment_reported && !credited.length) E.push(ex('PAGO_REPORTADO_SIN_ACREDITAR', 'finanzas'));
  if (f.order?.total && creditedSum > f.order.total) E.push(ex('POSIBLE_PAGO_DUPLICADO', 'finanzas', `acreditado ${creditedSum} > total ${f.order.total}`));
  const seen = new Set();
  for (const p of credited) { const k = `${p.amount}|${p.date}`; if (seen.has(k)) E.push(ex('POSIBLE_PAGO_DUPLICADO', 'finanzas', `mismo importe y fecha (${p.date})`)); seen.add(k); }
  if (credited.length && credited.some((p) => !p.reconciled)) E.push(ex('PAGO_SIN_CONCILIAR', 'finanzas'));
  if (!done.RESERVA_CONFIRMADA && lines.some((l) => l.arrival_date)) E.push(ex('ALOJADO_CON_RESERVA_SIN_CONFIRMAR', 'gerencia'));
  if (!done.RESERVA_CONFIRMADA && f.declared_stay) E.push(ex('ESTANCIA_DECLARADA_RESERVA_SIN_CONFIRMAR', 'gerencia'));
  if (done.ACCESO_ENTREGADO && !credited.length) E.push(ex('ACCESO_ENTREGADO_SIN_PAGO_ACREDITADO', 'gerencia'));
  if (lines.some((l) => l.arrival_date) && !done.LLEGADA_REAL) E.push(ex('LLEGADA_PARCIAL', 'recepcion'));
  if (f.declared_stay && !lines.some((l) => l.arrival_date)) E.push(ex('LLEGADA_DECLARADA_SIN_REGISTRAR', 'recepcion'));
  if (today && f.order?.checkout && f.order.checkout < today && done.LLEGADA_REAL && !allDeparted) E.push(ex('SALIDA_VENCIDA_SIN_REGISTRAR', 'recepcion'));

  // TRA: un reporte por estancia, al check-out de todos; nunca reintento ciego
  if (f.establishment?.tra_mode && f.establishment.tra_mode !== 'no_aplica' && main) {
    const st = main.tra_state;
    const stuck = (l) => l.tra_state === 'en_envio' && l.claimed_at && now && (Date.parse(now) - Date.parse(l.claimed_at)) / 3600e3 > stuckHours;
    if (st === 'aceptado' && lines.every((l) => l.tra_state === 'aceptado')) out.tra = 'aceptado';
    else if (lines.some((l) => REVIEW.has(l.tra_state))) { out.tra = 'revisar'; E.push(ex('TRA_RECHAZADO_O_INCIERTO_REVISAR_PORTAL', 'recepcion')); }
    else if (lines.some((l) => l.tra_state === 'en_envio' && l.tra_result)) { out.tra = 'revisar'; E.push(ex('TRA_RESULTADO_SIN_APLICAR', 'sistema', 'hay intento con resultado y la ficha sigue en envio')); }
    else if (lines.some(stuck)) { out.tra = 'revisar'; E.push(ex('TRA_RECLAMO_SIN_RESULTADO', 'sistema')); }
    else if (lines.some((l) => SENT.has(l.tra_state))) out.tra = 'en_envio';
    else if (!allDeparted) out.tra = 'espera_salida';
    else if (!done.DATOS_VALIDADOS) out.tra = 'datos_incompletos';
    else if (f.tra_amount?.state !== 'confirmado') {
      out.tra = 'importe_pendiente';
      E.push(ex(f.tra_amount && !f.tra_amount.excludes_taxes ? 'TRA_IMPORTE_SIN_BASE_GRAVABLE' : 'TRA_IMPORTE_SIN_CONFIRMAR', f.tra_amount && !f.tra_amount.excludes_taxes ? 'contador' : 'finanzas'));
    } else out.tra = (f.tra_blocks || []).length ? 'bloqueado' : 'elegible';
    for (const b of f.tra_blocks || []) E.push(ex(b, /MOTIVO|ACOMODACION|CATALOGO/.test(b) ? 'mincit' : 'gerencia'));
  }

  // SIRE: solo extranjeros; entrada y salida por separado; cargue manual en el portal (sin servicio web documentado)
  const foreign = lines.filter((l) => l.foreign);
  if (foreign.length) {
    const st = foreign.flatMap((l) => [l.sire_in, l.sire_out]);
    if (st.some((s) => REVIEW.has(s))) { out.sire = 'revisar'; E.push(ex('SIRE_RECHAZADO_O_INCIERTO', 'recepcion')); }
    else if (foreign.some((l) => l.sire_in === 'pendiente' && l.arrival_date)) out.sire = 'entrada_por_cargar';
    else if (foreign.some((l) => l.sire_out === 'pendiente' && l.departure_date)) out.sire = 'salida_por_cargar';
    else if (st.some((s) => SENT.has(s))) out.sire = 'cargado_sin_constancia';
    else if (foreign.every((l) => l.sire_in === 'aceptado' && (!l.departure_date || l.sire_out === 'aceptado'))) out.sire = 'aceptado';
    else out.sire = 'espera_movimiento';
  }

  out.done = STAGES.filter((s) => done[s]);
  const reportsClosed = (out.tra === 'aceptado' || out.tra === 'no_aplica') && (out.sire === 'aceptado' || out.sire === 'no_aplica');
  out.stage = STAGES.find((s) => (s === 'REPORTES_CERRADOS' ? !reportsClosed : !done[s])) || 'CERRADA';
  const NEXT = {
    RESERVA_RECIBIDA: 'recepcion', PEDIDO_CREADO: 'sistema', CONTACTO_VERIFICADO: 'recepcion', ENLACE_PREPARADO: 'sistema', ENLACE_ENVIADO: 'recepcion',
    FORMULARIO_RECIBIDO: 'recepcion', DATOS_VALIDADOS: 'recepcion', PAGO_ACREDITADO: 'finanzas', RESERVA_CONFIRMADA: 'gerencia', ACCESO_ENTREGADO: 'recepcion',
    LLEGADA_REAL: 'recepcion', SALIDA_REAL: 'recepcion', REPORTES_CERRADOS: out.tra === 'elegible' ? 'sistema' : 'recepcion',
  };
  out.next = out.stage === 'CERRADA' ? null : { stage: out.stage, owner: NEXT[out.stage] };
  const uniq = new Map(E.map((e) => [`${e.code}|${e.detail || ''}`, e]));
  out.exceptions = [...uniq.values()];
  return out;
}

/**
 * Lee de Odoo (solo lecturas) los hechos de unas reservas. `odoo.searchRead(model, domain, fields)`.
 * Campos opcionales que aun no existen (enlace enviado, acceso entregado) se tratan como "sin registro".
 */
async function loadFlowFacts(odoo, orderIds, { optional = {} } = {}) {
  const orders = await odoo.searchRead('sale.order', [['id', 'in', orderIds]], ['id', 'state', 'client_order_ref', 'partner_id', 'amount_total', 'x_checkin', 'x_checkout', 'x_reservation_status', ...(optional.access ? ['x_access_sent_at'] : [])]);
  const [state] = await odoo.searchRead('x_ath_state', [['id', '=', 1]], ['x_emergency']).catch(() => []);
  const ests = await odoo.searchRead('x_establishment', [], ['id', 'x_tra_mode']);
  const facts = [];
  for (const o of orders) {
    const ref = o.client_order_ref || '';
    const same = ref ? await odoo.searchRead('sale.order', [['client_order_ref', '=', ref]], ['id']) : [];
    const pid = o.partner_id && o.partner_id[0];
    const [p] = pid ? await odoo.searchRead('res.partner', [['id', '=', pid]], ['id', 'phone', 'email']) : [];
    const invites = await odoo.searchRead('survey.user_input', [['x_sale_order_id', '=', o.id]], ['id', 'x_ath_state', ...(optional.linkSent ? ['x_sent_at'] : [])]);
    const lines = await odoo.searchRead('x_guests_line', [['x_sale_order_id', '=', o.id]], ['id', 'x_is_main', 'x_data_state', 'x_is_foreign', 'x_arrival_date', 'x_departure_date', 'x_tra_state', 'x_sire_in_state', 'x_sire_out_state', 'x_last_error', 'x_establishment_id', 'write_date']);
    // ultimo intento TRA por ficha: si tiene resultado y la ficha sigue "en envio", el resultado no se aplico
    const attempts = lines.length ? await odoo.searchRead('x_report_attempt', [['x_guest_line_id', 'in', lines.map((l) => l.id)], ['x_system', '=', 'tra']], ['x_guest_line_id', 'x_result']) : [];
    const lastResult = new Map(attempts.map((a) => [a.x_guest_line_id && a.x_guest_line_id[0], a.x_result]));
    const pays = pid ? await odoo.searchRead('account.payment', [['partner_id', '=', pid], ['payment_type', '=', 'inbound']], ['id', 'amount', 'date', 'state', 'is_reconciled']) : [];
    const [amt] = await odoo.searchRead('x_tra_amount', [['x_sale_order_id', '=', o.id], ['x_state', '!=', 'anulado']], ['id', 'x_state', 'x_excludes_taxes']);
    const estId = lines.find((l) => l.x_establishment_id)?.x_establishment_id?.[0];
    facts.push({
      order: { id: o.id, ref, state: o.state, total: o.amount_total, checkin: o.x_checkin || null, checkout: o.x_checkout || null, cancelled: ['cancelled', 'no_show'].includes(o.x_reservation_status) || o.state === 'cancel', access_sent_at: o.x_access_sent_at || null },
      duplicates: { orders_same_ref: same.length || 1 },
      contact: p ? { phone: !!p.phone, email: !!p.email, duplicates: 0 } : null,
      invites: invites.map((i) => ({ id: i.id, state: i.x_ath_state, sent_at: i.x_sent_at || null })),
      lines: lines.map((l) => ({ id: l.id, is_main: l.x_is_main, data_state: l.x_data_state, foreign: l.x_is_foreign, arrival_date: l.x_arrival_date || null, departure_date: l.x_departure_date || null, tra_state: l.x_tra_state, sire_in: l.x_sire_in_state, sire_out: l.x_sire_out_state, last_error: !!l.x_last_error,
        // el reclamo escribe la ficha: su ultima escritura marca desde cuando esta "en envio"
        claimed_at: l.x_tra_state === 'en_envio' && l.write_date ? `${String(l.write_date).replace(' ', 'T')}Z` : null,
        tra_result: ['aceptado', 'rechazado', 'incierto'].includes(lastResult.get(l.id)) ? lastResult.get(l.id) : null })),
      payments: pays.filter((x) => ['paid', 'in_process', 'posted'].includes(x.state)).map((x) => ({ id: x.id, amount: x.amount, date: x.date, posted: true, evidence: true, reconciled: !!x.is_reconciled })),
      tra_amount: amt ? { state: amt.x_state || 'borrador', excludes_taxes: !!amt.x_excludes_taxes } : null,
      establishment: { tra_mode: (ests.find((e) => e.id === estId) || ests[0] || {}).x_tra_mode || null },
      switches: { emergency: !!state?.x_emergency },
    });
  }
  return facts;
}

/**
 * Emisor TRA (API PMS del MinCIT, manual Res. 409 de 2022, version 02-02-2023). Nucleo puro, sin red:
 *   odoo: searchRead, create (solo x_report_attempt), claim(lineIds, system, runRef) -> ids reclamados
 *   tra:  post('one'|'two', payload) -> { status, json } | { error: 'TIMEOUT'|'NETWORK'|'BEFORE_SEND' }
 * Reglas: principal antes que acompanantes; el resultado del principal se persiste antes de seguir;
 * nunca se reenvia un principal aceptado; no se reintenta a ciegas tras timeout o resultado incierto;
 * sin configuracion oficial verificada no se envia nada. La bitacora no lleva datos personales.
 *
 * Origen de cada regla (detalle en deploy/tra-grupo1-manual-y-respuesta-2026-11-24.md, seccion 2):
 *  [OFICIAL]  MinCIT, respuesta 2-2026-039958 (23/11/2026): envio al realizar el check-out, registros completos, sin
 *             modificacion ni reenvio (solo borrado por soporte); costo del principal y acompanantes sin impuestos.
 *             Manual Grupo 1: endpoints, cabecera, claves y tipos. Manual Grupo 2 (recomendado por la respuesta):
 *             documento solo digitos salvo Pasaporte (4.2, 5.2); valor en COP, solo numeros (4.12).
 *  [VERBAL]   Asesor MinCIT, reunion del 24/11/2026 (comunicada por Marlon, sin respaldo escrito): alterar el JSON y
 *             repetir peticiones fallidas puede provocar bloqueos. Mecanismo desconocido; no se supone ninguno.
 *  [PROPIA]   Decisiones tecnicas nuestras, marcadas asi en el codigo: parar al primer fallo, esperar revision
 *             humana antes de cualquier otro envio de la estancia, no redondear ni alterar valores.
 */
/** Catalogo por defecto (sin tra-catalog.json): sin ninguna equivalencia de motivo, asi que ningun principal sale. */
const TRA_CATALOG_UNVERIFIED = Object.freeze({
  catalogoCompleto: false,
  // [OFICIAL] rotulos del manual Grupo 2 (4.1, 5.1), recomendado por la respuesta 2-2026-039958 (punto 4), y ejemplo
  // "C.C" del manual Grupo 1. No hay lista completa de la API.
  docTypes: { national_citizen_id: 'C.C', passport: 'Pasaporte', id_card: 'T.I', foreign_resident_card: 'C.E', civil_registration: 'Registro Civil' },
  // Manual oficial Grupo 2 (formulario web), 4.1 y 5.1: el huesped principal admite Pasaporte, T.I, C.C y C.E;
  // "Registro Civil" solo aparece para acompanantes. Un principal con otro tipo no se envia.
  mainDocTypes: ['national_citizen_id', 'passport', 'id_card', 'foreign_resident_card'],
  reasons: {},
});

const LINE_FIELDS = ['id', 'x_is_main', 'x_doc_type_id', 'x_identity_number', 'x_given_names', 'x_surname_1', 'x_surname_2', 'x_residence_city_id', 'x_residence_text', 'x_origin_city_id', 'x_origin_text', 'x_travel_reason', 'x_tra_room', 'x_arrived_at', 'x_departed_at', 'x_arrival_date', 'x_departure_date', 'x_tra_state', 'x_tra_external_id', 'x_data_state'];
const name = (m2o) => (Array.isArray(m2o) ? m2o[1] : '') || '';

// ------------------------------------------------------------------ JSON oficial (manual Grupo 1, PMS)
// Claves y orden EXACTOS del ejemplo del manual (incluida la grafia "cuidad_*"). El emisor construye el cuerpo
// recorriendo estas listas: no puede salir una clave de mas, de menos ni en otro orden.
// /one/ (huesped principal): todos los valores van como texto entre comillas, como en el ejemplo del manual.
const TRA_ONE_KEYS = Object.freeze(['tipo_identificacion', 'numero_identificacion', 'nombres', 'apellidos', 'cuidad_residencia', 'cuidad_procedencia', 'numero_habitacion', 'motivo', 'numero_acompanantes', 'check_in', 'check_out', 'tipo_acomodacion', 'costo', 'nombre_establecimiento', 'rnt_establecimiento']);
// /two/ (acompanante): texto, salvo "padre", que el manual muestra sin comillas (numerico) = "code" devuelto por /one/.
const TRA_TWO_KEYS = Object.freeze(['tipo_identificacion', 'numero_identificacion', 'nombres', 'apellidos', 'cuidad_residencia', 'cuidad_procedencia', 'numero_habitacion', 'check_in', 'check_out', 'padre']);
// [OFICIAL] Tabla de tipos del manual Grupo 1 para /one/: numero_acompanantes y rnt_establecimiento son "numerico"
// (el ejemplo los entrecomilla): texto de solo digitos.
const TRA_ONE_DIGITS = Object.freeze(['numero_acompanantes', 'rnt_establecimiento']);
const DIGITS = /^\d+$/;
/**
 * Documento del huesped principal (/one/ numero_identificacion).
 *  [OFICIAL] Manual Grupo 1: "numerico". Manual Grupo 2, 4.2 (la respuesta 2-2026-039958 recomienda seguir el Grupo 2):
 *            solo numeros, sin puntos ni caracteres especiales; solo el Pasaporte admite letras y numeros.
 *  -> C.C, T.I y C.E: solo digitos; si no, DATO_NO_ADMITIDO (nunca se corrige el valor).
 *  -> Pasaporte con letras: el Grupo 2 lo admite pero el Grupo 1 dice "numerico" para la API. NO RESUELTO: excepcion
 *     especifica (EXCEPCION_PENDIENTE), sin alterar el valor y sin afectar a los demas casos.
 * En /two/ (acompanante) el manual Grupo 1 declara texto: no se valida aqui.
 */
function mainDocumentStatus(docCode, value) {
  const v = String(value || '');
  if (!v) return 'falta';
  if (DIGITS.test(v)) return 'ok';
  return docCode === 'passport' && /^[A-Za-z0-9]+$/.test(v) ? 'excepcion' : 'invalido';
}

/**
 * Fecha de salida de la estancia (AAAA-MM-DD, Bogota): la mas tardia de las salidas reales. null si alguna ficha no
 * tiene salida real registrada (la estancia no ha terminado y no se reporta).
 */
function stayDeparture(lines = []) {
  if (!lines.length) return null;
  let last = '';
  for (const l of lines) {
    const d = departureDay(l);
    if (!d) return null;
    if (d > last) last = d;
  }
  return last;
}

/**
 * Fecha OFICIAL del movimiento (AAAA-MM-DD): la fecha real registrada (x_arrival_date / x_departure_date), que existe
 * tambien cuando la hora no esta acreditada; si una ficha anterior solo tiene la hora exacta, su fecha de Bogota.
 * TRA (check_in / check_out) y SIRE solo piden la fecha: nunca se inventa una hora.
 */
const arrivalDay = (l) => (l && l.x_arrival_date) || bogotaDate(l && l.x_arrived_at);
const departureDay = (l) => (l && l.x_departure_date) || bogotaDate(l && l.x_departed_at);

/** Fecha local de Bogota (UTC-5, sin horario de verano) de un datetime UTC de Odoo "AAAA-MM-DD HH:MM:SS". */
function bogotaDate(utc) {
  if (!utc) return '';
  const d = new Date(`${String(utc).replace(' ', 'T')}Z`);
  if (Number.isNaN(d.getTime())) return '';
  return new Date(d.getTime() - 5 * 3600 * 1000).toISOString().slice(0, 10);
}

/**
 * Espejo en JS del campo calculado x_date_gap (manifest.mjs). Solo lee: compara las fechas que TRA acepto con la
 * estancia actual (salida real en hora de Bogota si ya salio; si no, el check-out de la reserva). Nunca modifica ni reenvia.
 */
function dateGap({ traState, reportedCheckout, departedAt, departureDate, orderCheckout }) {
  if (traState !== 'aceptado' || !reportedCheckout) return false;
  const current = departureDate || (departedAt ? bogotaDate(departedAt) : orderCheckout);
  if (!current) return false;
  if (current > reportedCheckout) return 'prorroga';
  if (current < reportedCheckout) return 'anticipada';
  return false;
}

function emissionGates({ mode, env = {}, catalog, est }) {
  const reasons = [];
  if (!est) reasons.push('SIN_ESTABLECIMIENTO');
  else if (est.x_tra_mode !== 'api') reasons.push('ESTABLECIMIENTO_NO_API');
  if (mode === 'real') {
    if (env.TRA_ENABLED !== 'yes-real') reasons.push('TRA_ENABLED_APAGADO');
    if (!env.TRA_TOKEN) reasons.push('SIN_TOKEN');
    // Sin puerta global de catalogo: cada valor se envia solo si tiene respaldo propio (motivo: reasonStatus por estancia).
    if (est && !est.x_tra_config_verified) reasons.push('CONFIG_ESTABLECIMIENTO_NO_VERIFICADA');
    if (est && !est.x_rnt_number) reasons.push('SIN_RNT');
  } else if (mode !== 'simulador') reasons.push('MODO_INVALIDO');
  return { ok: reasons.length === 0, reasons };
}

const own = (obj, key) => (obj && typeof key === 'string' && Object.prototype.hasOwnProperty.call(obj, key) && typeof obj[key] === 'string' ? obj[key] : '');
function docType(line, catalog) { return own(catalog.docTypes, line.doc_code); }

// ------------------------------------------------------------------ importe confirmado (campo "costo")
// Res. 409 de 2022 (MinCIT), art. 2: "valor total pagado por el servicio de alojamiento"; manual Grupo 2, 4.12: en pesos
// colombianos. MinCIT, respuesta 2-2026-039958, punto 7: el costo total de alojamiento lo determinan el huesped
// principal y sus acompanantes y NO incluye impuestos; campo de texto, formato libre.
// La tarifa contratada (amount_total del pedido) NO lo sustituye, ni un anticipo: solo se informa como referencia.
// Fuente unica: un registro x_tra_amount del pedido, CONFIRMADO con evidencia, moneda COP, fecha de corte no anterior
// a la salida real de la estancia y constancia expresa de que excluye impuestos y cubre al principal y a todos sus
// acompanantes. El "Paid" de Smoobu u otro reporte sin evidencia se puede anotar como borrador, pero no habilita el envio.
// Reglas que la respuesta oficial NO aclara (no las decide el codigo; ver deploy/tra-grupo1-...): saldo pendiente
// (pagado vs facturado), comision o retencion de canales, descuentos y reembolsos, consumos y servicios adicionales,
// varias habitaciones o grupos con varios principales, pagos en otra moneda, decimales.
const EST_FIELDS = ['x_name', 'x_rnt_number', 'x_tra_mode', 'x_tra_config_verified', 'x_tra_accommodation_type', 'x_tra_cost_basis', 'x_tra_establishment_name'];
const ORDER_FIELDS = ['id', 'state', 'x_reservation_status', 'x_checkout', 'amount_total'];
const AMOUNT_FIELDS = ['id', 'x_state', 'x_amount', 'x_currency_id', 'x_cutoff_date', 'x_evidence_kind', 'x_evidence_ref', 'x_evidence_name', 'x_excludes_taxes', 'x_covers_all_guests', 'x_confirmed_by', 'x_confirmed_at', 'write_date'];
const EVIDENCE_KINDS = Object.freeze(['comprobante_pago', 'liquidacion_canal', 'factura_pagada', 'extracto_bancario']);
/** Sin importe: falta el dato (no es un dato invalido). IMPORTE_ESPERA_SALIDA: la estancia aun no termino. */
const COST_MISSING = Object.freeze(['IMPORTE_AUSENTE', 'IMPORTE_SIN_CONFIRMAR', 'IMPORTE_ESPERA_SALIDA']);
/** Casos no resueltos por las fuentes oficiales: no se envian ni se alteran (decision pendiente). */
const COST_EXCEPTIONS = Object.freeze(['EXCEPCION_IMPORTE_CON_DECIMALES']);
const utcMs = (s) => (s ? new Date(`${String(s).replace(' ', 'T')}Z`).getTime() : NaN);

/** Fecha de hoy en Bogota (AAAA-MM-DD) para una marca de tiempo en ms. */
function bogotaToday(ms) { return new Date(ms - 5 * 3600 * 1000).toISOString().slice(0, 10); }

/**
 * @param {string|null} departure  salida de la estancia (stayDeparture). Sin ella el importe no puede ser definitivo:
 *                                  un corte anterior a la salida seria un anticipo o un pago parcial.
 */
function confirmedCost({ amounts = [], est, order, today, departure }) {
  const rate = order && Number.isFinite(order.amount_total) ? order.amount_total : null;
  const fail = (code) => ({ ok: false, code, rate });
  if (!est || est.x_tra_cost_basis !== 'total_estancia') return fail('COSTO_BASE_NO_ADMITIDA');
  const confirmed = amounts.filter((a) => a.x_state === 'confirmado');
  // un registro sin estado o en borrador es un reporte (p. ej. el "Paid" de Smoobu) sin contrastar: no habilita el envio
  if (!confirmed.length) return fail(amounts.some((a) => a.x_state !== 'anulado') ? 'IMPORTE_SIN_CONFIRMAR' : 'IMPORTE_AUSENTE');
  if (confirmed.length > 1) return fail('IMPORTE_AMBIGUO');
  if (!departure) return fail('IMPORTE_ESPERA_SALIDA');
  const a = confirmed[0];
  if (!a.x_confirmed_by || !a.x_confirmed_at) return fail('IMPORTE_SIN_CONFIRMACION_REGISTRADA');
  const confirmedAt = utcMs(a.x_confirmed_at);
  const written = utcMs(a.write_date);
  if (!Number.isFinite(confirmedAt) || !Number.isFinite(written) || written > confirmedAt + 1000) return fail('IMPORTE_MODIFICADO_TRAS_CONFIRMAR');
  if (!EVIDENCE_KINDS.includes(a.x_evidence_kind) || !String(a.x_evidence_ref || '').trim() || !String(a.x_evidence_name || '').trim()) return fail('IMPORTE_SIN_EVIDENCIA');
  if (a.x_excludes_taxes !== true) return fail('IMPORTE_SIN_CONSTANCIA_SIN_IMPUESTOS');
  if (a.x_covers_all_guests !== true) return fail('IMPORTE_SIN_CONSTANCIA_ALCANCE');
  if (name(a.x_currency_id) !== 'COP') return fail('IMPORTE_MONEDA_NO_COP');
  if (!a.x_cutoff_date) return fail('IMPORTE_SIN_FECHA_CORTE');
  if (!today || String(a.x_cutoff_date) > today) return fail('IMPORTE_FECHA_CORTE_FUTURA');
  if (String(a.x_cutoff_date) < departure) return fail('IMPORTE_CORTE_ANTES_DE_SALIDA');
  const v = Number(a.x_amount);
  if (!Number.isFinite(v) || v <= 0) return fail('IMPORTE_INVALIDO');
  // [OFICIAL] Grupo 2, 4.12: solo numeros, en pesos. [PROPIA] un importe con decimales no se redondea: excepcion.
  if (!Number.isInteger(v)) return fail('EXCEPCION_IMPORTE_CON_DECIMALES');
  return { ok: true, code: 'OK', value: String(v), rate, differsFromRate: rate !== null && rate !== v, cutoff: String(a.x_cutoff_date), amountId: a.id };
}

// ------------------------------------------------------------------ motivo de viaje
// [OFICIAL] la API exige el valor exacto de su lista (2-2026-039958, punto 5); la lista no se ha entregado.
// Se envia SOLO una equivalencia con respaldo oficial (catalog.reasons; fuente en _fuentesReasons) del texto que
// declaro el huesped (x_travel_reason, que no se modifica). Una estancia cuyo motivo no tiene equivalencia respaldada
// queda pendiente; las demas no se bloquean. catalog.reasonsProposed (fuente no oficial) NUNCA se usa para enviar.
function reasonStatus(line, catalog) {
  const declared = String(line.x_travel_reason || '').trim();
  if (!declared) return 'MOTIVO_NO_DECLARADO';
  if (own(catalog.reasons, line.x_travel_reason)) return 'OK';
  if (own(catalog.reasonsProposed, line.x_travel_reason)) return 'MOTIVO_EQUIVALENCIA_NO_VERIFICADA';
  return 'MOTIVO_SIN_EQUIVALENCIA';
}

/**
 * Cuerpo de /one/ (main) o /two/ con las claves, el orden y los tipos del manual. Solo sustituye valores.
 * check_in / check_out = llegada y salida REALES de la ficha (fecha de Bogota), nunca la fecha prevista de la reserva.
 * `order` se conserva en la firma por compatibilidad; ningun valor del pedido se envia.
 */
function buildPayload({ line, main, est, catalog, companions, padre, cost }) {
  const values = {
    tipo_identificacion: docType(line, catalog),
    numero_identificacion: String(line.x_identity_number || ''),
    nombres: line.x_given_names || '',
    apellidos: [line.x_surname_1, line.x_surname_2].filter(Boolean).join(' '),
    cuidad_residencia: name(line.x_residence_city_id) || line.x_residence_text || '', // nombre de campo tal cual en el manual oficial
    cuidad_procedencia: name(line.x_origin_city_id) || line.x_origin_text || '',
    numero_habitacion: line.x_tra_room || '',
    check_in: arrivalDay(line),
    check_out: departureDay(line),
  };
  if (main) {
    Object.assign(values, {
      motivo: own(catalog.reasons, line.x_travel_reason),
      numero_acompanantes: String(companions),
      tipo_acomodacion: est.x_tra_accommodation_type || '',
      // importe confirmado sin impuestos; nunca la tarifa del pedido ni un anticipo
      costo: cost?.ok ? cost.value : '',
      // nombre segun el registro oficial (RNT), separado del nombre interno x_name, que nunca se envia
      nombre_establecimiento: String(est.x_tra_establishment_name || '').trim(),
      rnt_establecimiento: String(est.x_rnt_number || ''),
    });
  } else values.padre = Number(padre);
  const payload = Object.fromEntries((main ? TRA_ONE_KEYS : TRA_TWO_KEYS).map((k) => [k, values[k]]));
  let missing = Object.entries(payload).filter(([, v]) => v === '' || v === undefined || (typeof v === 'number' && !Number.isFinite(v))).map(([k]) => k);
  const invalid = [];
  const pending = []; // excepciones especificas no resueltas: no se envian, no se alteran
  if (main && payload.tipo_identificacion && Array.isArray(catalog.mainDocTypes) && !catalog.mainDocTypes.includes(line.doc_code)) invalid.push('tipo_identificacion');
  if (main) {
    const doc = mainDocumentStatus(line.doc_code, payload.numero_identificacion);
    if (doc === 'invalido') invalid.push('numero_identificacion');
    if (doc === 'excepcion') pending.push('numero_identificacion');
    for (const k of TRA_ONE_DIGITS) if (payload[k] !== '' && !DIGITS.test(payload[k])) invalid.push(k);
  }
  // [PROPIA] coherencia minima: padre entero positivo (el manual lo toma del "code" devuelto) y salida >= llegada
  if (!main && payload.padre !== undefined && Number.isFinite(payload.padre) && !(Number.isInteger(payload.padre) && payload.padre > 0)) invalid.push('padre');
  if (payload.check_in && payload.check_out && payload.check_out < payload.check_in) invalid.push('check_out');
  if (main && !cost?.ok && cost?.code && !COST_MISSING.includes(cost.code)) (COST_EXCEPTIONS.includes(cost.code) ? pending : invalid).push('costo');
  missing = missing.filter((k) => !invalid.includes(k) && !pending.includes(k));
  return { payload, missing, invalid, pending };
}

function classify(res) {
  if (res?.error === 'BEFORE_SEND') return { result: 'error_previo', code: 'NO_ENVIADO' };
  if (res?.error) return { result: 'incierto', code: res.error };
  const s = res?.status;
  if (s >= 200 && s < 300) {
    const c = res.json?.code;
    return Number.isInteger(c) ? { result: 'aceptado', externalId: String(c) } : { result: 'incierto', code: 'RESPUESTA_SIN_CODIGO' };
  }
  if (s === 401 || s === 403) return { result: 'rechazado', code: 'TRA_AUTH_REJECTED' };
  if (s === 429 || s >= 500) return { result: 'incierto', code: `HTTP_${s}` };
  if (s >= 400) return { result: 'rechazado', code: `HTTP_${s}` };
  return { result: 'incierto', code: `HTTP_${s}` };
}

class EmitterAbort extends Error { constructor(code, detail) { super(code); this.code = code; this.detail = detail; } }

async function attachDocCodes(odoo, lines) {
  const ids = [...new Set(lines.map((l) => (Array.isArray(l.x_doc_type_id) ? l.x_doc_type_id[0] : 0)).filter(Boolean))];
  const types = ids.length ? await odoo.searchRead('l10n_latam.identification.type', [['id', 'in', ids]], ['id', 'l10n_co_document_code']) : [];
  const codeOf = new Map(types.map((t) => [t.id, t.l10n_co_document_code]));
  for (const l of lines) l.doc_code = codeOf.get(Array.isArray(l.x_doc_type_id) ? l.x_doc_type_id[0] : 0) || '';
}

const STATUS = (k, missing, invalid, pending = []) => (invalid.includes(k) ? 'no_admitido' : pending.includes(k) ? 'excepcion_pendiente' : missing.includes(k) ? 'falta' : 'ok');

/**
 * [PROPIA] Estados que exigen revision humana en el portal PMS antes de cualquier otro envio de la estancia. Nunca hay
 * reintento automatico: un rechazado o incierto solo vuelve a "pendiente" cuando Recepcion registra "Comprobado: no
 * recibido" tras mirar el portal (la respuesta oficial, punto 12, indica que la confirmacion se hace alli).
 */
const REVIEW_STATES = Object.freeze(['en_envio', 'enviado', 'incierto', 'rechazado']);

/** Codigos de una ficha que impiden reportar la estancia (sin mirar el payload). */
function lineBlocks(l) {
  const codes = [];
  if (l.x_data_state !== 'validado') codes.push('FICHA_NO_VALIDADA');
  if (!arrivalDay(l)) codes.push('SIN_LLEGADA_REAL');
  if (!departureDay(l)) codes.push('SIN_SALIDA_REAL'); // [OFICIAL] envio al check-out (2-2026-039958, punto 15)
  if (REVIEW_STATES.includes(l.x_tra_state)) codes.push(`TRA_${String(l.x_tra_state).toUpperCase()}_REVISAR`);
  return codes;
}

/**
 * Comprobacion completa SIN envio de una estancia: lee el pedido, todas sus fichas, el importe confirmado y el
 * establecimiento, arma el payload de cada huesped y devuelve, campo por campo, que esta listo y que lo bloquea.
 * Solo lectura: no reclama, no escribe en Odoo y no contacta al MinCIT. La salida lleva codigos, nunca valores.
 */
async function checkStay({ odoo, orderId, catalog, env = {}, today }) {
  const out = { order: orderId, ready_data: false, ready_to_send: false, pending: 0, blocks: [], cost: null, establishment: 'desconocido', lines: [], gates: [] };
  const [order] = await odoo.searchRead('sale.order', [['id', '=', orderId]], ORDER_FIELDS);
  if (!order) { out.blocks.push('PEDIDO_NO_EXISTE'); return out; }
  if (order.state !== 'sale') out.blocks.push('PEDIDO_NO_CONFIRMADO');
  if (['cancelled', 'no_show'].includes(order.x_reservation_status)) out.blocks.push('PEDIDO_CANCELADO_O_NO_SHOW');
  const lines = await odoo.searchRead('x_guests_line', [['x_sale_order_id', '=', orderId]], [...LINE_FIELDS, 'x_establishment_id']);
  await attachDocCodes(odoo, lines);
  const estIds = [...new Set(lines.map((l) => (Array.isArray(l.x_establishment_id) ? l.x_establishment_id[0] : 0)).filter(Boolean))];
  let est = null;
  if (estIds.length > 1) out.blocks.push('VARIOS_ESTABLECIMIENTOS');
  else if (estIds.length === 1) { [est] = await odoo.searchRead('x_establishment', [['id', '=', estIds[0]]], EST_FIELDS); out.establishment = 'de_las_fichas'; }
  else {
    // sin fichas: se informa con el unico establecimiento activo, si lo hay (solo para la comprobacion; el envio exige fichas)
    const act = await odoo.searchRead('x_establishment', [['x_active', '=', true]], ['id', ...EST_FIELDS]);
    if (act.length === 1) { est = act[0]; out.establishment = 'unico_activo'; }
  }
  if (!est) out.blocks.push('SIN_ESTABLECIMIENTO');
  else {
    if (!String(est.x_tra_establishment_name || '').trim()) out.blocks.push('NOMBRE_TRA_SIN_REGISTRAR');
    if (!est.x_tra_accommodation_type) out.blocks.push('TIPO_ACOMODACION_SIN_REGISTRAR');
  }
  const amounts = await odoo.searchRead('x_tra_amount', [['x_sale_order_id', '=', orderId], ['x_state', '!=', 'anulado']], AMOUNT_FIELDS);
  const departure = stayDeparture(lines);
  if (lines.length && !departure) out.blocks.push('ESTANCIA_SIN_SALIDA_REAL');
  const cost = confirmedCost({ amounts, est, order, today, departure });
  out.cost = { code: cost.code, differs_from_rate: cost.ok ? cost.differsFromRate : null };
  if (!cost.ok) out.blocks.push(cost.code);
  const mains = lines.filter((l) => l.x_is_main);
  const companions = lines.filter((l) => !l.x_is_main);
  if (!lines.length) out.blocks.push('SIN_FICHAS');
  else if (!mains.length) out.blocks.push('SIN_PRINCIPAL');
  else if (mains.length > 1) out.blocks.push('VARIOS_PRINCIPALES');
  for (const l of lines) {
    const codes = lineBlocks(l);
    const done = l.x_tra_state === 'aceptado';
    if (!done && l.x_data_state === 'validado' && arrivalDay(l) && l.x_tra_state === 'pendiente') out.pending += 1;
    const { payload, missing, invalid, pending } = buildPayload({ line: l, main: l.x_is_main, order, est: est || {}, catalog, companions: companions.length, padre: 1, cost });
    const fields = Object.fromEntries(Object.keys(payload).filter((k) => k !== 'padre').map((k) => [k, STATUS(k, missing, invalid, pending)]));
    if (l.x_is_main) {
      const rs = reasonStatus(l, catalog);
      if (rs !== 'OK') { fields.motivo = 'falta'; codes.push(rs); }
      if (fields.costo !== 'ok') fields.costo = cost.code;
    } else fields.padre = 'tras_aceptar_principal';
    for (const [k, v] of Object.entries(fields)) if (v !== 'ok' && v !== 'tras_aceptar_principal' && !(k === 'costo' && v === cost.code && out.blocks.includes(cost.code))) codes.push(v === 'excepcion_pendiente' ? `EXCEPCION_PENDIENTE_${k}` : `CAMPO_${k}`);
    out.lines.push({ id: l.id, main: !!l.x_is_main, tra: l.x_tra_state || null, codes: done ? [] : [...new Set(codes)], fields });
  }
  out.gates = emissionGates({ mode: 'real', env, catalog, est }).reasons;
  out.ready_data = out.blocks.length === 0 && out.lines.every((x) => x.codes.length === 0) && out.pending > 0;
  out.ready_to_send = out.ready_data && out.gates.length === 0;
  out.est = est; // para el emisor; el recorrido lo quita antes de imprimir
  return out;
}

/** Emite una estancia (reserva). Devuelve un resumen sin datos personales. */
async function emitStay({ odoo, tra, orderId, est, catalog, mode, runRef, env = {}, log = () => {}, today }) {
  const gate = emissionGates({ mode, env, catalog, est });
  if (!gate.ok) { log({ event: 'gate_closed', orderId, reasons: gate.reasons }); return { orderId, stop: 'BLOQUEADO', reasons: gate.reasons, sent: 0 }; }
  // TODAS las fichas de la estancia: si alguna no esta validada, sin llegada o sin salida real, no se envia nada
  const lines = await odoo.searchRead('x_guests_line', [['x_sale_order_id', '=', orderId]], LINE_FIELDS);
  const out = { orderId, main: null, companions: [], sent: 0 };
  const blocking = [...new Set(lines.filter((l) => l.x_tra_state !== 'aceptado').flatMap((l) => lineBlocks(l)))];
  if (!lines.length) blocking.push('SIN_FICHAS');
  if (blocking.length) { log({ event: 'stay_not_ready', orderId, reasons: blocking }); return { ...out, stop: 'ESTANCIA_NO_LISTA', reasons: blocking }; }
  await attachDocCodes(odoo, lines);
  const [order] = await odoo.searchRead('sale.order', [['id', '=', orderId]], ORDER_FIELDS);
  const amounts = await odoo.searchRead('x_tra_amount', [['x_sale_order_id', '=', orderId], ['x_state', '!=', 'anulado']], AMOUNT_FIELDS);
  const cost = confirmedCost({ amounts, est, order, today, departure: stayDeparture(lines) });
  const mains = lines.filter((l) => l.x_is_main);
  if (mains.length !== 1) return { ...out, stop: mains.length ? 'VARIOS_PRINCIPALES' : 'SIN_PRINCIPAL' };
  const main = mains[0];
  const companions = lines.filter((l) => !l.x_is_main);
  const channel = mode === 'real' ? 'api_tra' : 'simulador';

  const record = async (line, cls, status, sent) => {
    try {
      // las fechas se guardan tal como se enviaron: son la referencia para detectar cambios posteriores de la estancia
      await odoo.create('x_report_attempt', { x_name: line.x_is_main ? 'TRA principal' : 'TRA acompanante', x_guest_line_id: line.id, x_system: 'tra', x_channel: channel, x_result: cls.result, x_external_id: cls.externalId || false, x_http_status: status || 0, x_error_code: cls.code || false, x_reported_checkin: sent?.check_in || false, x_reported_checkout: sent?.check_out || false, x_run_ref: runRef, x_actor: 'emisor-tra' });
    } catch (e) {
      // El envio pudo haber ocurrido: la linea queda "en envio" (no se reenvia). Se deja rastro sin datos personales.
      log({ event: 'record_failed', lineId: line.id, result: cls.result, externalId: cls.externalId || null });
      throw new EmitterAbort('REGISTRO_RESULTADO_FALLIDO', { lineId: line.id });
    }
  };
  const sendOne = async (line, isMain, padre) => {
    const claimed = await odoo.claim([line.id], 'tra', runRef);
    if (!claimed.includes(line.id)) return { lineId: line.id, result: 'no_reclamado' };
    const { payload, missing, invalid, pending } = buildPayload({ line, main: isMain, order, est, catalog, companions: companions.length, padre, cost });
    if (missing.length || invalid.length || pending.length) {
      const code = missing.length ? `DATOS_INCOMPLETOS:${missing.join(',')}` : invalid.length ? `DATO_NO_ADMITIDO:${invalid.join(',')}` : `EXCEPCION_PENDIENTE:${pending.join(',')}`;
      const cls = { result: 'error_previo', code };
      await record(line, cls, 0, null);
      return { lineId: line.id, ...cls };
    }
    const res = await tra.post(isMain ? 'one' : 'two', payload);
    out.sent += 1;
    const cls = classify(res);
    await record(line, cls, res?.status, payload);
    log({ event: 'sent', lineId: line.id, main: isMain, result: cls.result, code: cls.code || null, externalId: cls.externalId || null });
    return { lineId: line.id, ...cls };
  };

  let code = main.x_tra_external_id;
  if (main.x_tra_state === 'pendiente') {
    out.main = await sendOne(main, true);
    if (out.main.result !== 'aceptado') return { ...out, stop: `PRINCIPAL_${out.main.result}` };
    code = out.main.externalId;
  } else if (main.x_tra_state !== 'aceptado' || !code) {
    return { ...out, stop: `PRINCIPAL_${main.x_tra_state || 'sin_estado'}` };
  }
  // [PROPIA] se detiene al primer acompanante que no quede aceptado: no se encadenan peticiones fallidas (advertencia
  // verbal); los demas esperan a que Recepcion revise el portal y lance otra ejecucion manual
  for (const c of companions.filter((l) => l.x_tra_state === 'pendiente')) {
    const r = await sendOne(c, false, code);
    out.companions.push(r);
    if (r.result !== 'aceptado') return { ...out, stop: `ACOMPANANTE_${r.result}` };
  }
  return out;
}

/** Simulador de la API TRA para pruebas: respuestas guionadas por orden de llamada. Nunca toca la red. */
function createTraSimulator(script = []) {
  let next = 100;
  const calls = [];
  return {
    calls,
    async post(kind, payload) {
      const step = script[calls.length] ?? 'ok';
      calls.push({ kind, padre: payload.padre ?? null });
      if (step === 'ok') { next += 1; return { status: 200, json: { code: next } }; }
      if (step === 'timeout') return { error: 'TIMEOUT' };
      if (step === 'network') return { error: 'NETWORK' };
      if (step === 'no_code') return { status: 200, json: {} };
      const n = Number(step);
      return { status: Number.isInteger(n) ? n : 500, json: {} };
    },
  };
}


/**
 * Transporte del navegador: usa la sesion de la propia copia de pruebas (/web/dataset/call_kw).
 * Solo arranca en hosts atheron1-pruebas-AAAAMMDD.odoo.com; nunca en produccion. Sin credenciales.
 */
function createBrowserOdoo(fetchImpl) {
  const call = async (model, method, args = [], kwargs = {}) => {
    const r = await fetchImpl(`/web/dataset/call_kw/${model}/${method}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', method: 'call', params: { model, method, args, kwargs } }) });
    const j = await r.json();
    if (j.error) { const e = new Error('ODOO_ERROR'); e.code = 'ODOO_ERROR'; e.odooMessage = String(j.error.data?.message || j.error.message || '').slice(0, 400); throw e; }
    return j.result;
  };
  let claimId = null;
  return {
    call,
    searchRead: (m, d, f, o = {}) => call(m, 'search_read', [], { domain: d, fields: f, ...o }),
    count: (m, d) => call(m, 'search_count', [d]),
    create: async (m, v) => { const r = await call(m, 'create', [[v]]); return Array.isArray(r) ? r[0] : r; },
    write: (m, ids, v) => call(m, 'write', [ids, v]),
    unlink: (m, ids) => call(m, 'unlink', [ids]),
    async claim(lineIds, system, runRef) {
      if (!claimId) claimId = (await call('ir.model.data', 'search_read', [], { domain: [['module', '=', NS], ['name', '=', 'sa_claim']], fields: ['res_id'] }))[0]?.res_id;
      const r = await call('ir.actions.server', 'run', [[claimId]], { context: { active_model: 'x_guests_line', active_ids: lineIds, active_id: lineIds[0], ath_system: system, ath_run_ref: runRef } });
      return Array.isArray(r?.claimed) ? r.claimed : [];
    },
  };
}

function boot(win) {
  const db = assertBrowserTarget(win.location.hostname);
  return { db, odoo: createBrowserOdoo(win.fetch.bind(win)) };
}

window.ATH_SIRE_TRA = { NS, MODELS, FIELDS, SERVER_ACTIONS, applyManifest, rollbackManifest, checkIsolation, emitStay, createTraSimulator, TRA_CATALOG_UNVERIFIED, boot, assertBrowserTarget, planDelta, applyDelta, verifyDelta, revertDelta, planMotivo, applyMotivo, verifyMotivo, revertMotivo, planSire, applySire, verifySire, revertSire, SIRE_CATALOG, planFormMap, applyFormMap, verifyFormMap, revertFormMap, planMoveDate, applyMoveDate, verifyMoveDate, revertMoveDate, deriveFlow, loadFlowFacts, checkStay, planAttempt, applyAttempt, verifyAttempt, revertAttempt, inventoryAttempts };
})();
