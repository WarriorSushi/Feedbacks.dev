export interface ProductUpdateSeenState { seen: Record<string, string>; dismissed: Record<string, string> }
export function createProductUpdateStorage(k: string) {
  const key = `feedbacks:product-updates:v1:${k.replace(/[^a-z0-9]/gi, '').slice(-12)}`
  let m: ProductUpdateSeenState = { seen: {}, dismissed: {} }
  const read = () => { try { const p = JSON.parse(localStorage.getItem(key) || 'null'); if (p?.seen && p?.dismissed) m = p } catch {} return m }
  const write = () => { const t = (x: Record<string, string>) => Object.fromEntries(Object.entries(x).sort((a, b) => b[1].localeCompare(a[1])).slice(0, 100)); m = { seen: t(m.seen), dismissed: t(m.dismissed) }; try { localStorage.setItem(key, JSON.stringify(m)) } catch {} }
  return { read, markSeen(id: string) { read().seen[id] = new Date().toISOString(); write() }, markDismissed(id: string) { const now = new Date().toISOString(); read().dismissed[id] = now; m.seen[id] = now; write() } }
}
