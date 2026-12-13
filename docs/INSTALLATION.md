# Installation and Usage

## 1. Requirements

- A Chromium-based browser, such as Google Chrome, supporting the extension's actual manifest version;
- Git, if cloning the project from GitHub;
- The extension source code containing `manifest.json` and all files referenced by that manifest;
- A valid eligible user session for any authorized live use.

This documentation bundle does not contain the extension source. Exact dependency and build requirements must be confirmed from the source tree. Do not assume npm is required unless the repository provides a package manifest or build instructions.

## 2. Obtain the repository

Open a terminal and navigate to your preferred project directory. Clone using the URL copied from the repository's GitHub **Code** menu:

```bash
git clone <repository-url>
cd detransp-driving-test-scraper
```

Replace `<repository-url>` with the real URL. If the local repository already exists, do not clone it again; open its existing directory instead.

Verify its remote:

```bash
git remote -v
```

## 3. Prepare the extension directory

Add or obtain the actual extension source files separately. Locate the manifest:

```bash
find . -name manifest.json -not -path '*/node_modules/*'
```

The directory you load in the browser must contain the extension's `manifest.json` and the files referenced by it. The manifest may be in the repository root, in `src/`, or in a build output directory; use the actual source layout rather than assuming a path.

If build steps are required, follow the source project's verified build instructions before loading the extension.

## 4. Load the unpacked extension

1. Open Google Chrome and navigate to `chrome://extensions/`.
2. Enable **Developer mode**.
3. Select **Load unpacked**.
4. Choose the directory containing the actual extension manifest.
5. Review the requested permissions and any browser-reported errors.

After updating source files, reload the extension on the extensions page and refresh any affected test page as appropriate.

## 5. Usage

Test using local fixtures or a mock environment before considering live use. Only proceed on a live scheduling platform when automated access is permitted. Use your own authorized session and remain within the platform's rules.

The intended workflow is to open the supported scheduling interface, start the extension search, inspect progress, and review the earliest dates and incomplete outcomes. Pause or stop when required. Exact button labels and supported controls depend on the actual version installed.

All bookings are made manually through the official scheduling service after verifying availability. The extension does not guarantee that an observed date remains available.

## 6. Troubleshooting

| Symptom | Action |
| --- | --- |
| Browser cannot load the extension | Verify the manifest directory and referenced files; inspect the browser error |
| Search cannot start | Verify the supported page, permitted use and eligible session |
| Search reports an inconclusive result | Treat availability as unknown; review the official interface manually |
| CAPTCHA, access denial or rate limit | Stop the search and respect the restriction |
| Session expires | End the run and follow the portal's ordinary authentication flow manually |
| Results appear stale | Verify dates directly on the scheduling platform |

## 7. Uninstall

Open `chrome://extensions/`, find the extension and select **Remove**. Review and delete any separately exported result files if no longer needed. The exact persistence behavior should be checked in the source code.
