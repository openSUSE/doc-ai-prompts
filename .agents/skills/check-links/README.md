# Check Links Skill

The `check-links` skill extracts, resolves, and validates hyperlinks (URLs) and local file references (inclusions and images) across documentation formats, primarily **AsciiDoc** and **DocBook XML**, as well as **Markdown**.

---

## Key Features

- **Entity & Attribute Pre-Resolution**:
  - Automatically resolves inline attributes (`:attr: value`) and entity declarations (`<!ENTITY ...>`).
  - Follows included attribute files (`include::*.adoc[]`) and external DTD entity files (`SYSTEM "*.ent"`), resolving paths relative to the checked file.
  - Recursively resolves chained/nested variables.
- **Link & File Reference Validation**:
  - **Hyperlinks:** Checks URL syntax (malformed paths, double slashes), validates HTTP status codes/accessibility, and checks if `http://` links support `https://` (while preserving XML namespace identifiers like `xmlns*`).
  - **File References:** Verifies that included files and image assets exist on disk relative to the document.
- **Automatic Remediation**:
  - Automatically applies safe, non-destructive fixes directly to the document (e.g., `http://` $\rightarrow$ `https://` upgrades, cleaning duplicate slashes, updating canonical redirects).
  - Reports remaining issues (404s, missing files, undeclared entities) with actionable recommendations for manual review.

---

## Supported Formats & Syntax

| Format | Hyperlinks | File References |
| :--- | :--- | :--- |
| **AsciiDoc** | `link:URL[Label]`, `URL[Label]`, bare `URL` | `include::path[]`, `image::path[]` |
| **DocBook XML** | `<link xlink:href="URL">`, `<ulink url="URL">` | `<xi:include href="path"/>`, `<imagedata fileref="path"/>` |
| **Markdown** | `[Label](URL)`, `<URL>`, `[id]: URL` | `[Label](path)`, `![Img](path)` |

---

## How to Use

### 1. Slash Command
Invoke the slash command with an open document active in your editor:
```text
/check-links
```

### 2. In Chat
Ask the agent to check a specific file or directory:
```text
Check links in modules/installation/pages/setup.adoc
```

---

## Test Suite

The skill includes built-in test fixtures located in [`tests/`](tests/):
- `test_sample.adoc` & `test_attributes.adoc`
- `test_sample.xml` & `test_entities.ent`
- Sample snippet and asset files in `snippets/` and `assets/`
