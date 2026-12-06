import fs from 'node:fs';
import { emitKeypressEvents } from 'node:readline';
import { randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { hashPaidPassword } from '../lib/paid-access.mjs';

function promptPassword() {
  process.stdout.write('New 4-character paid-features PIN (typing is hidden): ');
  return new Promise((resolve, reject) => {
    let first, password = '';
    const finish = () => {
      process.stdin.off('keypress', input);
      process.stdin.setRawMode(false);
      process.stdin.pause();
      process.stdout.write('\n');
    };
    function input(text, key) {
      if (key?.ctrl && key.name === 'c') { finish(); reject(new Error('Password entry cancelled.')); }
      else if (key?.name === 'return' || key?.name === 'enter') {
        if (!password) return;
        if (first === undefined) {
          first = password;
          password = '';
          process.stdout.write('\nConfirm paid-features password: ');
        } else { finish(); resolve([first,password]); }
      }
      else if (key?.name === 'backspace') password = Array.from(password).slice(0, -1).join('');
      else if (text && !key?.ctrl && !key?.meta && !/[\x00-\x1f\x7f]/.test(text)) password += text;
    }
    process.stdin.on('keypress', input);
    process.stdin.setRawMode(true);
    process.stdin.resume();
  });
}

try {
  if (!process.stdin.isTTY) throw new Error('Run this launcher in an interactive terminal.');
  emitKeypressEvents(process.stdin);
  const [password, confirmation] = await promptPassword();
  if (Array.from(password).length !== 4 || !password.trim()) throw new Error('Use a PIN with exactly four characters.');
  if (password !== confirmation) throw new Error('The passwords did not match.');
  const config = fileURLToPath(new URL('../.env', import.meta.url));
  const current = fs.existsSync(config) ? fs.readFileSync(config, 'utf8') : '';
  const record = `PAID_FEATURES_PASSWORD_HASH=${hashPaidPassword(password)}`;
  const setting = /^[ \t]*PAID_FEATURES_PASSWORD_HASH[ \t]*=[^\r\n]*/gm;
  const contents = setting.test(current) ? current.replace(setting, record) : `${current.trimEnd()}\n${record}\n`;
  const temporary = `${config}.${randomUUID()}.tmp`;
  try {
    fs.writeFileSync(temporary, contents, { flag: 'wx', mode: 0o600 });
    fs.renameSync(temporary, config);
  } finally {
    fs.rmSync(temporary, { force: true });
  }
  console.log('Password saved. Restart Rosenthal Channukah to apply it.');
} catch (error) {
  console.error(error.code ? 'Could not save the password. Check that the app folder is writable.' : error.message);
  process.exitCode = 1;
}
