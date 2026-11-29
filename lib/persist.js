// Finish persistence (#12). localStorage is untrusted input and may be
// unavailable (private mode, quota, disabled storage): every access is
// guarded and a bad value is ignored rather than applied.

export const STORAGE_KEY = "petra.finish";

// Returns the stored finish NAME if it is a non-empty string, else null.
// Never throws.
export function loadStoredFinish(storage, key = STORAGE_KEY) {
  if (!storage || typeof storage.getItem !== "function") return null;
  try {
    const value = storage.getItem(key);
    if (typeof value !== "string" || value.trim() === "") return null;
    return value;
  } catch {
    return null;
  }
}

// Stores the finish name. Silently no-ops when storage is missing, throws on
// setItem, or the name is not a string. Never throws.
export function saveStoredFinish(storage, name, key = STORAGE_KEY) {
  if (!storage || typeof storage.setItem !== "function") return;
  if (typeof name !== "string" || name.trim() === "") return;
  try {
    storage.setItem(key, name);
  } catch {
    // Ignore quota / private-mode / disabled storage errors.
  }
}

// Removes the key (used when a stored value fails validation). Never throws.
export function clearStoredFinish(storage, key = STORAGE_KEY) {
  if (!storage || typeof storage.removeItem !== "function") return;
  try {
    storage.removeItem(key);
  } catch {
    // Ignore storage removal errors.
  }
}
