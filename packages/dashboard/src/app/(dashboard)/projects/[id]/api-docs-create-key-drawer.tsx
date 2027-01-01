'use client'

import * as React from 'react'
import { Check, KeyRound, Loader2 } from 'lucide-react'
import {
  API_KEY_PRESETS,
  PROJECT_API_SCOPES,
  SCOPE_DESCRIPTIONS,
  type ApiKeyPresetId,
  type ProjectApiScope,
} from '@feedbacks/shared'
import { Button } from '@/components/ui/button'
import { CustomSelect } from '@/components/ui/custom-select'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { RightDrawer } from '@/components/ui/right-drawer'

interface ApiDocsCreateKeyDrawerProps {
  open: boolean
  onClose: () => void
  projectName: string
  creating: boolean
  newKeyName: string
  setNewKeyName: (value: string) => void
  newKeyDesc: string
  setNewKeyDesc: (value: string) => void
  selectedPreset: ApiKeyPresetId
  onSelectPreset: (presetId: ApiKeyPresetId) => void
  selectedScopes: ProjectApiScope[]
  onToggleScope: (scope: ProjectApiScope) => void
  rateLimit: number
  setRateLimit: (value: number) => void
  expiresInDays: string
  setExpiresInDays: (value: string) => void
  onSubmit: (e: React.FormEvent) => void
}

export function ApiDocsCreateKeyDrawer({
  open,
  onClose,
  projectName,
  creating,
  newKeyName,
  setNewKeyName,
  newKeyDesc,
  setNewKeyDesc,
  selectedPreset,
  onSelectPreset,
  selectedScopes,
  onToggleScope,
  rateLimit,
  setRateLimit,
  expiresInDays,
  setExpiresInDays,
  onSubmit,
}: ApiDocsCreateKeyDrawerProps) {
  return (
    <RightDrawer
      open={open}
      onClose={onClose}
      size="lg"
      eyebrow={`${projectName} · Remote MCP`}
      title="Create scoped MCP / API key"
      description="Issue separate keys per chatbot or coding agent so you can enforce least-privilege scopes and revoke individually."
      footer={
        <div className="flex items-center justify-end gap-2">
          <Button type="button" variant="outline" size="sm" onClick={onClose}>
            Cancel
          </Button>
          <Button
            type="submit"
            form="create-scoped-key-form"
            size="sm"
            disabled={creating}
            className="gap-1.5"
          >
            {creating ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <KeyRound className="h-3.5 w-3.5" />}
            Generate scoped key
          </Button>
        </div>
      }
    >
      <form id="create-scoped-key-form" onSubmit={onSubmit} className="space-y-5">
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="space-y-1.5 sm:col-span-1">
            <Label htmlFor="mcp-key-name">Key name</Label>
            <Input
              id="mcp-key-name"
              placeholder="e.g. Claude Code"
              value={newKeyName}
              onChange={(e) => setNewKeyName(e.target.value)}
              maxLength={80}
              required
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="mcp-key-rate">Rate limit (req / min)</Label>
            <Input
              id="mcp-key-rate"
              type="number"
              min={10}
              max={600}
              value={rateLimit}
              onChange={(e) => setRateLimit(Number(e.target.value) || 60)}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="mcp-key-expiry">Expiration</Label>
            <CustomSelect
              id="mcp-key-expiry"
              ariaLabel="Expiration"
              size="lg"
              value={expiresInDays}
              onChange={setExpiresInDays}
              options={[
                { value: '', label: 'Never expires' },
                { value: '30', label: '30 days' },
                { value: '90', label: '90 days' },
                { value: '180', label: '180 days' },
                { value: '365', label: '1 year' },
              ]}
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="mcp-key-desc">Description (optional)</Label>
          <Input
            id="mcp-key-desc"
            placeholder="Where is this key used?"
            value={newKeyDesc}
            onChange={(e) => setNewKeyDesc(e.target.value)}
            maxLength={240}
          />
        </div>

        <div className="space-y-2">
          <Label>Role preset</Label>
          <div className="grid gap-2 sm:grid-cols-2">
            {API_KEY_PRESETS.map((preset) => {
              const active = selectedPreset === preset.id
              return (
                <button
                  key={preset.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => onSelectPreset(preset.id)}
                  className={`group cursor-pointer border p-3 text-left transition-[background-color,border-color,color,box-shadow,transform] active:scale-[0.99] ${
                    active
                      ? 'border-lapis bg-lapis-soft/65 text-foreground ring-1 ring-lapis/25'
                      : 'border-border bg-background hover:border-lapis/55 hover:bg-lapis-soft/25'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-foreground">{preset.label}</span>
                    <span
                      aria-hidden="true"
                      className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full border transition-colors ${
                        active ? 'border-primary bg-primary text-primary-foreground' : 'border-muted-foreground/45 bg-background group-hover:border-lapis/70'
                      }`}
                    >
                      {active ? <Check className="h-2.5 w-2.5" /> : null}
                    </span>
                  </div>
                  <p className="mt-1 text-[11px] leading-4 text-muted-foreground">
                    {preset.recommendedFor}
                  </p>
                </button>
              )
            })}
          </div>
        </div>

        <div className="space-y-2">
          <Label>Granular permissions ({selectedScopes.length} selected)</Label>
          <div className="grid gap-2 sm:grid-cols-2">
            {PROJECT_API_SCOPES.map((scope) => {
              const checked = selectedScopes.includes(scope)
              const meta = SCOPE_DESCRIPTIONS[scope]
              return (
                <label
                  key={scope}
                  className={`flex cursor-pointer items-start gap-2.5 border p-2.5 text-xs transition-colors ${
                    checked ? 'border-lapis/45 bg-lapis-soft/60' : 'border-border/60 hover:bg-surface-raised'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => onToggleScope(scope)}
                    className="mt-0.5 border-border"
                  />
                  <span className="min-w-0">
                    <span className="block font-mono font-medium text-foreground">{scope}</span>
                    <span className="block text-[11px] text-muted-foreground">{meta.label}</span>
                  </span>
                </label>
              )
            })}
          </div>
        </div>
      </form>
    </RightDrawer>
  )
}
