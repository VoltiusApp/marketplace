# Security policy

Plugins run as trusted code with no runtime sandbox, and snippets run on the user's own servers. That makes reports about listed entries as important as reports about the code in this repository.

## What to report here

- a listed plugin or snippet that is malicious, deceptive, or does more than its entry says
- a plugin whose declared permissions don't match what its code calls
- a hash, catalogue or build problem that would let a different bundle reach users than the one that was reviewed
- a vulnerability in a plugin whose source lives in this repository

A bug in a plugin that is hosted elsewhere goes to that plugin's own repository first. If the author doesn't respond and the plugin is dangerous, email us and it can be removed from the catalogue.

## Reporting a vulnerability

Please don't open a public issue or pull request for a security problem. Email [contact@voltius.app](mailto:contact@voltius.app) instead.

A useful report includes:

- the plugin or snippet `id` and its version
- what it does wrong, and the code or step that does it
- what an attacker could do with it

If you are not sure whether something counts as a security problem, email anyway.

## After you report

Voltius is maintained in spare time, so there is no fixed response time. You'll get a reply once the report has been looked at. Please keep the details to yourself until the entry is fixed or removed. If you'd like to be named in the fix, say so in your report.

## Other repositories

Problems in the app itself, including how it checks hashes and permissions, go to [VoltiusApp/voltius](https://github.com/VoltiusApp/voltius), through the same address.
