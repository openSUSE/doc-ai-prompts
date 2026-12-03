# Update Screenshots Skill

The `update-screenshots` skill automates capturing up-to-date screenshots from running Web UI applications and synchronizes procedural documentation (AsciiDoc or DocBook XML) to match the live interface using headless Playwright.

---

## Required & Optional Arguments

When invoking the skill (via `/update-screenshots` or in chat), provide the following parameters:

### Required Arguments

| Argument | Description | Example |
| :--- | :--- | :--- |
| **Topic / Document Path** | Relative or absolute path to the documentation file containing procedural steps and image references (`image::<path>[...]` or `<imagedata fileref="<path>">`). | `doc/modules/ROOT/pages/admin-login.adoc` |
| **Web UI URL** | Base or starting URL of the live web application. | `https://192.168.1.100:8443` |

### Conditional & Optional Arguments

| Argument | Requirement | Description | Example |
| :--- | :--- | :--- | :--- |
| **Credentials** (`username`, `password`) | **Conditional** (Required if UI has login) | Authentication credentials for the target application. If omitted, the agent prompts for them once upfront. | `admin` / `password123` |
| **Target Steps / Images** | Optional | Restrict capture to specific step numbers or image filenames. If omitted, all image references in the topic are processed. | `step 2, 4` or `login-screen.png` |
| **Browser Viewport** | Optional | Viewport resolution for capture. Defaults to **1280 × 800 px** to keep UI navigation and controls uncollapsed. | `1280x800` |
| **Browser Engine** | Optional | Browser engine to run: `chromium` (default), `firefox`, or `webkit`. | `chromium` |

---

## How It Works

The skill runs end-to-end autonomously through five key phases:

```
[1. Check Dependencies] 
         ↓
[2. Launch & Authenticate] (Headless Playwright, self-signed TLS bypass)
         ↓
[3. Step Navigation & Highlight] (Locate controls, add SUSE Pine Green frame)
         ↓
[4. Capture & Process] (Take screenshot, crop containers via Pillow, overwrite files)
         ↓
[5. Sync Documentation] (Inspect live DOM labels, update button/menu macros)
```

### 1. Dependency Verification
Before starting, the skill verifies that `playwright` is installed in `.agents/skills/update-screenshots/node_modules/playwright`. If missing, execution halts and points to [INSTALL.md](INSTALL.md).

### 2. Autonomous Launch & Authentication
* Launches a headless browser with a default viewport of **1280 × 800 px** and self-signed certificate bypass (`ignoreHTTPSErrors: true`).
* Performs login automatically using `genericLogin(username, password)` to detect standard login fields, or uses customized form selectors.

### 3. Step Navigation & Target Element Highlighting
* Navigates to the relevant page for each procedural step described in the topic.
* Waits for DOM stabilization and network idle.
* When a step instructs user interaction with a control (menu, button, dropdown, input), the skill frames the target element with a thin 2 px border in **SUSE Pine Green** (`#30BA78`) via `addHighlight(selectors)`.

### 4. Screenshot Capture & Processing
* Captures the screenshot in headless mode.
* If a component dialog, modal, or wizard is targeted, crops to the element container (`cropSelector` or `cropBox`) via Python Pillow.
* Overwrites the exact image file referenced in the document (such as `image::path/to/img.png[...]` in AsciiDoc or `<imagedata fileref="path/to/img.png">` in DocBook XML).
* Clears highlight borders (`clearHighlights()`) immediately after capture.

### 5. Documentation Synchronization
* Inspects the live DOM (`extractUiMetadata()` or locators) to extract actual UI text:
  * Button labels (`btn:[...]` in AsciiDoc / `<guibutton>` in DocBook).
  * Menus and submenus (`menu:[Menu > Submenu]` / `<menuchoice><guimenu>...`).
  * Keyboard shortcuts (`kbd:[...]` / `<keycombo>`).
  * Field labels, dialog titles, and options.
* Updates the topic text to match the real interface while adhering to the SUSE Documentation Style Guide.

---

## Usage Examples

### Example 1: Full Document Run with Credentials
```text
/update-screenshots topic=modules/security/pages/user-roles.adoc url=https://cluster.example.com:8443 user=admin password=SecretPassword
```

### Example 2: Prompting for Credentials
```text
Please update the screenshots for documentation/tasks/configure-network.adoc using the Web UI at https://localhost:9090.
```
*(The agent prompts upfront for credentials if required, then completes the process autonomously.)*

### Example 3: Updating Specific Images Only
```text
/update-screenshots topic=doc/installation.adoc url=https://app.test:8080 target="img/welcome-screen.png"
```

---

## Programmatic Client (`PlaywrightClient`)

The browser automation helper is located in `scripts/capture_screenshots.js`. It can be imported in Node.js scripts:

```javascript
const { PlaywrightClient, sleep } = require('./scripts/capture_screenshots');

(async () => {
    const client = new PlaywrightClient({
        browserType: 'chromium',
        headless: true,
        viewport: { width: 1280, height: 800 }
    });

    await client.launch();
    await client.navigate('https://app.example.com');
    await client.genericLogin('admin', 'password');

    // Highlight target element with SUSE Pine Green border
    await client.addHighlight('button#save-settings');

    // Capture and save screenshot
    await client.captureAndProcessScreenshot('images/settings-save.png', {
        cropSelector: '.settings-modal'
    });

    await client.clearHighlights();
    await client.close();
})();
```

### Key Methods

* `launch()`: Launches browser and creates context.
* `navigate(url, options)`: Navigates with wait states (`domcontentloaded`, `timeout`).
* `genericLogin(username, password)`: Heuristic login for standard authentication forms.
* `addHighlight(selectors, options)`: Injects `#30BA78` green border around target elements.
* `clearHighlights()`: Cleans up DOM highlight elements.
* `captureAndProcessScreenshot(outputPath, options)`: Takes screenshot, crops/resizes via Pillow, saves to file.
* `extractUiMetadata()`: Scrapes page title, headings, buttons, inputs, and labels for doc verification.
* `close()`: Cleans up browser context and closes instance.

---

## Installation & Setup

For prerequisites and step-by-step instructions to set up Node.js, Playwright, browser binaries, and Pillow, see [INSTALL.md](INSTALL.md).
