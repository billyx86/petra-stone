import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const indexHtml = readFileSync(path.join(root, "index.html"), "utf8");
const stylesCss = readFileSync(path.join(root, "styles.css"), "utf8");

describe("skip link and main landmark (#13)", () => {
  it("places the skip link as the first element after <body> with href=#main and text", () => {
    const bodyMatch = indexHtml.match(/<body[^>]*>\s*(<[^>]+>[^<]*<\/a>)/i);
    expect(bodyMatch, "first element inside <body> should be an anchor").not.toBeNull();

    const doc = new DOMParser().parseFromString(indexHtml, "text/html");
    const firstEl = doc.body.firstElementChild;
    expect(firstEl).not.toBeNull();
    expect(firstEl.tagName).toBe("A");
    expect(firstEl.classList.contains("skip-link")).toBe(true);
    expect(firstEl.getAttribute("href")).toBe("#main");
    expect(firstEl.textContent.trim().length).toBeGreaterThan(0);
  });

  it("<main> carries id='main' and tabindex='-1' so the skip target is focusable", () => {
    const mainTag = indexHtml.match(/<main\b[^>]*>/i);
    expect(mainTag).not.toBeNull();
    expect(mainTag[0]).toMatch(/\bid="main"/);
    expect(mainTag[0]).toMatch(/\btabindex="-1"/);

    const doc = new DOMParser().parseFromString(indexHtml, "text/html");
    const main = doc.querySelector("main");
    expect(main.getAttribute("id")).toBe("main");
    expect(main.getAttribute("tabindex")).toBe("-1");
  });

  it("styles.css defines both .skip-link and a .skip-link focus rule", () => {
    expect(stylesCss).toMatch(/\.skip-link\s*\{[^}]+\}/);
    expect(stylesCss).toMatch(/\.skip-link:focus(?:-visible)?[^{]*\{[^}]+\}/);
  });

  it("styles.css does not globally suppress focus outlines", () => {
    const stripped = stylesCss.replace(/\/\*[\s\S]*?\*\//g, "");
    const rulePattern = /([^{}]+)\{([^{}]+)\}/g;
    const offending = [];

    for (const match of stripped.matchAll(rulePattern)) {
      const selectors = match[1].split(",").map((s) => s.trim());
      const body = match[2];
      if (!/outline\s*:\s*(none|0)\b/i.test(body)) continue;

      for (const sel of selectors) {
        if (/^(?:\*|a|main|body\s+\*?)?:focus(?:-visible)?$/i.test(sel)) {
          offending.push(sel);
        }
      }
    }

    expect(offending).toEqual([]);
  });
});

describe("canonical URL and og:url (#14)", () => {
  const EXPECTED_CANONICAL = "https://billyx86.github.io/petra-stone/";

  it("declares exactly one <link rel='canonical'> pointing to the canonical URL", () => {
    const doc = new DOMParser().parseFromString(indexHtml, "text/html");
    const links = doc.querySelectorAll('link[rel="canonical"]');
    expect(links).toHaveLength(1);
    expect(links[0].getAttribute("href")).toBe(EXPECTED_CANONICAL);
  });

  it("declares og:url matching the canonical URL", () => {
    const doc = new DOMParser().parseFromString(indexHtml, "text/html");
    const canonical = doc.querySelector('link[rel="canonical"]')?.getAttribute("href");
    const ogUrl = doc.querySelector('meta[property="og:url"]')?.getAttribute("content");
    expect(ogUrl).toBeTruthy();
    expect(ogUrl).toBe(canonical);
  });

  it("canonical origin matches the origin of og:image", () => {
    const doc = new DOMParser().parseFromString(indexHtml, "text/html");
    const canonical = doc.querySelector('link[rel="canonical"]')?.getAttribute("href");
    const ogImage = doc.querySelector('meta[property="og:image"]')?.getAttribute("content");
    expect(canonical).toBeTruthy();
    expect(ogImage).toBeTruthy();
    expect(new URL(canonical).origin).toBe(new URL(ogImage).origin);
  });
});

describe("decorative product canvases (#16)", () => {
  it("marks every .product-visual wrapper with aria-hidden='true'", () => {
    const doc = new DOMParser().parseFromString(indexHtml, "text/html");
    const wrappers = [...doc.querySelectorAll(".product-visual")];
    expect(wrappers).toHaveLength(3);
    for (const wrapper of wrappers) {
      expect(wrapper.getAttribute("aria-hidden")).toBe("true");
    }
  });

  it("hides every .product-visual canvas from the accessibility tree", () => {
    const doc = new DOMParser().parseFromString(indexHtml, "text/html");
    const canvases = [...doc.querySelectorAll(".product-visual canvas")];
    expect(canvases.map((c) => c.id)).toEqual(["petraCanvas", "airCanvas", "proCanvas"]);
    for (const canvas of canvases) {
      const hiddenAncestor = canvas.closest('[aria-hidden="true"]');
      expect(hiddenAncestor, `${canvas.id} should sit inside an aria-hidden="true" wrapper`).not.toBeNull();
    }
  });
});
