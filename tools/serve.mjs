// Static server for trials.
//
//   node tools/serve.mjs [port] [folder]   for this computer, and for a headset on the cable
//   node tools/serve.mjs --wifi            for the devices on the same Wi-Fi
//
// Browsers give VR only to pages on HTTPS or on localhost. Over Wi-Fi the server makes a
// certificate of its own, so the headset warns about it once and has to be told to go on.
// Nothing is cached, so the headset always gets the files just saved.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { readFile, stat } from 'node:fs/promises';
import { createServer } from 'node:http';
import { createServer as createSecureServer } from 'node:https';
import { networkInterfaces, tmpdir } from 'node:os';
import { extname, join, normalize, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const wifi = process.argv.includes('--wifi');
const [givenPort, givenFolder] = process.argv.slice(2).filter((word) => !word.startsWith('--'));
const port = Number(givenPort ?? process.env.PORT ?? (wifi ? 8443 : 8080));
const root = resolve(givenFolder ?? fileURLToPath(new URL('..', import.meta.url)));

const types = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.woff2': 'font/woff2',
};

async function answer(request, response) {
  const { pathname } = new URL(request.url, 'http://localhost');
  let file = normalize(join(root, decodeURIComponent(pathname)));
  if (file !== root && !file.startsWith(root + sep)) {
    response.writeHead(403).end();
    return;
  }
  try {
    if ((await stat(file)).isDirectory()) file = join(file, 'index.html');
    const body = await readFile(file);
    response.writeHead(200, {
      'Content-Type': types[extname(file)] ?? 'application/octet-stream',
      'Cache-Control': 'no-store',
    });
    response.end(body);
  } catch {
    response.writeHead(404, { 'Content-Type': 'text/plain' }).end('Not found');
  }
}

/** The address of this computer on the Wi-Fi, leaving out tunnels and virtual networks. */
function wifiAddress() {
  for (const [name, addresses] of Object.entries(networkInterfaces())) {
    if (!/^(en|eth|wl|wi-?fi)/i.test(name)) continue;
    const found = addresses.find((one) => one.family === 'IPv4' && !one.internal);
    if (found) return found.address;
  }
  return null;
}

/** A certificate for a week, made by openssl; its files do not outlive this function. */
function certificate(address) {
  const folder = mkdtempSync(join(tmpdir(), 'ship-vr-'));
  const [key, cert] = ['key.pem', 'cert.pem'].map((name) => join(folder, name));
  try {
    execFileSync('openssl', [
      'req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-days', '7',
      '-subj', '/CN=ship-vr', '-addext', `subjectAltName=IP:${address}`, '-keyout', key, '-out', cert,
    ], { stdio: 'ignore' });
    return { key: readFileSync(key), cert: readFileSync(cert) };
  } finally {
    rmSync(folder, { recursive: true });
  }
}

if (wifi) {
  const address = wifiAddress();
  if (!address) {
    console.error('This computer is not on a Wi-Fi network.');
    process.exit(1);
  }
  createSecureServer(certificate(address), answer).listen(port, address, () => {
    console.log(`On the headset, on the same Wi-Fi, open  https://${address}:${port}`);
    console.log('The browser warns that the connection is not private: choose Advanced, then proceed.');
  });
} else {
  createServer(answer).listen(port, '127.0.0.1', () => console.log(`http://localhost:${port}`));
}
