'use client'

import * as React from 'react'
import Link from 'next/link'
import { Monitor, Moon, Smartphone, Sun } from 'lucide-react'
import type { SavedWidgetConfig } from '@feedbacks/shared'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import {
  WidgetFormPreview,
  type PreviewBackdrop,
  type PreviewViewState,
  type PreviewViewport,
} from './widget-form-preview'

interface CustomizePreviewPaneProps {
  config: SavedWidgetConfig
  canRemoveBranding: boolean
  previewViewState: PreviewViewState
  setPreviewViewState: (state: PreviewViewState) => void
  previewBackdrop: PreviewBackdrop
  setPreviewBackdrop: React.Dispatch<React.SetStateAction<PreviewBackdrop>>
  previewViewport: PreviewViewport
  setPreviewViewport: React.Dispatch<React.SetStateAction<PreviewViewport>>
}

export function CustomizePreviewPane({
  config,
  canRemoveBranding,
  previewViewState,
  setPreviewViewState,
  previewBackdrop,
  setPreviewBackdrop,
  previewViewport,
  setPreviewViewport,
}: CustomizePreviewPaneProps) {
  return (
    <Card data-tour="widget-preview" className="xl:sticky xl:top-14">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-surface-raised/60 px-4 py-2.5">
        <div className="flex items-center gap-1" role="group" aria-label="Preview state">
          {([
            ['form', 'Form'],
            ['launcher', 'Launcher'],
            ['success', 'Success'],
          ] as const).map(([state, label]) => (
            <button
              key={state}
              type="button"
              aria-pressed={previewViewState === state}
              onClick={() => setPreviewViewState(state)}
              className={`px-2 py-1 font-mono text-[10.5px] font-medium transition-colors ${
                previewViewState === state
                  ? 'border border-border bg-card text-foreground'
                  : 'border border-transparent text-muted-foreground hover:text-foreground'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setPreviewBackdrop((b) => (b === 'light' ? 'dark' : 'light'))}
            title={`Switch preview backdrop to ${previewBackdrop === 'light' ? 'dark' : 'light'} site`}
            aria-label="Toggle host site backdrop theme"
            className="inline-flex h-7 w-7 items-center justify-center border border-border bg-card text-muted-foreground hover:text-foreground"
          >
            {previewBackdrop === 'light' ? <Moon className="h-3.5 w-3.5" /> : <Sun className="h-3.5 w-3.5" />}
          </button>
          <button
            type="button"
            onClick={() => setPreviewViewport((v) => (v === 'desktop' ? 'mobile' : 'desktop'))}
            title={`Switch preview to ${previewViewport === 'desktop' ? 'mobile' : 'desktop'} width`}
            aria-label="Toggle desktop or mobile preview width"
            className="inline-flex h-7 w-7 items-center justify-center border border-border bg-card text-muted-foreground hover:text-foreground"
          >
            {previewViewport === 'desktop' ? <Smartphone className="h-3.5 w-3.5" /> : <Monitor className="h-3.5 w-3.5" />}
          </button>
        </div>
      </div>

      <CardContent className="space-y-4 p-4 sm:p-5">
        <WidgetFormPreview
          config={config}
          showPoweredBy={!canRemoveBranding}
          viewState={previewViewState}
          onViewStateChange={setPreviewViewState}
          backdrop={previewBackdrop}
          viewport={previewViewport}
        />

        <div className="flex flex-wrap items-center justify-between gap-2 border border-border bg-surface-raised/50 px-3 py-2.5 text-xs">
          <div className="min-w-0">
            <p className="font-medium text-foreground">
              {canRemoveBranding ? 'Custom branding enabled (Pro)' : 'Powered by feedbacks.dev badge active'}
            </p>
            <p className="mt-0.5 text-[11px] text-muted-foreground">
              {canRemoveBranding
                ? 'The Powered by footer is hidden automatically on your Pro plan.'
                : 'Free plan shows "Powered by feedbacks.dev" at the bottom of your form.'}
            </p>
          </div>
          {!canRemoveBranding && (
            <Link href="/billing" className="shrink-0">
              <Button variant="outline" size="sm" className="h-7 text-xs">
                Upgrade
              </Button>
            </Link>
          )}
        </div>
      </CardContent>
    </Card>
  )
}
