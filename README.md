# Foundry Token Generator

MIT-licensed conditional NPC generation for Foundry VTT. Development version 0.2.1; target platforms V13 and V14 are not yet runtime verified. System-agnostic core with an optional experimental D&D 5e adapter.

Development installation (after successful release publication): https://raw.githubusercontent.com/nathan135790/foundry-token-generator/main/module.json

Node 22+: npm run lint, npm test, node scripts/release.mjs. CI creates a ZIP and manifest; main version changes trigger a development-only pre-release workflow.

Documentation: [installation](docs/installation.md), [releases](docs/releases.md), [configuration](docs/configuration.md), [public API](docs/public-api.md), [system adapters](docs/system-adapters.md), [compatibility](docs/compatibility.md), [roadmap](docs/roadmap.md). Example images are placeholders. Do not store secrets in public configuration.

## Use as a required dependency

Merge this into your own module's `module.json` (preserve any existing relationships and dependencies). Foundry should offer to install the required module when it is missing. This is the **development** channel; use only in test worlds.

```json
{
  "relationships": {
    "requires": [
      {
        "id": "foundry-token-generator",
        "type": "module",
        "manifest": "https://raw.githubusercontent.com/nathan135790/foundry-token-generator/main/module.json",
        "compatibility": {
          "minimum": "0.2.0"
        }
      }
    ]
  }
}
```

Raise the minimum module version when your integration needs newer features. Register your data using the `foundry-token-generator.ready` hook; see [public API](docs/public-api.md). If your module works without Token Generator, keep the integration optional and guard API access instead.

For a clean-install smoke test, install the separate [dependency test module](https://github.com/nathan135790/foundry-token-generator/releases/download/v0.2.1/dependency-test-module.json) after the v0.2.1 release is published. See [dependency installation checklist](docs/dependency-testing.md). Live Foundry verification is still outstanding.
