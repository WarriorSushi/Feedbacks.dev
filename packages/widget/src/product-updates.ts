import type { ProductUpdateContent, ProductUpdatesPublicResponse, WidgetConfig } from '@feedbacks/shared'
import { isProductUpdatePathEligible } from '@feedbacks/shared'
import { createProductUpdateStorage } from './product-update-storage'
import { acquireOverlay, claimUpdatesOwner, hasActiveOverlay, onOverlayAvailable, releaseOverlay, releaseUpdatesOwner } from './overlay-coordinator'

type MetricType = 'impression' | 'dismissal' | 'cta_click'

export class ProductUpdatesController {
  private _fb_res: ProductUpdatesPublicResponse | null = null
  private _fb_dlg: HTMLElement | null = null
  private _fb_cur: ProductUpdateContent | null = null
  private _fb_shown = false
  private _fb_focus: HTMLElement | null = null
  private _fb_ovf = ''
  private _fb_at: number | null = null
  private _fb_st: number | null = null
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
    const sig = { signal: this._fb_ab.signal }
    this._fb_unsub = onOverlayAvailable(() => this._fb_auto())
    document.addEventListener('click', this._fb_onTrig, sig)
    window.addEventListener('popstate', () => this._fb_auto(), sig)
    window.addEventListener('feedbacks:nav', () => this._fb_auto(), sig)
    document.addEventListener('visibilitychange', () => this._fb_auto(), sig)
    window.addEventListener('feedbacks:updates:refresh', () => { void this.refreshUpdates() }, sig)
    if (initialResponse) { this._fb_set(initialResponse); return }
    await this.refreshUpdates()
  }

  async refreshUpdates(): Promise<void> {
    if (!this._fb_en) return
    try {
      const url = new URL(this._fb_cfg.updatesApiUrl || '', location.href)
      url.searchParams.set('projectKey', this._fb_cfg.projectKey)
      const r = await fetch(url, { signal: this._fb_ab.signal })
      if (!r.ok) return
      const res = await r.json() as ProductUpdatesPublicResponse
      if (res && Array.isArray(res.updates)) this._fb_set(res)
    } catch { /* ignore */ }
  }

  private _fb_set(res: ProductUpdatesPublicResponse) {
    this._fb_res = res
    this._fb_emit('feedbacks:updates:ready')
    this._fb_auto()
  }

  async openUpdates(): Promise<boolean> {
    if (!this._fb_own || this._fb_isOpen() || hasActiveOverlay()) return false
    const u = this._fb_res && isProductUpdatePathEligible(location.pathname, this._fb_res.settings) ? this._fb_res.updates[0] : undefined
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
    if (!(e.target as Element | null)?.closest?.('[data-feedbacks-updates-trigger]')) return
    e.preventDefault()
    void this.openUpdates()
  }

  private _fb_auto() {
    const res = this._fb_res
    if (this._fb_shown || this._fb_dlg || this._fb_isOpen() || hasActiveOverlay() || document.visibilityState !== 'visible' || !res?.settings.autoShow) return
    const seen = this._fb_store.read().seen
    const u = res.updates.find((i) => !seen[i.id] && isProductUpdatePathEligible(location.pathname, res.settings))
    if (!u) return
    if (this._fb_at) clearTimeout(this._fb_at)
    this._fb_at = window.setTimeout(() => {
      if (!this._fb_isOpen() && !hasActiveOverlay() && !this._fb_dlg && this._fb_res && isProductUpdatePathEligible(location.pathname, this._fb_res.settings)) {
        this._fb_open(u, false)
      }
    }, res.settings.displayDelayMs)
  }

  private _fb_open(u: ProductUpdateContent, manual: boolean) {
    if (this._fb_dlg || this._fb_isOpen() || hasActiveOverlay()) return
    if (!manual) this._fb_shown = true
    this._fb_cur = u
    this._fb_focus = document.activeElement as HTMLElement | null
    this._fb_ovf = document.body.style.overflow

    const ov = document.createElement('div')
    ov.className = 'fb-update-overlay'
    ov.setAttribute('data-feedbacks-capture-exclude', 'true')
    const m = document.createElement('section')
    m.className = 'fb-update-modal'
    const ac = this._fb_res?.settings.accentColor
    const th = this._fb_res?.settings.theme || 'auto'
    const isDark = th === 'dark' || (th === 'auto' && window.matchMedia?.('(prefers-color-scheme: dark)').matches)
    if (isDark) m.classList.add('fb-update-theme-dark')
    if (ac && /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i.test(ac)) {
      const h = ac.length === 4 ? ac.slice(1).replace(/./g, '$&$&') : ac.slice(1)
      const rgb = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16))
      const lum = (v: number[]) => {
        const [r, g, b] = v.map((c) => { const x = c / 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4 })
        return 0.2126 * r + 0.7152 * g + 0.0722 * b
      }
      const bg = isDark ? [15, 23, 42] : [255, 255, 255]
      const bgL = lum(bg)
      let acc = rgb
      const tgt = bgL > 0.2 ? [17, 24, 39] : [255, 255, 255]
      for (let i = 0; i <= 8; i++) {
        const l = lum(acc)
        if ((Math.max(l, bgL) + 0.05) / (Math.min(l, bgL) + 0.05) >= 4.5) break
        acc = rgb.map((c, j) => Math.round(c + (tgt[j] - c) * ((i + 1) / 8)))
      }
      m.style.setProperty('--fb-primary', ac)
      m.style.setProperty('--fb-primary-fg', lum(rgb) > 0.2 ? '#111827' : '#ffffff')
      m.style.setProperty('--fb-accent-text', `#${acc.map((c) => c.toString(16).padStart(2, '0')).join('')}`)
    }
    m.tabIndex = -1
    m.setAttribute('role', 'dialog')
    m.setAttribute('aria-modal', 'true')
    const tid = `fb-update-title-${u.id}`
    const sid = `fb-update-summary-${u.id}`
    m.setAttribute('aria-labelledby', tid)
    m.setAttribute('aria-describedby', sid)

    const close = this._fb_el('button', '×', 'fb-update-close') as HTMLButtonElement
    close.type = 'button'
    close.setAttribute('aria-label', 'Close What’s New')
    m.append(close)

    if (u.imageUrl) {
      const img = document.createElement('img')
      img.className = 'fb-update-image'
      img.src = u.imageUrl
      img.alt = u.imageAltText || ''
      img.loading = 'lazy'
      img.onerror = () => img.remove()
      m.append(img)
    }

    m.append(this._fb_el('p', u.versionLabel || 'What’s New', 'fb-update-eyebrow'))
    const h = this._fb_el('h2', u.title, 'fb-update-title'); h.id = tid; m.append(h)
    const p = this._fb_el('p', u.summary, 'fb-update-summary'); p.id = sid; m.append(p)

    if (u.highlights.length) {
      const ul = document.createElement('ul')
      ul.className = 'fb-update-list'
      u.highlights.forEach((x) => ul.append(this._fb_el('li', x)))
      m.append(ul)
    }

    const ctas = u.ctas?.length ? u.ctas : u.ctaLabel && u.ctaUrl ? [{ label: u.ctaLabel, url: u.ctaUrl }] : []
    if (ctas.length) {
      const act = document.createElement('div')
      act.className = 'fb-update-actions'
      ctas.forEach((c) => act.append(this._fb_cta(u, c, manual)))
      m.append(act)
    }
    if (this._fb_res?.settings.showPoweredBy) m.append(this._fb_el('p', 'Powered by feedbacks.dev', 'fb-update-powered'))

    ov.append(m)
    this._fb_dlg = ov
    acquireOverlay(this, 'updates', () => this._fb_close(false))
    document.body.style.overflow = 'hidden'
    document.body.append(ov)
    this._fb_dab = new AbortController()
    const sig = { signal: this._fb_dab.signal }
    close.addEventListener('click', () => this._fb_close(true), sig)
    ov.addEventListener('click', (e) => { if (e.target === ov) this._fb_close(true) }, sig)
    document.addEventListener('keydown', (e) => this._fb_key(e, m), sig)
    close.focus()

    this._fb_st = window.setTimeout(() => {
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
      if (url.protocol !== 'http:' && url.protocol !== 'https:') throw new Error('bad')
      el.href = url.href
      if (url.origin !== location.origin) { el.target = '_blank'; el.rel = 'noopener noreferrer' }
    } catch { el.removeAttribute('href') }
    el.addEventListener('click', () => {
      this._fb_store.markSeen(u.id)
      this._fb_metric(u.id, 'cta_click')
      this._fb_emit('feedbacks:updates:cta-clicked', u.id, manual)
    })
    return el
  }

  private _fb_key(e: KeyboardEvent, m: HTMLElement) {
    if (e.key === 'Escape') { this._fb_close(true); return }
    if (e.key !== 'Tab') return
    const f = m.querySelectorAll<HTMLElement>('button,a[href],[tabindex]:not([tabindex="-1"])')
    if (!f.length) return
    if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus() }
    else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus() }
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
    document.body.style.overflow = this._fb_ovf
    this._fb_focus?.focus?.()
    if (dismissed && u) {
      this._fb_store.markDismissed(u.id)
      this._fb_metric(u.id, 'dismissal')
      this._fb_emit('feedbacks:updates:dismissed', u.id)
    }
  }

  private _fb_metric(updateId: string, type: MetricType) {
    const url = this._fb_cfg.updatesEventsApiUrl
    if (!url) return
    try {
      void fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ projectKey: this._fb_cfg.projectKey, events: [{ updateId, type }] }), keepalive: true })
    } catch { /* ignore */ }
  }

  private _fb_emit(name: string, updateId?: string, manual?: boolean) {
    window.dispatchEvent(new CustomEvent(name, { detail: {
      projectKeySuffix: this._fb_cfg.projectKey.slice(-4),
      ...(updateId ? { updateId } : {}),
      ...(manual === undefined ? {} : { manual }),
    } }))
  }

  private _fb_el(tag: string, value: string, cls?: string) {
    const el = document.createElement(tag)
    if (cls) el.className = cls
    el.textContent = value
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
