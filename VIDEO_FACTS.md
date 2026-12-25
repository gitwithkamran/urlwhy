# VIDEO_FACTS - urlwhy (facts only; the video may show only these)

Repo: https://github.com/gitwithkamran/urlwhy - Node 18+, zero dependencies, offline, no network, no files read or written.

## Command 1 (the trailing-slash trap)
```
$ urlwhy https://example.com/auth webhooks
Base:      https://example.com/auth
Reference: webhooks
Result:    https://example.com/webhooks

Why: The reference is a relative path: it replaces everything after the last "/" of the base path.
  - The base path does not end with "/", so its last part "auth" is treated as a file and dropped.

Tip: To keep "auth", end the base with a slash: https://example.com/auth/ gives https://example.com/auth/webhooks
(exit code 0)
```

## Command 2 (the leading-slash trap)
```
$ urlwhy https://example.com/api/v1/ /users
Base:      https://example.com/api/v1/
Reference: /users
Result:    https://example.com/users

Why: The reference starts with "/": scheme and host are kept, the whole path of the base is replaced.
  - The base path "/api/v1/" is dropped completely.

Tip: To stay under "/api/v1/", drop the leading slash and end the base with one: https://example.com/api/v1/ + users gives https://example.com/api/v1/users
(exit code 0)
```

## Command 3 (check a join in a script)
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
(exit code 1)
```

## Limits (from the README)
- Result comes from Node's URL class (WHATWG rules). String-concatenating tools or strict RFC 3986 tools can differ.
- Does not explain percent-encoding, internationalised host names or port normalisation.
- Base must be an absolute http, https, ws, wss, ftp or file URL.
- Windows Git Bash rewrites arguments that start with "/"; use MSYS_NO_PATHCONV=1, PowerShell or cmd.

## What it does not do
- It does not fetch the URL or check that it exists.
- It is not on npm.
- Not tested on macOS, Node below 18, Deno or Bun.

## Tests
9 tests with node --test; CI on Ubuntu and Windows, Node 18/22/24.
