// Lee Smoobu y Odoo (solo lectura) y deja el resultado, sin datos personales, en COVERAGE_OUT.
import { writeFileSync } from 'node:fs';
import { loadSmoobuConfig, loadOdooConfig } from '../src/config.mjs';
import { SmoobuClient } from '../src/smoobu-client.mjs';
import { OdooJson2Client } from '../src/odoo-json2-client.mjs';
import { findUncovered, renderIssue } from '../src/sync-coverage.mjs';
import { assertPublicSafe } from '../src/public-report.mjs';

const today = new Date(Date.now() - 5 * 3600000).toISOString().slice(0, 10);
try {
  const sc = loadSmoobuConfig(process.env); const oc = loadOdooConfig(process.env);
  const found = await findUncovered({ smoobu: new SmoobuClient({ ...sc, pathPrefix: '/api' }), odoo: new OdooJson2Client(oc), today });
  if (!assertPublicSafe(renderIssue(found, today), { secrets: [sc.apiKey, sc.apiSecret, oc.apiKey] }).safe) throw Object.assign(new Error(), { code: 'PRIVACY_GUARD_TRIPPED' });
  if (process.env.COVERAGE_OUT) writeFileSync(process.env.COVERAGE_OUT, JSON.stringify({ today, ...found }));
  console.log(JSON.stringify({ result: 'OK', uncovered: found.rows.length, odooWrites: 0 }));
  if (found.rows.length) console.log(`::warning::${found.rows.length} reservas de Smoobu sin pedido en Odoo (ver incidencia ALERTA-COBERTURA-SMOOBU)`);
} catch (e) {
  console.log(JSON.stringify({ result: 'FALLO', code: e.code ?? 'UNKNOWN' }));
  console.log('::error::La alerta de cobertura no pudo ejecutarse');
  process.exit(2);
}
