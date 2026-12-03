---
name: update-screenshots
description: Automate capturing screenshots and updating procedural documentation from any running Web UI application using Playwright in headless mode.
---

# Instructions

When invoked (via `/update-screenshots` or a direct prompt to capture screenshots or update UI documentation):

## 1. Prerequisites Check
* Check if `playwright` is installed before proceeding (e.g., verify that `playwright` is resolvable via Node.js or present in `.agents/skills/update-screenshots/node_modules/playwright`).
* **If `playwright` is NOT installed:**
  * Stop execution.
  * Direct the user to the installation instructions in the skill's [INSTALL.md](INSTALL.md) located at `.agents/skills/update-screenshots/INSTALL.md`.
  * Do not proceed with browser automation until dependencies are installed.

## 2. Workflow & Authentication
* **Autonomous Execution:** Complete the entire workflow end-to-end autonomously without pausing for intermediate confirmation.
* **Credentials:** If the target Web UI URL, username or password are not provided, prompt the user **once** upfront.

## 3. Browser Automation Engine
* Use **Playwright** via `scripts/capture_screenshots.js`.
* The `PlaywrightClient` helper handles:
  * Browser launch in headless mode with **1280 × 800 px** standard viewport and self-signed TLS bypass.
  * `genericLogin(username, password)` or standard Playwright locators.
  * `navigate(url, options)` with stabilization wait.
  * `addHighlight(selectors)` and `clearHighlights()`.
  * `captureAndProcessScreenshot(outputPath, options)`.
  * `extractUiMetadata()` for reading live DOM labels.

## 4. Screenshot Capture & Framing Guidelines
* **Viewport & Sizing:** Default to **1280 × 800 px** to keep responsive navigation and controls uncollapsed. Do not force historical image sizes.
* **Control Completeness:** Ensure all relevant UI controls (menus, buttons, selectors, tabs, labels) needed for the step are fully visible.
* **Framing & Cropping:** Crop to component containers (`cropSelector` or `cropBox`) for dialogs, wizards or menus; use full page view when context/sidebars are relevant.
* **Control Highlighting:** When a procedural step instructs the user to interact with a control (or combination of menus, buttons, dropdowns, tabs), frame each target control with a thin green border before capture:
  * Use `await client.addHighlight(selectors)` (SUSE Pine Green `#30BA78`, thin 2 px frame).
  * Call `await client.clearHighlights()` immediately after capture to reset.
* **Overwrite:** Save processed images directly over the target image files referenced in the topic (`image::<path>[...]` in AsciiDoc or `<imagedata fileref="<path>">` in DocBook XML).

## 5. Documentation Synchronization
* Inspect the live DOM at each step using `await client.extractUiMetadata()` or `page.locator(...).innerText()`.
* Update the topic text to match actual UI labels and control types:
  * **AsciiDoc:** Use `btn:[Button]`, `menu:[Menu > Submenu]`, `kbd:[Key]`, and bold UI labels per style guide.
  * **DocBook XML:** Use `<guibutton>`, `<menuchoice><guimenu>...<guimenuitem>`, `<guilabel>`, `<keycombo>`.
* Maintain SUSE Documentation Style Guide compliance and validate the document before completing.
