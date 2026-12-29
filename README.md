# Voltius Marketplace

[![Typecheck](https://github.com/VoltiusApp/marketplace/actions/workflows/typecheck.yml/badge.svg?branch=main)](https://github.com/VoltiusApp/marketplace/actions/workflows/typecheck.yml)
[![Plugin hashes](https://github.com/VoltiusApp/marketplace/actions/workflows/verify-hashes.yml/badge.svg?branch=main)](https://github.com/VoltiusApp/marketplace/actions/workflows/verify-hashes.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue)](LICENSE)
[![Documentation](https://img.shields.io/badge/docs-docs.voltius.app-06b6d4)](https://docs.voltius.app/plugins/)

The plugins, themes and community snippets you can install in [Voltius](https://github.com/VoltiusApp/voltius).

You don't need an account or anything from this repository to use them. In the app, open **Settings → Plugins → Browse** for plugins and themes. Community snippets are on the **Snippets** page, in the **Community** tab.

> **Only install what you trust.** Plugins run with the app's full privileges and without a sandbox, like browser or editor extensions. Every entry here was reviewed, and the app shows a plugin's permissions before you install it, but the decision is yours.

## Quick start for authors

Add your entry to [`plugins.json`](plugins.json), or a file in `snippets/entries/`, then run the script for it and open a pull request:

```sh
node scripts/stamp-hashes.mjs     # plugins: fills in hash and permissions
node scripts/build-snippets.mjs   # snippets: rebuilds snippets.json
```

## Documentation

| For | Page | What it covers |
|---|---|---|
| Users | [Plugins in Voltius](https://docs.voltius.app/plugins/) | Installing, updating and adding other sources |
| Plugin authors | [Developer guide](https://docs.voltius.app/plugins/developing/) | Writing, testing and publishing a plugin |
| | [Plugin entries](docs/plugins.md) | Fields in `plugins.json`, permissions, naming and review |
| Snippet authors | [Snippet entries](docs/snippets.md) | Format, platforms, variables and review |
| Contributors | [Development](docs/development.md) | Repository layout, building and testing the plugins hosted here |

## Help and contributing

Report a broken plugin or snippet in the [issue tracker](https://github.com/VoltiusApp/marketplace/issues). If one looks malicious, email the address in [SECURITY.md](SECURITY.md) instead. [CONTRIBUTING.md](CONTRIBUTING.md) explains how to submit something.

## License

[MIT](LICENSE). Plugins hosted elsewhere have their own licenses.
