'use client'

import * as React from 'react'
import { Plus, Trash2 } from 'lucide-react'
import type { WidgetCustomField, WidgetCustomFieldType } from '@feedbacks/shared'
import { Button } from '@/components/ui/button'
import { CustomSelect } from '@/components/ui/custom-select'
import { Input } from '@/components/ui/input'

interface CustomizeCustomFieldsBodyProps {
  customFields: WidgetCustomField[]
  customFieldKeys: string[]
  onAddField: () => void
  onUpdateField: (index: number, patch: Partial<WidgetCustomField>) => void
  onRemoveField: (index: number) => void
}

export function CustomizeCustomFieldsBody({
  customFields,
  customFieldKeys,
  onAddField,
  onUpdateField,
  onRemoveField,
}: CustomizeCustomFieldsBodyProps) {
  return (
    <div className="space-y-3 border-t border-border/70 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-muted-foreground">
          Responses appear in Inbox, Signals, and MCP Fix Packets.
        </p>
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={onAddField}
          disabled={customFields.length >= 3}
          className="gap-1.5"
        >
          <Plus className="h-3.5 w-3.5" />
          Add field
        </Button>
      </div>

      {customFields.length > 0 ? (
        <div className="space-y-3">
          {customFields.map((field, index) => (
            <div
              key={customFieldKeys[index] || `cf-fallback-${index}`}
              className="space-y-3 border border-border bg-surface-raised/50 p-3.5"
            >
              <div className="grid gap-3 sm:grid-cols-[1fr_136px_auto]">
                <Input
                  aria-label={`Custom field ${index + 1} label`}
                  value={field.label}
                  onChange={(e) => {
                    const label = e.target.value
                    const nextId =
                      label
                        .toLowerCase()
                        .replace(/[^a-z0-9]+/g, '_')
                        .replace(/^_|_$/g, '')
                        .slice(0, 28) || `field_${index + 1}`
                    onUpdateField(index, { label, id: nextId })
                  }}
                  placeholder="Field label"
                />
                <CustomSelect<WidgetCustomFieldType>
                  ariaLabel={`Custom field ${index + 1} type`}
                  size="lg"
                  triggerClassName="text-xs"
                  value={field.type}
                  onChange={(nextType) => {
                    onUpdateField(index, {
                      type: nextType,
                      options:
                        nextType === 'select'
                          ? field.options?.length
                            ? field.options
                            : ['Option A', 'Option B']
                          : undefined,
                    })
                  }}
                  options={[
                    { value: 'text', label: 'Text input' },
                    { value: 'select', label: 'Dropdown' },
                    { value: 'checkbox', label: 'Checkbox' },
                  ]}
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={() => onRemoveField(index)}
                  aria-label={`Remove field ${field.label}`}
                  className="text-muted-foreground hover:text-destructive"
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
              {field.type === 'select' ? (
                <Input
                  aria-label={`Custom field ${index + 1} options`}
                  defaultValue={(field.options || []).join(', ')}
                  key={`${customFieldKeys[index] || field.id}-opts`}
                  onBlur={(e) => {
                    const parsed = e.target.value
                      .split(',')
                      .map((s) => s.trim())
                      .filter(Boolean)
                      .slice(0, 8)
                    onUpdateField(index, {
                      options: parsed.length > 0 ? parsed : ['Option A', 'Option B'],
                    })
                  }}
                  onChange={(e) => {
                    const raw = e.target.value
                    if (!/[,\s]$/.test(raw)) {
                      const parsed = raw
                        .split(',')
                        .map((s) => s.trim())
                        .filter(Boolean)
                        .slice(0, 8)
                      if (parsed.length > 0) onUpdateField(index, { options: parsed })
                    }
                  }}
                  placeholder="Comma-separated options, e.g. Minor, Blocking, Urgent"
                  className="text-xs"
                />
              ) : field.type === 'text' ? (
                <Input
                  aria-label={`Custom field ${index + 1} placeholder`}
                  value={field.placeholder || ''}
                  onChange={(e) => onUpdateField(index, { placeholder: e.target.value })}
                  placeholder="Optional placeholder text"
                  className="text-xs"
                />
              ) : null}
              <label className="inline-flex items-center gap-2 text-xs text-muted-foreground">
                <input
                  type="checkbox"
                  checked={Boolean(field.required)}
                  onChange={(e) => onUpdateField(index, { required: e.target.checked })}
                  className="h-3.5 w-3.5 border"
                />
                Required field
              </label>
            </div>
          ))}
        </div>
      ) : (
        <p className="border border-dashed border-border bg-surface-soft px-3.5 py-3 text-xs text-muted-foreground">
          No custom fields yet. Click &quot;Add field&quot; or pick a template from the Templates tab.
        </p>
      )}
    </div>
  )
}
