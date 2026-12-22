// Abre o actualiza la incidencia de cobertura a partir del resultado ya depurado. No usa secretos de Smoobu ni de Odoo.
import { readFileSync } from 'node:fs';
import { syncIssue } from '../src/sync-coverage.mjs';

try {
  const { today, ...found } = JSON.parse(readFileSync(process.env.COVERAGE_IN, 'utf8'));
  const api = async (method, path, body) => {
    const r = await fetch(`https://api.github.com/repos/${process.env.GH_REPO}${path}`, { method, headers: { authorization: `Bearer ${process.env.GH_TOKEN}`, accept: 'application/vnd.github+json' }, body: body ? JSON.stringify(body) : undefined, signal: AbortSignal.timeout(20000) });
    if (!r.ok) throw Object.assign(new Error(), { code: `GITHUB_HTTP_${r.status}` });
    return r.json();
  };
  console.log(JSON.stringify({ result: 'OK', uncovered: found.rows.length, issue: await syncIssue({ api, found, today }) }));
} catch (e) {
  console.log(JSON.stringify({ result: 'FALLO', code: e.code ?? 'UNKNOWN' }));
  process.exit(2);
}
