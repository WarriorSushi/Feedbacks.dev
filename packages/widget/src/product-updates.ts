import type { ProductUpdateContent, ProductUpdatePublicSettings, ProductUpdatesPublicResponse, WidgetConfig } from '@feedbacks/shared'
import { createProductUpdateStorage } from './product-update-storage'
import { acquireOverlay, claimUpdatesOwner, hasActiveOverlay, onOverlayAvailable, releaseOverlay, releaseUpdatesOwner, trapTab } from './overlay-coordinator'
import { accentFor, isLightColor, parseHexRGB } from './color'

type MetricType = 'impression' | 'dismissal' | 'cta_click'
const doc = document
const matchPrefix = (p: string, x: string) => x === '/' || p === x || p.startsWith(`${x}/`)
const pathOk = (raw: string, s: Pick<ProductUpdatePublicSettings, 'includePaths' | 'excludePaths'>) => {
  const p = raw.startsWith('/') ? raw : `/${raw}`, inc = s.includePaths || [], exc = s.excludePaths || []
  return !exc.some((x) => matchPrefix(p, x)) && (!inc.length || inc.some((x) => matchPrefix(p, x)))
}

export class ProductUpdatesController {
  private _fb_res: ProductUpdatesPublicResponse | null = null
  private _fb_dlg: HTMLElement | null = null
  private _fb_cur: ProductUpdateContent | null = null
  private _fb_shown = false
  private _fb_focus: HTMLElement | null = null
  private _fb_ovf = ''
  private _fb_at: ReturnType<typeof setTimeout> | null = null
  private _fb_st: ReturnType<typeof setTimeout> | null = null
  private readonly _fb_ab = new AbortController()
  private _fb_dab: AbortController | null = null
  private readonly _fb_store
  private readonly _fb_own
  private _fb_unsub: (() => void) | null = null
  private _fb_en = false

  constructor(
    private readonly _fb_cfg: WidgetConfig,
    private readonly _fb_isOpen: () => boolean,
    initialResponse?: ProductUpdatesPublicResponse,
  ) {
    this._fb_en = Boolean(_fb_cfg.enableUpdates || initialResponse)
    this._fb_store = createProductUpdateStorage(_fb_cfg.projectKey)
    this._fb_own = claimUpdatesOwner(_fb_cfg.projectKey, this)
    if (this._fb_own) void this._fb_start(initialResponse)
  }

  private async _fb_start(initialResponse?: ProductUpdatesPublicResponse) {
    const sig = { signal: this._fb_ab.signal }, chk = () => this._fb_auto()
    this._fb_unsub = onOverlayAvailable(chk)
    doc.addEventListener('click', this._fb_onTrig, sig)
    for (const ev of ['popstate', 'feedbacks:nav']) addEventListener(ev, chk, sig)
    doc.addEventListener('visibilitychange', chk, sig)
    addEventListener('feedbacks:updates:refresh', () => { void this.refreshUpdates() }, sig)
    if (initialResponse) this._fb_set(initialResponse)
    else await this.refreshUpdates()
  }

  async refreshUpdates(): Promise<void> {
    if (!this._fb_en) return
    try {
      const url = new URL(this._fb_cfg.updatesApiUrl || '', location.href)
      url.searchParams.set('projectKey', this._fb_cfg.projectKey)
      const r = await fetch(url, { signal: this._fb_ab.signal })
      if (!r.ok) return
      const res = await r.json() as ProductUpdatesPublicResponse
      if (Array.isArray(res?.updates)) this._fb_set(res)
    } catch { /* ignore */ }
  }

  private _fb_set(res: ProductUpdatesPublicResponse) {
    this._fb_res = res
    this._fb_emit('feedbacks:updates:ready')
    this._fb_auto()
  }

  async openUpdates(): Promise<boolean> {
    const res = this._fb_res
    if (!this._fb_own || this._fb_isOpen() || hasActiveOverlay() || !res || !pathOk(location.pathname, res.settings)) return false
    const seen = this._fb_store.read().seen, u = res.updates.find((i) => !seen[i.id]) || res.updates[0]
    if (!u) return false
    this._fb_open(u, true)
    return true
  }

  closeUpdates(): void { this._fb_close(false) }

  getUnreadUpdateCount(): number {
    const seen = this._fb_store.read().seen
    return (this._fb_res?.updates || []).filter((u) => !seen[u.id]).length
  }

  isOpen(): boolean { return Boolean(this._fb_dlg) }

  private _fb_onTrig = (e: Event) => {
    if ((e.target as Element | null)?.closest?.('[data-feedbacks-updates-trigger]')) {
      e.preventDefault()
      void this.openUpdates()
    }
  }

  private _fb_auto() {
    const res = this._fb_res
    if (this._fb_shown || this._fb_dlg || this._fb_isOpen() || hasActiveOverlay() || doc.visibilityState !== 'visible' || !res?.settings.autoShow) return
    const seen = this._fb_store.read().seen
    const u = res.updates.find((i) => !seen[i.id] && pathOk(location.pathname, res.settings))
    if (!u) return
    if (this._fb_at) clearTimeout(this._fb_at)
    this._fb_at = setTimeout(() => {
      if (!this._fb_isOpen() && !hasActiveOverlay() && !this._fb_dlg && this._fb_res && pathOk(location.pathname, this._fb_res.settings)) {
        this._fb_open(u, false)
      }
    }, res.settings.displayDelayMs)
  }

  private _fb_open(u: ProductUpdateContent, manual: boolean) {
    if (this._fb_dlg || this._fb_isOpen() || hasActiveOverlay()) return
    if (!manual) this._fb_shown = true
    this._fb_cur = u
    this._fb_focus = doc.activeElement as HTMLElement | null
    this._fb_ovf = doc.body.style.overflow

    const ov = this._fb_el('div', '', 'fb-r fb-update-overlay')
    ov.dataset.feedbacksCaptureExclude = 'true'
    const ac = this._fb_res?.settings.accentColor, th = this._fb_res?.settings.theme || 'auto'
    const isDark = th === 'dark' || (th === 'auto' && matchMedia?.('(prefers-color-scheme: dark)').matches)
    const m = this._fb_el('section', '', `fb-update-modal${isDark ? ' fb-update-theme-dark' : ''}`)
    const rgb = ac ? parseHexRGB(ac) : null
    if (ac && rgb) {
      m.style.setProperty('--fb-primary', ac)
      m.style.setProperty('--fb-primary-fg', isLightColor(ac) ? '#111827' : '#faf9f5')
      m.style.setProperty('--fb-accent-text', accentFor(rgb, isDark ? [38, 43, 56] : [250, 249, 245]))
    }
    const tid = `fb-ut-${u.id}`, sid = `fb-us-${u.id}`
    m.tabIndex = -1
    for (const [k, v] of [['role', 'dialog'], ['aria-modal', 'true'], ['aria-labelledby', tid], ['aria-describedby', sid]]) m.setAttribute(k, v)

    const close = this._fb_el('button', '×', 'fb-update-close') as HTMLButtonElement
    close.type = 'button'; close.setAttribute('aria-label', 'Close'); m.append(close)

    if (u.imageUrl) {
      const img = doc.createElement('img')
      img.className = 'fb-update-image'; img.src = u.imageUrl; img.alt = u.imageAltText || ''
      img.loading = 'lazy'; img.onerror = () => img.remove(); m.append(img)
    }

    const h = this._fb_el('h2', u.title, 'fb-update-title'); h.id = tid
    const p = this._fb_el('p', u.summary, 'fb-update-summary'); p.id = sid
    m.append(this._fb_el('p', u.versionLabel || "What's New", 'fb-update-eyebrow'), h, p)

    if (u.highlights?.length) {
      const ul = this._fb_el('ul', '', 'fb-update-list')
      u.highlights.forEach((x) => ul.append(this._fb_el('li', x)))
      m.append(ul)
    }

    const ctas = u.ctas?.length ? u.ctas : u.ctaLabel && u.ctaUrl ? [{ label: u.ctaLabel, url: u.ctaUrl }] : []
    if (ctas.length) {
      const act = this._fb_el('div', '', 'fb-update-actions')
      ctas.forEach((c) => act.append(this._fb_cta(u, c, manual)))
      m.append(act)
    }
    if (this._fb_res?.settings.showPoweredBy) {
      const p = this._fb_el('p', 'Powered by ', 'fb-update-powered')
      const a = this._fb_el('a', 'feedbacks.dev') as HTMLAnchorElement
      a.href = 'https://www.feedbacks.dev/?utm_source=updates&utm_medium=powered_by'
      a.target = '_blank'; a.rel = 'noopener noreferrer'
      p.append(a); m.append(p)
    }

    ov.append(m)
    this._fb_dlg = ov
    acquireOverlay(this, 'updates', () => this._fb_close(false))
    doc.body.style.overflow = 'hidden'
    doc.body.append(ov)
    this._fb_dab = new AbortController()
    const sig = { signal: this._fb_dab.signal }
    close.addEventListener('click', () => this._fb_close(true), sig)
    ov.addEventListener('click', (e) => { if (e.target === ov) this._fb_close(true) }, sig)
    doc.addEventListener('keydown', (e) => { if (e.key === 'Escape') this._fb_close(true); else trapTab(e, m) }, sig)
    close.focus()

    this._fb_st = setTimeout(() => {
      if (this._fb_dlg && this._fb_cur?.id === u.id) {
        this._fb_store.markSeen(u.id)
        this._fb_metric(u.id, 'impression')
      }
    }, 750)
    this._fb_emit('feedbacks:updates:shown', u.id, manual)
  }

  private _fb_cta(u: ProductUpdateContent, a: { label: string; url: string }, manual: boolean) {
    const el = this._fb_el('a', a.label, 'fb-update-cta') as HTMLAnchorElement
    try {
      const url = new URL(a.url, location.href)
      if (!/^https?:$/.test(url.protocol)) throw 0
      el.href = url.href
      if (url.origin !== location.origin) { el.target = '_blank'; el.rel = 'noopener noreferrer' }
    } catch { el.removeAttribute('href') }
    el.onclick = () => {
      this._fb_store.markSeen(u.id)
      this._fb_metric(u.id, 'cta_click')
      this._fb_emit('feedbacks:updates:cta-clicked', u.id, manual)
    }
    return el
  }

  private _fb_close(dismissed: boolean) {
    releaseOverlay(this)
    if (!this._fb_dlg) return
    const u = this._fb_cur
    if (this._fb_st) clearTimeout(this._fb_st)
    this._fb_st = null
    this._fb_dab?.abort()
    this._fb_dab = null
    this._fb_dlg.remove()
    this._fb_dlg = null
    this._fb_cur = null
    doc.body.style.overflow = this._fb_ovf
    this._fb_focus?.focus?.()
    if (dismissed && u) {
      this._fb_store.markDismissed(u.id)
      this._fb_metric(u.id, 'dismissal')
      this._fb_emit('feedbacks:updates:dismissed', u.id)
    }
  }

  private _fb_metric(updateId: string, type: MetricType) {
    const url = this._fb_cfg.updatesEventsApiUrl
    if (url) try { void fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ projectKey: this._fb_cfg.projectKey, events: [{ updateId, type }] }), keepalive: true }) } catch { /* ignore */ }
  }

  private _fb_emit(name: string, updateId?: string, manual?: boolean) {
    dispatchEvent(new CustomEvent(name, { detail: {
      projectKeySuffix: this._fb_cfg.projectKey.slice(-4),
      ...(updateId ? { updateId } : {}),
      ...(manual === undefined ? {} : { manual }),
    } }))
  }

  private _fb_el(tag: string, value: string, cls?: string) {
    const el = doc.createElement(tag)
    if (cls) el.className = cls
    if (value) el.textContent = value
    return el
  }

  destroy() {
    if (this._fb_at) clearTimeout(this._fb_at)
    this._fb_ab.abort()
    this._fb_unsub?.()
    this._fb_unsub = null
    this.closeUpdates()
    if (this._fb_own) releaseUpdatesOwner(this._fb_cfg.projectKey, this)
  }
}
