# Security, Privacy and Responsible Use

## 1. Scope and authorization

This extension is intended for read-only discovery of examination availability legitimately exposed to the authenticated user. The project is independent of the public authorities whose interfaces it may interact with.

The existence of a browser-accessible page or an open-source extension does not establish permission to automate the service. Confirm applicable terms, rules and authorization before using the extension on any live platform. If automated access is not permitted or cannot be confirmed, use a local mock environment or the manual scheduling interface instead.

## 2. Access boundaries

The extension must not:

- Bypass authentication, CAPTCHA, rate limits or any other technical restriction;
- Access appointments or locations unavailable to the candidate under the platform's rules;
- Read or modify another person's private records;
- Reserve, book, cancel or modify examination appointments;
- Generate excessive traffic or interfere with government infrastructure.

If an access challenge, denial or session expiry is encountered, stop the search. The candidate may independently use the official interface according to its rules.

## 3. Data minimization

The intended result data consists of location identifiers or labels, municipality, the earliest date, outcome and observation timestamp. Avoid collecting CPF numbers, identity documents, personal addresses, passwords, cookies, authentication tokens, complete page snapshots and unrelated personal data.

Do not include sensitive information in source code, fixtures, console logs, screenshots, exports or Git history. Redact or use synthetic examples for public documentation. Any local storage or export should contain only the minimum data necessary for the feature. Retention and deletion behavior must be verified in the actual implementation.

## 4. Browser extension security

Use the narrowest host and extension permissions necessary. Do not request all-site access without a demonstrated need. Treat website content and messages between extension components as untrusted; validate message types, origins and data before processing. Render text safely, avoid dynamic code execution, and review third-party dependencies before release.

These are security requirements and review criteria, not a completed security audit of the current prototype.

## 5. Threat model

| Risk | Intended mitigation |
| --- | --- |
| Session or credential exposure | Avoid reading, exporting or logging credentials and session tokens |
| Excessive portal traffic | Bounded permitted operation; stop on restrictions or repeated failures |
| Incorrect availability | Explicit outcome states, timestamps and manual confirmation |
| Unsafe page content | Validate inputs and render extracted content as text |
| Cross-platform data confusion | Keep platform identifiers and adapter boundaries explicit |
| Personal data in Git history | Review staged files, logs and screenshots before commits |

## 6. Incident response and disclosure

If a credential or token is exposed, stop using the affected build, revoke or rotate the affected credential where applicable, and remove the sensitive material from the repository and its history as needed. Deleting a file in a later commit alone does not erase earlier Git history.

Report project vulnerabilities privately through GitHub's private vulnerability reporting feature if enabled, or through a private channel agreed with the maintainer. Do not post personal data, session material or exploitable details in public issues. Issues affecting the scheduling platform itself should be reported through the authority's appropriate official channel, without unauthorized testing.

## 7. Release checklist

- [ ] Platform-specific authorization and restrictions reviewed.
- [ ] Browser permissions reviewed against actual source code.
- [ ] No credentials, tokens or personal data in tracked files or logs.
- [ ] No automated booking or access-control bypass behavior.
- [ ] Stop conditions and partial-result handling tested locally.
- [ ] Documentation distinguishes planned and verified functionality.
- [ ] Availability limitations and independent-project disclaimer visible.

The MIT License covers the project itself and does not override third-party access restrictions or applicable law.
