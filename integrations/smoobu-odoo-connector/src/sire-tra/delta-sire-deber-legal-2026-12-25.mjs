/**
 * Movimientos acreditados sin confirmar el pedido (25/12/2026). Sin imports: sirve tambien en la consola de Odoo.
 *
 * Dos cambios en controles PROPIOS, no oficiales:
 *  - "Registrar llegada real" admite pedidos en borrador o enviados, solo si hay evidencia escrita. Cancelados y no-show
 *    siguen bloqueados. No escribe el pedido.
 *  - "Validar datos" admite un EXTRANJERO sin consentimiento solo si alguien escribe la base legal. x_consent no se toca:
 *    nunca se declara un consentimiento que no existe. Nacionales y TRA sin cambios en esta regla.
 */
export const DUTY_ID = 'sire-deber-legal-2026-12-25';
export const DUTY_NS = '__ath_sire_tra__';
const FIELD = 'x_legal_basis';
const VIEW = 'view_guest_legal_basis';

const PATCHES = {
  sa_validate: [[
    "    if not r.x_consent:\n        miss.append('sin consentimiento')\n",
    "    if not r.x_consent and not (r.x_is_foreign and (r.x_legal_basis or '').strip()):\n        miss.append('sin consentimiento (extranjero sin consentimiento: escriba la base legal en «Base legal del tratamiento»)')\n",
  ]],
  sa_arrive: [[
    "    elif o.state != 'sale' or o.x_reservation_status in ('cancelled', 'no_show'):\n        errors.append('linea %s: reserva no confirmada, cancelada o no-show' % r.id)\n",
    "    elif o.state not in ('draft', 'sent', 'sale') or o.x_reservation_status in ('cancelled', 'no_show'):\n        errors.append('linea %s: reserva cancelada o no-show' % r.id)\n    elif o.state != 'sale' and not evidence_of(r):\n        errors.append('linea %s: reserva sin confirmar: escriba en «Evidencia del movimiento» la fuente que acredita la llegada' % r.id)\n",
  ]],
};

/** Codigo parcheado; el mismo si ya lo esta; null si el vivo no es el esperado (deriva). */
export function patchDuty(xmlid, code) {
  if (PATCHES[xmlid].every(([, to]) => code.includes(to))) return code;
  let out = code;
  for (const [from, to] of PATCHES[xmlid]) {
    if (out.split(from).length !== 2) return null;
    out = out.replace(from, () => to);
  }
  return out;
}

const first = async (odoo, model, domain, fields = ['id']) => (await odoo.searchRead(model, domain, fields))[0];
const xref = (odoo, name) => first(odoo, 'ir.model.data', [['module', '=', DUTY_NS], ['name', '=', name]], ['res_id']);

export async function planDuty(odoo) {
  const plan = { id: DUTY_ID, changes: [], blocked: [], backup: { delta: DUTY_ID, actions: [] } };
  if (!(await first(odoo, 'ir.model.fields', [['model', '=', 'x_guests_line'], ['name', '=', FIELD]]))) plan.changes.push('field');
  if (!(await xref(odoo, VIEW))) plan.changes.push('view');
  for (const xmlid of Object.keys(PATCHES)) {
    const d = await xref(odoo, xmlid);
    const action = d && (await first(odoo, 'ir.actions.server', [['id', '=', d.res_id]], ['id', 'code']));
    const next = action && patchDuty(xmlid, action.code);
    if (!next) plan.blocked.push(`DRIFT:${xmlid}`);
    else if (next !== action.code) {
      plan.changes.push(`action:${xmlid}`);
      plan.backup.actions.push({ id: action.id, xmlid, code: action.code, next });
    }
  }
  return plan;
}

export async function applyDuty(odoo, plan) {
  if (!plan || plan.id !== DUTY_ID || plan.blocked.length) throw new Error('PLAN_BLOCKED');
  const own = (name, model, res_id) => odoo.create('ir.model.data', { module: DUTY_NS, name, model, res_id, noupdate: true });
  if (plan.changes.includes('field')) {
    const model = await first(odoo, 'ir.model', [['model', '=', 'x_guests_line']]);
    const id = await odoo.create('ir.model.fields', { model_id: model.id, name: FIELD, ttype: 'char', field_description: 'Base legal del tratamiento', state: 'manual' });
    await own(`field_x_guests_line__${FIELD}`, 'ir.model.fields', id);
  }
  if (plan.changes.includes('view')) {
    // Se hereda de la vista propia que ya muestra x_consent; no se edita ninguna vista existente.
    const views = await odoo.searchRead('ir.ui.view', [['model', '=', 'x_guests_line'], ['type', '=', 'form'], ['arch_db', 'ilike', 'x_consent']], ['id', 'inherit_id']);
    const parent = views[0] && (views[0].inherit_id ? views[0].inherit_id[0] : views[0].id);
    if (!parent) throw new Error('VIEW_NOT_FOUND');
    const id = await odoo.create('ir.ui.view', { name: 'ath.sire.tra.base_legal', model: 'x_guests_line', inherit_id: parent, arch: '<data><xpath expr="//field[@name=\'x_consent\']" position="after"><field name="x_legal_basis"/></xpath></data>' });
    await own(VIEW, 'ir.ui.view', id);
  }
  for (const a of plan.backup.actions) await odoo.write('ir.actions.server', [a.id], { code: a.next });
  return { id: DUTY_ID, applied: plan.changes };
}

/** Restaura el codigo exacto y apaga la vista. El campo se conserva con sus datos. */
export async function revertDuty(odoo, backup) {
  if (!backup || backup.delta !== DUTY_ID) throw new Error('BACKUP_REQUIRED');
  for (const a of backup.actions) await odoo.write('ir.actions.server', [a.id], { code: a.code });
  const v = await xref(odoo, VIEW);
  if (v) await odoo.write('ir.ui.view', [v.res_id], { active: false });
  return { id: DUTY_ID, reverted: true };
}
