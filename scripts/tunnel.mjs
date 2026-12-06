import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createWebhookProxy } from './webhook-proxy.mjs';
import { shareOrigin } from '../lib/web.mjs';

const bundled = fileURLToPath(new URL('../.tools/cloudflared.exe', import.meta.url));
const tokenFile = fileURLToPath(new URL('../.tools/cloudflare-tunnel.token', import.meta.url));

export async function startTunnel({env=process.env, phoneOnly=false, requireNamed=false}={}) {
  const namedTunnel = phoneOnly && fs.existsSync(tokenFile);
  if (requireNamed && (!namedTunnel || !env.PUBLIC_GUEST_ORIGIN)) return;
  const executable = process.platform === 'win32' && fs.existsSync(bundled) ? bundled : 'cloudflared';
  const port = Number(env.PORT || 3000);
  const webhookPort = Number(env.WEBHOOK_PORT || (port === 65535 ? 65534 : port + 1));
  if (!Number.isInteger(webhookPort) || webhookPort < 1 || webhookPort > 65535 || webhookPort === port) throw new Error('Choose a valid WEBHOOK_PORT different from PORT.');
  const guestOrigin = namedTunnel && env.PUBLIC_GUEST_ORIGIN ? shareOrigin(env.PUBLIC_GUEST_ORIGIN) : '';
  const proxy = createWebhookProxy({ targetPort:port, publicKey:env.TELNYX_PUBLIC_KEY, phoneOnly:phoneOnly && !guestOrigin, guestHost:guestOrigin ? new URL(guestOrigin).host : '' });
  await new Promise((resolve,reject) => {
    proxy.once('error',reject);
    proxy.listen(webhookPort,'127.0.0.1',() => { proxy.removeListener('error',reject); resolve(); });
  });
  const args = namedTunnel
    ? ['tunnel', '--no-autoupdate', 'run', '--token-file', tokenFile]
    : ['tunnel', '--url', `http://127.0.0.1:${webhookPort}`];
  const child = spawn(executable, args, { stdio:'inherit', shell:false, windowsHide:true });
  const done = new Promise(resolve => {
    child.once('error', () => { console.error('Could not start cloudflared. Check the bundled executable or PATH.'); resolve(1); });
    child.once('exit', (code,signal) => resolve(code ?? (signal ? 1 : 0)));
  }).finally(() => proxy.close());
  if (guestOrigin) console.log(`Guest join link: ${guestOrigin}/join`);
  else if (!namedTunnel) console.log('Use the temporary HTTPS origin printed below. It changes each time this tunnel starts.');
  return { done, close() { proxy.close(); child.kill('SIGTERM'); } };
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  try {
    const tunnel = await startTunnel({phoneOnly:process.argv.includes('--phone-only')});
    for (const signal of ['SIGINT','SIGTERM']) process.once(signal, () => tunnel.close());
    process.exitCode = await tunnel.done;
  } catch {
    console.error('Could not open the tunnel listener. Check whether another launcher is already running.');
    process.exitCode = 1;
  }
}
