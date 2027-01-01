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
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-surface-raised/85 px-3.5 py-2.5">
        <div className="segmented-track" role="group" aria-label="Preview state">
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
              className="segmented-item h-7 px-2.5 text-[11px]"
            >
              {label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1.5">
          <div className="segmented-track" role="group" aria-label="Host site backdrop theme">
            <button
              type="button"
              aria-pressed={previewBackdrop === 'light'}
              onClick={() => setPreviewBackdrop('light')}
              title="Light host site backdrop"
              aria-label="Light host site backdrop"
              className="segmented-item h-7 w-7"
            >
              <Sun className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              aria-pressed={previewBackdrop === 'dark'}
              onClick={() => setPreviewBackdrop('dark')}
              title="Dark host site backdrop"
              aria-label="Dark host site backdrop"
              className="segmented-item h-7 w-7"
            >
              <Moon className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="segmented-track" role="group" aria-label="Preview viewport width">
            <button
              type="button"
              aria-pressed={previewViewport === 'desktop'}
              onClick={() => setPreviewViewport('desktop')}
              title="Desktop preview width"
              aria-label="Desktop preview width"
              className="segmented-item h-7 w-7"
            >
              <Monitor className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              aria-pressed={previewViewport === 'mobile'}
              onClick={() => setPreviewViewport('mobile')}
              title="Mobile preview width"
              aria-label="Mobile preview width"
              className="segmented-item h-7 w-7"
            >
              <Smartphone className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>

      <CardContent className="max-h-[calc(100dvh-10rem)] space-y-4 overflow-y-auto p-4">
        <WidgetFormPreview
          config={config}
          showPoweredBy={!canRemoveBranding}
          viewState={previewViewState}
          onViewStateChange={setPreviewViewState}
          backdrop={previewBackdrop}
          viewport={previewViewport}
        />

        <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border/80 bg-surface-soft/80 px-3 py-2.5 text-xs">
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
            <Button variant="outline" size="sm" asChild className="h-7 shrink-0 text-xs">
              <Link href="/billing?intent=pro">Upgrade</Link>
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  )
}
