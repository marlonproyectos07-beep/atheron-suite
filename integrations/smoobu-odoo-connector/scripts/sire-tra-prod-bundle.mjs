#!/usr/bin/env node
// Paquete del procedimiento de PRODUCCION (src/sire-tra/prod-browser-entry.mjs) para la consola de atheron1.odoo.com.
// Distinto del paquete de la copia (scripts/sire-tra-bundle.mjs): no incluye el arranque de la copia ni el emisor TRA.
// Uso: node scripts/sire-tra-prod-bundle.mjs [--out ruta]. Imprime ruta y sha256 (comprobar antes de ejecutar).
// En la consola: const p = ATH_SIRE_TRA_PROD.bootProduction(window, 'si-aprobado-por-marlon'); await p.snapshot(); await p.plan(); ...
// SIRE: await p.snapshot(); await p.planSire(ATH_SIRE_TRA_PROD.SIRE_CATALOG); p.sireBackup() (guardar); await p.applySire(); await p.verifySire();
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';

const src = new URL('../src/', import.meta.url);
const parts = ['errors.mjs', 'sire-tra/guard.mjs', 'sire-tra/manifest.mjs', 'sire-tra/applier.mjs', 'sire-tra/delta-base-2026-11-24.mjs', 'sire-tra/delta.mjs', 'sire-tra/delta-motivo-2026-11-26.mjs', 'sire-tra/delta-sire-base-2026-12-07.mjs', 'sire-tra/delta-sire-2026-12-07.mjs', 'sire-tra/delta-form-map-base-2026-12-08.mjs', 'sire-tra/delta-form-dedup-base-2026-12-26.mjs', 'sire-tra/delta-form-map-2026-12-08.mjs', 'sire-tra/delta-movimiento-fecha-base-2026-12-09.mjs', 'sire-tra/delta-movimiento-fecha-2026-12-09.mjs', 'sire-tra/delta-intento-base-2026-12-10.mjs', 'sire-tra/delta-intento-2026-12-10.mjs', 'sire-tra/browser-entry.mjs', 'sire-tra/prod-browser-entry.mjs'];
const body = parts.map((p) => readFileSync(new URL(p, src), 'utf8').replace(/\r\n/g, '\n')
  .replace(/^import [^;]+;\n/gm, '')
  .replace(/^export (const|function|class|async function) /gm, '$1 ')).join('\n');
// Catalogo SIRE (codigos de la guia oficial) incluido como dato: planSire(ATH_SIRE_TRA_PROD.SIRE_CATALOG).
const catalog = JSON.stringify(JSON.parse(readFileSync(new URL('../sire-catalog.json', import.meta.url), 'utf8')));
const out = `(() => {\n'use strict';\nconst SIRE_CATALOG = Object.freeze(${catalog});\n${body}\nwindow.ATH_SIRE_TRA_PROD = { bootProduction, NS, SIRE_CATALOG };\n})();\n`;
const i = process.argv.indexOf('--out');
const path = i > 0 ? process.argv[i + 1] : 'sire-tra-prod.browser.js';
writeFileSync(path, out);
console.log(JSON.stringify({ path, bytes: Buffer.byteLength(out), sha256: createHash('sha256').update(out).digest('hex') }));
