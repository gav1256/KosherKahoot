import { spawn } from 'node:child_process';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import {createWebhookProxy} from './webhook-proxy.mjs';

const bundled = fileURLToPath(new URL('../.tools/cloudflared.exe', import.meta.url));
const executable = process.platform === 'win32' && fs.existsSync(bundled) ? bundled : 'cloudflared';

const port = Number(process.env.PORT || 3000);
if (!Number.isInteger(port) || port < 1 || port > 65535) {
  console.error('PORT must be a whole number between 1 and 65535.');
  process.exit(1);
}

const webhookPort=Number(process.env.WEBHOOK_PORT || (port === 65535 ? 65534 : port+1));
if(!Number.isInteger(webhookPort)||webhookPort<1||webhookPort>65535||webhookPort===port) {
  console.error('WEBHOOK_PORT must be a different valid port from PORT.');process.exit(1);
}
const proxy=createWebhookProxy({targetPort:port});
proxy.on('error',()=>{console.error('The webhook port is already in use or unavailable.');process.exitCode=1;});
await new Promise((resolve,reject)=>{proxy.once('error',reject);proxy.listen(webhookPort,'127.0.0.1',resolve);}).catch(()=>process.exit(1));
console.log('Keep this window open while phone guests are playing.');
console.log(`Player joining and the signed call webhook use public port ${webhookPort}. Host/editor routes stay private.`);
console.log('Use the HTTPS origin printed below in Share & join settings. Phone setup later uses /api/telnyx.');
console.log('The address changes each time you restart this tunnel.\n');
const child = spawn(executable, ['tunnel', '--url', `http://127.0.0.1:${webhookPort}`], {
  stdio: 'inherit',
  shell: false,
  windowsHide: true,
});
child.on('error', () => {
  proxy.close();
  console.error('Could not start cloudflared. Install it and make sure it is on PATH:');
  console.error('https://developers.cloudflare.com/tunnel/get-started/');
  process.exitCode = 1;
});
child.on('exit', (code, signal) => { proxy.close(); process.exitCode = code ?? (signal ? 1 : 0); });
process.on('SIGINT', () => { child.kill('SIGINT'); });
process.on('SIGTERM', () => { child.kill('SIGTERM'); });
