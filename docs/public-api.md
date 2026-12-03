# Public API 1.1.0 / module 0.2.1

At Foundry ready, the module emits foundry-token-generator.ready. Use the readiness hook or optional access via game.modules.get("foundry-token-generator")?.api. External registrations are in memory, atomic, validated and namespaced; register again on startup. World overrides take precedence over external IDs. Missing dependencies affect the requesting profile, not unrelated profile generation. Registration conflicts throw without modifying the registry.

Methods: registerBundle, registerProfile, registerImagePool, registerNamePool, registerValuePool, registerAttributeDefinition, registerRules (one {id,rules} collection), registerSystemAdapter, getRegisteredSystemAdapters, validateConfiguration, mergeBundles, exportSubset, getRegisteredProfiles, getResolvedProfile, getConfiguration, getEffectiveConfiguration, saveConfiguration, generateNPC, assignProfileToActor, placeNPC, makePermanentNPC, previewSystemIntegration, discoverImages, refreshImageCache, openDashboard. API version 1.1.0 is exposed as apiVersion; version is the module version.

```js
Hooks.on("foundry-token-generator.ready", api => {
  api.registerBundle({
    schemaVersion: 1,
    imagePools: [{id:"library:images",entries:[{path:"modules/library/images/librarian.webp"}]}],
    namePools: [{id:"library:names",entries:[{value:"Rowan"}]}],
    attributeDefinitions: [{id:"library:rank",key:"rank",type:"enum",values:["junior","senior"]}],
    ruleSets: [{id:"library:rules",rules:[{actions:[{type:"assign",target:"rank",value:"junior"}]}]}],
    profiles: [{id:"library:librarian",occupation:"Librarian",imagePoolIds:["library:images"],fallbackNamePoolIds:["library:names"],attributeDefinitionIds:["library:rank"],ruleSetIds:["library:rules"],automatic:true}]
  });
});
```

The optional integration does not require changing existing maps or using a mandatory dependency. As GM: await api.assignProfileToActor(actor,"library:librarian"); await api.placeNPC(actor,"library:librarian",{x:100,y:100,locked:{gender:"female"}}); use api.makePermanentNPC(token,{reassociate:true}) for conversion. Get a portable bundle: api.exportSubset(api.getEffectiveConfiguration(),{profiles:["library:librarian"]}); it includes parent profiles and all referenced definitions, rules and pools.

System adapter registration is trusted JavaScript supplied by installed modules only, never imported JSON. Adapter contract: {id (namespaced),systemId,supports(version),prepare({options,attributes,source,actorType,preparedAC,version,rng})}. prepare is synchronous and returns {patch:{"relative.system.path":value},itemUuids:[]}; it receives cloned data and must not mutate live documents. Paths are restricted to safe keys and may not overlap or start with system. The bridge writes only synthetic actor system fields; UUID inventory copying currently uses the generic item whitelist. A profile opts in to an adapter by ID. Adapter registration does not automatically enable it.

```js
api.registerSystemAdapter({
  id:"example:custom",
  systemId:"example-system",
  supports: version => version === "1.0.0",
  prepare: ({attributes}) => ({
    patch: {"resources.hp.value": attributes.hp},
    itemUuids: []
  })
});
```

Do not register private information or execute arbitrary imported code. GM permissions are enforced for world mutations and generation. This development API is not yet certified against live Foundry.

## Compatibility policy (development)

- The module version and `apiVersion` are independent. The current public API is 1.1.0; the module is 0.2.1. Depend on the module version in Foundry manifests and inspect `apiVersion` for API feature compatibility.
- The documented methods, readiness hook, registration format, and schema version are the supported integration surface. Undocumented internals are not supported. Before module 1.0.0, breaking changes remain possible; document them in the changelog and update the API version when the contract changes.
- From module 1.0.0 onward, the intended API policy is semantic versioning: breaking changes require a major API bump, additive compatible changes a minor bump, and compatible fixes a patch bump. Announce deprecations before removing supported methods where practical. Do not certify this policy as a frozen or runtime-verified contract until acceptance tests pass.
- Modules must register at startup; registrations are not persisted by the API. Use namespaced IDs and avoid duplicate registrations. For optional integration check availability; for mandatory integration use the README manifest declaration.

See [dependency testing](dependency-testing.md) for a standalone consumer fixture that exercises the readiness hook and public methods without editing world documents.
