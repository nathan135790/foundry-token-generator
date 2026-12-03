# Required dependency installation acceptance test

Use disposable Foundry V13 and V14 installations/user-data directories with a compatible game system and a GM test world. Back up existing data; do not remove Token Generator from a production world. No live results have been recorded yet.

## Install the consumer only

1. Confirm [release v0.2.1](https://github.com/nathan135790/foundry-token-generator/releases/tag/v0.2.1) has all four assets and the development manifest points to an available ZIP. For later releases choose that release's dependency-test-module.json URL.
2. Start with neither Token Generator nor Token Generator Dependency Test installed. In Foundry Setup > Add-on Modules > Install Module paste this manifest:
   `https://github.com/nathan135790/foundry-token-generator/releases/download/v0.2.1/dependency-test-module.json`
3. Install the consumer and accept Foundry's dependency installation prompt. Confirm both module IDs (foundry-token-generator and foundry-token-generator-dependency-test) appear in the installed list without manually installing Token Generator. Record the installed versions and any warnings.
4. Launch the disposable world as GM. Enable the consumer in Manage Modules and accept any dependency activation prompt. Confirm both modules are active and reload the world.
5. Open the browser developer console. Find `foundry-token-generator-dependency-test PASS` with module/API versions and `generation: "passed"`. Confirm there is no fixture FAIL or startup error. The fixture registers an in-memory namespaced profile and generates one deterministic NPC result; it does not create actors/tokens, save settings or modify maps.
6. If possible, join as a player and verify PASS with generation skipped. Reload and confirm the hook works again without duplicate registration errors.
7. Return to Setup. Repeat with Token Generator already installed; confirm Foundry reuses a compatible installation. Separately test declining the missing dependency prompt on a fresh instance and record the observed behavior; the dependent module should not operate without its requirement. Test an older-than-required dependency when a compatible old release is available; record Foundry's actual behavior rather than assuming it upgrades automatically.

## Record results

| Scenario | Foundry V13 | Foundry V14 |
| --- | --- | --- |
| Fresh install, accept dependency | Not run | Not run |
| Activation and GM API smoke test | Not run | Not run |
| Reload/player smoke test | Not run | Not run |
| Already installed dependency | Not run | Not run |
| Decline installation | Not run | Not run |
| Older-than-required dependency | Not run | Not run |

Record exact Foundry build, system and version, installed module versions, console output and any failure. A CI pass does not count as live acceptance. Remove the consumer from the disposable world when finished. Do not enable it in production.

For testing from a CI artifact, extract dependency-test-module.zip to Data/modules/foundry-token-generator-dependency-test/ with module.json at its root. This tests activation and the API only, not automatic installation by manifest.
