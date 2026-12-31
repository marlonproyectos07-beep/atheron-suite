import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { clienteLab, entregar } from '../lab/registro-unico/entrega-enlace.mjs';
import { sign, HEADER_NAMES as H } from '../src/smoobu-hmac.mjs';

// Smoobu simulado en local: verifica la firma, guarda los envios y puede fallar despues de guardar.
async function simulado() {
  const bandeja = {};
  const estado = { envios: 0, fallaTrasGuardar: false };
  const srv = createServer((req, res) => {
    let body = '';
    req.on('data', (c) => { body += c; });
    req.on('end', () => {
      const u = new URL(req.url, 'http://x');
      const firma = sign('secreto', { method: req.method, path: u.pathname, query: Object.fromEntries(u.searchParams), body, timestamp: req.headers[H.timestamp.toLowerCase()], nonce: req.headers[H.nonce.toLowerCase()], apiKey: 'clave' });
      if (firma !== req.headers[H.signature.toLowerCase()]) { res.writeHead(401).end('{}'); return; }
      const id = u.pathname.split('/')[3];
      if (req.method === 'POST') {
        estado.envios += 1;
        (bandeja[id] ||= []).push({ message: JSON.parse(body).messageBody, type: 2 });
        if (estado.fallaTrasGuardar) { res.writeHead(500).end('{}'); return; }
        res.writeHead(201).end('{}'); return;
      }
      res.writeHead(200).end(JSON.stringify({ messages: bandeja[id] || [], page_count: 1 }));
    });
  });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  return { srv, estado, smoobu: clienteLab({ baseUrl: `http://127.0.0.1:${srv.address().port}`, apiKey: 'clave', apiSecret: 'secreto' }) };
}

const hoy = '2026-12-27';
const reservas = [{ id: 1, llegada: '2026-12-29' }, { id: 2, llegada: '2026-12-29' }, { id: 3, llegada: '2027-01-20' }, { id: 4, llegada: '2026-12-28', cancelada: true }, { id: 5, llegada: '2026-12-28' }];
const inv = (n) => ({ url: `https://lab.invalid/survey/s/${n}`, estado: 'invitado' });
const invites = { 1: inv(1), 2: { url: 'https://lab.invalid/survey/s/2', estado: 'procesado' }, 3: inv(3), 4: inv(4) };

test('envia una sola vez y solo lo pendiente', async () => {
  const s = await simulado();
  const uno = await entregar({ smoobu: s.smoobu, reservas, invites, hoy });
  assert.deepEqual(uno.map((x) => x.resultado), ['ENVIADO', 'COMPLETO', 'FUERA_DE_VENTANA', 'NO_APLICA', 'SIN_ENLACE']);
  const dos = await entregar({ smoobu: s.smoobu, reservas, invites, hoy });
  assert.equal(dos[0].resultado, 'YA_ENVIADO');
  assert.equal(s.estado.envios, 1);
  s.srv.close();
});

test('si la respuesta falla tras enviar, no duplica', async () => {
  const s = await simulado();
  s.estado.fallaTrasGuardar = true;
  const [a] = await entregar({ smoobu: s.smoobu, reservas: [reservas[0]], invites, hoy });
  assert.equal(a.resultado, 'REVISAR');
  const [b] = await entregar({ smoobu: s.smoobu, reservas: [reservas[0]], invites, hoy });
  assert.equal(b.resultado, 'YA_ENVIADO');
  assert.equal(s.estado.envios, 1);
  s.srv.close();
});

test('se niega a usar el Smoobu real', () => {
  assert.throws(() => clienteLab({ baseUrl: 'https://login.smoobu.com', apiKey: 'a', apiSecret: 'b' }));
});
