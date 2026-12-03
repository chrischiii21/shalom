// Build-time info for the web apps: the version line and the "What's new" notes.
// Notes list only commits that touched the given paths, so each app shows only its own changes.
import { execSync } from 'node:child_process';

const git = (args) => execSync(`git ${args}`, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();

/** @param {string[]} paths repo-relative folders that make up this app */
export function buildInfo(paths) {
  let commit = process.env.WORKERS_CI_COMMIT_SHA ?? '';
  let notes = [];
  try {
    // Cloudflare may clone only the latest commit; fetch history so the notes go back further.
    if (git('rev-parse --is-shallow-repository') === 'true') git('fetch --unshallow --quiet');
  } catch {}
  try {
    commit ||= git('rev-parse HEAD');
    notes = git(`log --no-merges -n 20 --pretty=%h%x09%s -- ${paths.map((p) => `:/${p}`).join(' ')}`)
      .split('\n')
      .filter(Boolean)
      .map((line) => {
        const [id, ...subject] = line.split('\t');
        return { id, text: subject.join('\t') };
      });
  } catch {}
  const version = `${process.env.npm_package_version ?? '0.0.0'} · ${commit.slice(0, 7) || 'dev'} · ${new Date().toISOString().slice(0, 10)}`;
  return {
    'import.meta.env.VITE_APP_VERSION': JSON.stringify(version),
    'import.meta.env.VITE_RELEASE_NOTES': JSON.stringify(JSON.stringify(notes)),
  };
}
