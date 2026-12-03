# Development releases

The development workflow publishes only 0.x pre-releases after a version bump reaches main and CI commands pass. It can also be run manually from main. It never publishes a stable release or overwrites existing release assets. The version-specific ZIP URL must match the manifest version. The ZIP contains module.json at its root.

Development update channel: https://raw.githubusercontent.com/nathan135790/foundry-token-generator/main/module.json

Install through Foundry Add-on Modules > Install Module using the development manifest URL **after the release workflow has succeeded**. The raw manifest tracks main; during a release build there may be a short interval before its ZIP exists. GitHub's releases/latest endpoint does not select pre-releases; it is reserved for the eventual authorized stable release. To avoid moving channels, use the version-specific release manifest URL.

A failed workflow leaves no successful release; review Actions before installing. Release publication is not verified until the main workflow runs. Do not use development versions in a production world without backup.
