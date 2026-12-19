// Integration test for issue #19: simulate a three.js CDN module-load failure
// against the real index.html under jsdom and verify that app.js still boots
// cleanly — every canvas becomes a labelled static placeholder with the right
// light/dark variant, the drag hint is removed, one console.warn is emitted,
// and the rest of the page (menu, toast, finish picker, scroll reveal, nav
// shadow) keeps working with no uncaught errors.
import { describe, it, expect, beforeAll, afterAll, vi } from "vitest";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const indexHtml = readFileSync(path.join(root, "index.html"), "utf8");

const EXPECTED_VARIANTS = [
  ["heroCanvas", "dark"],
  ["petraCanvas", "dark"],
  ["airCanvas", "light"],
  ["proCanvas", "dark"],
  ["ultraCanvas", "dark"],
];

function setupDom() {
  const ioCallbacks = [];
  globalThis.IntersectionObserver = class {
    constructor(cb) {
      this.cb = cb;
      ioCallbacks.push(cb);
    }
    observe() {}
    unobserve() {}
    disconnect() {}
    takeRecords() {
      return [];
    }
  };
  window.matchMedia = () => ({
    matches: false,
    addEventListener() {},
    removeEventListener() {},
    addListener() {},
    removeListener() {},
  });
  // Report WebGL as available so we strictly exercise the CDN-failure path
  // rather than the no-WebGL path.
  HTMLCanvasElement.prototype.getContext = vi.fn(() => ({ stub: true }));

  const doc = new DOMParser().parseFromString(indexHtml, "text/html");
  document.body.innerHTML = doc.body.innerHTML;
  return { ioCallbacks };
}

describe("app.js when three.js CDN import fails (issue #19)", () => {
  let warnSpy;
  let ioCallbacks = [];

  beforeAll(async () => {
    vi.resetModules();
    vi.doMock("three", () => {
      throw new TypeError(
        "Failed to fetch dynamically imported module: https://cdn.jsdelivr.net/npm/three@0.172.0/build/three.module.js"
      );
    });

    ({ ioCallbacks } = setupDom());
    warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});

    const errors = [];
    const onError = (e) => errors.push(e);
    window.addEventListener("error", onError);

    try {
      await import("../app.js");
    } finally {
      window.removeEventListener("error", onError);
    }

    expect(errors, "no uncaught errors while app.js initialised").toEqual([]);
  });

  afterAll(() => {
    warnSpy?.mockRestore();
    vi.doUnmock("three");
  });

  it("logs one console.warn on CDN load failure", () => {
    expect(warnSpy).toHaveBeenCalledTimes(1);
  });

  it("swaps every canvas for a labelled placeholder with the matching variant", () => {
    for (const [canvasId, variant] of EXPECTED_VARIANTS) {
      const canvas = document.getElementById(canvasId);
      expect(canvas, canvasId).not.toBeNull();
      const parent = canvas.parentElement;
      expect(parent, `${canvasId} has a parent`).not.toBeNull();
      expect(parent.classList.contains("webgl-fallback"), canvasId).toBe(true);
      expect(
        parent.classList.contains(`webgl-fallback-${variant}`),
        `${canvasId} uses ${variant} variant`
      ).toBe(true);

      const inner = parent.querySelector(".webgl-fallback-inner");
      expect(inner, `${canvasId} placeholder is in its parent`).not.toBeNull();
      expect(inner.getAttribute("role")).toBe("img");
      expect(inner.getAttribute("aria-label")).toMatch(/3D preview unavailable/);
      expect(inner.querySelector(".webgl-fallback-rock")).not.toBeNull();
      expect(
        inner.querySelector(".webgl-fallback-detail").textContent
      ).toMatch(/could not be loaded/);

      expect(canvas.style.visibility, `${canvasId} canvas hidden`).toBe("hidden");
    }
  });

  it("removes the hero drag hint and leaves window.__hero null", () => {
    expect(document.getElementById("dragHint")).toBeNull();
    expect(window.__hero).toBeNull();
  });

  it("keeps the mobile menu working", () => {
    const toggle = document.getElementById("menuToggle");
    const panel = document.getElementById("mobileMenu");
    toggle.click();
    expect(toggle.getAttribute("aria-expanded")).toBe("true");
    expect(panel.classList.contains("open")).toBe(true);
    toggle.click();
    expect(toggle.getAttribute("aria-expanded")).toBe("false");
    expect(panel.classList.contains("open")).toBe(false);
  });

  it("keeps the buy toast working", () => {
    const toast = document.getElementById("toast");
    const buy = document.querySelector(".btn-primary");
    expect(buy).not.toBeNull();
    buy.click();
    expect(toast.classList.contains("show")).toBe(true);
  });

  it("keeps the finish picker rendered and operable without a 3D scene", () => {
    const picker = document.getElementById("finishPicker");
    const swatches = picker.querySelectorAll(".finish-swatch");
    expect(swatches).toHaveLength(6);
    const red = [...swatches].find((b) => b.dataset.finish === "Product Red");
    red.click();
    expect(red.getAttribute("aria-pressed")).toBe("true");
    red.dispatchEvent(
      new KeyboardEvent("keydown", {
        key: "ArrowLeft",
        bubbles: true,
        cancelable: true,
      })
    );
    const green = [...swatches].find((b) => b.dataset.finish === "Alpine Green");
    expect(document.activeElement).toBe(green);
    expect(green.getAttribute("aria-pressed")).toBe("true");
  });

  it("keeps scroll reveal and nav scroll shadow wired", () => {
    const revealTarget = document.querySelector(".product-copy");
    expect(revealTarget.classList.contains("reveal")).toBe(true);
    expect(ioCallbacks.length).toBeGreaterThan(0);
    ioCallbacks[0]([{ isIntersecting: true, target: revealTarget }]);
    expect(revealTarget.classList.contains("in")).toBe(true);

    const nav = document.getElementById("nav");
    Object.defineProperty(window, "scrollY", { value: 20, configurable: true });
    window.dispatchEvent(new Event("scroll"));
    expect(nav.style.borderBottomColor).toBe("rgba(255, 255, 255, 0.12)");
  });

  it("does not statically import three at the top level of app.js", () => {
    const src = readFileSync(path.join(root, "app.js"), "utf8");
    expect(src).not.toMatch(/^\s*import\s+[\s\S]*?from\s+["']three(?:\/[^"']*)?["']/m);
  });
});

describe("app.js when OrbitControls CDN import fails (issue #19)", () => {
  let warnSpy;

  beforeAll(async () => {
    vi.resetModules();
    vi.doUnmock("three");
    vi.doMock("three/addons/controls/OrbitControls.js", () => {
      throw new TypeError("Failed to fetch OrbitControls.js");
    });

    setupDom();
    warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});

    await import("../app.js");
  });

  afterAll(() => {
    warnSpy?.mockRestore();
    vi.doUnmock("three/addons/controls/OrbitControls.js");
  });

  it("falls back cleanly with one console.warn and swaps all canvases", () => {
    expect(warnSpy).toHaveBeenCalledTimes(1);
    expect(document.getElementById("dragHint")).toBeNull();
    expect(window.__hero).toBeNull();
    for (const [canvasId, variant] of EXPECTED_VARIANTS) {
      const parent = document.getElementById(canvasId).parentElement;
      expect(parent.classList.contains("webgl-fallback"), canvasId).toBe(true);
      expect(parent.classList.contains(`webgl-fallback-${variant}`), canvasId).toBe(true);
    }
  });
});
