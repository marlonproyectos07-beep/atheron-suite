/**
 * Llegada acreditada sin confirmar el pedido (25/12/2026). Sin imports: sirve tambien en la consola de Odoo.
 *
 * Cambia un unico control PROPIO de "Registrar llegada real": admite pedidos en borrador o enviados, solo con evidencia
 * escrita. Cancelados y no-show siguen bloqueados. No escribe el pedido. No toca "Validar datos" ni el consentimiento.
 */
export const MOVE_ID = 'sire-movimiento-borrador-2026-12-25';
export const MOVE_NS = '__ath_sire_tra__';
export const MOVE_ACTION = 'sa_arrive';

const FROM = "    elif o.state != 'sale' or o.x_reservation_status in ('cancelled', 'no_show'):\n        errors.append('linea %s: reserva no confirmada, cancelada o no-show' % r.id)\n";
const TO = "    elif o.state not in ('draft', 'sent', 'sale') or o.x_reservation_status in ('cancelled', 'no_show'):\n        errors.append('linea %s: reserva cancelada o no-show' % r.id)\n    elif o.state != 'sale' and not evidence_of(r):\n        errors.append('linea %s: reserva sin confirmar: escriba en «Evidencia del movimiento» la fuente que acredita la llegada' % r.id)\n";

/** Codigo parcheado; el mismo si ya lo esta; null si el vivo no es el esperado (deriva). */
export function patchArrive(code) {
  if (code.includes(TO)) return code;
  if (code.split(FROM).length !== 2) return null;
  return code.replace(FROM, () => TO);
}

export async function planMove(odoo) {
  const plan = { id: MOVE_ID, changes: [], blocked: [], backup: null };
  const d = (await odoo.searchRead('ir.model.data', [['module', '=', MOVE_NS], ['name', '=', MOVE_ACTION]], ['res_id']))[0];
  const action = d && (await odoo.searchRead('ir.actions.server', [['id', '=', d.res_id]], ['id', 'code']))[0];
  const next = action && patchArrive(action.code);
  if (!next) plan.blocked.push(`DRIFT:${MOVE_ACTION}`);
  else if (next !== action.code) {
    plan.changes.push(`action:${MOVE_ACTION}`);
    plan.backup = { delta: MOVE_ID, id: action.id, code: action.code, next };
  }
  return plan;
}

export async function applyMove(odoo, plan) {
  if (!plan || plan.id !== MOVE_ID || plan.blocked.length) throw new Error('PLAN_BLOCKED');
  if (plan.backup) await odoo.write('ir.actions.server', [plan.backup.id], { code: plan.backup.next });
  return { id: MOVE_ID, applied: plan.changes };
}

export async function revertMove(odoo, backup) {
  if (!backup || backup.delta !== MOVE_ID) throw new Error('BACKUP_REQUIRED');
  await odoo.write('ir.actions.server', [backup.id], { code: backup.code });
  return { id: MOVE_ID, reverted: true };
}
