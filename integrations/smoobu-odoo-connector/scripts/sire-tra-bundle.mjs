#!/usr/bin/env node
// Construye el paquete para ejecutar el MISMO codigo en la consola de una copia de pruebas (sesion propia).
// Uso: node scripts/sire-tra-bundle.mjs [--out ruta]. Imprime la ruta y el sha256 (para comprobar que se ejecuto este archivo).
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';

const src = new URL('../src/', import.meta.url);
const parts = ['errors.mjs', 'sire-tra/guard.mjs', 'sire-tra/manifest.mjs', 'sire-tra/applier.mjs', 'sire-tra/delta-base-2026-11-24.mjs', 'sire-tra/delta.mjs', 'sire-tra/delta-motivo-2026-11-26.mjs', 'sire-tra/delta-sire-base-2026-12-07.mjs', 'sire-tra/delta-sire-2026-12-07.mjs', 'sire-tra/delta-form-map-base-2026-12-08.mjs', 'sire-tra/delta-form-map-2026-12-08.mjs', 'sire-tra/delta-movimiento-fecha-base-2026-12-09.mjs', 'sire-tra/delta-movimiento-fecha-2026-12-09.mjs', 'sire-tra/delta-intento-base-2026-12-10.mjs', 'sire-tra/delta-intento-2026-12-10.mjs', 'flow/flow-state.mjs', 'sire-tra/tra-emitter.mjs', 'sire-tra/browser-entry.mjs'];
const body = parts.map((p) => readFileSync(new URL(p, src), 'utf8')
  .replace(/^import [^;]+;\n/gm, '')
  .replace(/^export (const|function|class|async function) /gm, '$1 ')).join('\n');
const names = ['NS', 'MODELS', 'FIELDS', 'SERVER_ACTIONS', 'applyManifest', 'rollbackManifest', 'checkIsolation', 'emitStay', 'createTraSimulator', 'TRA_CATALOG_UNVERIFIED', 'boot', 'assertBrowserTarget', 'planDelta', 'applyDelta', 'verifyDelta', 'revertDelta', 'planMotivo', 'applyMotivo', 'verifyMotivo', 'revertMotivo', 'planSire', 'applySire', 'verifySire', 'revertSire', 'SIRE_CATALOG', 'planFormMap', 'applyFormMap', 'verifyFormMap', 'revertFormMap', 'planMoveDate', 'applyMoveDate', 'verifyMoveDate', 'revertMoveDate', 'deriveFlow', 'loadFlowFacts', 'checkStay', 'planAttempt', 'applyAttempt', 'verifyAttempt', 'revertAttempt', 'inventoryAttempts'];
// Catalogo SIRE incluido como dato. En la copia: const { odoo } = ATH_SIRE_TRA.boot(window); await ATH_SIRE_TRA.planSire(odoo, ATH_SIRE_TRA.SIRE_CATALOG) ...
const catalog = JSON.stringify(JSON.parse(readFileSync(new URL('../sire-catalog.json', import.meta.url), 'utf8')));
const out = `(() => {\n'use strict';\nconst SIRE_CATALOG = Object.freeze(${catalog});\n${body}\nwindow.ATH_SIRE_TRA = { ${names.join(', ')} };\n})();\n`;
const i = process.argv.indexOf('--out');
const path = i > 0 ? process.argv[i + 1] : '/tmp/sire-tra.browser.js';
writeFileSync(path, out);
console.log(JSON.stringify({ path, bytes: Buffer.byteLength(out), sha256: createHash('sha256').update(out).digest('hex') }));
