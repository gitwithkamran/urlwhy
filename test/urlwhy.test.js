'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const path = require('node:path');
const { explain, kind, same, format } = require('../lib/urlwhy.js');
const BIN = path.join(__dirname, '..', 'bin', 'urlwhy.js');
const run = (...a) => spawnSync(process.execPath, [BIN, ...a], { encoding: 'utf8' });

test('kind: each reference shape is named', () => {
  assert.equal(kind('webhooks'), 'path-relative'); assert.equal(kind('./a'), 'path-relative'); assert.equal(kind('../a'), 'path-relative');
  assert.equal(kind('/webhooks'), 'root-relative'); assert.equal(kind('//cdn.example.com/x'), 'scheme-relative');
  assert.equal(kind('?page=2'), 'query'); assert.equal(kind('#top'), 'fragment'); assert.equal(kind(''), 'empty'); assert.equal(kind('  '), 'empty');
  assert.equal(kind('https://other.example/x'), 'absolute'); assert.equal(kind('mailto:a@example.com'), 'absolute');
  assert.equal(kind('\\\\host\\x'), 'scheme-relative');
});

test('the trailing-slash trap: the last part of the base is dropped, and the tip shows the fix', () => {
  const r = explain('https://example.com/auth', 'webhooks');
  assert.equal(r.result, 'https://example.com/webhooks'); assert.equal(r.kind, 'path-relative');
  assert.ok(r.notes.some(n => n.includes('"auth"') && n.includes('dropped')));
  assert.ok(r.tip.includes('https://example.com/auth/') && r.tip.includes('https://example.com/auth/webhooks'));
  const ok = explain('https://example.com/auth/', 'webhooks');
  assert.equal(ok.result, 'https://example.com/auth/webhooks'); assert.equal(ok.tip, undefined); assert.equal(ok.notes.length, 0);
});

test('the leading-slash trap: the base path is replaced, and the tip shows how to stay under it', () => {
  const r = explain('https://example.com/api/v1/', '/users');
  assert.equal(r.result, 'https://example.com/users');
  assert.ok(r.notes.some(n => n.includes('/api/v1/') && n.includes('dropped')));
  assert.ok(r.tip.includes('https://example.com/api/v1/users'));
  const root = explain('https://example.com/', '/users'); assert.equal(root.notes.length, 0); assert.equal(root.tip, undefined);
  const under = explain('https://example.com/api/v1/x', '/api/v1/users'); assert.equal(under.tip, undefined);
});

test('query, fragment, empty, scheme-relative and absolute references', () => {
  assert.equal(explain('https://example.com/a/b?x=1#h', '?y=2').result, 'https://example.com/a/b?y=2');
  assert.equal(explain('https://example.com/a/b?x=1#h', '#top').result, 'https://example.com/a/b?x=1#top');
  assert.equal(explain('https://example.com/a/b?x=1#h', '').result, 'https://example.com/a/b?x=1');
  const s = explain('https://example.com/a', '//cdn.example.net/lib.js'); assert.equal(s.result, 'https://cdn.example.net/lib.js'); assert.ok(s.notes.some(n => n.includes('cdn.example.net')));
  const a = explain('https://example.com/a', 'https://other.example/x'); assert.equal(a.result, 'https://other.example/x'); assert.ok(a.notes.some(n => n.includes('different site')));
  assert.ok(explain('https://example.com/a/b?x=1', 'c').notes.some(n => n.includes('query of the base')));
});

test('".." goes up, and cannot go above the root', () => {
  const r = explain('https://example.com/a/b/c', '../d'); assert.equal(r.result, 'https://example.com/a/d'); assert.ok(r.notes.some(n => n.includes('removes one folder')));
  const top = explain('https://example.com/a/', '../../../x'); assert.equal(top.result, 'https://example.com/x'); assert.ok(top.notes.some(n => n.includes('above the root')));
});

test('spaces and backslashes are noted; bad input is an error, not a crash', () => {
  assert.ok(explain('https://example.com/a/', ' b ').notes.some(n => n.includes('spaces')));
  assert.ok(explain('https://example.com/a/', 'b\\c').notes.some(n => n.includes('Backslashes')));
  assert.equal(explain('example.com/a', 'b').ok, false); assert.equal(explain('', 'b').ok, false);
  assert.equal(explain('mailto:a@example.com', 'b').ok, false);
  assert.match(format(explain('nope', 'b')), /^Error: /);
});

test('every result equals what the platform URL parser gives', () => {
  const bases = ['https://example.com', 'https://example.com/', 'https://example.com/a', 'https://example.com/a/', 'https://example.com/a/b?q=1#f', 'http://localhost:3000/app/index.html'];
  const refs = ['x', './x', '../x', '/x', '//h.example/x', '?z', '#z', '', 'x/y/', 'https://o.example/', '..', '.', 'a b', 'x?y#z'];
  for (const b of bases) for (const r of refs) assert.equal(explain(b, r).result, new URL(r, b).href, `${b} + ${r}`);
});

test('same() compares after normalisation', () => {
  assert.ok(same('https://EXAMPLE.com:443/a', 'https://example.com/a')); assert.ok(!same('https://example.com/a', 'https://example.com/a/')); assert.ok(!same('x', 'x'));
});

test('command line: output, --expect exit codes, --json and usage errors', () => {
  const a = run('https://example.com/auth', 'webhooks');
  assert.equal(a.status, 0); assert.match(a.stdout, /Result: {4}https:\/\/example\.com\/webhooks/); assert.match(a.stdout, /Tip: /);
  assert.equal(run('https://example.com/app/', 'hooks', '--expect', 'https://example.com/app/hooks').status, 0);
  const bad = run('https://example.com/app', 'hooks', '--expect', 'https://example.com/app/hooks'); assert.equal(bad.status, 1); assert.match(bad.stdout, /MISMATCH/);
  const j = run('https://example.com/a/', 'b', '--json'); assert.equal(j.status, 0); assert.equal(JSON.parse(j.stdout).result, 'https://example.com/a/b');
  assert.equal(run('only-one').status, 2); assert.equal(run('nope', 'b').status, 2); assert.equal(run('a', 'b', '--wat').status, 2);
  assert.equal(run('--help').status, 0);
});
