'use client'

import * as React from 'react'
import { Loader2, Play } from 'lucide-react'
import { MCP_TOOLS } from '@/lib/remote-mcp-spec'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { CustomSelect } from '@/components/ui/custom-select'
import { CopyButton } from '@/components/copy-button'
import { Label } from '@/components/ui/label'
import { RightDrawer } from '@/components/ui/right-drawer'
import { SendTestFeedbackButton } from '@/components/send-test-feedback-button'
import { Textarea } from '@/components/ui/textarea'
import {
  buildPlaygroundDefaultArgs,
  classifyMcpOutput,
  getPlaygroundTargetKind,
  patchPlaygroundTargetId,
  type PlaygroundContext,
} from '@/lib/mcp-playground'
import type { ProjectApiKeySummary } from '@/lib/types'

interface ApiDocsPlaygroundDrawerProps {
  open: boolean
  onClose: () => void
  projectId: string
  projectName: string
  activeKeys: ProjectApiKeySummary[]
  playgroundContext: PlaygroundContext
  selectedTool: string
  setSelectedTool: (name: string) => void
  playgroundKeyId: string
  setPlaygroundKeyId: (id: string) => void
  toolArgs: string
  setToolArgs: React.Dispatch<React.SetStateAction<string>>
  selectedTargetId: string
  setSelectedTargetId: (id: string) => void
  runningTool: boolean
  toolOutput: { durationMs: number; isError: boolean; payload: string } | null
  setToolOutput: (output: { durationMs: number; isError: boolean; payload: string } | null) => void
  onRunPlayground: () => void
  onRefreshContext: () => Promise<PlaygroundContext | undefined>
}

export function ApiDocsPlaygroundDrawer({
  open,
  onClose,
  projectId,
  projectName,
  activeKeys,
  playgroundContext,
  selectedTool,
  setSelectedTool,
  playgroundKeyId,
  setPlaygroundKeyId,
  toolArgs,
  setToolArgs,
  selectedTargetId,
  setSelectedTargetId,
  runningTool,
  toolOutput,
  setToolOutput,
  onRunPlayground,
  onRefreshContext,
}: ApiDocsPlaygroundDrawerProps) {
  const selectedToolMeta = MCP_TOOLS.find((t) => t.name === selectedTool) || MCP_TOOLS[0]

  return (
    <RightDrawer
      open={open}
      onClose={onClose}
      size="lg"
      eyebrow={`${projectName} · Streamable HTTP`}
      title="Live MCP Playground"
      description={`Run any of the ${MCP_TOOLS.length} Remote MCP tools against your live project without leaving the console.`}
      footer={
        <div className="flex w-full items-center justify-between gap-2">
          <span className="truncate font-mono text-[11px] text-muted-foreground">
            tools/call · {selectedTool}
          </span>
          <div className="flex items-center gap-2">
            <Button type="button" variant="outline" size="sm" onClick={onClose}>
              Close
            </Button>
            <Button size="sm" onClick={onRunPlayground} disabled={runningTool} className="gap-1.5">
              {runningTool ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Play className="h-3.5 w-3.5" />}
              Run tool
            </Button>
          </div>
        </div>
      }
    >
      <div className="space-y-4">
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <Label htmlFor="mcp-playground-tool" className="text-xs text-muted-foreground">
              MCP tool ({MCP_TOOLS.length} available)
            </Label>
            <Badge variant={selectedToolMeta.annotations.readOnlyHint ? 'secondary' : 'outline'} className="font-mono text-[10px]">
              {selectedToolMeta.annotations.readOnlyHint ? 'READ-ONLY' : selectedToolMeta.annotations.destructiveHint ? 'WRITE · NOTIFIES' : 'WRITE'}
            </Badge>
          </div>
          <CustomSelect
            id="mcp-playground-tool"
            ariaLabel="MCP tool"
            mono
            value={selectedTool}
            onChange={(name) => {
              setSelectedTool(name)
              setToolArgs(buildPlaygroundDefaultArgs(name, playgroundContext))
              setSelectedTargetId('')
              setToolOutput(null)
            }}
            options={MCP_TOOLS.map((tool) => ({
              value: tool.name,
              label: `${tool.name} (${tool.annotations.readOnlyHint ? 'read' : 'write'})`,
            }))}
          />
          <p className="text-xs leading-5 text-muted-foreground">{selectedToolMeta.description}</p>
          <p className="font-mono text-[10px] text-muted-foreground">
            Scopes: {selectedToolMeta.requiredScopes.join(' or ')}
          </p>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="mcp-playground-key" className="text-xs text-muted-foreground">
            Execute as key
          </Label>
          <CustomSelect
            id="mcp-playground-key"
            ariaLabel="Run playground as key"
            mono
            value={playgroundKeyId}
            onChange={setPlaygroundKeyId}
            options={[
              { value: 'playground-full', label: 'Key: Owner Full Access' },
              ...activeKeys.map((k) => ({
                value: k.id,
                label: `Key: ${k.name} (••••${k.key_last_four})`,
              })),
            ]}
          />
        </div>

        {(() => {
          const targetKind = getPlaygroundTargetKind(selectedTool)
          if (!targetKind) return null
          const records =
            targetKind === 'signal_id'
              ? playgroundContext.signals
              : targetKind === 'update_id'
                ? playgroundContext.updates
                : playgroundContext.feedback
          const label =
            targetKind === 'signal_id'
              ? 'signal'
              : targetKind === 'update_id'
                ? 'release note'
                : 'feedback item'
          if (records.length === 0) {
            return targetKind === 'update_id' ? (
              <p className="border border-dashed border-border bg-surface-raised/50 px-3 py-2 text-xs text-muted-foreground">
                No saved release notes yet. Running this tool will create and publish a new note from the JSON title and body below.
              </p>
            ) : (
              <div className="flex flex-col gap-2 border border-dashed border-border bg-surface-raised/50 p-3 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-xs text-muted-foreground">
                  No {label} found in this project yet. Send a quick live test bug to auto-populate real IDs.
                </p>
                <SendTestFeedbackButton
                  projectId={projectId}
                  variant="compact"
                  className="sm:w-auto"
                  onCreated={(created) => {
                    void onRefreshContext().then((nextCtx) => {
                      if (targetKind === 'feedback_id' || targetKind === 'feedback_ids') {
                        setSelectedTargetId(created.id)
                        setToolArgs((prev) => patchPlaygroundTargetId(prev, targetKind, created.id))
                      } else if (nextCtx) {
                        setToolArgs(buildPlaygroundDefaultArgs(selectedTool, nextCtx))
                      }
                    })
                  }}
                />
              </div>
            )
          }
          return (
            <div className="space-y-1.5">
              <Label htmlFor="mcp-playground-record" className="text-xs text-muted-foreground">
                Use real project record ({label})
              </Label>
              <CustomSelect
                id="mcp-playground-record"
                ariaLabel={`Use real project record (${label})`}
                mono
                value={selectedTargetId}
                placeholder={`Select a ${label} to fill ID...`}
                onChange={(nextId) => {
                  setSelectedTargetId(nextId)
                  if (nextId) {
                    setToolArgs((prev) => patchPlaygroundTargetId(prev, targetKind, nextId))
                  }
                }}
                options={[
                  { value: '', label: `Select a ${label} to fill ID...` },
                  ...records.map((rec) => ({
                    value: rec.id,
                    label: `${rec.status ? `[${rec.status}] ` : ''}${rec.label} (${rec.id.slice(0, 8)})`,
                  })),
                ]}
              />
            </div>
          )
        })()}

        {(() => {
          let jsonError = ''
          try {
            const parsed = JSON.parse(toolArgs || '{}')
            if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
              jsonError = 'Arguments must be a JSON object.'
            }
          } catch {
            jsonError = 'Invalid JSON syntax.'
          }

          return (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <Label htmlFor="mcp-playground-args" className="font-mono text-xs">
                  JSON arguments <span className="text-[10px] text-muted-foreground">(Cmd/Ctrl+Enter to run)</span>
                </Label>
                <button
                  type="button"
                  disabled={Boolean(jsonError)}
                  onClick={() => {
                    try {
                      setToolArgs(JSON.stringify(JSON.parse(toolArgs || '{}'), null, 2))
                    } catch {
                      // Ignore malformed JSON
                    }
                  }}
                  className="font-mono text-[10.5px] font-medium text-lapis hover:underline disabled:cursor-not-allowed disabled:opacity-40"
                >
                  Format JSON
                </button>
              </div>
              <Textarea
                id="mcp-playground-args"
                value={toolArgs}
                onChange={(e) => setToolArgs(e.target.value)}
                onKeyDown={(e) => {
                  if ((e.metaKey || e.ctrlKey) && e.key === 'Enter' && !runningTool && !jsonError) {
                    e.preventDefault()
                    onRunPlayground()
                  }
                }}
                rows={5}
                className="font-mono text-xs"
                placeholder="{}"
              />
              {jsonError && (
                <p role="alert" className="font-mono text-[11px] text-destructive">
                  {jsonError}
                </p>
              )}
            </div>
          )
        })()}

        {toolOutput && (() => {
          const outputKind = classifyMcpOutput(toolOutput.isError, toolOutput.payload)
          return (
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2">
                  <Badge
                    variant={outputKind === 'ok' ? 'secondary' : 'destructive'}
                    className="font-mono text-[10px]"
                  >
                    {outputKind === 'ok' ? '200 OK' : outputKind === 'scope_denied' ? 'SCOPE DENIED' : 'TOOL ERROR'}
                  </Badge>
                  <span className="font-mono text-[11px] text-muted-foreground">{toolOutput.durationMs}ms</span>
                </div>
                <CopyButton value={toolOutput.payload} variant="ghost" size="sm" />
              </div>
              <pre className="max-h-80 overflow-auto whitespace-pre-wrap break-words border border-border bg-surface-raised p-3 font-mono text-xs leading-5">
                {toolOutput.payload}
              </pre>
            </div>
          )
        })()}
      </div>
    </RightDrawer>
  )
}
