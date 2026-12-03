import fs from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { AppError } from './store.mjs';

// Every acquisition takes the short guard, so stale-lock inspection/removal
// cannot race another startup. A crashed guard is deliberately never guessed away.
export function acquireDataLock(directory) {
  fs.mkdirSync(directory, { recursive: true });
  const guard = path.join(directory, 'startup.guard');
  const lock = path.join(directory, 'instance.lock');
  const token = JSON.stringify({ pid: process.pid, token: randomUUID() });
  let guardFd;
  try { guardFd = fs.openSync(guard, 'wx', 0o600); }
  catch (error) {
    if (error.code === 'EEXIST') throw new AppError('Another startup owns this data folder, or a prior startup was interrupted. Close other instances; if none remain, inspect data/startup.guard before removing it manually.', 503);
    throw new AppError('Could not lock the data folder. Check folder permissions.', 500);
  }
  try {
    fs.writeFileSync(guardFd, token); fs.fsyncSync(guardFd); fs.closeSync(guardFd); guardFd = undefined;
    if (fs.existsSync(lock)) {
      let owner;
      try { owner = JSON.parse(fs.readFileSync(lock, 'utf8')); }
      catch { throw new AppError('The data ownership lock is unreadable. Preserve data/instance.lock and verify no instance is running before recovering it manually.', 503); }
      if (!owner || !Number.isSafeInteger(owner.pid) || owner.pid <= 0 || typeof owner.token !== 'string' || !owner.token) throw new AppError('The data ownership lock is invalid. Verify no instance is running before recovering data/instance.lock manually.', 503);
      let dead = false;
      try { process.kill(owner.pid, 0); }
      catch (error) { dead = error.code === 'ESRCH'; }
      if (!dead) throw new AppError('PartyLine already owns this data folder, or its process status is uncertain. Close the existing PartyLine instance before starting another.', 503);
      fs.unlinkSync(lock);
    }
    let fd;
    try { fd = fs.openSync(lock, 'wx', 0o600); fs.writeFileSync(fd, token); fs.fsyncSync(fd); }
    catch (error) {
      if (fd !== undefined) { fs.closeSync(fd); fd = undefined; fs.unlinkSync(lock); }
      if (error instanceof AppError) throw error;
      throw new AppError('Could not acquire data ownership. Check folder permissions and existing instances.', 503);
    } finally { if (fd !== undefined) fs.closeSync(fd); }
    return () => {
      // No other conforming startup can reclaim a lock for our live PID.
      // Never remove a changed lock belonging to a different owner.
      try { if (fs.readFileSync(lock, 'utf8') === token) fs.unlinkSync(lock); }
      catch (error) { if (error.code !== 'ENOENT') throw new AppError('Could not release data ownership. Inspect data/instance.lock before restarting.', 500); }
    };
  } finally {
    if (guardFd !== undefined) fs.closeSync(guardFd);
    // This guard was created exclusively and has not been released to a peer.
    fs.unlinkSync(guard);
  }
}
