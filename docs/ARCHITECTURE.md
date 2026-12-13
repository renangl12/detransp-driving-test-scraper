# Software Architecture

## 1. Purpose and status

This document describes the intended architecture and component contracts of the Detran-SP Driving Test Scraper. It is a design-level reference, not an audited map of the current source tree. Development notes describe a location-oriented browser extension prototype; its exact file names, extension manifest, message schema and persistence implementation must be reconciled with the actual source code.

## 2. System context

The extension runs within a browser used by an eligible candidate. The external scheduling portal provides the authoritative availability information. The user controls the search and any subsequent booking. No independent appointment database or backend is required by this design.

```mermaid
flowchart LR
    U[Candidate] --> UI[Extension interface]
    UI <--> O[Search coordinator]
    O <--> A[Platform adapter]
    A <--> P[Authorized portal interface]
    O --> F[Date filtering and validation]
    F --> R[Result store]
    R --> UI
```

## 3. Component responsibilities

| Component | Responsibility |
| --- | --- |
| Extension interface | Start, pause and resume; show search status, progress and results |
| Search coordinator | Manage the work queue, lifecycle, checkpoints and stopping conditions |
| Platform adapter | Interpret the supported portal's visible interface and navigation states |
| Date processor | Parse dates, enforce the current-month boundary and select the earliest eligible date |
| Result store | Maintain per-location outcomes, timestamps and run completeness |
| Presentation layer | Sort successful dates and distinguish unavailable, inconclusive and pending outcomes |

These are logical components. They may be implemented in fewer files than shown here. A typical browser extension uses a manifest, a user interface, content scripts and, if necessary, a background context.

## 4. Platform adapter contract

A conceptual adapter exposes the following operations (names are illustrative, not existing APIs):

| Operation | Expected behavior |
| --- | --- |
| `discoverLocations()` | Identify locations visible to the authorized candidate |
| `readAvailability(location, month)` | Read permitted location-specific availability and report a typed outcome |
| `getSessionStatus()` | Detect expired sessions, unsupported pages and access restrictions |

The initial adapter targets Detran-SP. Additional adapters must be developed independently for each permitted scheduling portal; they must not reuse unverified assumptions about interface structure or access rights. The shared filtering, state and presentation components should remain platform-independent.

## 5. Data model

A search run has a unique run identifier, start timestamp, target month, platform identifier, total discovered locations, processed count and lifecycle state.

Each location record should contain a stable portal-provided identifier if available, its display name, municipality, outcome, observation timestamp and earliest date if found. A location must not be collapsed into another location solely because both belong to the same municipality. A successful outcome requires a validated date; an explicit unavailable outcome must not have a date. Raw pages, personal identifiers, credentials and session tokens are not part of this model.

The month uses the `America/Sao_Paulo` time zone. Date-only values should be handled as calendar dates, not UTC timestamps, to avoid date shifts.

## 6. Lifecycle and outcomes

```mermaid
stateDiagram-v2
    [*] --> Idle
    Idle --> Running: Start
    Running --> Paused: User pauses
    Paused --> Running: Resume after validation
    Running --> Blocked: Access restriction or session issue
    Running --> Completed: All discovered locations processed
    Running --> Cancelled: User stops
    Paused --> Cancelled: User stops
    Blocked --> Idle: End run and review
```

The overall run state is distinct from per-location outcomes. Completed means processing ended, not necessarily that every result was conclusive. A blocked or cancelled run is partial. Progress counts processed locations against the discovered total; it must not falsely suggest statewide coverage when discovery was incomplete.

## 7. Reliability and extension boundaries

Maintain one active search per session. Check pause and stop signals at safe boundaries, preserve completed outcomes where supported, and avoid duplicate work. Navigation failures and unexpected interfaces should be reported as inconclusive; explicit access restrictions should stop the run. Do not retry indefinitely or use concurrent sessions to increase throughput.

The portal is a separate trust boundary. Treat all page content as untrusted, avoid rendering it as executable markup, and use the narrowest browser permissions possible. See [Security](SECURITY.md).

## 8. Validation and future work

Confirm the actual component boundaries against the source, verify state recovery using simulated pages, test the current-month logic at month transitions, and establish permission before any live integration test. Multi-platform support, durable checkpoints and any export feature should be documented as implemented only after code inspection and testing.
