'use strict';
// Explains how a relative URL is resolved against a base URL (WHATWG URL rules, as browsers, Node and fetch apply them).
// The result itself comes from the platform's own URL parser; this file only names the rule that applied and the traps.

const SCHEME = /^[A-Za-z][A-Za-z0-9+.-]*:/;

/** Which resolution rule applies to the reference, judged the way the URL parser does (after trimming spaces). */
function kind(ref) {
  const r = ref.trim().replace(/\\/g, '/');
  if (r === '') return 'empty';
  if (SCHEME.test(r)) return 'absolute';
  if (r.startsWith('//')) return 'scheme-relative';
  if (r.startsWith('/')) return 'root-relative';
  if (r.startsWith('?')) return 'query';
  if (r.startsWith('#')) return 'fragment';
  return 'path-relative';
}

const RULE = {
  'absolute': 'The reference has its own scheme, so it is already a full URL. The base is ignored.',
  'scheme-relative': 'The reference starts with "//": only the scheme of the base is kept; host and path come from the reference.',
  'root-relative': 'The reference starts with "/": scheme and host are kept, the whole path of the base is replaced.',
  'query': 'The reference starts with "?": the path of the base is kept, its query and fragment are replaced.',
  'fragment': 'The reference starts with "#": path and query of the base are kept, only the fragment changes.',
  'empty': 'The reference is empty: the result is the base without its fragment.',
  'path-relative': 'The reference is a relative path: it replaces everything after the last "/" of the base path.',
};

/**
 * @param {string} base an absolute URL
 * @param {string} ref  the relative (or absolute) reference
 * @returns {{ok:true, base:string, ref:string, kind:string, result:string, rule:string, notes:string[], tip?:string} | {ok:false, error:string}}
 */
function explain(base, ref) {
  let b;
  try { b = new URL(base); } catch { return { ok: false, error: `The base is not an absolute URL: "${base}". It needs a scheme, for example https://example.com/app/` }; }
  let out;
  try { out = new URL(ref, b); } catch { return { ok: false, error: `The reference cannot be parsed as a URL: "${ref}"` }; }
  const k = kind(ref), notes = [];
  let tip;
  if (!/^(https?|wss?|ftp|file):$/.test(b.protocol) && k !== 'absolute') return { ok: false, error: `A relative reference cannot be resolved against a "${b.protocol}" base.` };

  if (ref !== ref.trim()) notes.push('Leading or trailing spaces in the reference are removed.');
  if (ref.includes('\\')) notes.push('Backslashes in the reference are treated as "/".');

  const segs = b.pathname.split('/'), last = segs[segs.length - 1];
  if (k === 'path-relative') {
    if (last !== '') {
      notes.push(`The base path does not end with "/", so its last part "${last}" is treated as a file and dropped.`);
      const withSlash = new URL(b.href); withSlash.pathname = b.pathname + '/'; withSlash.search = ''; withSlash.hash = '';
      let alt; try { alt = new URL(ref, withSlash).href; } catch { /* keep going without a tip */ }
      if (alt && alt !== out.href) tip = `To keep "${last}", end the base with a slash: ${withSlash.href} gives ${alt}`;
    }
    const ups = ref.trim().replace(/\\/g, '/').split(/[?#]/)[0].split('/').filter(s => s === '..').length;
    if (ups > 0) {
      const dirs = segs.slice(1, -1).length;
      if (ups > dirs) notes.push(`The reference goes up ${ups} level${ups > 1 ? 's' : ''} but the base has only ${dirs}. The extra ".." are ignored; a URL cannot go above the root.`);
      else notes.push(`Each ".." removes one folder of the base path (${ups} here).`);
    }
  }
  if (k === 'root-relative' && b.pathname !== '/' && !out.pathname.startsWith(b.pathname.replace(/[^/]*$/, ''))) {
    notes.push(`The base path "${b.pathname}" is dropped completely.`);
    const dir = new URL(b.href); dir.pathname = b.pathname.endsWith('/') ? b.pathname : b.pathname + '/'; dir.search = ''; dir.hash = '';
    const rel = ref.trim().replace(/\\/g, '/').replace(/^\/+/, '');
    let alt; try { alt = new URL(rel, dir).href; } catch { /* no tip */ }
    if (alt && alt !== out.href) tip = `To stay under "${dir.pathname}", drop the leading slash and end the base with one: ${dir.href} + ${rel} gives ${alt}`;
  }
  if (k === 'scheme-relative') notes.push(`The host changes from "${b.host}" to "${out.host}".`);
  if (k === 'absolute' && out.origin !== b.origin) notes.push(`The result points at a different site: ${out.origin === 'null' ? out.protocol : out.origin}`);
  if ((k === 'path-relative' || k === 'root-relative') && b.search) notes.push(`The query of the base ("${b.search}") is not carried over.`);
  if (k !== 'fragment' && k !== 'absolute' && b.hash) notes.push(`The fragment of the base ("${b.hash}") is not carried over.`);

  return { ok: true, base: b.href, ref, kind: k, result: out.href, rule: RULE[k], notes, ...(tip ? { tip } : {}) };
}

/** True when two URLs are the same after normalisation by the URL parser. */
function same(a, b) { try { return new URL(a).href === new URL(b).href; } catch { return false; } }

function format(r) {
  if (!r.ok) return `Error: ${r.error}`;
  const lines = [`Base:      ${r.base}`, `Reference: ${r.ref === '' ? '(empty)' : r.ref}`, `Result:    ${r.result}`, '', `Why: ${r.rule}`];
  for (const n of r.notes) lines.push(`  - ${n}`);
  if (r.tip) lines.push('', `Tip: ${r.tip}`);
  return lines.join('\n');
}

module.exports = { explain, format, kind, same };
