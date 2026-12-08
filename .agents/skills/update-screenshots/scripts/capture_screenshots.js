/**
 * Playwright-based headless browser automation and screenshot capture client.
 * Provides high-level browser management, authentication, element highlighting,
 * container cropping, and automatic resolution matching against existing reference screenshots.
 */

const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const { chromium, firefox, webkit } = require('playwright');

function sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}

class PlaywrightClient {
    /**
     * @param {Object} options
     * @param {'chromium'|'firefox'|'webkit'} [options.browserType='chromium']
     * @param {boolean} [options.headless=true]
     * @param {Object} [options.viewport={ width: 1280, height: 800 }]
     * @param {boolean} [options.ignoreHTTPSErrors=true]
     */
    constructor(options = {}) {
        this.browserType = options.browserType || 'chromium';
        this.headless = options.headless !== undefined ? options.headless : true;
        this.viewport = options.viewport || { width: 1280, height: 800 };
        this.ignoreHTTPSErrors = options.ignoreHTTPSErrors !== undefined ? options.ignoreHTTPSErrors : true;
        this.browser = null;
        this.context = null;
        this.page = null;
    }

    /**
     * Launches the browser and initializes a new page context.
     */
    async launch() {
        const launcher = this.browserType === 'firefox' ? firefox :
                         this.browserType === 'webkit' ? webkit : chromium;

        this.browser = await launcher.launch({
            headless: this.headless
        });

        this.context = await this.browser.newContext({
            viewport: this.viewport,
            ignoreHTTPSErrors: this.ignoreHTTPSErrors
        });

        this.page = await this.context.newPage();
        return this.page;
    }

    /**
     * Navigates to a URL and waits for the page to stabilize.
     */
    async navigate(url, options = {}) {
        if (!this.page) throw new Error('Browser not launched. Call launch() first.');
        const waitUntil = options.waitUntil || 'domcontentloaded';
        const timeout = options.timeout || 30000;
        await this.page.goto(url, { waitUntil, timeout });
        if (options.waitForTimeout) {
            await this.page.waitForTimeout(options.waitForTimeout);
        }
    }

    /**
     * Updates viewport dimensions dynamically.
     */
    async setViewport(width, height) {
        if (!this.page) throw new Error('Browser not launched.');
        this.viewport = { width, height };
        await this.page.setViewportSize({ width, height });
    }

    /**
     * Heuristically attempts authentication on common login forms.
     */
    async genericLogin(username, password) {
        if (!this.page) throw new Error('Browser not launched.');

        return await this.page.evaluate(async ({ user, pass }) => {
            const passInputs = Array.from(document.querySelectorAll("input[type='password']"));
            const userInputs = Array.from(document.querySelectorAll("input")).filter(i => {
                const type = (i.type || "").toLowerCase();
                const name = (i.name || i.id || i.placeholder || "").toLowerCase();
                return (type === "text" || type === "email" || name.includes("user") || name.includes("login") || name.includes("email")) &&
                       type !== "password" && type !== "hidden";
            });

            if (passInputs.length > 0) {
                if (userInputs.length > 0) {
                    userInputs[0].value = user;
                    userInputs[0].dispatchEvent(new Event("input", { bubbles: true }));
                    userInputs[0].dispatchEvent(new Event("change", { bubbles: true }));
                }

                passInputs[0].value = pass;
                passInputs[0].dispatchEvent(new Event("input", { bubbles: true }));
                passInputs[0].dispatchEvent(new Event("change", { bubbles: true }));

                const submitBtn = document.querySelector("button[type='submit'], input[type='submit']") ||
                    Array.from(document.querySelectorAll("button")).find(b => {
                        const txt = b.innerText.trim().toLowerCase();
                        return txt.includes("log in") || txt.includes("login") || txt.includes("sign in") || txt.includes("submit");
                    });

                if (submitBtn) {
                    submitBtn.click();
                    return "Submitted login credentials";
                }
            }
            return "No login form detected";
        }, { user: username, pass: password });
    }

    /**
     * Injects a thin green highlight border (#30BA78) around target elements adhering to SUSE style guide.
     * Supports single or multiple elements, custom border width (default 2px for thin framing),
     * and optional padding.
     * @param {string|string[]} selector - CSS or XPath selector(s) to highlight
     * @param {Object} [options]
     * @param {string} [options.color='#30BA78'] - SUSE Pine Green
     * @param {number} [options.borderWidth=2] - Border thickness in pixels (thin frame)
     * @param {number} [options.padding=2] - Padding around the element in pixels
     * @param {number} [options.borderRadius=2] - Border radius in pixels
     */
    async addHighlight(selector, options = {}) {
        if (!this.page) throw new Error('Browser not launched.');
        const {
            color = '#30BA78',
            borderWidth = 2,
            padding = 2,
            borderRadius = 2
        } = options;

        const selectors = Array.isArray(selector) ? selector : [selector];

        // Resolve Playwright locators to bounding boxes
        const boxes = [];
        for (const sel of selectors) {
            if (typeof sel === 'object' && sel !== null && typeof sel.x === 'number') {
                boxes.push(sel);
                continue;
            }
            try {
                let locator;
                if (typeof sel === 'string') {
                    if (sel.startsWith('xpath:')) {
                        locator = this.page.locator(`xpath=${sel.replace(/^xpath:/, '')}`).first();
                    } else {
                        locator = this.page.locator(sel).first();
                    }
                }
                if (locator && (await locator.count()) > 0) {
                    const r = await locator.boundingBox();
                    if (r) boxes.push(r);
                }
            } catch (err) {
                // fallback to DOM evaluation
            }
        }

        return await this.page.evaluate(({ rects, col, bw, pad, rad }) => {
            const results = [];
            for (const r of rects) {
                const box = document.createElement('div');
                box.className = 'custom-agent-highlight';
                box.style.position = 'fixed';
                box.style.left = (r.x - pad - bw) + 'px';
                box.style.top = (r.y - pad - bw) + 'px';
                box.style.width = (r.width + (pad + bw) * 2) + 'px';
                box.style.height = (r.height + (pad + bw) * 2) + 'px';
                box.style.border = `${bw}px solid ${col}`;
                box.style.borderRadius = `${rad}px`;
                box.style.pointerEvents = 'none';
                box.style.zIndex = '9999999';
                box.style.boxSizing = 'border-box';
                document.body.appendChild(box);
                results.push({ x: r.x, y: r.y, width: r.width, height: r.height });
            }
            return results.length === 1 ? results[0] : results;
        }, { rects: boxes, col: color, bw: borderWidth, pad: padding, rad: borderRadius });
    }

    /**
     * Removes all active highlight borders from the DOM.
     */
    async clearHighlights() {
        if (!this.page) return;
        await this.page.evaluate(() => {
            document.querySelectorAll('.custom-agent-highlight').forEach(el => el.remove());
        });
    }

    /**
     * Returns the bounding box of a selector or primary content container.
     */
    async getBoundingBox(selector) {
        if (!this.page) throw new Error('Browser not launched.');
        const locator = this.page.locator(selector).first();
        if (await locator.count() > 0) {
            const box = await locator.boundingBox();
            if (box) {
                return {
                    x: Math.round(box.x),
                    y: Math.round(box.y),
                    width: Math.round(box.width),
                    height: Math.round(box.height)
                };
            }
        }
        return null;
    }

    /**
     * Captures a screenshot, optionally crops to a selector/box, and saves the image.
     * Ensures all relevant WebUI controls are visible. By default does not force matching
     * historical reference dimensions, but allows optional explicit resizing or bounding box.
     */
    async captureAndProcessScreenshot(outputPath, options = {}) {
        if (!this.page) throw new Error('Browser not launched.');
        const {
            referenceImagePath = '',
            cropSelector = '',
            cropBox = null,
            matchReferenceDimensions = false,
            maxWidth = null,
            maxHeight = null
        } = options;

        let computedCropBox = cropBox;
        if (!computedCropBox && cropSelector) {
            computedCropBox = await this.getBoundingBox(cropSelector);
        }

        const tempRawPath = outputPath + '.raw.png';
        await this.page.screenshot({ path: tempRawPath });

        const pythonScript = `
import sys, json
from PIL import Image

raw_path = sys.argv[1]
output_path = sys.argv[2]
ref_path = sys.argv[3] if len(sys.argv) > 3 and sys.argv[3] else None
crop_json = sys.argv[4] if len(sys.argv) > 4 and sys.argv[4] else None
match_ref = sys.argv[5].lower() == 'true' if len(sys.argv) > 5 else False
max_w = int(sys.argv[6]) if len(sys.argv) > 6 and sys.argv[6] and sys.argv[6] != 'null' else None
max_h = int(sys.argv[7]) if len(sys.argv) > 7 and sys.argv[7] and sys.argv[7] != 'null' else None

im = Image.open(raw_path)

if crop_json and crop_json != "null":
    box = json.loads(crop_json)
    x1 = max(0, int(box["x"]))
    y1 = max(0, int(box["y"]))
    x2 = min(im.width, x1 + int(box["width"]))
    y2 = min(im.height, y1 + int(box["height"]))
    if x2 > x1 and y2 > y1:
        im = im.crop((x1, y1, x2, y2))

if match_ref and ref_path:
    try:
        ref_im = Image.open(ref_path)
        im = im.resize(ref_im.size, Image.Resampling.LANCZOS)
    except Exception as e:
        print("Note: Could not match reference size:", e, file=sys.stderr)
elif max_w or max_h:
    # Downscale proportionally if exceeding max dimensions while preserving controls
    curr_w, curr_h = im.size
    ratio = min((max_w / curr_w) if max_w else 1.0, (max_h / curr_h) if max_h else 1.0)
    if ratio < 1.0:
        new_size = (int(curr_w * ratio), int(curr_h * ratio))
        im = im.resize(new_size, Image.Resampling.LANCZOS)

im.save(output_path)
print(f"Saved {output_path} (size: {im.size})")
`;
        const proc = spawnSync('python3', [
            '-c', pythonScript,
            tempRawPath,
            outputPath,
            referenceImagePath || '',
            computedCropBox ? JSON.stringify(computedCropBox) : '',
            matchReferenceDimensions ? 'true' : 'false',
            maxWidth ? String(maxWidth) : '',
            maxHeight ? String(maxHeight) : ''
        ], { encoding: 'utf-8' });

        if (fs.existsSync(tempRawPath)) {
            fs.unlinkSync(tempRawPath);
        }

        if (proc.status !== 0) {
            throw new Error(`Image processing failed: ${proc.stderr}`);
        }

        return outputPath;
    }

    /**
     * Extracts UI metadata (headings, buttons, labels, inputs) for documentation verification.
     */
    async extractUiMetadata() {
        if (!this.page) throw new Error('Browser not launched.');
        return await this.page.evaluate(() => ({
            url: window.location.href,
            title: document.title,
            headings: Array.from(document.querySelectorAll("h1, h2, h3")).map(h => h.innerText.trim()).filter(Boolean),
            buttons: Array.from(document.querySelectorAll("button, a.btn, div.btn")).map(b => b.innerText.trim()).filter(Boolean),
            labels: Array.from(document.querySelectorAll("label")).map(l => l.innerText.trim()).filter(Boolean),
            inputs: Array.from(document.querySelectorAll("input, select, textarea")).map(i => ({
                id: i.id,
                name: i.name,
                placeholder: i.placeholder,
                value: i.value,
                type: i.type
            }))
        }));
    }

    /**
     * Closes page, context, and browser instance.
     */
    async close() {
        if (this.context) {
            await this.context.close().catch(() => {});
        }
        if (this.browser) {
            await this.browser.close().catch(() => {});
        }
        this.page = null;
        this.context = null;
        this.browser = null;
    }
}

module.exports = {
    PlaywrightClient,
    sleep
};
