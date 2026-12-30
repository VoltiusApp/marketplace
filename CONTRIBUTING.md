# Contributing to the Voltius Marketplace

Thanks for helping out! Please follow the [Code of Conduct](CODE_OF_CONDUCT.md). If you found a malicious plugin or snippet, or a security problem, use the address in [SECURITY.md](SECURITY.md) instead of a public issue.

## Submit a snippet

1. Build it in Voltius and use **Share to community** on the snippet or folder. That gives you the entry in the right format.
2. Save it as `snippets/entries/<id>.json`.
3. Run `node scripts/build-snippets.mjs` and commit your entry together with the updated `snippets.json`.
4. Go through the [review checklist](docs/snippets.md#review-checklist) and open a pull request.

[docs/snippets.md](docs/snippets.md) describes the format and what gets a snippet rejected.

## Submit a plugin

1. Publish your plugin as described in the [developer guide](https://docs.voltius.app/plugins/developing/#publishing).
2. Add an entry to [`plugins.json`](plugins.json).
3. Run `node scripts/stamp-hashes.mjs`. It fills in the hash and the permissions.
4. Go through the [reviewer checklist](docs/plugins.md#reviewer-checklist) and open a pull request.

Do the same for every new version of your plugin.

### Entry schema

All fields are described in [docs/plugins.md](docs/plugins.md#entry-schema).

### Reviewer checklist

It is in [docs/plugins.md](docs/plugins.md#reviewer-checklist), together with the rules for permissions and names.

## Change a plugin or script in this repository

[docs/development.md](docs/development.md) explains the layout, how to build and test, and why a changed bundle needs a new hash.
