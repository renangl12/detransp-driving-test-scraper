<p align="center">
    <img src="assets/images/detranlogo.png"
         alt="Detran-SP Logo"
         width="250">
</p>

<h1 align="center">
    Detran-SP Driving Test Scraper
</h1>

<p align="center">
    Independent browser extension for practical
    driving test appointment discovery.
</p>

# Detran-SP Driving Test Scraper

A browser extension designed to improve practical driving test appointment discovery across the state of São Paulo, Brazil, through client-side web scraping and browser automation.

## 1. Background — What is DETRAN?

DETRAN (*Departamento Estadual de Trânsito*) refers to Brazil's state-level traffic authorities. Their responsibilities include driver licensing, vehicle registration and driving examinations. These authorities perform functions broadly comparable to those of a Department of Motor Vehicles (DMV) in the United States.

Detran-SP is the authority responsible for these services in the state of São Paulo. In Brazil, a driver's license is officially known as the *Carteira Nacional de Habilitação* (CNH). Obtaining one generally requires candidates to pass a practical driving examination. Eligible candidates must arrange the examination through an appropriate scheduling service.

Official website: <https://detran.sp.gov.br/>

## 2. Problem Statement

The Detran-SP practical driving test scheduling portal presents different search paths, including:

- **Test Location (Local de Prova):** select an examination location and inspect its available dates. The location-oriented workflow also exposes a city selection path (Por Cidade).
- **Nearest Date (Data Mais Próxima):** consult the nearest date returned by the portal.

During manual use, earlier dates were sometimes found by searching individual locations than by using the Nearest Date option. The technical cause has not been established. Differences in eligibility, filters, availability changes or search logic may be relevant; the observation alone does not establish a defect in the underlying scheduling system.

For example, if Nearest Date shows December 22 but a location-specific search shows December 16, relying exclusively on the first result could conceal an earlier opportunity. These dates are illustrative, not actual availability data.

## 3. Why This Project Is Necessary

Candidates who are willing to travel to different municipalities may otherwise need to inspect each accessible test location manually. Repetitive navigation makes it difficult to compare opportunities across the state and may cause candidates to overlook earlier dates.

The extension aims to reduce this manual effort, make the comparison more transparent and help candidates identify earlier opportunities without modifying the scheduling service or obtaining preferential access.

## 4. Proposed Solution

The extension systematically investigates the location-specific scheduling interface instead of relying solely on Nearest Date. It collects the earliest visible available examination date for each accessible test location within the current calendar month and consolidates successful results in chronological order.

It operates as a client-side information discovery layer in the user's existing browser session. It does not make reservations or alter appointments.

## 5. Geographic and Temporal Scope

- **Geographic:** all test locations in the state of São Paulo exposed and accessible to the authenticated candidate, not just the capital or metropolitan area.
- **Temporal:** the current calendar month only, using São Paulo local time; subsequent months are outside scope.
- **Granularity:** one earliest available date per distinct test location, including separate locations within the same municipality.
- **Platforms:** Detran-SP is the initial target. Additional practical driving examination scheduling platforms serving São Paulo are planned, subject to permission, compatibility and validation.

## 6. Core Features and Project Status

| Capability | Status |
| --- | --- |
| Location-oriented navigation and date discovery | Development prototype; live reliability not established |
| Current-month filtering and earliest-date selection | Project requirement; existing December-specific prototype requires validation for general month handling |
| Progress, pause/resume and result presentation | Prototype functionality reported; end-to-end validation pending |
| No-availability and inconclusive-result distinction | Required behavior; validation pending |
| Additional scheduling platform support | Planned |

The project is under active development. Full statewide coverage, result completeness and compatibility with other portals are not yet established.

## 7. How It Works

1. The user opens an authorized scheduling session.
2. The extension discovers eligible municipalities and examination locations through the location-based interface.
3. It inspects the visible scheduling information and filters dates to the current month.
4. It selects the earliest available date for each location and records explicit no-availability or inconclusive outcomes separately.
5. It consolidates the results and displays them in chronological order, with progress and completeness information.

The user must verify any desired appointment on the scheduling platform before booking.

## 8. Technologies and Documentation

The project applies JavaScript, HTML, CSS, browser extension development, DOM manipulation, asynchronous programming, state management and information retrieval.

| Document | Description |
| --- | --- |
| [Architecture](docs/ARCHITECTURE.md) | Components, responsibilities, and data flow |
| [Implementation](docs/IMPLEMENTATION.md) | Search algorithm, state management, validation and testing |
| [Security](docs/SECURITY.md) | Privacy, responsible use and access boundaries |
| [Installation](docs/INSTALLATION.md) | Local installation and operation |
| [Changelog](CHANGELOG.md) | Development history and planned changes |

## 9. Security, Privacy and Limitations

The extension is intended only for permitted information discovery within the authenticated user's existing access rights. It must not bypass authentication, CAPTCHAs, eligibility rules, rate limits or other protections. Automated access permission must be verified for each platform before live use.

Availability can change during and after a search. A failed or incomplete search is not evidence that no appointment exists. The scheduling platform remains the authoritative source for appointment confirmation.

## 10. License and Disclaimer

This is an independent software engineering project. It is not affiliated with, endorsed by or maintained by Detran-SP, the Government of São Paulo, or any other public authority.

Distributed under the [MIT License](LICENSE). This license applies to the project's own code and documentation; it does not grant permission to automate third-party services.
