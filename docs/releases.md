# Development releases

The development workflow publishes only 0.x pre-releases after a version bump reaches main and CI commands pass. It can also be run manually from main. It never publishes a stable release or overwrites existing release assets. The version-specific ZIP URL must match the manifest version. The ZIP contains module.json at its root.

Development update channel: https://raw.githubusercontent.com/nathan135790/foundry-token-generator/main/module.json

Install through Foundry Add-on Modules > Install Module using the development manifest URL **after the release workflow has succeeded**. The raw manifest tracks main; during a release build there may be a short interval before its ZIP exists. GitHub's releases/latest endpoint does not select pre-releases; it is reserved for the eventual authorized stable release. To avoid moving channels, use the version-specific release manifest URL.

A failed workflow leaves no successful release; review Actions before installing. Release publication is not verified until the main workflow runs. Do not use development versions in a production world without backup.

## Planned stable channel (not live)

Reserved stable manifest: https://github.com/nathan135790/foundry-token-generator/releases/latest/download/module.json

No stable release exists yet; do not use that URL for installation or dependencies until the first stable release is explicitly authorized and published. Keep development prereleases marked as prereleases. The development manifest on main must continue to point at a development build; prepare the stable release on a separate release branch/tag or migrate the development manifest before changing main to a stable version.

For a future stable candidate, set the package and module versions to the same stable version, set its manifest URL to the reserved stable URL and its download URL to the immutable version-specific module.zip, then run `node scripts/release.mjs --stable-candidate`. This builds and validates local artifacts only; the existing development workflow cannot publish them. Require live V13/V14 acceptance, API compatibility verification and explicit stable publication approval. Publish the candidate's module.json and module.zip as a non-prerelease GitHub release only after those gates; verify the stable manifest and ZIP from a clean Foundry instance. Never overwrite versioned assets.

## Dependency smoke-test assets

Development releases starting at v0.2.1 also publish `dependency-test-module.json` and `dependency-test-module.zip` for the separate consumer fixture. The fixture's manifest is pinned to its own release and its required Token Generator dependency uses the development channel. CI builds and checks both archives. The fixture is excluded from the primary module ZIP. See [dependency testing](dependency-testing.md).
