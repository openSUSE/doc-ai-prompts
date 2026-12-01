---
name: update-screenshots
description: Automate capturing screenshots and updating procedural documentation from any running Web UI application using Playwright in headless mode.
---

# Instructions

When invoked (via `/update-screenshots` or a direct prompt to capture screenshots or update UI documentation):

## 1. Execution Mode
* **Autonomous Execution:** Do **not** pause or prompt for confirmation on intermediate steps during this session. Complete the entire workflow end-to-end autonomously.

## 2. Credentials & Target Endpoint
* If the target application URL, username or password are not provided in the user's prompt or environment variables, prompt the user **once** upfront for:
  * Application Web UI URL (e.g., Rancher, NeuVector, Harvester, Longhorn, Grafana or a custom cluster application URL)
  * Username and Password (if authentication is required)
* After receiving credentials, proceed through all steps without further confirmation.

## 3. Browser Automation with Playwright
* Use **Playwright** (`playwright` in Node.js) as the primary automation and screenshot engine.
* The helper module at `.agents/skills/update-screenshots/scripts/capture_screenshots.js` provides the `PlaywrightClient` class:
  ```javascript
  const { PlaywrightClient } = require('./.agents/skills/update-screenshots/scripts/capture_screenshots.js');

  const client = new PlaywrightClient({
      browserType: 'chromium', // 'chromium' (default) or 'firefox'
      headless: true,
      viewport: { width: 1702, height: 1109 },
      ignoreHTTPSErrors: true // automatically accept self-signed cluster TLS certificates
  });

  const page = await client.launch();
  ```
* **Authentication:**
  * Use `await client.genericLogin(username, password)` to detect username and password inputs automatically and submit credentials.
  * Or use explicit Playwright locator operations:
    ```javascript
    await page.locator('input[type="password"]').fill(password);
    await page.locator('input:not([type="password"])').first().fill(username);
    await page.locator('button[type="submit"]').click();
    await page.waitForURL('**/dashboard/**', { timeout: 15000 });
    ```
* **Navigation & Stabilization:**
  * Navigate using `await client.navigate(url, { waitUntil: 'domcontentloaded', waitForTimeout: 2000 })`.
  * Wait for dynamic elements, spinners, or modals to settle before capturing.

## 4. Screenshot Capture, Highlighting, Cropping & Resolution Matching
* For each image referenced in the target topic (AsciiDoc or DocBook XML):
  * **Identify Referenced Images:**
    * In **AsciiDoc (`.adoc`)**: parse `image::<path>[...]` or `image:<path>[...]`.
    * In **DocBook XML (`.xml`)**: parse `<imagedata fileref="<path>"` within `<mediaobject>`, `<figure>`, or `<informalfigure>`.
  1. **Inspect Existing Image:** Read the dimensions (`width` × `height`) of the reference image in `en/images/<filename>.png` (or path resolved from `fileref` / macro) using Python Pillow or ImageMagick.
  2. **Analyze Framing/Crop:** Check whether the reference image shows the full viewport, a specific modal dialog, a drawer, a wizard card, or an action menu.
  3. **Element Highlighting:**
     * Where the reference screenshot contains a green focus rectangle around specific UI elements, use:
       ```javascript
       await client.addHighlight(selector);
       ```
     * Highlighting uses SUSE documentation style: `#30BA78` border (4px solid, 3px border-radius, `zIndex: 9999999`).
     * Call `await client.clearHighlights()` after capture to reset.
  4. **Capture & Process:**
     * Use `await client.captureAndProcessScreenshot(outputPath, options)`:
       ```javascript
       await client.captureAndProcessScreenshot('en/images/target-file.png', {
           referenceImagePath: 'en/images/target-file.png', // matches target dimensions
           cropSelector: '.custom-wizard',                 // optional element crop
           cropBox: { x: 100, y: 150, width: 490, height: 596 } // optional explicit bounding box
       });
       ```
     * Automatically crops to target bounding box and rescales to the reference resolution using Python Pillow high-quality resampling (`Image.Resampling.LANCZOS`).
  5. **Overwrite:** Overwrite the target image file with the processed image.

## 5. Procedure and Documentation Updates
* Inspect the live DOM at each step using Playwright:
  * Extract exact button labels, navigation titles, tab names, and field labels via `await client.extractUiMetadata()` or `page.locator(...).innerText()`.
* Update the target topic file and any included snippets:
  * **AsciiDoc Formatting (`.adoc`):**
    * Use `btn:[...]` for buttons.
    * Use `menu:[Top Menu > Submenu > Item]` for menu selections.
    * Use bold or backticks for UI labels as prescribed by style guide.
    * Use `kbd:[Key]` for keyboard shortcuts.
  * **DocBook XML Formatting (`.xml`):**
    * Use `<guibutton>Button Text</guibutton>` for clickable buttons.
    * Use `<menuchoice><guimenu>Top Menu</guimenu><guisubmenu>Submenu</guisubmenu><guimenuitem>Item</guimenuitem></menuchoice>` for navigation paths.
    * Use `<guilabel>Label Text</guilabel>` for input field names, checkboxes, radio options, and tab labels.
    * Use `<keycombo><keycap>Ctrl</keycap><keycap>C</keycap></keycombo>` for keyboard shortcuts.
    * Ensure procedural steps reside in `<procedure xml:id="pro-...">` with `<step><para>...</para></step>` elements.
    * Ensure figures use valid DocBook 5 markup with `xml:id="fig-..."`, `<title>`, and `<mediaobject>`.
  * **General Editorial Standards:**
    * Align procedural steps with actual UI workflows and control types (e.g., update buttons to drop-downs or multi-select menus where applicable).
    * Maintain SUSE Documentation Style Guide compliance.
