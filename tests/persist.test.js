import { describe, it, expect, vi } from "vitest";
import {
  STORAGE_KEY,
  loadStoredFinish,
  saveStoredFinish,
  clearStoredFinish,
} from "../lib/persist.js";

function makeFakeStorage(initial = {}) {
  const data = new Map(Object.entries(initial));
  return {
    getItem: vi.fn((k) => (data.has(k) ? data.get(k) : null)),
    setItem: vi.fn((k, v) => {
      data.set(k, v);
    }),
    removeItem: vi.fn((k) => {
      data.delete(k);
    }),
  };
}

describe("finish persistence helpers (#12)", () => {
  describe("loadStoredFinish", () => {
    it("returns the stored finish name for a well-formed store", () => {
      const storage = makeFakeStorage({ [STORAGE_KEY]: "Product Red" });
      expect(loadStoredFinish(storage)).toBe("Product Red");
      expect(storage.getItem).toHaveBeenCalledWith(STORAGE_KEY);
    });

    it("supports a custom storage key", () => {
      const storage = makeFakeStorage({ custom: "Midnight" });
      expect(loadStoredFinish(storage, "custom")).toBe("Midnight");
      expect(storage.getItem).toHaveBeenCalledWith("custom");
    });

    it("returns null when storage is null or undefined", () => {
      expect(loadStoredFinish(null)).toBeNull();
      expect(loadStoredFinish(undefined)).toBeNull();
    });

    it("returns null without throwing when getItem throws", () => {
      const storage = {
        getItem: vi.fn(() => {
          throw new Error("SecurityError");
        }),
        setItem: vi.fn(),
        removeItem: vi.fn(),
      };
      expect(loadStoredFinish(storage)).toBeNull();
    });

    it("returns null when the stored value is empty or whitespace", () => {
      expect(loadStoredFinish(makeFakeStorage({ [STORAGE_KEY]: "" }))).toBeNull();
      expect(loadStoredFinish(makeFakeStorage({ [STORAGE_KEY]: "   \t\n" }))).toBeNull();
    });

    it("returns null when the stored value is not a string", () => {
      for (const bad of [null, undefined, 42, true, {}]) {
        const storage = {
          getItem: vi.fn(() => bad),
          setItem: vi.fn(),
          removeItem: vi.fn(),
        };
        expect(loadStoredFinish(storage)).toBeNull();
      }
    });
  });

  describe("saveStoredFinish", () => {
    it("writes the finish name to STORAGE_KEY", () => {
      const storage = makeFakeStorage();
      saveStoredFinish(storage, "Alpine Green");
      expect(storage.setItem).toHaveBeenCalledTimes(1);
      expect(storage.setItem).toHaveBeenCalledWith(STORAGE_KEY, "Alpine Green");
    });

    it("no-ops silently when storage is null or undefined", () => {
      expect(() => saveStoredFinish(null, "Midnight")).not.toThrow();
      expect(() => saveStoredFinish(undefined, "Midnight")).not.toThrow();
    });

    it("no-ops silently when setItem throws", () => {
      const storage = {
        getItem: vi.fn(),
        setItem: vi.fn(() => {
          throw new Error("QuotaExceededError");
        }),
        removeItem: vi.fn(),
      };
      expect(() => saveStoredFinish(storage, "Midnight")).not.toThrow();
      expect(storage.setItem).toHaveBeenCalledWith(STORAGE_KEY, "Midnight");
    });

    it("ignores non-string or blank finish names", () => {
      const storage = makeFakeStorage();
      for (const bad of [null, undefined, 123, {}, [], "", "   "]) {
        saveStoredFinish(storage, bad);
      }
      expect(storage.setItem).not.toHaveBeenCalled();
    });
  });

  describe("clearStoredFinish", () => {
    it("removes the key from storage", () => {
      const storage = makeFakeStorage({ [STORAGE_KEY]: "Obsidian" });
      clearStoredFinish(storage);
      expect(storage.removeItem).toHaveBeenCalledTimes(1);
      expect(storage.removeItem).toHaveBeenCalledWith(STORAGE_KEY);
    });

    it("no-ops silently when storage is null or removeItem throws", () => {
      expect(() => clearStoredFinish(null)).not.toThrow();
      expect(() => clearStoredFinish(undefined)).not.toThrow();

      const storage = {
        getItem: vi.fn(),
        setItem: vi.fn(),
        removeItem: vi.fn(() => {
          throw new Error("SecurityError");
        }),
      };
      expect(() => clearStoredFinish(storage)).not.toThrow();
    });
  });
});
