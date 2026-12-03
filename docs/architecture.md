# Architecture

Development milestone 0.1.0. Pure ES modules, injectable RNG, no third-party runtime dependencies. No stable release or Foundry runtime verification.

- Configuration is declarative JSON, schema version 1. No imported executable code. IDs can be namespaced with a colon.
- Rules are sorted by descending priority, with configuration order breaking ties. Rule targets are evaluated in dependency order; cycles are rejected. The first successful rule action for each target wins. An action cannot contradict known selected image metadata or locks.
- Image metadata is layered from defaults through folder, filename and explicit values. Exact filename/folder tokens are used. Demographic-first selection draws demographic weights before choosing a compatible image; missing combinations are retried within a bounded attempt count. Missing combinations can bias the resulting distribution.
- The generator is independent of Foundry. The Foundry bridge uses initiating-GM preCreateToken and updateSource, with ActorDelta name/portrait and token flags, to leave the source actor untouched. Linked tokens are skipped. Generation exceptions do not cancel placement. No private notes should be written to token or actor flags.
- Future private storage must have enforceable GM-only permissions, not merely UI hiding. Duplicate scopes require Foundry-side collection and concurrency handling; the core accepts an explicit list of used names.
- D&D 5e mechanical updates are deferred until version-specific models and runtime environments are verified.

References: https://foundryvtt.com/api/v13/ ; https://foundryvtt.com/api/v14/ ; https://github.com/foundryvtt/dnd5e/wiki/Roll-Formulas

Outstanding: full schema and registry, reusable inherited profiles, additional rule actions, advanced image editors and missing-image diagnostics, full graphical editors, private notes, runtime verification of actor conversion, system adapters, import/export conflict handling, full example content, actual runtime tests and release authorization. See compatibility.md.

Bundle imports are staged and validated before storage; rename uses deterministic -import-N suffixes and rewrites supported references. Configuration must be finite plain JSON and cannot contain reserved keys or explicitly private fields. Public data is not suitable for secrets. Advanced private storage and registration of standalone rule/attribute collections are deferred.

## 0.2.0 additions

Keep the schema version at 1 for backward compatibility; normalize missing optional arrays. A profile's single parent is resolved before generation, shared rules merged by ID, and typed definitions check outputs. Generation and export resolve dependency closure to isolate unavailable external modules. System adapter code is separately registered trusted JavaScript; its output is a bounded declarative system patch for the synthetic actor, not arbitrary actor update paths. D&D 5e version-specific mapping is source-reviewed only. Development release workflow publishes immutable 0.x assets on main version changes; stable publication requires separate authorization. See configuration.md, system-adapters.md, public-api.md, releases.md and roadmap.md for current details.
