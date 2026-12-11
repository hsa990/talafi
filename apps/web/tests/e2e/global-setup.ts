import { execFileSync } from 'node:child_process';
export default function setup() {
  execFileSync('npx', ['tsx', 'scripts/seed.ts', '--reset'], { stdio: 'inherit', cwd: process.cwd() });
}
