# Public API 0.1.0 (development)

The module emits foundry-token-generator.ready on Foundry ready. Other modules can use optional chaining and register a complete declarative bundle atomically. Use namespaced IDs. Registration conflicts throw; world configuration overrides registered IDs. External registrations live in memory and should be repeated at startup.

```js
Hooks.on("foundry-token-generator.ready", api => {
  api.registerBundle({schemaVersion: 1, imagePools: [{id:"library:images", entries:[{path:"modules/library/images/human_male_01.webp"}]}], namePools:[{id:"library:names",entries:[{value:"Bob"}]}], profiles:[{id:"library:librarian",occupation:"Librarian",imagePoolIds:["library:images"],fallbackNamePoolIds:["library:names"],automatic:true}]});
});
```

API methods: registerBundle, registerProfile, registerImagePool, registerNamePool (register referenced pools before individual profiles), validateConfiguration, getRegisteredProfiles, getConfiguration, saveConfiguration, assignProfileToActor, generateNPC, placeNPC, makePermanentNPC, discoverImages, refreshImageCache, openDashboard. Rules and distributions are inline in profiles for now. No adapter registration yet.

As GM:

```js
const api = game.modules.get("foundry-token-generator").api;
const actor = game.actors.getName("Librarian");
await api.assignProfileToActor(actor,"example:librarian");
const token=await api.placeNPC(actor,"example:librarian",{x:100,y:100,locked:{gender:"female"}});
const result=await api.makePermanentNPC(token,{reassociate:true});
if(result.warning) console.warn(result.warning);
```

If another module is unavailable, do not require its pools from an automatic profile. Missing references are validation errors. No secrets may be supplied in public configuration or generated attributes.

The pure mergeBundles(existing,incoming,{policy}) method returns a validated configuration and change preview without modifying either input. Use saveConfiguration only after the GM approves the resulting changes.
