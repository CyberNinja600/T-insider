// Used by `npm run dev`: starts Vite, then Electron pointed at whichever port Vite actually got
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

// In plain Node, the electron package exports the path of its executable
const electron = createRequire(import.meta.url)('electron');

// 127.0.0.1 rather than localhost, so another app on the IPv6 side of the same port cannot be picked up
const server = await createServer({
  root: fileURLToPath(new URL('.', import.meta.url)),
  server: { host: '127.0.0.1' },
});
await server.listen();
server.printUrls();

const mainScript = fileURLToPath(new URL('../electron/main.cjs', import.meta.url));
const url = server.resolvedUrls.local[0];
spawn(electron, [mainScript, `--dev-url=${url}`], { stdio: 'inherit' }).on('exit', async (code) => {
  await server.close();
  process.exit(code ?? 0);
});
