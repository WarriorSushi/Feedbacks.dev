'use client'

import * as React from 'react'
import { Loader2, Play } from 'lucide-react'
import { MCP_TOOLS } from '@/lib/remote-mcp-spec'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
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
          <select
            id="mcp-playground-tool"
            value={selectedTool}
            onChange={(e) => {
              const name = e.target.value
              setSelectedTool(name)
              setToolArgs(buildPlaygroundDefaultArgs(name, playgroundContext))
              setSelectedTargetId('')
              setToolOutput(null)
            }}
            className="h-9 w-full border border-border bg-background px-2.5 font-mono text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-ring/40"
          >
            {MCP_TOOLS.map((tool) => (
              <option key={tool.name} value={tool.name}>
                {tool.name} ({tool.annotations.readOnlyHint ? 'read' : 'write'})
              </option>
            ))}
          </select>
          <p className="text-xs leading-5 text-muted-foreground">{selectedToolMeta.description}</p>
          <p className="font-mono text-[10px] text-muted-foreground">
            Scopes: {selectedToolMeta.requiredScopes.join(' or ')}
          </p>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="mcp-playground-key" className="text-xs text-muted-foreground">
            Execute as key
          </Label>
          <select
            id="mcp-playground-key"
            aria-label="Run playground as key"
            value={playgroundKeyId}
            onChange={(e) => setPlaygroundKeyId(e.target.value)}
            className="h-9 w-full border border-border bg-background px-2.5 font-mono text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-ring/40"
          >
            <option value="playground-full">Key: Owner Full Access</option>
            {activeKeys.map((k) => (
              <option key={k.id} value={k.id}>
                Key: {k.name} (••••{k.key_last_four})
              </option>
            ))}
          </select>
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
              <select
                id="mcp-playground-record"
                value={selectedTargetId}
                onChange={(e) => {
                  const nextId = e.target.value
                  setSelectedTargetId(nextId)
                  if (nextId) {
                    setToolArgs((prev) => patchPlaygroundTargetId(prev, targetKind, nextId))
                  }
                }}
                className="h-9 w-full border border-border bg-background px-2.5 font-mono text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-ring/40"
              >
                <option value="">Select a {label} to fill ID…</option>
                {records.map((rec) => (
                  <option key={rec.id} value={rec.id}>
                    {rec.status ? `[${rec.status}] ` : ''}{rec.label} ({rec.id.slice(0, 8)})
                  </option>
                ))}
              </select>
            </div>
          )
        })()}

        <div className="space-y-1.5">
          <Label htmlFor="mcp-playground-args" className="font-mono text-xs">
            JSON arguments
          </Label>
          <Textarea
            id="mcp-playground-args"
            value={toolArgs}
            onChange={(e) => setToolArgs(e.target.value)}
            rows={5}
            className="font-mono text-xs"
            placeholder="{}"
          />
        </div>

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
