// Shared helpers for setup/dev. No network calls except package installs that the user starts with `npm run setup`.
import net from 'node:net';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

export const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const web = path.join(root, 'apps', 'web');
export const intel = path.join(root, 'services', 'intelligence');
export const py = path.join(intel, '.venv', 'bin', 'python');

export const portOpen = (port) => new Promise((res) => {
  const s = net.connect({ host: '127.0.0.1', port }, () => { s.end(); res(true); });
  s.on('error', () => res(false));
});
export async function waitPort(port, ms = 60_000) {
  const t = Date.now();
  while (Date.now() - t < ms) { if (await portOpen(port)) return true; await new Promise((r) => setTimeout(r, 400)); }
  return false;
}
/** Run to completion, streaming output with a prefix. Rejects on non-zero exit. */
export function run(tag, cmd, args, opts = {}) {
  return new Promise((res, rej) => {
    const p = spawn(cmd, args, { stdio: ['ignore', 'pipe', 'pipe'], ...opts });
    const out = (d) => process.stdout.write(String(d).split('\n').filter(Boolean).map((l) => `[${tag}] ${l}\n`).join(''));
    p.stdout.on('data', out);
    p.stderr.on('data', out);
    p.on('exit', (c) => (c === 0 ? res() : rej(new Error(`${tag}: ${cmd} ${args.join(' ')} exited ${c}`))));
  });
}
/** Start a long-running child with prefixed output. */
export function start(tag, cmd, args, opts = {}) {
  const p = spawn(cmd, args, { stdio: ['ignore', 'pipe', 'pipe'], ...opts });
  const out = (d) => process.stdout.write(String(d).split('\n').filter(Boolean).map((l) => `[${tag}] ${l}\n`).join(''));
  p.stdout.on('data', out);
  p.stderr.on('data', out);
  return p;
}
