export function newId(): string {
  // crypto.randomUUID는 https/localhost에서만 제공되므로 대체 경로를 둔다.
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}
