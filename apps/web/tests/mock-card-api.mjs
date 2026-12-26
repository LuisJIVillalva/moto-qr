// API falsa con el mismo contrato que la Edge Function `card`, para los tests E2E de la web.
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';

const fixtures = JSON.parse(readFileSync(new URL('./fixtures.json', import.meta.url), 'utf8'));
const port = Number(process.env.PORT ?? 54400);

const send = (res, status, body) => {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(body));
};

createServer((req, res) => {
  const { pathname } = new URL(req.url ?? '/', `http://localhost:${String(port)}`);
  if (pathname === '/health') return send(res, 200, { ok: true });

  const photo = pathname.match(/^\/card\/([^/]+)\/photo$/)?.[1];
  if (photo === fixtures.photoId) {
    const jpeg = Buffer.from(fixtures.photoJpegBase64, 'base64');
    res.writeHead(200, { 'Content-Type': 'image/jpeg', 'Content-Length': String(jpeg.length) });
    return res.end(jpeg);
  }
  if (photo !== undefined) return send(res, 404, { error: 'card_not_available' });

  const id = pathname.match(/^\/card\/([^/]+)$/)?.[1];
  if (id === fixtures.unclaimedId) {
    return send(res, 200, { status: 'unclaimed' });
  }
  if (id === fixtures.activeId) {
    return send(res, 200, { status: 'active', card: fixtures.card, updatedAt: fixtures.updatedAt });
  }
  if (id === fixtures.photoId) {
    return send(res, 200, {
      status: 'active',
      card: { ...fixtures.card, hasPhoto: true },
      updatedAt: fixtures.updatedAt,
    });
  }
  // Inexistente y revocado: la Edge Function responde exactamente igual.
  return send(res, 404, { error: 'card_not_available' });
}).listen(port, '127.0.0.1');
