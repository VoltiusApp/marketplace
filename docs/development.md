# Development

For work on the plugins hosted here, their shared code and the catalogue scripts. You need [Node.js](https://nodejs.org) 24.

## Repository layout

| Path | Contents |
|---|---|
| `plugins.json`, `snippets.json` | The catalogues the app downloads. Their paths must not change. |
| `plugins/<name>/` | Source and built bundle of each plugin hosted here |
| `plugins/cloudflare-sync/worker/` | The Cloudflare Worker for Cloudflare Sync, with its own `package-lock.json` |
| `shared/vault-sync/` | Code used by both sync plugins and bundled into each of them |
| `snippets/entries/` | One file per snippet entry, `snippets.json` is built from them |
| `scripts/` | Scripts for the catalogues |

## Build and test

```sh
npm ci
npm run typecheck --workspaces --if-present
npm test --workspaces --if-present
```

For a single plugin, add `-w plugins/s3-sync`, for example. The Worker isn't part of the workspaces:

```sh
cd plugins/cloudflare-sync/worker
npm ci
npm run typecheck
npm test
```

To try a plugin in the app, follow [Local development](https://docs.voltius.app/plugins/developing/#local-development) in the developer guide.

## Change a plugin

The app downloads `index.js` from `main`, so the built bundle is committed next to the source. After a change:

1. Raise `version` in `package.json`, `manifest.json` and `plugins.json`.
2. Run `npm run build` in the plugin's folder.
3. Run `npm run check` there if the plugin has it. It makes sure the bundle only imports modules the app provides.
4. Run `node scripts/stamp-hashes.mjs` in the root folder.
5. Commit the source, the bundle and `plugins.json` together.

A change in `shared/vault-sync/` affects both sync plugins, so do this for both.

Updating `esbuild` or a `@tauri-apps` package can change the bundles too. Only do that together with a new plugin version.

The app reads the catalogue from `main`, so it offers the update to users soon after the merge. They decide when to install it.

## Scripts

| Script | What it does |
|---|---|
| `stamp-hashes.mjs` | Writes hashes, permissions and theme previews into `plugins.json`. `--check` only compares. |
| `build-snippets.mjs` | Validates the snippet entries and builds `snippets.json`. `--check` only compares. |
| `check-externals.mjs` | Checks that a bundle only imports modules the app provides. Plugins call it through `npm run check`. |
