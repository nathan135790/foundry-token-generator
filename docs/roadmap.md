# Specification status — 0.2.1 development

Implemented or partly implemented: v0.1.0 foundation plus development release workflow, typed attributes, single-parent inheritance, rule sets/value pools, selection modifiers, image rules, dependency-aware export, atomic namespaced registration and adapter registration, opt-in D&D 5e candidate mappings (HP/AC/abilities/skills/CR/currency/languages/public biography/personality/ideals/bonds/flaws/inventory/rank modifiers).

Dependency declaration, consumer smoke-test module, packaging and pre-stable API/release policy are in place; live dependency installation is not yet verified.

Outstanding before 1.0.0:
- Live Foundry V13/V14 and D&D 5e 5.3.3/6.1.2 runtime tests; verify synthetic actor field and item persistence. Test install/update and required-dependency installation with released manifests using docs/dependency-testing.md.
- Complete complex dependency/constraint handling, configuration schema validation coverage and future migration infrastructure; more diagnostics and per-action fallbacks.
- Advanced graphical profile, rule, name, image and attribute editors; thumbnails, bulk editing, batch/reroll/regenerate UI, manual placement and permanent-conversion UI.
- Missing-image diagnostics, robust file sources, name Roll Table integration.
- Private GM notes with enforced permissions, richer NPC biographies, extended attributes and more mechanical equipment configuration.
- Atomic duplicate-name reservation, historical-name tracking, multiplayer synchronization.
- Real third-party runtime integration and API compatibility verification; optional UI for selecting export subsets.
- Full acceptance suite, security/performance review, authorized stable release; 0.x workflow cannot publish 1.0.0.

Do not claim actual runtime compatibility based on mocks. No campaign repositories modified.
