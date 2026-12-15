import { execFileSync } from 'node:child_process';

function run(command: 'reset' | 'count-leads'): string {
  return execFileSync('pnpm', ['exec', 'tsx', 'tests/e2e/db-cli.ts', command], {
    encoding: 'utf8',
    shell: true,
  }).trim();
}

export const resetAndSeed = (): void => void run('reset');
export const countLeads = (): number => Number(run('count-leads').split('\n').pop());
