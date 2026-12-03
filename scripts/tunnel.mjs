import { spawn } from 'node:child_process';

const port = Number(process.env.PORT || 3000);
if (!Number.isInteger(port) || port < 1 || port > 65535) {
  console.error('PORT must be a whole number between 1 and 65535.');
  process.exit(1);
}

console.log('Keep this window open while phone guests are playing.');
console.log('Use the HTTPS address printed below, followed by /api/telnyx, in your Telnyx Voice API application.');
console.log('The address changes each time you restart this tunnel.\n');
const child = spawn('cloudflared', ['tunnel', '--url', `http://localhost:${port}`], {
  stdio: 'inherit',
  shell: false,
  windowsHide: true,
});
child.on('error', () => {
  console.error('Could not start cloudflared. Install it and make sure it is on PATH:');
  console.error('https://developers.cloudflare.com/tunnel/get-started/');
  process.exitCode = 1;
});
child.on('exit', (code, signal) => { process.exitCode = code ?? (signal ? 1 : 0); });
process.on('SIGINT', () => { child.kill('SIGINT'); });
process.on('SIGTERM', () => { child.kill('SIGTERM'); });
