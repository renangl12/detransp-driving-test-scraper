# Changelog

This file tracks documented development milestones. Historical entries are based on prior development notes, not independently verified release tags or a source-code audit. Version numbers should be reconciled with the actual repository history before publishing a release.

The project may adopt [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and [Semantic Versioning](https://semver.org/) for future formal releases. Existing prototype labels are retained below without assuming that they follow Semantic Versioning.

## [Unreleased]

### Added

- English-language README explaining DETRAN, the Brazilian licensing context and the observed scheduling inconsistency.
- Separate architecture, implementation, security and installation documentation.
- Explicit distinction between available, unavailable, inconclusive and pending outcomes.
- Repository ignore rules and an MIT license draft.

### Planned / pending validation

- Generalize the December-specific search to the current calendar month throughout the year.
- Verify per-location results, complete discovery, progress, pause/resume and result display using controlled fixtures.
- Validate explicit no-availability handling and safe stopping behavior.
- Add permitted scheduling platform integrations beyond Detran-SP.
- Review source code, browser permissions and release readiness.

## [Prototype 1.10] — 2026-12-13

Reported development changes, pending independent verification:

- City-oriented navigation through locations and availability information for December 2026.
- Handling of explicit no-availability responses without requiring an absent calendar.
- Intended stopping behavior for access challenges, blocked pages and authentication issues.
- Continued work on progress, pause/resume and result collection.

## [Prototype 1.9] — 2026-12-13

Reported development changes, pending independent verification:

- Search progress percentage and visual feedback.
- Paused-state indicator and resume controls.
- Results presentation in the extension interface.

No successful full statewide live search or stable production release is claimed by these entries.
