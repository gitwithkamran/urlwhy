# urlwhy

Why does this relative URL resolve to *that*? `urlwhy` takes a base URL and a reference, shows the result, names the rule that applied and tells you how to get the URL you meant. Offline, one small Node.js tool, zero dependencies.

```
$ urlwhy https://example.com/auth webhooks
Base:      https://example.com/auth
Reference: webhooks
Result:    https://example.com/webhooks

Why: The reference is a relative path: it replaces everything after the last "/" of the base path.
  - The base path does not end with "/", so its last part "auth" is treated as a file and dropped.

Tip: To keep "auth", end the base with a slash: https://example.com/auth/ gives https://example.com/auth/webhooks
```

## Why

Two characters decide where a relative URL lands: whether the base ends with `/`, and whether the reference starts with `/`. Get one wrong and a webhook, an API call or a link quietly goes to the wrong path and returns 404. This happens with `new URL(ref, base)`, `fetch`, HTML links, `<base href>`, HTTP client "base URL" settings and config files that join an app URL with a path.

`urlwhy` shows the result before you ship it, and `--expect` lets a script or CI job fail when a base and a path do not join the way you think.

## Install

Needs Node.js 18 or newer.

```
git clone https://github.com/gitwithkamran/urlwhy
cd urlwhy
node bin/urlwhy.js https://example.com/auth webhooks
```

Or link it as a command: `npm link` inside the folder, then run `urlwhy ...` anywhere. It is not published on npm.

## Use

```
urlwhy <base-url> <reference> [--expect <url>] [--json]
```

| Option | What it does |
|---|---|
| `--expect <url>` | Exit with code 1 when the result is not this URL (compared after normalisation). |
| `--json` | Print the result, rule, notes and tip as JSON. |

Exit codes: `0` resolved (and equal to `--expect` when given), `1` differs from `--expect`, `2` wrong usage or a URL that cannot be parsed.

### The leading-slash trap

```
$ urlwhy https://example.com/api/v1/ /users
Base:      https://example.com/api/v1/
Reference: /users
Result:    https://example.com/users

Why: The reference starts with "/": scheme and host are kept, the whole path of the base is replaced.
  - The base path "/api/v1/" is dropped completely.

Tip: To stay under "/api/v1/", drop the leading slash and end the base with one: https://example.com/api/v1/ + users gives https://example.com/api/v1/users
```

### Check a join in a script

```
$ urlwhy https://example.com/app hooks --expect https://example.com/app/hooks
Base:      https://example.com/app
Reference: hooks
Result:    https://example.com/hooks

Why: The reference is a relative path: it replaces everything after the last "/" of the base path.
  - The base path does not end with "/", so its last part "app" is treated as a file and dropped.

Tip: To keep "app", end the base with a slash: https://example.com/app/ gives https://example.com/app/hooks

Expected:  https://example.com/app/hooks
MISMATCH: the result is not what you expected.
```

That command exits with code 1.

## What it explains

| Reference | Rule |
|---|---|
| `page`, `./page`, `../page` | Replaces everything after the last `/` of the base path. `..` goes up one folder. |
| `/page` | Keeps scheme and host, replaces the whole path. |
| `//host/page` | Keeps only the scheme. |
| `?q=1` | Keeps the path, replaces query and fragment. |
| `#part` | Keeps path and query, replaces the fragment. |
| empty | The base without its fragment. |
| `https://...`, `mailto:...` | Already a full URL; the base is ignored. |

## Permissions

None. It reads its two arguments and prints text. It makes no network request and reads or writes no file.

## Limits

- The result comes from Node's own `URL` class (the WHATWG URL standard, the same rules browsers and `fetch` use). Tools that join URLs by plain string concatenation, or that follow the older RFC 3986 rules in edge cases, can give a different result.
- It explains the rule for the reference as a whole. It does not explain percent-encoding, internationalised host names or port normalisation, although the result includes them.
- The base must be an absolute `http`, `https`, `ws`, `wss`, `ftp` or `file` URL.
- On Windows Git Bash, an argument that starts with `/` is rewritten into a Windows path before the tool sees it. Run `MSYS_NO_PATHCONV=1 urlwhy ...` there, or use PowerShell or cmd.

## How it was tested

- `node --test`: 9 tests. They cover each reference shape, both traps and their tips, `..` above the root, spaces and backslashes, bad input, the command line with its exit codes, and a grid of 84 base and reference pairs checked against `new URL(ref, base)`.
- CI runs the tests on Ubuntu and Windows with Node 18, 22 and 24, runs the first example, and checks that a wrong `--expect` exits with code 1.
- Not tested: macOS, Node versions below 18, and other runtimes (Deno, Bun).

## License

MIT
