# Implementation and Search Logic

## 1. Objective and implementation status

The scraper is designed to retrieve one earliest visible available practical driving examination date per accessible test location during the current calendar month. It is intended to use the location-oriented search path, rather than relying on the portal's Nearest Date result.

Earlier development notes describe a December-specific prototype (including versions 1.9 and 1.10), city-based navigation, progress and pause/resume controls, and work on error handling. The complete source and test results were not available when this documentation was prepared. The algorithms and state contracts below therefore describe required behavior, not a claim that every detail is already implemented.

## 2. Inputs and search boundaries

A search requires a supported platform, a valid user-controlled session and a target month. Determine the target month from the local date in `America/Sao_Paulo` at the start of the run. Only dates on or after the run's local date and within that same calendar month qualify. If the month changes while the search is running, stop and require a new run instead of silently mixing months.

Only locations exposed to the authenticated candidate are in scope. A municipality may expose multiple distinct locations; each must be treated independently. No fixed number of municipalities should be assumed, since the visible list can depend on eligibility and platform changes.

## 3. Search algorithm

```text
Require permitted automated access and an active user session.
Determine the current São Paulo calendar month.
Discover the accessible examination locations.
For each discovered location:
    Respect user pause/stop and platform restrictions.
    Read the permitted location-specific availability.
    If access is restricted or the session is invalid:
        Stop and preserve partial results where supported.
    If the portal explicitly reports no qualifying availability:
        Record NOT_AVAILABLE.
    Else if the result cannot be established:
        Record INCONCLUSIVE.
    Else:
        Validate available dates within the target month.
        If a qualifying minimum can be established:
            Record AVAILABLE and its earliest date.
        Else if the complete relevant availability was inspected:
            Record NOT_AVAILABLE.
        Else:
            Record INCONCLUSIVE.
    Update progress.
Sort successful records by date and then by location.
Display the outcome counts and the completeness of the run.
```

This pseudocode specifies the result semantics, not portal selectors or a request implementation. No booking action belongs in the search algorithm.

## 4. Location navigation and date selection

The Detran-SP prototype has been developed around a location-oriented workflow: city selection (Por Cidade), examination location or address selection, and the corresponding availability interface. Exact screen transitions and labels must be verified against the current portal. If the platform explicitly reports no availability, the location may be classified accordingly without waiting for a calendar that will not appear.

For a location with a reliable set of visible available dates, the result is the minimum qualifying date. A date displayed in the calendar is not necessarily selectable or available; only an explicitly available date qualifies. Do not infer availability from calendar cell position, styling alone or an ambiguous response.

If the interface does not establish that the relevant current-month dates have been considered, an empty result must be inconclusive rather than unavailable.

## 5. Result states

| Outcome | Meaning | Date field |
| --- | --- | --- |
| `AVAILABLE` | Earliest qualifying date established from visible information | Required |
| `NOT_AVAILABLE` | Explicit no-availability message or reliable complete current-month inspection with no qualifying date | Empty |
| `INCONCLUSIVE` | Timeout, ambiguous page, failed navigation, incomplete evidence or parse error | Empty |
| `PENDING` | Location has not yet been processed | Empty |

Access denial, CAPTCHA, rate-limit messages and expired sessions are run-level stopping conditions. They must not be interpreted as absence of appointments.

## 6. Progress, pause and resume

The interface should display processed locations, discovered locations, success and failure counts, and the run state. If discovery is incomplete, the denominator must be described as provisional. When the user pauses, no new location should be started. Resume should validate the session and target month and continue only where a reliable checkpoint exists. A result view should be able to display already collected outcomes without waiting for the full run to finish.

Do not describe any checkpoint as durable across browser restarts until its persistence behavior has been tested.

## 7. Error handling and responsible performance

Distinguish explicit no-availability responses from unexpected screens and incomplete data. Use bounded waiting for expected interface changes; report ambiguous outcomes rather than treating them as success. Stop on access restrictions, repeated unexplained failures or invalid sessions and let the user review the portal.

Performance improvements should focus on local parsing, avoiding duplicate processing and avoiding unnecessary interface interactions. Do not circumvent platform limits or accelerate requests beyond permitted behavior. No specific request rate is assumed safe or authorized.

## 8. Illustrative result format

The following synthetic data is for documentation only, not an actual portal result. Assume a search on December 13, 2026.

| Location | Earliest date | Outcome |
| --- | --- | --- |
| Location A, Municipality X | 2026-12-16 | AVAILABLE |
| Location B, Municipality X | 2026-12-19 | AVAILABLE |
| Location C, Municipality Y | — | NOT_AVAILABLE |
| Location D, Municipality Z | — | INCONCLUSIVE |

If implemented, CSV export should contain only the minimum non-sensitive result fields and clearly identify the observation timestamp and outcome. Export is not a prerequisite for the search itself.

## 9. Test plan

Use local synthetic fixtures or a mock portal first. These are proposed test cases; no test execution is claimed in this document.

| Case | Expected behavior |
| --- | --- |
| Unsorted available dates | Select the earliest qualifying date |
| Dates in prior or subsequent months | Exclude them |
| Past dates within the current month | Exclude them |
| Two locations in one municipality | Preserve two distinct records |
| Explicit no-availability message | Record NOT_AVAILABLE without waiting for an absent calendar |
| Calendar fails to load | Record INCONCLUSIVE |
| Ambiguous date or disabled date | Do not report as available |
| Pause and resume | Avoid duplicate processed locations |
| CAPTCHA, denial, rate limit or expired session | Stop; no bypass |
| Month boundary during search | Stop and require a new run |
| Partial run or incomplete location discovery | Clearly report incomplete coverage |
| Results view opened while paused | Show available partial results where supported |

Live testing requires verified authorization, a valid eligible user session and compliance with platform restrictions.

## 10. Maintenance

Keep platform-specific behavior isolated from the shared date and result logic. When portal changes occur, update the relevant adapter and fixtures, reassess permissions, and document validated changes in the [Changelog](../CHANGELOG.md). Do not mark a feature complete before validating it against its acceptance criteria.
