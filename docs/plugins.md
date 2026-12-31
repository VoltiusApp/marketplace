# Plugin entries

This page describes the entries in [`plugins.json`](../plugins.json) and what reviewers check. How to write a plugin is in the [developer guide](https://docs.voltius.app/plugins/developing/).

## Entry schema

| Field | Required | Description |
|---|---|---|
| `id` | yes | Unique slug, the same as `id` in the plugin's `manifest.json` |
| `name` | yes | Display name |
| `author` | yes | Author handle |
| `description` | yes | One-line summary |
| `repo` | yes | [Where the app downloads the plugin](#where-the-app-downloads-from) |
| `version` | yes | Semver, the same as in `manifest.json` |
| `hash` | written by the script | SHA-256 of the served `index.js`, see [Integrity](#integrity). From other sources, a plugin without it installs as **Unverified**. |
| `permissions` | written by the script | The permissions in the served `manifest.json`, see [Permissions](#permissions) |
| `desktopOnly` | written by the script | `true` if `manifest.json` sets it. From version 0.101.0 on, the app refuses to install such plugins on Android and iOS. |
| `cssHash` | only with a stylesheet | SHA-256 of the served `voltius.css`. Add it yourself. Without it, the app doesn't load the stylesheet and the plugin has no styles. |
| `minAppVersion` | no | Oldest app version the plugin runs on. Older versions refuse to install it. |
| `tags` | yes | Array of strings for search and filters |
| `icon` | no | Icon in the list, see [Icons](#icons) |
| `theme` | no | `true` if the plugin only contains themes |
| `preview` | no | Colours shown before a theme is installed, see [Theme previews](#theme-previews) |

## Where the app downloads from

The app fetches `manifest.json` and `index.js` from the address in `repo`:

- `owner/name` means `https://github.com/<owner>/<name>/releases/latest/download`.
- Anything that starts with `http` is used as it is.

With `owner/name`, a new release changes the served bundle, so installs fail until the entry here has the new hash. A link to a fixed release, such as `https://github.com/<owner>/<name>/releases/download/v1.0.0`, keeps working.

If the source of your plugin lives in this repository, put it in its own folder under `plugins/` and point `repo` at that folder on `main`, for example `https://raw.githubusercontent.com/voltiusApp/marketplace/main/plugins/navy-green`. Plugins hosted elsewhere only need the entry.

## Integrity

When someone installs a plugin, the app computes the SHA-256 of the downloaded `index.js` and refuses it if it doesn't match `hash`. So users get the bundle that was reviewed, even if someone replaces the release or takes over the author's account.

```sh
node scripts/stamp-hashes.mjs          # writes the hash and permissions into every entry
node scripts/stamp-hashes.mjs --check  # what CI runs
```

The script reads the same files the app would download. For plugins in this repository it uses your working copy, for others it fetches them. The check fails if a hash is missing or wrong, or if the permissions differ from the manifest. Run the script again whenever you publish a new bundle.

`manifest.json` has no hash. The permissions in the entry make the request visible to reviewers, but they don't guarantee what the app finds later at install time.

## Permissions

A plugin declares the permissions it needs in `manifest.json`. Calling a `PluginAPI` method without its permission throws an error. That is not a sandbox, because plugins run in the app's own process. This is why every submission is reviewed.

There are three levels. The complete list of gated permissions, and which of them are read-only, is in the app's [`gatedPermissions.ts`](https://github.com/VoltiusApp/voltius/blob/main/src/plugins/gatedPermissions.ts). The [API reference](https://docs.voltius.app/plugins/api-reference/#gated-permissions) explains most of them.

- **Public** permissions are all others. They are shown before the install.
- **Gated, read-only** permissions always need the user's consent. They expose inventory and telemetry, such as a container list, and can't change anything.
- **Gated, danger** permissions need consent too and come with a warning. They can destroy something or expose the user's secrets and content. That includes some reads, such as `terminal:read` and `keychain:read`.

Any plugin may ask for any permission, no matter who wrote it. We do require the following:

1. **The description explains every permission.** A theme has no reason to ask for `terminal:read`. If a plugin asks for more than its `description` accounts for, either drop the permission or describe the feature that needs it.
2. **Gated permissions need published, readable source.** A reviewer has to be able to compare the declaration with what the code calls. Publish the source at the entry's `repo` or link to it from there. A plugin with only public permissions may ship just the bundle.
3. **The entry's `permissions` match the served `manifest.json`.** The script takes care of this and CI checks it.
4. **With `host:exec`, every command is readable in the source.** It runs anything, as the user, on the machine of any open session. A reviewer must be able to list the commands and see that untrusted input only reaches them as quoted arguments. If `docker`, `processes`, `metrics` or `sftp` covers your case, use that instead.

These rules are for this catalogue. Users can still install a plugin that isn't listed here from another source.

## Naming

**Don't use someone else's trademark in a plugin's `id`, `name`, `description`, folder, package name or theme id.** Apart from that, the name is up to you.

You can name a plugin after what it works with: "Docker", "Proxmox LXC" and "GitHub Gist Sync" say what the plugin does. You can't name it after a product it looks like, for example a theme named after another terminal, because that suggests an endorsement that doesn't exist.

If a name has to change, change it before the entry is merged:

- The app saves the selected theme by its `id`. If the id changes later, everyone who picked that theme silently loses it.
- A new name changes the bundle, so the hash has to be written again.

## Icons

Without an `icon`, an entry shows a puzzle piece, or a palette for themes.

Use an icon that comes with the app. Icons from other sets fall back to the default:

- `lucide:` has the icons the app uses itself, for example `lucide:database`.
- `simple-icons:`, `custom:`, `devicon:` and `devicon-plain:` have a small selection of brand marks.

Not every icon of these sets is included, so check in the app that yours shows up. If the one you need is missing, open an issue in the [app repository](https://github.com/VoltiusApp/voltius/issues). As with names, use the mark of what your plugin works with. It doesn't mean that the brand endorses the plugin.

## Theme previews

The app shows the colours of a theme before it is installed. For themes in this repository, `stamp-hashes.mjs` takes them from the first theme in the bundle, and CI checks that they are current. Entries for themes hosted elsewhere can bring their own:

```json
"preview": {
  "ui": { "bgTerminal": "#141729", "accent": "#4e97de", "tabActiveText": "#23b568", "statusConnected": "#22c55e" },
  "terminal": { "background": "#141729", "foreground": "#21b568", "green": "#22c55e", "blue": "#3b82f6", "yellow": "#eab308", "cyan": "#06b6d4" }
}
```

Every value has to be a hex colour (`#rgb` to `#rrggbbaa`). Without a valid preview the app shows a neutral swatch.

## Reviewer checklist

Go through this before you open the pull request. Reviewers check the same points.

- [ ] `id` and `version` match the plugin's `manifest.json`. Plugins hosted here live under `plugins/`.
- [ ] Name, description, folder and theme id contain no third-party trademarks (see [Naming](#naming)).
- [ ] The `verify` check is green, so the hash and the permissions match what is served.
- [ ] The `description` accounts for every permission.
- [ ] If there is a gated permission, the source is published and readable.
- [ ] The code uses every permission it declares, and nothing beyond them.
- [ ] If the plugin has a gated read permission and also sends data over the network (`api.http`, `fetch`), the reason is stated.
- [ ] The plugin does what the entry says, and nothing else.
