// Runs after "npm install" or "npm ci". It does nothing in CI or outside a git clone.
// 1. It turns on the git hooks in .githooks/ for this clone.
// 2. It adds the local project notes (LOCAL_ONLY in site.mjs) to .git/info/exclude, so a new app
//    repo never commits them. A file that git already tracks, as in the template repo, stays tracked.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { addLocalOnly } from './site.mjs';

if (!process.env.CI && existsSync('.git')) {
  try {
    execFileSync('git', ['config', 'core.hooksPath', '.githooks'], { stdio: 'ignore' });
    console.log('setup-hooks: the gitleaks pre-commit hook is on.');
  } catch {
    console.warn('setup-hooks: cannot set core.hooksPath. Run: git config core.hooksPath .githooks');
  }
  try {
    const file = execFileSync('git', ['rev-parse', '--git-path', 'info/exclude'], { encoding: 'utf8' }).trim();
    const before = existsSync(file) ? readFileSync(file, 'utf8') : '';
    const after = addLocalOnly(before);
    if (after !== before) {
      mkdirSync(dirname(file), { recursive: true });
      writeFileSync(file, after);
    }
    console.log('setup-hooks: CLAUDE.md, docs/, .claude/ and .env.example stay local.');
  } catch {
    console.warn('setup-hooks: cannot update .git/info/exclude. Add CLAUDE.md, docs/, .claude/ and .env.example to it.');
  }
}
