# Development installation

After a successful development release workflow, paste https://raw.githubusercontent.com/nathan135790/foundry-token-generator/main/module.json into Foundry's Add-on Modules > Install Module. Alternatively download the development-module CI artifact and extract module.zip into Data/modules/foundry-token-generator/ with module.json at the root. Restart Foundry and enable in a test world.

In Module Settings open Foundry Token Generator (GM). Import examples/librarian.json or examples/advanced.json, replacing sample image paths with actual images. Create an unlinked generic Librarian or Guard actor, assign the corresponding profile, enable automatic generation globally and in the profile. Place the actor as GM. Verify the source actor is unchanged and reload the scene. Test previews, permanent conversion and optional D&D 5e adapter separately. Mechanical changes are disabled in example configurations.

Use disposable test worlds until runtime verification is complete. See releases.md and compatibility.md.

For installing Token Generator automatically as another module's requirement, see the [README dependency declaration](../README.md#use-as-a-required-dependency) and [clean-install dependency testing](dependency-testing.md).
