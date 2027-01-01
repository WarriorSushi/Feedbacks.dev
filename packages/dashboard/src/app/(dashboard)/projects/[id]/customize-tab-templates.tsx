'use client'

import * as React from 'react'
import { Check, RotateCcw } from 'lucide-react'
import {
  DEFAULT_FORM_TEMPLATE,
  FORM_TEMPLATE_CATEGORIES,
  FORM_TEMPLATES,
  type FormTemplateCategory,
  type FormTemplateDefinition,
  type SavedWidgetConfig,
} from '@feedbacks/shared'
import { Button } from '@/components/ui/button'

interface CustomizeTemplatesTabProps {
  config: SavedWidgetConfig
  templateCategory: 'All' | FormTemplateCategory
  setTemplateCategory: (category: 'All' | FormTemplateCategory) => void
  onApplyTemplate: (template: FormTemplateDefinition) => void
}

export function CustomizeTemplatesTab({
  config,
  templateCategory,
  setTemplateCategory,
  onApplyTemplate,
}: CustomizeTemplatesTabProps) {
  const isDefaultSelected = !config.templateId || config.templateId === DEFAULT_FORM_TEMPLATE.id

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-sm font-semibold text-foreground">Curated form templates</p>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Instant local preview (zero server calls). Click Save &amp; publish when ready.
          </p>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => onApplyTemplate(DEFAULT_FORM_TEMPLATE)}
          className="h-8 shrink-0 gap-1.5 text-xs"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          Use default
        </Button>
      </div>

      {/* Highlighted Default Template Card */}
      <button
        type="button"
        onClick={() => onApplyTemplate(DEFAULT_FORM_TEMPLATE)}
        aria-pressed={isDefaultSelected}
        className={`group flex w-full cursor-pointer flex-col justify-between border p-3.5 text-left transition-[background-color,border-color,color,box-shadow,transform] active:scale-[0.99] sm:flex-row sm:items-center sm:gap-4 ${
          isDefaultSelected
            ? 'border-lapis bg-lapis-soft/65 ring-1 ring-lapis/25'
            : 'border-dashed border-border bg-surface-raised/40 hover:border-lapis/55 hover:bg-lapis-soft/25'
        }`}
      >
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="border border-border bg-background px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-[0.06em] text-foreground">
              {DEFAULT_FORM_TEMPLATE.badge}
            </span>
            <span className="text-xs font-semibold text-foreground">{DEFAULT_FORM_TEMPLATE.name}</span>
          </div>
          <p className="mt-1 text-[11px] leading-4 text-muted-foreground">{DEFAULT_FORM_TEMPLATE.tagline}</p>
        </div>
        <div className="mt-2.5 flex shrink-0 items-center gap-2 sm:mt-0">
          <span
            className="h-3 w-3 shrink-0 border border-foreground/20"
            style={{ backgroundColor: DEFAULT_FORM_TEMPLATE.config.primaryColor }}
          />
          <span className="font-mono text-[10px] uppercase text-muted-foreground">
            {DEFAULT_FORM_TEMPLATE.config.buttonStyle}
          </span>
          <span
            aria-hidden="true"
            className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full border ${
              isDefaultSelected ? 'border-primary bg-primary text-primary-foreground' : 'border-muted-foreground/45 bg-background group-hover:border-lapis/70'
            }`}
          >
            {isDefaultSelected ? <Check className="h-2.5 w-2.5" /> : null}
          </span>
        </div>
      </button>

      <div className="segmented-track flex flex-wrap" role="tablist" aria-label="Filter form templates">
        {(['All', ...FORM_TEMPLATE_CATEGORIES] as const).map((cat) => {
          const active = templateCategory === cat
          const count = cat === 'All'
            ? FORM_TEMPLATES.length
            : FORM_TEMPLATES.filter((t) => t.category === cat).length
          return (
            <button
              key={cat}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setTemplateCategory(cat)}
              className={`segmented-item h-7 px-2.5 text-[11px] ${
                active
                  ? 'border-primary bg-primary text-primary-foreground hover:bg-primary'
                  : ''
              }`}
            >
              {cat} <span className={active ? 'opacity-80' : 'opacity-60'}>({count})</span>
            </button>
          )
        })}
      </div>

      <div className="grid gap-2.5 sm:grid-cols-2">
        {FORM_TEMPLATES.filter((t) => templateCategory === 'All' || t.category === templateCategory).map((template) => {
          const isSelected = config.templateId === template.id
          return (
            <button
              key={template.id}
              type="button"
              onClick={() => onApplyTemplate(template)}
              aria-pressed={isSelected}
              className={`group flex cursor-pointer flex-col justify-between rounded-lg border p-3.5 text-left transition-[background-color,border-color,color,box-shadow,transform] active:scale-[0.99] ${
                isSelected
                  ? 'border-lapis bg-lapis-soft/55 shadow-[0_1px_2px_rgba(23,25,35,0.06)] ring-1 ring-lapis/30'
                  : 'border-border bg-card hover:border-lapis/50 hover:bg-surface-raised/60'
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`font-mono text-[10px] uppercase tracking-[0.06em] ${
                      template.badge === 'Recommended'
                        ? 'bg-lapis-soft px-1.5 py-0.5 font-semibold text-lapis'
                        : 'text-muted-foreground'
                    }`}
                  >
                    {template.badge}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <span
                      className="h-2.5 w-2.5 shrink-0 border border-foreground/20"
                      style={{ backgroundColor: template.config.primaryColor }}
                    />
                    <span
                      aria-hidden="true"
                      className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full border ${
                        isSelected ? 'border-primary bg-primary text-primary-foreground' : 'border-muted-foreground/45 bg-background group-hover:border-lapis/70'
                      }`}
                    >
                      {isSelected ? <Check className="h-2.5 w-2.5" /> : null}
                    </span>
                  </div>
                </div>
                <p className="mt-1.5 text-xs font-semibold text-foreground">{template.name}</p>
                <p className="mt-1 text-[11px] leading-4 text-muted-foreground">{template.tagline}</p>
              </div>
              <div className="mt-2.5 flex items-center justify-between gap-2 font-mono text-[10px]">
                <span className="truncate text-lapis">{template.bestFor}</span>
                <span className="shrink-0 whitespace-nowrap border border-border/70 px-1.5 py-0.5 uppercase text-muted-foreground">
                  {template.config.buttonStyle}
                </span>
              </div>
            </button>
          )
        })}
      </div>
    </div>
  )
}
