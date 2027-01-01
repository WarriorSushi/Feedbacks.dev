'use client'

import * as React from 'react'
import { Loader2, RotateCcw, ZoomIn } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { ModalPortal } from '@/components/ui/modal-portal'

const VIEWPORT_SIZE = 224
const OUTPUT_SIZE = 256

interface BoardLogoCropModalProps {
  file: File | null
  busy: boolean
  onCancel: () => void
  onConfirm: (croppedFile: File) => void
}

function clampOffset(offset: number, renderedDim: number): number {
  const maxOffset = Math.max(0, (renderedDim - VIEWPORT_SIZE) / 2)
  return Math.max(-maxOffset, Math.min(maxOffset, offset))
}

export function BoardLogoCropModal({
  file,
  busy,
  onCancel,
  onConfirm,
}: BoardLogoCropModalProps) {
  const [objectUrl, setObjectUrl] = React.useState<string | null>(null)
  const [naturalSize, setNaturalSize] = React.useState<{ w: number; h: number } | null>(null)
  const [zoom, setZoom] = React.useState(1)
  const [pan, setPan] = React.useState({ x: 0, y: 0 })
  const [dragging, setDragging] = React.useState(false)
  const dragOriginRef = React.useRef<{ startClientX: number; startClientY: number; startX: number; startY: number } | null>(null)
  const imgRef = React.useRef<HTMLImageElement | null>(null)

  React.useEffect(() => {
    if (!file) {
      setObjectUrl(null)
      setNaturalSize(null)
      setZoom(1)
      setPan({ x: 0, y: 0 })
      return
    }
    const url = URL.createObjectURL(file)
    setObjectUrl(url)
    setZoom(1)
    setPan({ x: 0, y: 0 })
    return () => {
      URL.revokeObjectURL(url)
    }
  }, [file])

  React.useEffect(() => {
    if (!file) return
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !busy) onCancel()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => {
      document.body.style.overflow = prevOverflow
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [file, busy, onCancel])

  if (!file || !objectUrl) return null

  const baseScale = naturalSize
    ? VIEWPORT_SIZE / Math.min(naturalSize.w, naturalSize.h)
    : 1
  const renderedW = naturalSize ? naturalSize.w * baseScale * zoom : VIEWPORT_SIZE
  const renderedH = naturalSize ? naturalSize.h * baseScale * zoom : VIEWPORT_SIZE
  const clampedX = clampOffset(pan.x, renderedW)
  const clampedY = clampOffset(pan.y, renderedH)

  const handleZoomChange = (nextZoom: number) => {
    setZoom(nextZoom)
    if (naturalSize) {
      const nextW = naturalSize.w * baseScale * nextZoom
      const nextH = naturalSize.h * baseScale * nextZoom
      setPan((prev) => ({
        x: clampOffset(prev.x, nextW),
        y: clampOffset(prev.y, nextH),
      }))
    }
  }

  const handleConfirm = () => {
    if (!imgRef.current || !naturalSize || busy) return
    const canvas = document.createElement('canvas')
    canvas.width = OUTPUT_SIZE
    canvas.height = OUTPUT_SIZE
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const totalScale = baseScale * zoom
    const srcSize = VIEWPORT_SIZE / totalScale
    const drawLeft = (VIEWPORT_SIZE - renderedW) / 2 + clampedX
    const drawTop = (VIEWPORT_SIZE - renderedH) / 2 + clampedY
    const srcX = Math.max(0, Math.min(naturalSize.w - srcSize, -drawLeft / totalScale))
    const srcY = Math.max(0, Math.min(naturalSize.h - srcSize, -drawTop / totalScale))

    ctx.imageSmoothingEnabled = true
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(
      imgRef.current,
      srcX,
      srcY,
      srcSize,
      srcSize,
      0,
      0,
      OUTPUT_SIZE,
      OUTPUT_SIZE,
    )

    canvas.toBlob(
      (blob) => {
        if (!blob) return
        const cropped = new File([blob], 'brand-logo.png', { type: blob.type || 'image/png' })
        onConfirm(cropped)
      },
      'image/png',
      0.95,
    )
  }

  return (
    <ModalPortal>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="board-logo-crop-title"
        className="fixed inset-0 z-[115] flex items-center justify-center bg-black/55 p-4"
        onClick={() => {
          if (!busy) onCancel()
        }}
      >
        <div
          className="max-h-[calc(100dvh-2rem)] w-full max-w-[340px] overflow-y-auto border border-border bg-card p-4 shadow-[var(--shadow-float)]"
          onClick={(e) => e.stopPropagation()}
        >
        <div className="flex items-start justify-between gap-2 border-b border-border pb-2.5">
          <div>
            <h3 id="board-logo-crop-title" className="text-sm font-semibold text-foreground">
              Crop Brand Logo
            </h3>
            <p className="mt-0.5 text-[11px] text-muted-foreground">
              Drag to center and zoom to fit the square badge.
            </p>
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={() => {
              setZoom(1)
              setPan({ x: 0, y: 0 })
            }}
            className="inline-flex items-center gap-1 border border-border bg-surface-raised px-2 py-1 font-mono text-[10px] font-medium text-foreground hover:border-lapis disabled:opacity-50"
          >
            <RotateCcw className="h-2.5 w-2.5" />
            Reset
          </button>
        </div>

        <div className="mt-4 flex justify-center">
          <div
            onPointerDown={(e) => {
              if (!naturalSize) return
              e.preventDefault()
              e.currentTarget.setPointerCapture(e.pointerId)
              dragOriginRef.current = {
                startClientX: e.clientX,
                startClientY: e.clientY,
                startX: clampedX,
                startY: clampedY,
              }
              setDragging(true)
            }}
            onPointerMove={(e) => {
              if (!dragOriginRef.current || !naturalSize) return
              const nextX = dragOriginRef.current.startX + (e.clientX - dragOriginRef.current.startClientX)
              const nextY = dragOriginRef.current.startY + (e.clientY - dragOriginRef.current.startClientY)
              setPan({
                x: clampOffset(nextX, renderedW),
                y: clampOffset(nextY, renderedH),
              })
            }}
            onPointerUp={(e) => {
              dragOriginRef.current = null
              setDragging(false)
              if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                e.currentTarget.releasePointerCapture(e.pointerId)
              }
            }}
            onPointerCancel={() => {
              dragOriginRef.current = null
              setDragging(false)
            }}
            style={{ width: VIEWPORT_SIZE, height: VIEWPORT_SIZE }}
            className={`relative overflow-hidden border border-border bg-surface-inset select-none touch-none ${dragging ? 'cursor-grabbing' : 'cursor-grab'}`}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              ref={imgRef}
              src={objectUrl}
              alt="Logo crop preview"
              draggable={false}
              onLoad={(e) => {
                const img = e.currentTarget
                if (img.naturalWidth > 0 && img.naturalHeight > 0) {
                  setNaturalSize({ w: img.naturalWidth, h: img.naturalHeight })
                }
              }}
              style={{
                width: `${renderedW}px`,
                height: `${renderedH}px`,
                maxWidth: 'none',
                left: '50%',
                top: '50%',
                transform: `translate(calc(-50% + ${clampedX}px), calc(-50% + ${clampedY}px))`,
              }}
              className="pointer-events-none absolute block"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 border-2 border-lapis/70"
            />
          </div>
        </div>

        <div className="mt-4 flex items-center gap-2.5">
          <ZoomIn className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
          <input
            type="range"
            min={1}
            max={3}
            step={0.05}
            value={zoom}
            onChange={(e) => handleZoomChange(Number(e.target.value))}
            aria-label="Logo zoom level"
            className="h-4 w-full cursor-pointer accent-lapis"
          />
          <span className="w-10 shrink-0 text-right font-mono text-[10.5px] text-muted-foreground">
            {zoom.toFixed(1)}x
          </span>
        </div>

        <div className="mt-4 flex items-center justify-end gap-2 border-t border-border pt-3">
          <Button type="button" variant="outline" size="sm" disabled={busy} onClick={onCancel} className="h-8 text-xs">
            Cancel
          </Button>
          <Button type="button" size="sm" disabled={busy || !naturalSize} onClick={handleConfirm} className="h-8 text-xs">
            {busy ? <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" /> : null}
            {busy ? 'Uploading...' : 'Crop & Upload'}
          </Button>
        </div>
      </div>
    </div>
    </ModalPortal>
  )
}
