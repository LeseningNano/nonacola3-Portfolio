import { createWorkFormState, type WorkFormState } from "@/lib/admin-works";
import { hasUploadingImage } from "@/lib/editor-validation";

const key = "nonacola3:admin:work-draft:v1";

export function parseWorkDraft(raw: string | null): WorkFormState | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return null;
    const template = createWorkFormState();
    const fields = Object.keys(template) as (keyof WorkFormState)[];
    if (fields.some((field) => typeof parsed[field] !== typeof template[field])) return null;
    if (hasUploadingImage(parsed.description)) return null;
    return Object.fromEntries(fields.map((field) => [field, parsed[field]])) as WorkFormState;
  } catch {
    return null;
  }
}

export function loadWorkDraft() {
  try {
    return parseWorkDraft(window.sessionStorage.getItem(key));
  } catch {
    return null;
  }
}

// Only the explicit save action writes an unpublished work. No background
// storage of user input and no network calls until publication.
export function storeWorkDraft(form: WorkFormState | null): boolean {
  try {
    if (form) window.sessionStorage.setItem(key, JSON.stringify(form));
    else window.sessionStorage.removeItem(key);
    return true;
  } catch {
    return false;
  }
}
