## What and why

<!-- Which plugin, snippet or script does this add or change, and why? -->

## Type

- [ ] New plugin or plugin update
- [ ] New snippet or snippet update
- [ ] Scripts, CI or docs

## Checklist

- [ ] I went through the checklist for [plugins](https://github.com/VoltiusApp/marketplace/blob/main/docs/plugins.md#reviewer-checklist) or [snippets](https://github.com/VoltiusApp/marketplace/blob/main/docs/snippets.md#review-checklist)
- [ ] Plugins: `node scripts/stamp-hashes.mjs --check` passes
- [ ] Snippets: `node scripts/build-snippets.mjs --check` passes and `snippets.json` is regenerated
- [ ] Code: `npm run typecheck --workspaces --if-present` and `npm test --workspaces --if-present` pass
