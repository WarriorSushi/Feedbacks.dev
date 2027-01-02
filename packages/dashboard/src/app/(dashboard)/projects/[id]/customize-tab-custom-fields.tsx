'use client'

import * as React from 'react'
import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react'
import type { WidgetCustomField, WidgetCustomFieldType } from '@feedbacks/shared'
import { Button } from '@/components/ui/button'
import { CustomSelect } from '@/components/ui/custom-select'
import { Input } from '@/components/ui/input'

interface CustomizeCustomFieldsBodyProps {
  customFields: WidgetCustomField[]
  customFieldKeys: string[]
  savedFieldIds?: ReadonlySet<string>
  onAddField: () => void
  onUpdateField: (index: number, patch: Partial<WidgetCustomField>) => void
  onMoveField?: (index: number, direction: -1 | 1) => void
  onRemoveField: (index: number) => void
}

function buildUniqueFieldId(
  label: string,
  index: number,
  customFields: WidgetCustomField[],
): string {
  const baseSlug =
    label
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_|_$/g, '')
      .slice(0, 24) || `field_${index + 1}`
  const siblingIds = new Set(
    customFields
      .filter((_, idx) => idx !== index)
      .map((item) => item.id),
  )
  if (!siblingIds.has(baseSlug)) return baseSlug
  let suffix = 2
  while (siblingIds.has(`${baseSlug}_${suffix}`)) suffix += 1
  return `${baseSlug}_${suffix}`
}

export function CustomizeCustomFieldsBody({
  customFields,
  customFieldKeys,
  savedFieldIds,
  onAddField,
  onUpdateField,
  onMoveField,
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
          {customFields.map((field, index) => {
            const isPersistedId = Boolean(savedFieldIds?.has(field.id))
            return (
              <div
                key={customFieldKeys[index] || `cf-fallback-${index}`}
                className="space-y-3 border border-border bg-surface-raised/50 p-3.5"
              >
                <div className="grid gap-2.5 sm:grid-cols-[1fr_136px_auto]">
                  <Input
                    aria-label={`Custom field ${index + 1} label`}
                    value={field.label}
                    onChange={(e) => {
                      const label = e.target.value
                      const patch: Partial<WidgetCustomField> = isPersistedId
                        ? { label }
                        : { label, id: buildUniqueFieldId(label, index, customFields) }
                      onUpdateField(index, patch)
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
                  <div className="flex items-center justify-end gap-1">
                    {onMoveField && customFields.length > 1 && (
                      <>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          disabled={index === 0}
                          onClick={() => onMoveField(index, -1)}
                          aria-label={`Move field ${field.label || index + 1} up`}
                          className="h-9 w-8 text-muted-foreground"
                        >
                          <ArrowUp className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          disabled={index === customFields.length - 1}
                          onClick={() => onMoveField(index, 1)}
                          aria-label={`Move field ${field.label || index + 1} down`}
                          className="h-9 w-8 text-muted-foreground"
                        >
                          <ArrowDown className="h-3.5 w-3.5" />
                        </Button>
                      </>
                    )}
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
                </div>
                {!field.label.trim() && (
                  <p className="text-xs text-destructive" role="alert">
                    Enter a label for this custom field or remove it before saving.
                  </p>
                )}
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
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
                  <label className="inline-flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={Boolean(field.required)}
                      onChange={(e) => onUpdateField(index, { required: e.target.checked })}
                      className="h-3.5 w-3.5 border"
                    />
                    Required field
                  </label>
                  <span className="font-mono text-[10.5px] text-muted-foreground/80">
                    key: {field.id}
                  </span>
                </div>
              </div>
            )
          })}
        </div>
      ) : (
        <p className="border border-dashed border-border bg-surface-soft px-3.5 py-3 text-xs text-muted-foreground">
          No custom fields yet. Click &quot;Add field&quot; or pick a template from the Templates tab.
        </p>
      )}
    </div>
  )
}
