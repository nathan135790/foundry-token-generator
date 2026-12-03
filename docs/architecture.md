# Architecture

Development milestone 0.1.0. Pure ES modules, injectable RNG, no third-party runtime dependencies. No stable release or Foundry runtime verification.

- Configuration is declarative JSON, schema version 1. No imported executable code. IDs can be namespaced with a colon.
- Rules are sorted by descending priority, with configuration order breaking ties. Rule targets are evaluated in dependency order; cycles are rejected. The first successful rule action for each target wins. An action cannot contradict known selected image metadata or locks.
- Image metadata is layered from defaults through folder, filename and explicit values. Exact filename/folder tokens are used. Demographic-first selection draws demographic weights before choosing a compatible image; missing combinations are retried within a bounded attempt count. Missing combinations can bias the resulting distribution.
- The generator is independent of Foundry. The Foundry bridge must persist generation on token creation, leave the source actor untouched, skip linked tokens unless explicitly supported, and never block ordinary placement. No private notes should be written to token or actor flags.
- Future private storage must have enforceable GM-only permissions, not merely UI hiding. Duplicate scopes require Foundry-side collection and concurrency handling; the core accepts an explicit list of used names.
- D&D 5e mechanical updates are deferred until version-specific models and runtime environments are verified.

References: https://foundryvtt.com/api/v13/ ; https://foundryvtt.com/api/v14/ ; https://github.com/foundryvtt/dnd5e/wiki/Roll-Formulas

Outstanding: full schema and registry, reusable inherited profiles, additional rule actions, image browsing/caching, all graphical editors, private notes, actor conversion, system adapters, import/export conflict handling, full example content, actual runtime tests and release authorization.
