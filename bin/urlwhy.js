#!/usr/bin/env node
'use strict';
const { explain, format, same } = require('../lib/urlwhy.js');

const HELP = `urlwhy - why does this relative URL resolve to that?

Usage:
  urlwhy <base-url> <reference> [--expect <url>] [--json]

Examples:
  urlwhy https://example.com/auth webhooks
  urlwhy https://example.com/api/v1/ /users
  urlwhy https://example.com/app/ hooks --expect https://example.com/app/hooks

Exit codes: 0 resolved (and equal to --expect when given), 1 differs from --expect, 2 wrong usage or unparseable URL.`;

function main(argv) {
  const args = [], opt = { json: false, expect: undefined };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--help' || a === '-h') { console.log(HELP); return 0; }
    if (a === '--json') opt.json = true;
    else if (a === '--expect') { opt.expect = argv[++i]; if (opt.expect === undefined) { console.error('Error: --expect needs a URL.'); return 2; } }
    else if (a === '--') { args.push(...argv.slice(i + 1)); break; }
    else if (a.startsWith('--')) { console.error(`Error: unknown option ${a}\n\n${HELP}`); return 2; }
    else args.push(a);
  }
  if (args.length !== 2) { console.error(HELP); return 2; }
  const r = explain(args[0], args[1]);
  if (!r.ok) { if (opt.json) console.log(JSON.stringify(r)); else console.error(format(r)); return 2; }
  let code = 0;
  if (opt.expect !== undefined) { r.expected = opt.expect; r.matches = same(r.result, opt.expect); if (!r.matches) code = 1; }
  if (opt.json) console.log(JSON.stringify(r, null, 2));
  else {
    console.log(format(r));
    if (opt.expect !== undefined) console.log(`\nExpected:  ${opt.expect}\n${r.matches ? 'OK: the result matches.' : 'MISMATCH: the result is not what you expected.'}`);
  }
  return code;
}
process.exitCode = main(process.argv.slice(2));
