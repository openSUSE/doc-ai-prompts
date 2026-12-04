# Playwright Setup for Screenshot Automation

The `update-screenshots` skill uses [Playwright](https://playwright.dev/) to interact with Web UIs and capture screenshots in headless mode.

## Prerequisites

- [Node.js](https://nodejs.org/) (v16 or later)
- [npm](https://www.npmjs.com/)
- Python 3 with [Pillow](https://python-pillow.org/) (for image cropping and processing)

## Installation

> [!IMPORTANT]
> Always run the installation commands inside this skill's directory (`.agents/skills/update-screenshots/`), not in the documentation repository root.

1. Navigate to the `update-screenshots` skill directory:
   ```bash
   cd .agents/skills/update-screenshots
   ```

2. Install the required Node packages (including Playwright):
   ```bash
   npm install
   ```

3. Install the Playwright browser binaries (Chromium is used by default):
   ```bash
   npx playwright install chromium
   ```
   *(Optional)* If running on a minimal Linux environment lacking browser system libraries:
   ```bash
   npx playwright install-deps chromium
   ```

## Verification

To verify that Playwright is properly installed and accessible, run the following command from the skill directory:

```bash
node -e "require('playwright')"
```

If the command executes without error, Playwright is installed and ready for use by `/update-screenshots`.
