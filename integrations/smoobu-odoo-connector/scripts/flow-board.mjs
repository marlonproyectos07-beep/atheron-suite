#!/usr/bin/env node
// ATH-HOTELS-SIRE-TRA-001 · Tablero del recorrido hotelero. SOLO LECTURA: no escribe en Odoo, no envia mensajes ni reportes.
// Lee las reservas activas (confirmadas o en borrador con referencia Smoobu, con check-out desde hace 30 dias) y deriva
// su tramo y sus excepciones con responsable (src/flow/flow-state.mjs). El registro publico solo muestra ids y codigos.
// Variables: ODOO_BASE_URL, ODOO_DATABASE, ODOO_API_KEY. Sale con codigo 2 si hay excepciones (GitHub avisa), 0 si no.
import { EmitterRpc } from '../src/sire-tra/odoo-rpc-node.mjs';
import { deriveFlow, loadFlowFacts } from '../src/flow/flow-state.mjs';

const env = process.env;
const today = new Date(Date.now() - 5 * 3600e3).toISOString().slice(0, 10);
const since = new Date(Date.now() - 35 * 86400e3).toISOString().slice(0, 10);
try {
  const odoo = new EmitterRpc({ baseUrl: env.ODOO_BASE_URL, database: env.ODOO_DATABASE, apiKey: env.ODOO_API_KEY });
  const guard = { searchRead: (...a) => odoo.searchRead(...a) }; // solo lecturas expuestas
  const orders = await guard.searchRead('sale.order', [['client_order_ref', 'ilike', 'smoobu'], ['state', 'in', ['draft', 'sent', 'sale']], ['x_checkout', '>=', since]], ['id']);
  const facts = await loadFlowFacts(guard, orders.map((o) => o.id));
  const rows = facts.map((f) => deriveFlow(f, { today, now: new Date().toISOString() }));
  for (const r of rows) console.log(JSON.stringify({ pedido: r.order, tramo: r.stage, responsable: r.next?.owner || null, tra: r.tra, sire: r.sire, detenida: r.halted, excepciones: r.exceptions.map((e) => `${e.code}@${e.owner}`) }));
  const withEx = rows.filter((r) => r.exceptions.length).length;
  console.log(JSON.stringify({ ok: true, reservas: rows.length, con_excepciones: withEx, fecha: today }));
  process.exit(withEx ? 2 : 0);
} catch (e) {
  console.log(JSON.stringify({ ok: false, code: e.code ?? 'ERROR' }));
  process.exit(1);
}
