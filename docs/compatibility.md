# Compatibility and verification

Core target: Foundry 13 and 14. Manifest minimum 13; no verified or maximum version asserted. API references: Foundry TokenDocument, ActorDelta, DialogV2, ApplicationV2, ClientSettings and FilePicker documentation for v13/v14.

Node unit and mock integration tests are distinct from actual Foundry runtime tests. No licensed running Foundry instance was available in this development session. No D&D 5e version is verified or supported for mechanical modifications yet. Generic generation does not change mechanical statistics.

Limitations: automatic generation only for initiating GMs; linked tokens are skipped; simultaneous requests by different GMs and bulk placement can race duplicate-name checks. Configuration is public data only; never include secrets. Missing image paths are not checked during synchronous token creation. Image discovery cache is in memory and manually refreshable. Permanent conversion preserves the synthetic actor's serialized data but has not been tested in Foundry.
