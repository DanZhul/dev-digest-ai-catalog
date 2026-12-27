# Marketplace catalog

The search page for the Dev Digest marketplace of Claude Code plugins: <https://danzhul.github.io/dev-digest-ai-catalog/>.

This repository is public and holds only the page itself. The page downloads the catalog from the private marketplace repository in your browser, with the team token that you paste. The token is sent only to `api.github.com`.

**Never commit real catalog data here.** `fixtures/catalog.json` describes a fictional marketplace, and tests must use only that.

## Develop

You need Node.js 22 or later.

```bash
npm ci
npm run dev                # needs a real token to show anything after the connect form
npm test                   # unit tests
npx playwright install     # once
npm run build && npm run e2e
```

The browser tests answer for GitHub with the fictional catalog, so they need no token.

The fixture is built from the fictional marketplace in the private repository. If the format changes, rebuild it there:

```bash
node tools/catalog/src/cli.mjs --root tools/catalog/test/fixture --repo acme/tools \
  --commit 0123456789abcdef0123456789abcdef01234567 --out ../dev-digest-ai-catalog/fixtures/catalog.json
```

Write everything in English. CI rejects Cyrillic text.

## Release and roll back

Every push to `main` is tested and published. To roll back, publish an earlier commit:

```bash
gh workflow run deploy.yml -R DanZhul/dev-digest-ai-catalog -f ref=<full-commit-sha>
```

Use the full 40-character SHA: `git rev-parse <commit>` prints it.

The next push to `main` replaces the rollback, so also revert the bad commit in `main`.
