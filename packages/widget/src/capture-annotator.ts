type ToolKind = 'rect' | 'arrow' | 'blur';

interface DrawOp {
  tool: ToolKind;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

function drawArrow(ctx: CanvasRenderingContext2D, x1: number, y1: number, x2: number, y2: number, color: string) {
  const headLen = Math.max(12, Math.min(22, Math.hypot(x2 - x1, y2 - y1) * 0.25));
  const angle = Math.atan2(y2 - y1, x2 - x1);
  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(x2, y2);
  ctx.lineTo(x2 - headLen * Math.cos(angle - Math.PI / 6), y2 - headLen * Math.sin(angle - Math.PI / 6));
  ctx.lineTo(x2 - headLen * Math.cos(angle + Math.PI / 6), y2 - headLen * Math.sin(angle + Math.PI / 6));
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawBlurRegion(
  ctx: CanvasRenderingContext2D,
  base: HTMLCanvasElement,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
) {
  const rx = Math.max(0, Math.round(Math.min(x1, x2)));
  const ry = Math.max(0, Math.round(Math.min(y1, y2)));
  const rw = Math.min(base.width - rx, Math.round(Math.abs(x2 - x1)));
  const rh = Math.min(base.height - ry, Math.round(Math.abs(y2 - y1)));
  if (rw < 4 || rh < 4) return;

  const block = Math.max(12, Math.round(Math.max(base.width, base.height) / 110));
  const sw = Math.max(1, Math.ceil(rw / block));
  const sh = Math.max(1, Math.ceil(rh / block));
  const off = document.createElement('canvas');
  off.width = sw;
  off.height = sh;
  const octx = off.getContext('2d');
  if (!octx) return;
  octx.imageSmoothingEnabled = true;
  octx.drawImage(base, rx, ry, rw, rh, 0, 0, sw, sh);

  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(off, 0, 0, sw, sh, rx, ry, rw, rh);
  ctx.strokeStyle = 'rgba(26,26,26,0.35)';
  ctx.lineWidth = 1;
  ctx.setLineDash([4, 3]);
  ctx.strokeRect(rx + 0.5, ry + 0.5, rw - 1, rh - 1);
  ctx.restore();
}

function renderOps(
  ctx: CanvasRenderingContext2D,
  base: HTMLCanvasElement,
  ops: DrawOp[],
  preview?: DrawOp | null,
) {
  ctx.clearRect(0, 0, base.width, base.height);
  ctx.drawImage(base, 0, 0);
  const all = preview ? [...ops, preview] : ops;
  for (const op of all) {
    if (op.tool === 'blur') {
      drawBlurRegion(ctx, base, op.x1, op.y1, op.x2, op.y2);
    } else if (op.tool === 'rect') {
      const rx = Math.min(op.x1, op.x2);
      const ry = Math.min(op.y1, op.y2);
      const rw = Math.abs(op.x2 - op.x1);
      const rh = Math.abs(op.y2 - op.y1);
      if (rw >= 3 && rh >= 3) {
        ctx.save();
        ctx.strokeStyle = '#E11D48';
        ctx.lineWidth = 3;
        ctx.strokeRect(rx, ry, rw, rh);
        ctx.restore();
      }
    } else if (op.tool === 'arrow') {
      if (Math.hypot(op.x2 - op.x1, op.y2 - op.y1) >= 6) {
        drawArrow(ctx, op.x1, op.y1, op.x2, op.y2, '#E11D48');
      }
    }
  }
}

function makeBtn(label: string, primary = false): HTMLButtonElement {
  const b = document.createElement('button');
  b.type = 'button';
  b.textContent = label;
  b.style.cssText = primary
    ? 'background:#E11D48;color:#fff;border:1px solid #BE123C;padding:6px 12px;border-radius:6px;font:600 12px/1.2 -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;cursor:pointer;'
    : 'background:#fff;color:#18181b;border:1px solid #d4d4d8;padding:6px 10px;border-radius:6px;font:500 12px/1.2 -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;cursor:pointer;';
  return b;
}

export async function annotateScreenshotCanvas(source: HTMLCanvasElement): Promise<HTMLCanvasElement | null> {
  if (typeof document === 'undefined' || !document.body) return source;

  const base = document.createElement('canvas');
  base.width = source.width;
  base.height = source.height;
  const bctx = base.getContext('2d');
  if (!bctx) return source;
  bctx.drawImage(source, 0, 0);

  return new Promise<HTMLCanvasElement | null>((resolve) => {
    const ops: DrawOp[] = [];
    let activeTool: ToolKind = 'rect';
    let dragging: DrawOp | null = null;
    const prevFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;

    const overlay = document.createElement('div');
    overlay.setAttribute('data-feedbacks-capture-exclude', 'true');
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    overlay.setAttribute('aria-label', 'Annotate screenshot');
    overlay.style.cssText =
      'position:fixed;inset:0;z-index:2147483647;background:rgba(15,15,18,0.84);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;padding:16px;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;';

    const toolbar = document.createElement('div');
    toolbar.style.cssText =
      'display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px;width:min(96vw,1080px);background:#faf9f5;border:1px solid #27272a;border-radius:10px;padding:8px 12px;box-shadow:0 12px 32px rgba(0,0,0,0.35);';

    const toolGroup = document.createElement('div');
    toolGroup.style.cssText = 'display:flex;flex-wrap:wrap;align-items:center;gap:6px;';

    const hint = document.createElement('span');
    hint.textContent = 'Drag to highlight, point, or blur PII';
    hint.style.cssText = 'font-size:12px;color:#52525b;margin-right:6px;';
    toolGroup.appendChild(hint);

    const toolButtons: Record<ToolKind, HTMLButtonElement> = {
      rect: makeBtn('Box'),
      arrow: makeBtn('Arrow'),
      blur: makeBtn('Blur PII'),
    };

    const syncToolStyles = () => {
      (Object.keys(toolButtons) as ToolKind[]).forEach((k) => {
        const active = k === activeTool;
        toolButtons[k].setAttribute('aria-pressed', String(active));
        toolButtons[k].style.background = active ? '#18181b' : '#faf9f5';
        toolButtons[k].style.color = active ? '#faf9f5' : '#18181b';
        toolButtons[k].style.borderColor = active ? '#18181b' : '#d4d4d8';
      });
    };

    (Object.keys(toolButtons) as ToolKind[]).forEach((k) => {
      toolButtons[k].onclick = () => {
        activeTool = k;
        syncToolStyles();
      };
      toolGroup.appendChild(toolButtons[k]);
    });

    const undoBtn = makeBtn('Undo');
    toolGroup.appendChild(undoBtn);

    const actionGroup = document.createElement('div');
    actionGroup.style.cssText = 'display:flex;align-items:center;gap:6px;';
    const cancelBtn = makeBtn('Cancel');
    const skipBtn = makeBtn('Use Original');
    const doneBtn = makeBtn('Attach Screenshot', true);
    actionGroup.append(cancelBtn, skipBtn, doneBtn);

    toolbar.append(toolGroup, actionGroup);

    const stage = document.createElement('div');
    stage.style.cssText =
      'max-width:96vw;max-height:calc(100vh - 108px);overflow:hidden;border-radius:8px;border:1px solid #3f3f46;background:#09090b;display:flex;align-items:center;justify-content:center;';

    const canvas = document.createElement('canvas');
    canvas.width = base.width;
    canvas.height = base.height;
    canvas.style.cssText = 'display:block;max-width:94vw;max-height:calc(100vh - 116px);width:auto;height:auto;cursor:crosshair;touch-action:none;';
    const ctx = canvas.getContext('2d');
    if (ctx) renderOps(ctx, base, ops);
    stage.appendChild(canvas);

    overlay.append(toolbar, stage);
    document.body.appendChild(overlay);
    syncToolStyles();
    doneBtn.focus();

    const toCanvasCoords = (ev: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      const sx = canvas.width / Math.max(1, rect.width);
      const sy = canvas.height / Math.max(1, rect.height);
      return {
        x: Math.max(0, Math.min(canvas.width, (ev.clientX - rect.left) * sx)),
        y: Math.max(0, Math.min(canvas.height, (ev.clientY - rect.top) * sy)),
      };
    };

    const cleanup = (result: HTMLCanvasElement | null) => {
      window.removeEventListener('keydown', onKeyDown, true);
      overlay.remove();
      if (prevFocus?.isConnected) prevFocus.focus();
      resolve(result);
    };

    const onKeyDown = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') {
        ev.preventDefault();
        ev.stopPropagation();
        ev.stopImmediatePropagation();
        cleanup(null);
      } else if ((ev.metaKey || ev.ctrlKey) && !ev.shiftKey && ev.key.toLowerCase() === 'z') {
        ev.preventDefault();
        ev.stopPropagation();
        if (ops.pop() && ctx) renderOps(ctx, base, ops);
      } else if (ev.key === 'Tab') {
        const btns = Array.from(overlay.querySelectorAll<HTMLButtonElement>('button:not([disabled])'));
        if (!btns.length) return;
        const first = btns[0], last = btns[btns.length - 1];
        if (ev.shiftKey && (document.activeElement === first || !overlay.contains(document.activeElement))) {
          ev.preventDefault();
          last.focus();
        } else if (!ev.shiftKey && (document.activeElement === last || !overlay.contains(document.activeElement))) {
          ev.preventDefault();
          first.focus();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown, true);

    canvas.addEventListener('pointerdown', (ev) => {
      const p = toCanvasCoords(ev);
      dragging = { tool: activeTool, x1: p.x, y1: p.y, x2: p.x, y2: p.y };
      canvas.setPointerCapture?.(ev.pointerId);
    });
    canvas.addEventListener('pointermove', (ev) => {
      if (!dragging || !ctx) return;
      const p = toCanvasCoords(ev);
      dragging.x2 = p.x;
      dragging.y2 = p.y;
      renderOps(ctx, base, ops, dragging);
    });
    const finishDrag = () => {
      if (!dragging || !ctx) return;
      const dist = Math.hypot(dragging.x2 - dragging.x1, dragging.y2 - dragging.y1);
      if (dist >= 6) ops.push(dragging);
      dragging = null;
      renderOps(ctx, base, ops);
    };
    canvas.addEventListener('pointerup', finishDrag);
    canvas.addEventListener('pointercancel', finishDrag);

    undoBtn.onclick = () => {
      if (ops.pop() && ctx) renderOps(ctx, base, ops);
    };
    cancelBtn.onclick = () => cleanup(null);
    skipBtn.onclick = () => cleanup(base);
    doneBtn.onclick = () => {
      if (ctx) renderOps(ctx, base, ops);
      cleanup(canvas);
    };
  });
}
