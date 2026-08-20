//! Session management — generates and persists a unique session ID per browser.
//! Stored in localStorage so the same user keeps their projects across reloads.

const SESSION_KEY = "valoric.sessionId";

export function getSessionId(): string {
  let id = localStorage.getItem(SESSION_KEY);
  if (!id) {
    id = crypto.randomUUID();
    localStorage.setItem(SESSION_KEY, id);
  }
  return id;
}

export function clearSession(): void {
  localStorage.removeItem(SESSION_KEY);
}
