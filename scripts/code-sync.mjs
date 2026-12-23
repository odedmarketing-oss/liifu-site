// Daily code sync (was weekly; A2b, 2026-12-21) (Oded's M1 + U8, Liifu Plan 2026-12-19). Code only, no model.
// Compares the Site A files Liifu shares (the --list file) with the list's upstream repo (main):
//   same     -> Liifu's file must equal Site A's (blob SHA). DIFFERS = one side changed: review and re-copy.
//   adapted  -> Liifu edited it for site facts. CHANGED UPSTREAM = Site A's blob is no longer the reviewed baseline.
//   pending  -> shared, not adopted yet; listed, never alerts on its own.
//   new files -> a Site A file under list.watch_prefixes that is neither on the list nor in list.site_a_only alerts (A2b).
// Writes a Markdown report (--out) and prints alert=true|false. Never writes code, opens PRs or merges;
// the workflow turns an alert into ONE issue (label code-sync) and a chat does the PR.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';

export const blobSha = (buf) => createHash('sha1').update(`blob ${buf.length}\0`).update(buf).digest('hex');

// upstream: { path: sha } of Site A main; local: { path: sha | null }
export function compare(list, upstream, local) {
  const rows = [];
  for (const f of list.files) {
    const up = upstream[f.path] ?? null;
    const lo = local[f.path] ?? null;
    let state;
    if (!up) state = 'GONE UPSTREAM';
    else if (f.mode === 'pending') state = lo ? 'ADOPTED, UPDATE LIST' : 'NOT ADOPTED';
    else if (!lo) state = 'MISSING IN LIIFU';
    else if (f.mode === 'same') state = up === lo ? 'OK' : 'DIFFERS';
    else state = up === f.baseline ? 'OK' : 'CHANGED UPSTREAM';
    rows.push({ ...f, upstream: up, local: lo, state });
  }
  const alert = rows.some((r) => !['OK', 'NOT ADOPTED'].includes(r.state));
  return { rows, alert };
}

// Site A files under the watched prefixes that nobody classified: not on the list, not marked Site A only.
export function unlisted(list, upstream) {
  const prefixes = list.watch_prefixes || [];
  const listed = new Set(list.files.map((f) => f.path));
  const only = list.site_a_only || [];
  const isOnly = (p) => only.some((o) => (o.endsWith('/') ? p.startsWith(o) : p === o));
  return Object.keys(upstream).filter((p) => prefixes.some((x) => p.startsWith(x)) && !listed.has(p) && !isOnly(p)).sort();
}

export function report({ rows, alert, fresh = [] }, list, upstreamCommit) {
  const repo = list.upstream;
  const link = (p) => `[${p}](https://github.com/${repo}/blob/${upstreamCommit}/${p})`;
  const act = rows.filter((r) => !['OK', 'NOT ADOPTED'].includes(r.state));
  const pend = rows.filter((r) => r.state === 'NOT ADOPTED');
  const lines = [
    `# Code sync report`,
    ``,
    `Site A: ${repo} at ${upstreamCommit}. ${rows.length} shared files: ${rows.filter((r) => r.state === 'OK').length} OK, ${act.length} to review, ${pend.length} not adopted yet.`,
    ``,
  ];
  if (act.length) {
    lines.push(`## To review`, ``, `| File | Mode | State | Compare |`, `| --- | --- | --- | --- |`);
    for (const r of act) {
      const cmp = r.mode === 'adapted' && r.upstream
        ? `[diff since baseline](https://github.com/${repo}/compare/${list.baseline_commit}...${upstreamCommit})`
        : '';
      lines.push(`| ${link(r.path)} | ${r.mode} | ${r.state} | ${cmp} |`);
    }
    lines.push(``, `A chat copies or merges the change into Liifu by PR (site PRs: fact-check rule applies), then sets that file's baseline to the new Site A SHA in the code-sync list (liifu-site data/code-sync.json).`, ``);
  } else lines.push(`Nothing to review.`, ``);
  if (fresh.length) lines.push(`## New Site A files nobody classified`, ``, fresh.map((p) => `- ${link(p)}`).join('\n'), ``, `Add each to data/code-sync.json: on the list (mode same, adapted or pending) or in site_a_only.`, ``);
  if (pend.length) lines.push(`## Not adopted yet`, ``, pend.map((r) => `- ${r.path}`).join('\n'), ``);
  return lines.join('\n');
}

async function main() {
  const args = Object.fromEntries(process.argv.slice(2).map((a, i, all) => a.startsWith('--') ? [a.slice(2), all[i + 1]] : null).filter(Boolean));
  const list = JSON.parse(readFileSync(args.list || 'data/code-sync.json', 'utf8'));
  const headers = { accept: 'application/vnd.github+json', 'user-agent': 'liifu-code-sync' };
  const token = process.env[list.token_env || 'GITHUB_TOKEN'];
  if (!token && list.token_env) {
    // Private upstream and no read token yet: nothing can be checked. Not an alert; the step summary says so.
    const msg = `# Code sync report\n\nNot checked: secret ${list.token_env} is not set, so ${list.upstream} (private) cannot be read.\n`;
    if (args.out) writeFileSync(args.out, msg);
    console.log(msg);
    console.log('alert=false');
    return;
  }
  if (token) headers.authorization = `Bearer ${token}`;
  const api = `https://api.github.com/repos/${list.upstream}`;
  const ref = await (await fetch(`${api}/commits/${list.upstream_ref}`, { headers })).json();
  if (!ref.sha) { console.error('could not read upstream commit'); process.exit(2); }
  const tree = await (await fetch(`${api}/git/trees/${ref.sha}?recursive=1`, { headers })).json();
  if (!Array.isArray(tree.tree)) { console.error('could not read upstream tree'); process.exit(2); }
  const upstream = Object.fromEntries(tree.tree.filter((t) => t.type === 'blob').map((t) => [t.path, t.sha]));
  const local = Object.fromEntries(list.files.map((f) => [f.path, existsSync(f.path) ? blobSha(readFileSync(f.path)) : null]));
  const result = compare(list, upstream, local);
  result.fresh = unlisted(list, upstream);
  if (result.fresh.length) result.alert = true;
  const md = report(result, list, ref.sha);
  if (args.out) writeFileSync(args.out, md);
  console.log(md);
  console.log(`alert=${result.alert}`);
}

if (import.meta.url === `file://${process.argv[1]}`) await main();
