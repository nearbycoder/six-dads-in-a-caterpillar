import { createServer } from 'node:http';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { resolve, extname } from 'node:path';
import { stat } from 'node:fs/promises';
import { createReadStream } from 'node:fs';

const root = fileURLToPath(new URL('../site/', import.meta.url));
const types = {
  '.wasm': 'application/wasm',
  '.html': 'text/html;charset=utf-8',
  '.js': 'text/javascript;charset=utf-8',
  '.css': 'text/css;charset=utf-8',
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.jpg': 'image/jpeg',
  '.webmanifest': 'application/manifest+json',
  '.mp3': 'audio/mpeg',
  '.woff2': 'font/woff2',
  '.mp4': 'video/mp4',
  '.vtt': 'text/vtt;charset=utf-8',
  '.json': 'application/json',
};
export function serve(port = 0, base = '/') {
  const server = createServer(async (req, res) => {
    try {
      const url = new URL(req.url, 'http://localhost');
      let name = decodeURIComponent(url.pathname);
      if (!name.startsWith(base) || !['GET', 'HEAD'].includes(req.method)) throw Error();
      name = name.slice(base.length);
      if (!name || name.endsWith('/')) name += 'index.html';
      const file = resolve(root, name);
      if (!file.startsWith(root) || name.split('/').some((s) => s.startsWith('.'))) throw Error();
      const info = await stat(file);
      if (info.isDirectory()) {
        res.writeHead(301, { Location: url.pathname + '/' });
        res.end();
        return;
      }
      const type = types[extname(file)] || 'application/octet-stream';
      res.setHeader('Access-Control-Allow-Origin', '*');
      res.setHeader('Content-Type', type);
      res.setHeader('Cache-Control', 'no-store');
      res.setHeader('Accept-Ranges', 'bytes');
      let start = 0,
        end = info.size - 1;
      const range = req.headers.range?.match(/^bytes=(\d+)-(\d*)$/);
      if (range) {
        start = +range[1];
        if (range[2]) end = Math.min(end, +range[2]);
        if (start > end) {
          res.writeHead(416);
          res.end();
          return;
        }
        res.statusCode = 206;
        res.setHeader('Content-Range', 'bytes ' + start + '-' + end + '/' + info.size);
      }
      res.setHeader('Content-Length', end - start + 1);
      if (req.method === 'HEAD') res.end();
      else createReadStream(file, { start, end }).pipe(res);
    } catch {
      res.writeHead(404);
      res.end('Not found');
    }
  });
  return new Promise((ok, fail) =>
    server
      .once('error', fail)
      .listen(port, '127.0.0.1', () =>
        ok({ server, url: 'http://127.0.0.1:' + server.address().port + base }),
      ),
  );
}
if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const { url } = await serve(Number(process.env.PORT) || 4173);
  console.log('Serving Six Dads on ' + url);
}
