# Development installation (not stable)

From a successful CI run on develop/core-0.1.0 download the development-module artifact, extract its module.zip, and unpack the inner archive into Data/modules/foundry-token-generator/ so module.json is directly in that folder. Restart Foundry and enable the module in a test world. No release manifest URL exists yet.

1. In Module Settings open Foundry Token Generator. If the experimental settings menu does not work, as GM execute game.modules.get("foundry-token-generator").api.openDashboard() in the console.
2. Copy examples/librarian.json into the JSON editor after replacing sample image paths with your own Foundry image paths. Example images are not bundled.
3. Create a generic Librarian actor with an unlinked prototype token. Assign the profile in the dashboard.
4. Enable Automatic NPC generation in Module Settings. Place the actor as GM.
5. Check the token name, image, synthetic actor name and portrait. Reload and verify persistence, then confirm the source actor was not modified.
6. Use the preview dialog for locked attribute filters. Use the API for manual placement and conversion.

This is an experimental build; use a disposable test world and back up real worlds. V13/V14 runtime testing is outstanding.
