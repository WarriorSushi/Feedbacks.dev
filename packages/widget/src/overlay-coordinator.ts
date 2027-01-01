type OverlayKind = 'feedback' | 'updates'
interface Reg { o: object; k: OverlayKind; c: () => void }
interface S { a: Reg | null; u: Map<string, object>; l: Set<() => void> }
const K = Symbol.for('feedbacks.overlay-coordinator.v1')
const s = (): S => {
  const r = globalThis as Record<PropertyKey, unknown>
  return (r[K] as S) || (r[K] = { a: null, u: new Map(), l: new Set() })
}
export const hasActiveOverlay = () => s().a !== null
export function acquireOverlay(o: object, k: OverlayKind, c: () => void): void {
  const st = s(), p = st.a
  if (p && p.o !== o) { st.a = null; p.c() }
  st.a = { o, k, c }
}
export function releaseOverlay(o: object): void {
  const st = s()
  if (st.a?.o !== o) return
  st.a = null
  queueMicrotask(() => st.l.forEach((f) => f()))
}
export const onOverlayAvailable = (f: () => void) => { const l = s().l; l.add(f); return () => { l.delete(f) } }
export function claimUpdatesOwner(k: string, o: object): boolean {
  const u = s().u, c = u.get(k)
  if (c && c !== o) return false
  u.set(k, o)
  return true
}
export function releaseUpdatesOwner(k: string, o: object): void {
  const u = s().u
  if (u.get(k) === o) u.delete(k)
}
export function trapTab(e: KeyboardEvent, root: HTMLElement, sel = ':is(button,a[href],textarea,input,select,[tabindex]):not([disabled],[tabindex="-1"])'): void {
  if (e.key !== 'Tab') return
  const f = root.querySelectorAll<HTMLElement>(sel)
  if (!f.length) return
  const first = f[0], last = f[f.length - 1]
  if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus() }
  else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus() }
}
