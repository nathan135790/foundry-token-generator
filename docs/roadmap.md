# Specification status — 0.1.0 development

Implemented or partly implemented:
- Repository, license, module manifest, Node tests, CI/build/ZIP, documentation.
- Core conditional generation, exact metadata parsing, weighted image/name/attribute selection, basic dependencies, locking, fallback, duplicate checks.
- GM world/actor enablement, pending-token patches, copied-token guard, linked-token skip, manual preview/API placement, permanent actor conversion.
- JSON dashboard, image browsing/cache, versioned bundle import/export with conflict policy, public bundle API, ten example profiles and ancestry-specific pools.

Still required before 1.0.0:
- Actual V13/V14 runtime tests, real multiplayer and persistence testing; atomic duplicate-name reservation and historical-name policies.
- Full declarative schema/type registry, reusable inheritance/rule collections, full action set, improved dependency handling and configurable exhaustion policies.
- Advanced graphical profile, rule, name, image and attribute editors; thumbnails, bulk editing, batch/reroll/regenerate UI, manual placement and permanent-conversion UI, diagnostics.
- Missing-image diagnostics and robust media/source handling, roll table support, full configuration migration and export subsets.
- Permission-restricted private GM notes, all requested extended NPC attributes and mechanical equipment.
- Verified D&D 5e adapter and adapter registration; no mechanics changed in current build. Candidate system versions: 5.3.3 for Foundry 13.351+; 6.1.2 for Foundry 14.367+. Verify exact versions in live worlds.
- Full automated acceptance suite, test-world acceptance criteria, release workflow and approved stable release. No manifest or ZIP release assets published.

Do not treat CI success as runtime compatibility or mark 1.0.0 complete.
