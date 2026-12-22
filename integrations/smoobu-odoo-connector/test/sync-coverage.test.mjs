import test from 'node:test';
import assert from 'node:assert/strict';
import { SmoobuClient } from '../src/smoobu-client.mjs';
import { OdooJson2Client } from '../src/odoo-json2-client.mjs';
import { findUncovered, renderIssue, syncIssue, reasonsFor, coverageWindow, ISSUE_TITLE } from '../src/sync-coverage.mjs';

const ok = (data, status = 200) => ({ ok: status < 400, status, headers: { get: () => null }, json: async () => data, text: async () => JSON.stringify(data) });
const APT = { 201: 3557506, 202: 3557511, 301: 3557521, 302: 3557526 };
const booking = (id, unit, arrival, departure, extra = {}) => ({ id, type: 'reservation', arrival, departure, apartment: { id: APT[unit] }, channel: { id: 7192171 }, 'guest-name': 'NOMBRE_PRIVADO', email: 'privado@example.invalid', phone: '+57 300 000 0000', price: 123457, ...extra });

function fakes({ bookings, orders = [], slots = [], smoobuStatus = 200, odooStatus = 200, pages } = {}) {
  const calls = { smoobu: [], odoo: [] };
  const sFetch = async (url, init) => {
    const u = new URL(url); calls.smoobu.push(`${init.method} ${u.pathname}`);
    if (smoobuStatus !== 200) return ok({ detail: 'NOMBRE_PRIVADO' }, smoobuStatus);
    if (pages) return ok(pages(Number(u.searchParams.get('page'))));
    return ok({ page: 1, page_count: 1, total_items: bookings.length, bookings });
  };
  const F = { 'planning.slot': ['id', 'name', 'role_id', 'start_datetime', 'end_datetime', 'state', 'sale_line_id'], 'sale.order': ['id', 'state', 'x_pms_reference', 'x_checkin', 'x_checkout', 'amount_untaxed', 'amount_tax', 'amount_total', 'invoice_ids'], 'sale.order.line': ['id', 'order_id', 'product_template_id', 'price_unit', 'x_precio_manual'], 'product.template': ['id', 'default_code', 'planning_role_id'], 'account.move': ['id', 'state', 'move_type', 'amount_total'] };
  const oFetch = async (url, init) => {
    const [, , , model, method] = new URL(url).pathname.split('/'); const body = JSON.parse(init.body);
    calls.odoo.push(`${init.method} ${model}/${method}`);
    if (odooStatus !== 200) return ok({ message: 'clave_prueba' }, odooStatus);
    if (method === 'fields_get') return ok(Object.fromEntries(F[model].map((f) => [f, { type: 'char' }])));
    if (model === 'planning.slot') return ok(JSON.stringify(body.domain).includes('DAYUSE') ? [] : slots);
    if (model === 'sale.order') return ok(orders.map(({ lines, ...o }) => o));
    if (model === 'sale.order.line') return ok(orders.flatMap((o) => (o.lines ?? [])));
    if (model === 'product.template') return ok([{ id: 12135, default_code: 'MAGIA-201', planning_role_id: [29, 'x'] }, { id: 12139, default_code: 'MAGIA-202', planning_role_id: [19, 'x'] }]);
    if (model === 'account.move') return ok([]);
    throw new Error(`no simulado: ${model}/${method}`);
  };
  return {
    calls,
    smoobu: new SmoobuClient({ apiKey: 'k_prueba', apiSecret: 's_prueba', fetchImpl: sFetch, pathPrefix: '/api' }),
    odoo: new OdooJson2Client({ baseUrl: 'https://odoo.invalid', database: 'prueba', apiKey: 'clave_prueba', fetchImpl: oFetch }),
  };
}
const today = '2026-12-22';
const run = async (bookings, orders = []) => { const f = fakes({ bookings, orders }); return { f, found: await findUncovered({ smoobu: f.smoobu, odoo: f.odoo, today }) }; };
const gh = (list) => { const calls = []; return { calls, api: async (m, p, b) => { calls.push({ m, p, b }); return m === 'GET' ? list : {}; } }; };
const bot = { login: 'github-actions[bot]' };

test('cobertura: ve estancias ya terminadas, excluye las que tienen pedido y no escribe en Odoo', async () => {
  const { f, found } = await run([booking(1000001, '201', '2026-12-12', '2026-12-13'), booking(1000002, '202', '2026-12-14', '2026-12-15')],
    [{ id: 7, state: 'draft', x_pms_reference: 'SMOOBU-1000002', amount_total: 1, lines: [] }]);
  assert.equal(found.rows.length, 1);
  assert.deepEqual(found.rows[0].reasons, ['ESTANCIA_TERMINADA']);
  assert.ok(f.calls.odoo.every((c) => /fields_get|search_read/.test(c)));
  const body = renderIssue(found, today);
  assert.ok(!body.includes('NOMBRE_PRIVADO') && !body.includes('privado@') && !body.includes('1000001'));
});

test('cobertura: motivos y ventana', () => {
  const r = { arrival: '2026-12-20', departure: '2026-12-21' };
  assert.deepEqual(reasonsFor(r, { price: 0, 'created-at': '2026-12-21 10:00' }, today), ['ESTANCIA_TERMINADA', 'REGISTRADA_EL_DIA_DE_SALIDA_O_DESPUES', 'SIN_PRECIO']);
  assert.deepEqual(reasonsFor({ departure: '2026-12-24' }, { price: 5 }, today), ['EN_COLA']);
  assert.equal(coverageWindow(today).from, '2026-11-22');
});

test('incidencia unica: abre, no duplica, comenta solo lo nuevo y cierra', async () => {
  const { found } = await run([booking(1000001, '201', '2026-12-12', '2026-12-13')]);
  let g = gh([]);
  assert.equal(await syncIssue({ api: g.api, found, today }), 'ABIERTA');
  const open = { number: 9, title: ISSUE_TITLE, user: bot, state: 'open', body: renderIssue(found, today) };
  g = gh([open]);
  assert.equal(await syncIssue({ api: g.api, found, today }), 'ACTUALIZADA');
  assert.deepEqual(g.calls.map((c) => c.m), ['GET', 'PATCH']);
  g = gh([{ ...open, body: '' }]);
  assert.equal(await syncIssue({ api: g.api, found, today }), 'ACTUALIZADA_CON_NUEVAS');
  assert.deepEqual(g.calls.map((c) => c.m), ['GET', 'PATCH', 'POST']);
  g = gh([open]);
  assert.equal(await syncIssue({ api: g.api, found: { ...found, rows: [] }, today }), 'CERRADA');
  g = gh([{ ...open, user: { login: 'otro' } }]);
  assert.equal(await syncIssue({ api: g.api, found, today }), 'ABIERTA');
});

test('paginacion invalida: se parte la ventana y no se duplica', async () => {
  const list = [booking(1000001, '201', '2026-12-12', '2026-12-13')];
  const asked = [];
  const smoobu = { listReservationsPage: async ({ from, to }) => {
    const days = (Date.parse(to) - Date.parse(from)) / 86400000;
    asked.push(days);
    if (days > 20) return { page: 1, page_count: 2, total_items: 2, bookings: list };
    const hit = list.filter((b) => b.departure >= from && b.arrival <= to);
    return { page: 1, page_count: 1, total_items: hit.length, bookings: hit };
  } };
  const found = await findUncovered({ smoobu, odoo: fakes({ bookings: [] }).odoo, today });
  assert.equal(found.rows.length, 1);
  assert.ok(asked.length > 3);
});
