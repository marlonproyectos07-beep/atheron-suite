/**
 * Aceptacion SIRE externa (reportada por fuera de Odoo), 22/12/2026. Modulo autocontenido (sin imports) para poder
 * ejecutarlo tambien en la consola de Odoo.
 *
 * Registro aparte x_sire_external: NO confirma ni escribe el pedido, NO cambia estados de fichas, NO crea intentos ni
 * atribuye el envio al emisor. Exige numero de confirmacion y constancia (PDF/PNG/JPG); x_verified solo lo calcula el
 * servidor. Bloquea en "Generar archivo SIRE" y "Marcar cargado" los
 * movimientos ya cubiertos, para que no se reporten dos veces. Sin numero de documento, cubre toda la reserva.
 */
export const EXT_ID = 'sire-externo-2026-12-22';
export const EXT_NS = '__ath_sire_tra__';
export const EXT_MODEL = 'x_sire_external';

export const EXT_FIELDS = [
  ['x_name', 'char', 'Descripción', {}],
  ['x_sale_order_id', 'many2one', 'Reserva', { relation: 'sale.order', required: true, on_delete: 'restrict' }],
  ['x_system', 'selection', 'Movimiento', { required: true, selection: [['sire_entrada', 'SIRE entrada'], ['sire_salida', 'SIRE salida']] }],
  ['x_move_date', 'date', 'Fecha del movimiento', { required: true }],
  ['x_identity_number', 'char', 'Documento (vacío: toda la reserva)', {}],
  ['x_processed', 'integer', 'Registros procesados', {}],
  ['x_valid', 'integer', 'Válidos', {}],
  ['x_invalid', 'integer', 'Inválidos', {}],
  ['x_reported_by', 'char', 'Quién lo cargó', { required: true }],
  ['x_confirmation', 'char', 'Número de confirmación SIRE', { required: true }],
  ['x_evidence', 'binary', 'Constancia', {}],
  ['x_evidence_name', 'char', 'Nombre de la constancia', {}],
  ['x_note', 'text', 'Nota', {}],
  ['x_verified', 'boolean', 'Constancia incorporada', {}],
];

export const PY_EXT_GUARD = `today = (datetime.datetime.utcnow() - datetime.timedelta(hours=5)).date()
SIGNATURES = (('JVBER', ('pdf',)), ('iVBORw0KGgo', ('png',)), ('/9j/', ('jpg', 'jpeg')))
FROZEN = ('x_sale_order_id', 'x_system', 'x_move_date', 'x_identity_number', 'x_processed', 'x_valid', 'x_invalid', 'x_reported_by', 'x_confirmation')
old_values = env.context.get('old_values') or {}
Ext = env['x_sire_external'].sudo()


def norm(v):
    return ''.join(ch for ch in ('%s' % (v or '')).upper() if ch.isalnum())


def evidence_ok(r):
    data = r.x_evidence or ''
    if isinstance(data, bytes):
        data = data.decode('ascii', 'ignore')
    name = (r.x_evidence_name or '').strip().lower()
    ext = name.rsplit('.', 1)[-1] if '.' in name else ''
    if len(data) < 1400:
        return False
    for signature, allowed in SIGNATURES:
        if data.startswith(signature):
            return ext in allowed
    return False


for r in records:
    old = old_values.get(r.id) or {}
    for f in FROZEN:
        if f in old:
            now_value = r[f].id if f == 'x_sale_order_id' else r[f]
            if (old[f] or False) != (now_value or False):
                raise UserError('Un reporte externo no se modifica; solo se le agrega la constancia o una nota.')
    if not r.x_move_date or r.x_move_date > today:
        raise UserError('Fecha del movimiento vacía o futura.')
    if not (r.x_processed >= 1 and r.x_valid == r.x_processed and r.x_invalid == 0):
        raise UserError('Solo se registra una carga con todos los registros válidos y ninguno inválido.')
    if not (r.x_confirmation or '').strip().isdigit():
        raise UserError('Falta el número de confirmación que entrega el SIRE (solo números).')
    if Ext.search([('x_confirmation', '=', r.x_confirmation), ('id', '!=', r.id)]):
        raise UserError('Ese número de confirmación ya está registrado.')
    doc = norm(r.x_identity_number)
    for other in Ext.search([('x_system', '=', r.x_system), ('id', '!=', r.id)]):
        same_order = other.x_sale_order_id.id == r.x_sale_order_id.id
        other_doc = norm(other.x_identity_number)
        if (same_order and (not doc or not other_doc or doc == other_doc)) or (doc and doc == other_doc and other.x_move_date == r.x_move_date):
            raise UserError('Ese movimiento ya tiene un reporte externo registrado (%s).' % other.id)
    verified = evidence_ok(r)
    if not verified:
        raise UserError('La constancia es obligatoria: un PDF, PNG o JPG legible, con su nombre de archivo.')
    if bool(r.x_verified) != verified:
        r.write({'x_verified': verified})
    if not old:
        r.x_sale_order_id.message_post(body='SIRE externo (%s, %s): aceptación registrada con constancia, confirmación %s, cargado por %s. No volver a reportar.' % (r.x_system, r.x_move_date, r.x_confirmation, r.x_reported_by), message_type='comment', subtype_xmlid='mail.mt_note')`;

const LOOKUP = `def externo(r, system, day):
    Ext = env['x_sire_external'].sudo()
    doc = ''.join(ch for ch in ('%s' % (r.x_identity_number or '')).upper() if ch.isalnum())
    for e in Ext.search([('x_system', '=', system)]):
        other = ''.join(ch for ch in ('%s' % (e.x_identity_number or '')).upper() if ch.isalnum())
        if e.x_sale_order_id.id == r.x_sale_order_id.id and (not other or other == doc):
            return True
        if doc and other == doc and e.x_move_date == day:
            return True
    return False

`;

const PATCHES = {
  sa_sire_export: [
    ["    if r.x_sire_in_state == 'pendiente':\n", "    if r.x_sire_in_state == 'pendiente' and not externo(r, 'sire_entrada', r.x_arrival_date):\n"],
    ["    elif r.x_sire_out_state == 'pendiente':\n", "    elif r.x_sire_out_state == 'pendiente' and not externo(r, 'sire_salida', r.x_departure_date):\n"],
  ],
  sa_sire_mark: [
    ["        if r[f] in ('pendiente', 'en_envio'):\n", "        if r[f] in ('pendiente', 'en_envio') and not externo(r, system, r.x_arrival_date if system == 'sire_entrada' else r.x_departure_date):\n"],
  ],
};

/** Codigo nuevo de una accion existente, o null si el codigo vivo no es el esperado (deriva). */
export function patchCode(xmlid, code) {
  if (code.startsWith(LOOKUP)) return code;
  let out = code;
  for (const [from, to] of PATCHES[xmlid]) {
    if (out.split(from).length !== 2) return null;
    out = out.replace(from, () => to);
  }
  return LOOKUP + out;
}

const GUARD_ACTION = '[SIRE/TRA] Reporte externo: validar y conservar';
const GUARD_AUTO = '[SIRE/TRA] Reporte SIRE externo registrado';
const LIST_ARCH = '<list string="Reportes SIRE externos" decoration-warning="not x_verified"><field name="x_sale_order_id"/><field name="x_system"/><field name="x_move_date"/><field name="x_reported_by"/><field name="x_confirmation"/><field name="x_valid"/><field name="x_invalid"/><field name="x_verified"/></list>';
const FORM_ARCH = '<form string="Reporte SIRE externo"><sheet><group><field name="x_sale_order_id"/><field name="x_system"/><field name="x_move_date"/><field name="x_identity_number"/><field name="x_reported_by"/><field name="x_confirmation"/><field name="x_processed"/><field name="x_valid"/><field name="x_invalid"/><field name="x_evidence_name" invisible="1"/><field name="x_evidence" filename="x_evidence_name"/><field name="x_note"/><field name="x_verified" readonly="1"/></group></sheet></form>';

const first = async (odoo, model, domain, fields = ['id']) => (await odoo.searchRead(model, domain, fields))[0];
const xref = (odoo, module, name) => first(odoo, 'ir.model.data', [['module', '=', module], ['name', '=', name]], ['res_id']);

export async function planExternal(odoo) {
  const plan = { id: EXT_ID, changes: [], blocked: [], backup: { delta: EXT_ID, actions: [] } };
  const model = await first(odoo, 'ir.model', [['model', '=', EXT_MODEL]]);
  if (model && !(await xref(odoo, EXT_NS, `model_${EXT_MODEL}`))) plan.blocked.push('MODEL_EXISTS_NOT_OURS');
  if (!model || !(await xref(odoo, EXT_NS, 'menu_external'))) plan.changes.push('create_model');
  for (const xmlid of Object.keys(PATCHES)) {
    const d = await xref(odoo, EXT_NS, xmlid);
    const action = d && (await first(odoo, 'ir.actions.server', [['id', '=', d.res_id]], ['id', 'code']));
    const next = action && patchCode(xmlid, action.code);
    if (!next) plan.blocked.push(`DRIFT:${xmlid}`);
    else if (next !== action.code) {
      plan.changes.push(`action:${xmlid}`);
      plan.backup.actions.push({ id: action.id, xmlid, code: action.code, next });
    }
  }
  return plan;
}

export async function applyExternal(odoo, plan) {
  if (!plan || plan.id !== EXT_ID || plan.blocked.length) throw new Error('PLAN_BLOCKED');
  const own = (name, model, res_id) => odoo.create('ir.model.data', { module: EXT_NS, name, model, res_id, noupdate: true });
  if (plan.changes.includes('create_model')) {
    // Cada pieza se crea solo si falta: una instalacion cortada a medias se completa al repetir.
    const ensure = async (name, model, vals) => {
      const d = await xref(odoo, EXT_NS, name);
      if (d) return d.res_id;
      const id = await odoo.create(model, typeof vals === 'function' ? await vals() : vals);
      await own(name, model, id);
      return id;
    };
    const modelId = await ensure(`model_${EXT_MODEL}`, 'ir.model', { name: 'Reporte SIRE externo', model: EXT_MODEL, state: 'manual' });
    for (const [name, ttype, label, extra] of EXT_FIELDS) {
      const existing = await first(odoo, 'ir.model.fields', [['model', '=', EXT_MODEL], ['name', '=', name]]);
      if (existing) { await odoo.write('ir.model.fields', [existing.id], { field_description: label }); continue; }
      const vals = { model_id: modelId, name, ttype, field_description: label, state: 'manual' };
      for (const k of ['relation', 'on_delete', 'required']) if (extra[k]) vals[k] = extra[k];
      if (extra.selection) vals.selection_ids = extra.selection.map(([value, n], sequence) => [0, 0, { value, name: n, sequence }]);
      await own(`field_${EXT_MODEL}__${name}`, 'ir.model.fields', await odoo.create('ir.model.fields', vals));
    }
    const group = await xref(odoo, 'base', 'group_user');
    await ensure('acl_sire_external', 'ir.model.access', { name: 'ath_acl_sire_external', model_id: modelId, group_id: group.res_id, perm_read: true, perm_write: true, perm_create: true, perm_unlink: false });
    const actionId = await ensure('sa_external_guard', 'ir.actions.server', { name: GUARD_ACTION, model_id: modelId, state: 'code', code: PY_EXT_GUARD });
    await ensure('au_external', 'base.automation', { name: GUARD_AUTO, model_id: modelId, trigger: 'on_create_or_write', action_server_ids: [[6, 0, [actionId]]], active: true });
    for (const [name, type, arch] of [['view_external_list', 'list', LIST_ARCH], ['view_external_form', 'form', FORM_ARCH]]) {
      await ensure(name, 'ir.ui.view', { name: `ath.sire.tra.${name}`, model: EXT_MODEL, type, arch });
    }
    const window = await ensure('act_external', 'ir.actions.act_window', { name: 'Reportes SIRE externos', res_model: EXT_MODEL, view_mode: 'list,form' });
    const root = await xref(odoo, EXT_NS, 'menu_root');
    await ensure('menu_external', 'ir.ui.menu', { name: 'Reportes SIRE externos', parent_id: root.res_id, action: `ir.actions.act_window,${window}`, sequence: 10 });
  }
  for (const a of plan.backup.actions) await odoo.write('ir.actions.server', [a.id], { code: a.next });
  return { id: EXT_ID, applied: plan.changes };
}

/** Devuelve el codigo anterior exacto y apaga automatizacion y menu. No borra registros ni el modelo. */
export async function revertExternal(odoo, backup) {
  if (!backup || backup.delta !== EXT_ID) throw new Error('BACKUP_REQUIRED');
  for (const a of backup.actions) await odoo.write('ir.actions.server', [a.id], { code: a.code });
  for (const [name, model] of [['au_external', 'base.automation'], ['menu_external', 'ir.ui.menu']]) {
    const d = await xref(odoo, EXT_NS, name);
    if (d) await odoo.write(model, [d.res_id], { active: false });
  }
  return { id: EXT_ID, reverted: true };
}
