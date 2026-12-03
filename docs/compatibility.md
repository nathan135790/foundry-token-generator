# Compatibility and verification

Core target Foundry V13/V14, manifest minimum 13; no verified version asserted. Foundry TokenDocument and ActorDelta documentation reviewed. No licensed running Foundry runtime was available. Unit and mocked integration tests do not establish live compatibility.

D&D 5e: exact source-model candidate versions 5.3.3 and 6.1.2; opt-in built-in adapter is source-reviewed and mock-tested, not runtime verified. Other versions and systems skip D&D 5e mechanics. Generic core requires no game system integration. See system-adapters.md.

Automatic generation only for initiating GMs, linked tokens skipped, concurrent and bulk duplicate-name races remain. Missing image paths are not checked during synchronous creation. No private storage, no advanced graphical editors. Inventory status is persisted but interrupted operations require manual inspection. Config schema 1 remains backward-compatible; unknown schema versions rejected. Release publication requires a successful main workflow.

A separately packaged dependency consumer fixture and repeatable V13/V14 checklist are available in [dependency testing](dependency-testing.md). Automated checks validate the fixture contract and packaging, not Foundry's real installation or activation behavior. Record each live run before marking compatibility verified.
