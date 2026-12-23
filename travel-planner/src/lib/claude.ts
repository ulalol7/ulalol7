/** Claude 아티팩트 런타임(window.claude) 연동. 일반 브라우저에서는 모두 null로 동작한다. */

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Any = any;

export function claudeUse(name: string): Promise<Any | null> {
  const c = (window as Any).claude;
  if (!c || typeof c.use !== 'function') return Promise.resolve(null);
  return Promise.resolve(c.use(name)).catch(() => null);
}

/** 다른 페이지 안(아티팩트 프레임 등)에서 열렸는지. 이때는 인쇄 등 일부 브라우저 기능이 막힌다. */
export function inFrame(): boolean {
  try {
    return window.self !== window.top;
  } catch {
    return true;
  }
}
