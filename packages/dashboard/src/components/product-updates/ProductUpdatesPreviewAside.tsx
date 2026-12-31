'use client'

import * as React from 'react'
import { Monitor, Moon, Settings2, Smartphone, Sun } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  ProductUpdateMetric,
  ProductUpdatePreview,
} from './ProductUpdatePresentation'
import type {
  ProductUpdate,
  ProductUpdateEntitlements,
  ProductUpdateForm,
  ProductUpdateSettings,
} from './product-update-model'

interface ProductUpdatesPreviewAsideProps {
  form: ProductUpdateForm
  selected: ProductUpdate | null
  settings: ProductUpdateSettings | null
  entitlements: ProductUpdateEntitlements | null
  previewMobile: boolean
  setPreviewMobile: (mobile: boolean) => void
  previewDark: boolean
  setPreviewDark: (dark: boolean) => void
  pendingImagePreviewUrl: string | null
  impressions: number
  ctaRate: number
  dismissalRate: number
  onOpenPrivateTest: () => void
  onOpenSettings: () => void
}

export function ProductUpdatesPreviewAside({
  form,
  selected,
  settings,
  entitlements,
  previewMobile,
  setPreviewMobile,
  previewDark,
  setPreviewDark,
  pendingImagePreviewUrl,
  impressions,
  ctaRate,
  dismissalRate,
  onOpenPrivateTest,
  onOpenSettings,
}: ProductUpdatesPreviewAsideProps) {
  return (
    <aside className="space-y-6 xl:sticky xl:top-14 xl:self-start">
      <section className="overflow-hidden border border-border bg-card shadow-[var(--shadow-card)]">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-surface-raised/60 px-4 py-2.5">
          <div className="flex items-center gap-1" role="group" aria-label="Preview viewport">
            <button
              type="button"
              aria-pressed={!previewMobile}
              onClick={() => setPreviewMobile(false)}
              className={`inline-flex items-center gap-1 px-2 py-1 font-mono text-[10.5px] font-medium transition-colors ${
                !previewMobile
                  ? 'border border-border bg-card text-foreground'
                  : 'border border-transparent text-muted-foreground hover:text-foreground'
              }`}
            >
              <Monitor className="h-3 w-3" />
              Desktop
            </button>
            <button
              type="button"
              aria-pressed={previewMobile}
              onClick={() => setPreviewMobile(true)}
              className={`inline-flex items-center gap-1 px-2 py-1 font-mono text-[10.5px] font-medium transition-colors ${
                previewMobile
                  ? 'border border-border bg-card text-foreground'
                  : 'border border-transparent text-muted-foreground hover:text-foreground'
              }`}
            >
              <Smartphone className="h-3 w-3" />
              Mobile
            </button>
          </div>
          <div className="flex items-center gap-1" role="group" aria-label="Preview theme">
            <button
              type="button"
              aria-pressed={!previewDark}
              onClick={() => setPreviewDark(false)}
              className={`inline-flex h-7 w-7 items-center justify-center transition-colors ${
                !previewDark
                  ? 'border border-border bg-card text-foreground'
                  : 'border border-transparent text-muted-foreground hover:text-foreground'
              }`}
              aria-label="Light preview"
            >
              <Sun className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              aria-pressed={previewDark}
              onClick={() => setPreviewDark(true)}
              className={`inline-flex h-7 w-7 items-center justify-center transition-colors ${
                previewDark
                  ? 'border border-border bg-card text-foreground'
                  : 'border border-transparent text-muted-foreground hover:text-foreground'
              }`}
              aria-label="Dark preview"
            >
              <Moon className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
        <div className="p-4">
          {pendingImagePreviewUrl ? (
            <div className="mb-3">
              <span
                className="inline-block border border-primary/40 bg-primary/10 px-2 py-1 text-xs font-medium text-foreground"
                role="status"
              >
                Previewing unsaved crop
              </span>
            </div>
          ) : null}
          <ProductUpdatePreview
            form={
              pendingImagePreviewUrl
                ? { ...form, imageUrl: pendingImagePreviewUrl }
                : form
            }
            dark={previewDark}
            mobile={previewMobile}
            accent={settings?.accentColor || '#6366f1'}
          />
          <Button
            className="mt-3 w-full"
            variant="outline"
            onClick={onOpenPrivateTest}
          >
            Open private test
          </Button>
        </div>
      </section>
      {selected && (
        <section className="rounded-lg border bg-card p-5 shadow-[var(--shadow-card)]">
          <h3 className="font-semibold">Approximate metrics</h3>
          <p className="mt-1 text-xs text-muted-foreground">
            Last {entitlements?.analyticsDays || 7} days, aggregate only.
          </p>
          <dl className="mt-4 grid grid-cols-3 gap-2 text-center">
            <ProductUpdateMetric label="Views" value={impressions} />
            <ProductUpdateMetric label="CTR" value={`${ctaRate}%`} />
            <ProductUpdateMetric
              label="Dismissed"
              value={`${dismissalRate}%`}
            />
          </dl>
        </section>
      )}
      <Button
        className="w-full"
        variant="ghost"
        onClick={onOpenSettings}
      >
        <Settings2 className="mr-2 h-4 w-4" />
        Release note settings
      </Button>
    </aside>
  )
}
