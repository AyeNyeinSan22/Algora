const drafts = new Map<string, string>();
const storageKey = 'algora-playground-drafts-v1';
let loaded = false;

function loadDrafts(): void {
  if (loaded) return;
  loaded = true;
  try {
    const stored = localStorage.getItem(storageKey);
    if (!stored) return;
    const parsed: unknown = JSON.parse(stored);
    if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) return;
    const values = parsed as Record<string, unknown>;
    for (const slug of Object.keys(values)) {
      const code = values[slug];
      if (typeof code === 'string') drafts.set(slug, code);
    }
  } catch {
    return;
  }
}

function persistDrafts(): void {
  try {
    localStorage.setItem(storageKey, JSON.stringify(Object.fromEntries(drafts)));
  } catch {
    return;
  }
}

export function getPlaygroundDraft(topicSlug: string, starter: string): string {
  loadDrafts();
  return drafts.has(topicSlug) ? drafts.get(topicSlug) ?? '' : starter;
}

export function setPlaygroundDraft(topicSlug: string, code: string): void {
  loadDrafts();
  drafts.set(topicSlug, code);
  persistDrafts();
}

export function clearPlaygroundDraft(topicSlug: string): void {
  loadDrafts();
  drafts.delete(topicSlug);
  persistDrafts();
}

/** Sign-out: forget every draft so the next student on this browser starts clean. */
export function clearAllPlaygroundDrafts(): void {
  loadDrafts();
  drafts.clear();
  persistDrafts();
}
