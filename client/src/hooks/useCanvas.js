import { useCallback, useEffect, useRef, useState } from 'react';

const MIN_SCALE = 0.25;
const MAX_SCALE = 4.0;
const GRID_SPACING = 24;

function clampScale(scale) {
  return Math.min(MAX_SCALE, Math.max(MIN_SCALE, scale));
}

export function generateElementId() {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return `el-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

function getElementBounds(el) {
  const d = el.data || {};
  if (el.type === 'stroke') {
    const pts = d.points || [];
    if (pts.length === 0) return { x: 0, y: 0, w: 0, h: 0 };
    let minX = pts[0].x;
    let minY = pts[0].y;
    let maxX = pts[0].x;
    let maxY = pts[0].y;
    for (const p of pts) {
      if (p.x < minX) minX = p.x;
      if (p.y < minY) minY = p.y;
      if (p.x > maxX) maxX = p.x;
      if (p.y > maxY) maxY = p.y;
    }
    return { x: minX, y: minY, w: maxX - minX, h: maxY - minY };
  }
  if (el.type === 'line') {
    const minX = Math.min(d.x1, d.x2);
    const minY = Math.min(d.y1, d.y2);
    const maxX = Math.max(d.x1, d.x2);
    const maxY = Math.max(d.y1, d.y2);
    return { x: minX, y: minY, w: maxX - minX, h: maxY - minY };
  }
  if (el.type === 'rect' || el.type === 'circle' || el.type === 'note' || el.type === 'frame') {
    const x = d.w < 0 ? d.x + d.w : d.x;
    const y = d.h < 0 ? d.y + d.h : d.y;
    return { x, y, w: Math.abs(d.w || 200), h: Math.abs(d.h || 200) };
  }
  if (el.type === 'text') {
    const lines = (d.text || '').split('\n');
    const maxLen = Math.max(...lines.map((l) => l.length), 4);
    const fontSize = Math.max(20, (d.size || 4) * 5 + 12);
    return {
      x: d.x,
      y: d.y - fontSize * 0.85,
      w: maxLen * fontSize * 0.48,
      h: lines.length * fontSize * 1.2,
    };
  }
  return { x: 0, y: 0, w: 0, h: 0 };
}

function pointToSegmentDistance(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  if (dx === 0 && dy === 0) return Math.hypot(px - x1, py - y1);
  const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

function hitTestElement(el, wx, wy, tolerance = 10) {
  if (el.type === 'note') return false; // Notes are DOM elements handled directly
  const d = el.data || {};
  const pad = Math.max(tolerance, (d.size || 4) / 2 + 6);

  if (el.type === 'stroke') {
    const pts = d.points || [];
    for (let i = 0; i < pts.length; i += 1) {
      if (i === 0) {
        if (Math.hypot(wx - pts[0].x, wy - pts[0].y) <= pad) return true;
      } else {
        const dist = pointToSegmentDistance(
          wx,
          wy,
          pts[i - 1].x,
          pts[i - 1].y,
          pts[i].x,
          pts[i].y
        );
        if (dist <= pad) return true;
      }
    }
    return false;
  }

  if (el.type === 'line') {
    return pointToSegmentDistance(wx, wy, d.x1, d.y1, d.x2, d.y2) <= pad;
  }

  const b = getElementBounds(el);
  return wx >= b.x - pad && wx <= b.x + b.w + pad && wy >= b.y - pad && wy <= b.y + b.h + pad;
}

function translateElementData(el, dx, dy) {
  const d = el.data || {};
  if (el.type === 'stroke') {
    return {
      ...d,
      points: (d.points || []).map((p) => ({ x: p.x + dx, y: p.y + dy })),
    };
  }
  if (el.type === 'line') {
    return {
      ...d,
      x1: d.x1 + dx,
      y1: d.y1 + dy,
      x2: d.x2 + dx,
      y2: d.y2 + dy,
    };
  }
  return {
    ...d,
    x: (d.x || 0) + dx,
    y: (d.y || 0) + dy,
  };
}

function resolveInkColor(rawColor, isDark) {
  const color = rawColor || '#1E1E24';
  if (isDark && color.toUpperCase() === '#1E1E24') return '#F2F2F7';
  if (!isDark && color.toUpperCase() === '#F2F2F7') return '#1E1E24';
  return color;
}

function drawElementOnContext(ctx, el, isDark = false) {
  if (!el || el.deleted || el.type === 'note') return;
  const d = el.data || {};
  const ink = resolveInkColor(d.color, isDark);
  ctx.save();
  ctx.strokeStyle = ink;
  ctx.fillStyle = ink;
  ctx.lineWidth = d.size || 4;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (el.type === 'stroke') {
    const pts = d.points || [];
    if (pts.length === 1) {
      ctx.beginPath();
      ctx.arc(pts[0].x, pts[0].y, (d.size || 4) / 2, 0, Math.PI * 2);
      ctx.fill();
    } else if (pts.length > 1) {
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      for (let i = 1; i < pts.length - 1; i += 1) {
        const midX = (pts[i].x + pts[i + 1].x) / 2;
        const midY = (pts[i].y + pts[i + 1].y) / 2;
        ctx.quadraticCurveTo(pts[i].x, pts[i].y, midX, midY);
      }
      const last = pts[pts.length - 1];
      ctx.lineTo(last.x, last.y);
      ctx.stroke();
    }
  } else if (el.type === 'line') {
    ctx.beginPath();
    ctx.moveTo(d.x1, d.y1);
    ctx.lineTo(d.x2, d.y2);
    ctx.stroke();
  } else if (el.type === 'rect') {
    ctx.beginPath();
    ctx.strokeRect(d.x, d.y, d.w, d.h);
  } else if (el.type === 'circle') {
    const cx = d.x + d.w / 2;
    const cy = d.y + d.h / 2;
    const rx = Math.abs(d.w) / 2;
    const ry = Math.abs(d.h) / 2;
    ctx.beginPath();
    ctx.ellipse(cx, cy, Math.max(rx, 0.5), Math.max(ry, 0.5), 0, 0, Math.PI * 2);
    ctx.stroke();
  } else if (el.type === 'text') {
    const fontSize = Math.max(20, (d.size || 4) * 5 + 12);
    ctx.font = `500 ${fontSize}px "Caveat", "Patrick Hand", cursive`;
    const lines = (d.text || '').split('\n');
    lines.forEach((line, idx) => {
      ctx.fillText(line, d.x, d.y + idx * fontSize * 1.2);
    });
  } else if (el.type === 'frame') {
    // Frame: dashed border in purple + semi-transparent fill + label
    const frameX = d.w < 0 ? d.x + d.w : d.x;
    const frameY = d.h < 0 ? d.y + d.h : d.y;
    const frameW = Math.abs(d.w || 400);
    const frameH = Math.abs(d.h || 300);
    const FRAME_COLOR = '#7C5CFF';

    // Semi-transparent fill
    ctx.fillStyle = isDark ? 'rgba(124,92,255,0.06)' : 'rgba(124,92,255,0.04)';
    ctx.fillRect(frameX, frameY, frameW, frameH);

    // Dashed border
    ctx.strokeStyle = FRAME_COLOR;
    ctx.lineWidth = 2;
    ctx.setLineDash([10, 6]);
    ctx.strokeRect(frameX, frameY, frameW, frameH);
    ctx.setLineDash([]);

    // Label badge at top-left
    const label = d.label || 'Frame';
    const fontSize = 13;
    ctx.font = `600 ${fontSize}px "Inter", sans-serif`;
    const textMetrics = ctx.measureText(label);
    const badgeW = textMetrics.width + 16;
    const badgeH = 22;
    const badgeX = frameX;
    const badgeY = frameY - badgeH;

    ctx.fillStyle = FRAME_COLOR;
    ctx.beginPath();
    ctx.roundRect(badgeX, badgeY, badgeW, badgeH, [4, 4, 0, 0]);
    ctx.fill();

    ctx.fillStyle = '#FFFFFF';
    ctx.fillText(label, badgeX + 8, badgeY + badgeH - 5);
  }

  ctx.restore();
}

export function useCanvas({
  canvasRef,
  stageRef,
  ready,
  isDark = false,
  elements,
  setElements,
  activeTool,
  color,
  brushSize,
  noteColor,
  isViewOnly,
  userName,
  selectedId,
  setSelectedId,
  onStartTextInput,
  emit,
  onSavedFeedback,
}) {
  const [viewport, setViewport] = useState({ x: 0, y: 0, scale: 1 });
  const viewportRef = useRef(viewport);
  viewportRef.current = viewport;

  const elementsRef = useRef(elements);
  elementsRef.current = elements;

  const liveStrokesRef = useRef(new Map());
  const localDraftRef = useRef(null);
  const spacePressedRef = useRef(false);
  const activePointersRef = useRef(new Map());
  const pinchStateRef = useRef(null);

  const interactionRef = useRef({
    mode: null, // 'pan' | 'draw' | 'shape' | 'move' | 'erase'
    startScreen: { x: 0, y: 0 },
    startWorld: { x: 0, y: 0 },
    lastWorld: { x: 0, y: 0 },
    panStartViewport: { x: 0, y: 0 },
    movingElementId: null,
    initialElementData: null,
  });

  const lastCursorEmitRef = useRef(0);
  const lastStrokeEmitRef = useRef(0);
  const strokeBufferRef = useRef([]);

  // Per-user undo/redo stacks
  const undoStackRef = useRef([]);
  const redoStackRef = useRef([]);
  const [historyCounts, setHistoryCounts] = useState({ undo: 0, redo: 0 });

  const syncHistoryCounts = useCallback(() => {
    setHistoryCounts({
      undo: undoStackRef.current.length,
      redo: redoStackRef.current.length,
    });
  }, []);

  const pushUndo = useCallback(
    (entry) => {
      undoStackRef.current.push(entry);
      redoStackRef.current = [];
      syncHistoryCounts();
    },
    [syncHistoryCounts]
  );

  const screenToWorld = useCallback((sx, sy) => {
    const vp = viewportRef.current;
    return {
      x: (sx - vp.x) / vp.scale,
      y: (sy - vp.y) / vp.scale,
    };
  }, []);

  const zoomAtPoint = useCallback((nextScale, sx, sy) => {
    const clamped = clampScale(nextScale);
    setViewport((prev) => {
      const worldX = (sx - prev.x) / prev.scale;
      const worldY = (sy - prev.y) / prev.scale;
      return {
        scale: clamped,
        x: sx - worldX * clamped,
        y: sy - worldY * clamped,
      };
    });
  }, []);

  const zoomStep = useCallback(
    (factor) => {
      const stage = stageRef.current;
      const rect = stage ? stage.getBoundingClientRect() : { width: 800, height: 600 };
      zoomAtPoint(viewportRef.current.scale * factor, rect.width / 2, rect.height / 2);
    },
    [stageRef, zoomAtPoint]
  );

  const resetZoom = useCallback(() => {
    const stage = stageRef.current;
    const rect = stage ? stage.getBoundingClientRect() : { width: 800, height: 600 };
    zoomAtPoint(1, rect.width / 2, rect.height / 2);
  }, [stageRef, zoomAtPoint]);

  const fitToScreen = useCallback(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const rect = stage.getBoundingClientRect();
    const active = elementsRef.current.filter((e) => !e.deleted);
    if (active.length === 0) {
      setViewport({ x: 0, y: 0, scale: 1 });
      return;
    }

    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;

    active.forEach((el) => {
      const b = getElementBounds(el);
      minX = Math.min(minX, b.x);
      minY = Math.min(minY, b.y);
      maxX = Math.max(maxX, b.x + b.w);
      maxY = Math.max(maxY, b.y + b.h);
    });

    const contentW = Math.max(maxX - minX, 100);
    const contentH = Math.max(maxY - minY, 100);
    const padding = 80;
    const scale = clampScale(
      Math.min(
        (rect.width - padding * 2) / contentW,
        (rect.height - padding * 2) / contentH,
        1.5
      )
    );

    const centerX = (minX + maxX) / 2;
    const centerY = (minY + maxY) / 2;
    setViewport({
      scale,
      x: rect.width / 2 - centerX * scale,
      y: rect.height / 2 - centerY * scale,
    });
  }, [stageRef]);

  // Render dotted grid, persisted elements, live remote/local strokes, and selection box
  const render = useCallback(() => {
    const canvas = canvasRef.current;
    const stage = stageRef.current;
    if (!canvas) return;
    const dpr = window.devicePixelRatio || 1;
    if (stage) {
      const rect = stage.getBoundingClientRect();
      const targetW = Math.max(1, Math.floor(rect.width * dpr));
      const targetH = Math.max(1, Math.floor(rect.height * dpr));
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }
    }
    const ctx = canvas.getContext('2d');
    const width = canvas.width / dpr;
    const height = canvas.height / dpr;
    const vp = viewportRef.current;

    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Fill canvas background
    ctx.fillStyle = isDark ? '#121318' : '#F7F7F8';
    ctx.fillRect(0, 0, width, height);

    // Draw infinite world-space dotted grid
    const step = GRID_SPACING * vp.scale;
    if (step >= 6) {
      const offsetX = ((vp.x % step) + step) % step;
      const offsetY = ((vp.y % step) + step) % step;
      ctx.fillStyle = isDark ? '#2A2C38' : '#D6D6DF';
      const dotRadius = Math.max(0.8, Math.min(1.5, vp.scale * 1.1));
      for (let x = offsetX; x < width; x += step) {
        for (let y = offsetY; y < height; y += step) {
          ctx.beginPath();
          ctx.arc(x, y, dotRadius, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    // Apply world-to-screen transform
    ctx.translate(vp.x, vp.y);
    ctx.scale(vp.scale, vp.scale);

    for (const el of elementsRef.current) {
      drawElementOnContext(ctx, el, isDark);
    }

    // Draw remote in-progress strokes
    for (const stroke of liveStrokesRef.current.values()) {
      drawElementOnContext(ctx, stroke, isDark);
    }

    // Draw local in-progress stroke or shape
    if (localDraftRef.current) {
      drawElementOnContext(ctx, localDraftRef.current, isDark);
    }

    // Draw selection outline for non-note selected element
    if (selectedId) {
      const selected = elementsRef.current.find(
        (e) => e.elementId === selectedId && !e.deleted && e.type !== 'note'
      );
      if (selected) {
        const b = getElementBounds(selected);
        const pad = 8;
        ctx.save();
        ctx.strokeStyle = '#7C5CFF';
        ctx.lineWidth = 1.5 / vp.scale;
        ctx.setLineDash([6 / vp.scale, 4 / vp.scale]);
        ctx.strokeRect(b.x - pad, b.y - pad, b.w + pad * 2, b.h + pad * 2);
        ctx.restore();
      }
    }

    ctx.restore();
  }, [canvasRef, stageRef, selectedId, isDark]);

  // Resize canvas cleanly when stage dimensions change
  useEffect(() => {
    const stage = stageRef.current;
    const canvas = canvasRef.current;
    if (!stage || !canvas) return undefined;

    function handleResize() {
      const rect = stage.getBoundingClientRect();
      const dpr = window.devicePixelRatio || 1;
      canvas.width = Math.max(1, Math.floor(rect.width * dpr));
      canvas.height = Math.max(1, Math.floor(rect.height * dpr));
      render();
    }

    handleResize();
    const observer = new ResizeObserver(handleResize);
    observer.observe(stage);
    return () => observer.disconnect();
  }, [stageRef, canvasRef, ready, render]);

  // Re-render whenever elements or viewport change
  useEffect(() => {
    render();
  }, [elements, viewport, selectedId, render]);

  // Spacebar temporary pan shortcut
  useEffect(() => {
    function onKeyDown(e) {
      if (e.code === 'Space' && !['INPUT', 'TEXTAREA'].includes(document.activeElement?.tagName)) {
        spacePressedRef.current = true;
      }
    }
    function onKeyUp(e) {
      if (e.code === 'Space') {
        spacePressedRef.current = false;
      }
    }
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, []);

  const handleRemoteStroke = useCallback(
    (payload) => {
      const { elementId, points, color: strokeColor, size, done } = payload || {};
      if (!elementId) return;
      if (done) {
        liveStrokesRef.current.delete(elementId);
        render();
        return;
      }
      const existing = liveStrokesRef.current.get(elementId) || {
        elementId,
        type: 'stroke',
        data: { points: [], color: strokeColor, size },
      };
      existing.data.points = existing.data.points.concat(points || []);
      liveStrokesRef.current.set(elementId, existing);
      render();
    },
    [render]
  );

  const commitNewElement = useCallback(
    (element) => {
      setElements((prev) => [...prev, element]);
      pushUndo({ op: 'add', elementId: element.elementId });
      emit('element-add', {
        elementId: element.elementId,
        type: element.type,
        data: element.data,
      });
      onSavedFeedback?.();
    },
    [setElements, pushUndo, emit, onSavedFeedback]
  );

  const deleteElementById = useCallback(
    (elementId) => {
      if (isViewOnly || !elementId) return;
      setElements((prev) =>
        prev.map((el) => (el.elementId === elementId ? { ...el, deleted: true } : el))
      );
      if (selectedId === elementId) {
        setSelectedId(null);
      }
      pushUndo({ op: 'delete', elementId });
      emit('element-delete', { elementId });
      onSavedFeedback?.();
    },
    [isViewOnly, setElements, selectedId, setSelectedId, pushUndo, emit, onSavedFeedback]
  );

  const undo = useCallback(() => {
    if (isViewOnly || undoStackRef.current.length === 0) return;
    const action = undoStackRef.current.pop();
    redoStackRef.current.push(action);
    syncHistoryCounts();

    if (action.op === 'add') {
      setElements((prev) =>
        prev.map((el) => (el.elementId === action.elementId ? { ...el, deleted: true } : el))
      );
    } else if (action.op === 'delete') {
      setElements((prev) =>
        prev.map((el) => (el.elementId === action.elementId ? { ...el, deleted: false } : el))
      );
    } else if (action.op === 'update') {
      setElements((prev) =>
        prev.map((el) =>
          el.elementId === action.elementId ? { ...el, data: action.prevData } : el
        )
      );
    }

    emit('undo', action);
    onSavedFeedback?.();
  }, [isViewOnly, syncHistoryCounts, setElements, emit, onSavedFeedback]);

  const redo = useCallback(() => {
    if (isViewOnly || redoStackRef.current.length === 0) return;
    const action = redoStackRef.current.pop();
    undoStackRef.current.push(action);
    syncHistoryCounts();

    if (action.op === 'add') {
      setElements((prev) =>
        prev.map((el) => (el.elementId === action.elementId ? { ...el, deleted: false } : el))
      );
    } else if (action.op === 'delete') {
      setElements((prev) =>
        prev.map((el) => (el.elementId === action.elementId ? { ...el, deleted: true } : el))
      );
    } else if (action.op === 'update') {
      setElements((prev) =>
        prev.map((el) =>
          el.elementId === action.elementId ? { ...el, data: action.nextData } : el
        )
      );
    }

    emit('redo', action);
    onSavedFeedback?.();
  }, [isViewOnly, syncHistoryCounts, setElements, emit, onSavedFeedback]);

  const getStageCoords = (e) => {
    const rect = canvasRef.current.getBoundingClientRect();
    return {
      sx: e.clientX - rect.left,
      sy: e.clientY - rect.top,
    };
  };

  const handlePointerDown = useCallback(
    (e) => {
      if (!canvasRef.current) return;
      const { sx, sy } = getStageCoords(e);

      // Open inline text input without capturing pointer so the textarea keeps focus
      if (activeTool === 'text' && !spacePressedRef.current && e.button !== 1 && !isViewOnly) {
        e.preventDefault();
        const worldPt = screenToWorld(sx, sy);
        onStartTextInput?.({
          screenX: sx,
          screenY: sy,
          worldX: worldPt.x,
          worldY: worldPt.y,
        });
        return;
      }

      canvasRef.current.setPointerCapture?.(e.pointerId);
      activePointersRef.current.set(e.pointerId, { sx, sy });

      // Two-finger touch pinch-to-zoom
      if (activePointersRef.current.size === 2) {
        const pts = Array.from(activePointersRef.current.values());
        const dist = Math.hypot(pts[1].sx - pts[0].sx, pts[1].sy - pts[0].sy);
        pinchStateRef.current = {
          startDist: dist,
          startScale: viewportRef.current.scale,
          midX: (pts[0].sx + pts[1].sx) / 2,
          midY: (pts[0].sy + pts[1].sy) / 2,
        };
        interactionRef.current.mode = 'pinch';
        localDraftRef.current = null;
        return;
      }

      const worldPt = screenToWorld(sx, sy);

      // Pan via Hand tool, Space+drag, or middle mouse button
      if (activeTool === 'hand' || spacePressedRef.current || e.button === 1 || isViewOnly) {
        interactionRef.current = {
          mode: 'pan',
          startScreen: { x: sx, y: sy },
          panStartViewport: { ...viewportRef.current },
        };
        return;
      }

      if (activeTool === 'note') {
        const newNote = {
          elementId: generateElementId(),
          type: 'note',
          deleted: false,
          data: {
            x: Math.round(worldPt.x - 100),
            y: Math.round(worldPt.y - 100),
            w: 200,
            h: 200,
            color: noteColor,
            text: '',
            creatorName: userName,
          },
        };
        commitNewElement(newNote);
        setSelectedId(newNote.elementId);
        return;
      }

      if (activeTool === 'select') {
        const active = elementsRef.current.filter((el) => !el.deleted && el.type !== 'note');
        let hit = null;
        for (let i = active.length - 1; i >= 0; i -= 1) {
          if (hitTestElement(active[i], worldPt.x, worldPt.y)) {
            hit = active[i];
            break;
          }
        }
        if (hit) {
          setSelectedId(hit.elementId);
          interactionRef.current = {
            mode: 'move',
            startWorld: worldPt,
            lastWorld: worldPt,
            movingElementId: hit.elementId,
            initialElementData: structuredClone(hit.data),
          };
        } else {
          setSelectedId(null);
        }
        return;
      }

      if (activeTool === 'eraser') {
        interactionRef.current = { mode: 'erase' };
        const active = elementsRef.current.filter((el) => !el.deleted && el.type !== 'note');
        for (let i = active.length - 1; i >= 0; i -= 1) {
          if (hitTestElement(active[i], worldPt.x, worldPt.y)) {
            deleteElementById(active[i].elementId);
            break;
          }
        }
        return;
      }

      if (activeTool === 'pen') {
        const elementId = generateElementId();
        localDraftRef.current = {
          elementId,
          type: 'stroke',
          deleted: false,
          data: {
            points: [worldPt],
            color,
            size: brushSize,
          },
        };
        strokeBufferRef.current = [worldPt];
        interactionRef.current = { mode: 'draw' };
        render();
        return;
      }

      if (['rect', 'circle', 'line'].includes(activeTool)) {
        const elementId = generateElementId();
        const data =
          activeTool === 'line'
            ? { x1: worldPt.x, y1: worldPt.y, x2: worldPt.x, y2: worldPt.y, color, size: brushSize }
            : { x: worldPt.x, y: worldPt.y, w: 0, h: 0, color, size: brushSize };
        localDraftRef.current = {
          elementId,
          type: activeTool,
          deleted: false,
          data,
        };
        interactionRef.current = { mode: 'shape', startWorld: worldPt };
        render();
        return;
      }

      if (activeTool === 'frame') {
        const elementId = generateElementId();
        // Count existing non-deleted frames to auto-number new ones
        const frameCount = elementsRef.current.filter(
          (el) => !el.deleted && el.type === 'frame'
        ).length;
        localDraftRef.current = {
          elementId,
          type: 'frame',
          deleted: false,
          data: {
            x: worldPt.x,
            y: worldPt.y,
            w: 0,
            h: 0,
            label: `Frame ${frameCount + 1}`,
          },
        };
        interactionRef.current = { mode: 'shape', startWorld: worldPt };
        render();
      }
    },
    [
      canvasRef,
      screenToWorld,
      activeTool,
      isViewOnly,
      noteColor,
      userName,
      commitNewElement,
      setSelectedId,
      onStartTextInput,
      deleteElementById,
      color,
      brushSize,
      render,
    ]
  );

  const handlePointerMove = useCallback(
    (e) => {
      if (!canvasRef.current) return;
      const { sx, sy } = getStageCoords(e);
      if (activePointersRef.current.has(e.pointerId)) {
        activePointersRef.current.set(e.pointerId, { sx, sy });
      }

      const worldPt = screenToWorld(sx, sy);

      // Throttled remote cursor broadcast (~40ms)
      const now = Date.now();
      if (now - lastCursorEmitRef.current >= 40) {
        lastCursorEmitRef.current = now;
        emit('cursor-move', { x: worldPt.x, y: worldPt.y });
      }

      // Pinch zoom update
      if (interactionRef.current.mode === 'pinch' && activePointersRef.current.size === 2 && pinchStateRef.current) {
        const pts = Array.from(activePointersRef.current.values());
        const dist = Math.hypot(pts[1].sx - pts[0].sx, pts[1].sy - pts[0].sy);
        const ratio = dist / Math.max(pinchStateRef.current.startDist, 1);
        zoomAtPoint(
          pinchStateRef.current.startScale * ratio,
          pinchStateRef.current.midX,
          pinchStateRef.current.midY
        );
        return;
      }

      const mode = interactionRef.current.mode;
      if (mode === 'pan') {
        const dx = sx - interactionRef.current.startScreen.x;
        const dy = sy - interactionRef.current.startScreen.y;
        setViewport({
          ...interactionRef.current.panStartViewport,
          x: interactionRef.current.panStartViewport.x + dx,
          y: interactionRef.current.panStartViewport.y + dy,
        });
        return;
      }

      if (mode === 'draw' && localDraftRef.current) {
        localDraftRef.current.data.points.push(worldPt);
        strokeBufferRef.current.push(worldPt);

        // Stream batched live stroke segments every ~32ms
        if (now - lastStrokeEmitRef.current >= 32) {
          lastStrokeEmitRef.current = now;
          emit('draw-stroke', {
            elementId: localDraftRef.current.elementId,
            points: strokeBufferRef.current,
            color: localDraftRef.current.data.color,
            size: localDraftRef.current.data.size,
            done: false,
          });
          strokeBufferRef.current = [];
        }
        render();
        return;
      }

      if (mode === 'shape' && localDraftRef.current) {
        const start = interactionRef.current.startWorld;
        if (localDraftRef.current.type === 'line') {
          localDraftRef.current.data.x2 = worldPt.x;
          localDraftRef.current.data.y2 = worldPt.y;
        } else {
          localDraftRef.current.data.w = worldPt.x - start.x;
          localDraftRef.current.data.h = worldPt.y - start.y;
        }
        render();
        return;
      }

      if (mode === 'move' && interactionRef.current.movingElementId) {
        const dx = worldPt.x - interactionRef.current.lastWorld.x;
        const dy = worldPt.y - interactionRef.current.lastWorld.y;
        interactionRef.current.lastWorld = worldPt;

        let updatedData = null;
        setElements((prev) =>
          prev.map((el) => {
            if (el.elementId !== interactionRef.current.movingElementId) return el;
            updatedData = translateElementData(el, dx, dy);
            return { ...el, data: updatedData };
          })
        );
        if (updatedData) {
          emit('element-update', {
            elementId: interactionRef.current.movingElementId,
            data: updatedData,
            final: false,
          });
        }
        return;
      }

      if (mode === 'erase') {
        const active = elementsRef.current.filter((el) => !el.deleted && el.type !== 'note');
        for (let i = active.length - 1; i >= 0; i -= 1) {
          if (hitTestElement(active[i], worldPt.x, worldPt.y)) {
            deleteElementById(active[i].elementId);
          }
        }
      }
    },
    [canvasRef, screenToWorld, emit, zoomAtPoint, render, setElements, deleteElementById]
  );

  const handlePointerUp = useCallback(
    (e) => {
      activePointersRef.current.delete(e.pointerId);
      if (activePointersRef.current.size < 2) {
        pinchStateRef.current = null;
      }

      const mode = interactionRef.current.mode;

      if (mode === 'draw' && localDraftRef.current) {
        const completed = localDraftRef.current;
        localDraftRef.current = null;
        emit('draw-stroke', {
          elementId: completed.elementId,
          points: strokeBufferRef.current,
          color: completed.data.color,
          size: completed.data.size,
          done: true,
        });
        strokeBufferRef.current = [];
        commitNewElement(completed);
      } else if (mode === 'shape' && localDraftRef.current) {
        const completed = localDraftRef.current;
        localDraftRef.current = null;
        const d = completed.data;
        const hasSize =
          completed.type === 'line'
            ? Math.hypot(d.x2 - d.x1, d.y2 - d.y1) > 3
            : Math.abs(d.w) > 3 || Math.abs(d.h) > 3;

        if (hasSize) {
          // Normalize negative dimensions for rect, circle, frame
          if (completed.type !== 'line') {
            if (d.w < 0) { d.x += d.w; d.w = Math.abs(d.w); }
            if (d.h < 0) { d.y += d.h; d.h = Math.abs(d.h); }
          }
          commitNewElement(completed);
        } else {
          render();
        }
      } else if (mode === 'move' && interactionRef.current.movingElementId) {
        const movedId = interactionRef.current.movingElementId;
        const current = elementsRef.current.find((el) => el.elementId === movedId);
        if (current && interactionRef.current.initialElementData) {
          pushUndo({
            op: 'update',
            elementId: movedId,
            prevData: interactionRef.current.initialElementData,
            nextData: current.data,
          });
          emit('element-update', {
            elementId: movedId,
            data: current.data,
            final: true,
          });
          onSavedFeedback?.();
        }
      }

      interactionRef.current = { mode: null };
    },
    [emit, commitNewElement, render, pushUndo, onSavedFeedback]
  );

  // Wheel: Ctrl/Cmd+wheel zooms centered on cursor; plain wheel pans
  const handleWheel = useCallback(
    (e) => {
      if (!canvasRef.current) return;
      e.preventDefault();
      const { sx, sy } = getStageCoords(e);

      if (e.ctrlKey || e.metaKey) {
        const zoomFactor = e.deltaY < 0 ? 1.1 : 0.9;
        zoomAtPoint(viewportRef.current.scale * zoomFactor, sx, sy);
      } else {
        setViewport((prev) => ({
          ...prev,
          x: prev.x - e.deltaX,
          y: prev.y - e.deltaY,
        }));
      }
    },
    [canvasRef, zoomAtPoint]
  );

  // ── Shared helper: compute board bounds and build an off-screen canvas ──────
  function buildExportCanvas() {
    const active = elementsRef.current.filter((el) => !el.deleted && el.type !== 'frame');
    let minX = 0, minY = 0, maxX = 1280, maxY = 720;

    if (active.length > 0) {
      minX = Infinity; minY = Infinity; maxX = -Infinity; maxY = -Infinity;
      active.forEach((el) => {
        const b = getElementBounds(el);
        minX = Math.min(minX, b.x);
        minY = Math.min(minY, b.y);
        maxX = Math.max(maxX, b.x + b.w);
        maxY = Math.max(maxY, b.y + b.h);
      });
      minX -= 48; minY -= 48; maxX += 48; maxY += 48;
    }

    const width  = Math.max(400, Math.ceil(maxX - minX));
    const height = Math.max(300, Math.ceil(maxY - minY));
    const canvas = document.createElement('canvas');
    canvas.width  = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = isDark ? '#121318' : '#F7F7F8';
    ctx.fillRect(0, 0, width, height);
    ctx.save();
    ctx.translate(-minX, -minY);

    // Non-note canvas elements (strokes, shapes, text)
    active.filter((e) => e.type !== 'note').forEach((el) => drawElementOnContext(ctx, el, isDark));

    // Sticky notes — drawn directly on the off-screen canvas so they appear in exports
    active.filter((e) => e.type === 'note').forEach((note) => {
      const d = note.data || {};
      const x = d.x || 0, y = d.y || 0;
      const w = d.w || 200, h = d.h || 200;

      ctx.save();
      ctx.shadowColor = 'rgba(0,0,0,0.1)';
      ctx.shadowBlur = 12;
      ctx.shadowOffsetY = 4;
      ctx.fillStyle = d.color || '#FFE58F';
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, 12);
      ctx.fill();
      ctx.restore();

      ctx.save();
      ctx.fillStyle = '#1E1E24';
      ctx.font = '500 22px "Caveat", "Patrick Hand", cursive';
      const words = (d.text || '').split(/\s+/);
      let line = '', lineY = y + 32;
      for (const word of words) {
        const test = line ? `${line} ${word}` : word;
        if (ctx.measureText(test).width > w - 28) {
          ctx.fillText(line, x + 14, lineY);
          line = word;
          lineY += 26;
        } else {
          line = test;
        }
      }
      if (line) ctx.fillText(line, x + 14, lineY);

      ctx.fillStyle = '#5C5C66';
      ctx.font = '500 11px "Inter", sans-serif';
      ctx.fillText(d.creatorName || '', x + 14, y + h - 10);
      ctx.restore();
    });

    ctx.restore();
    return { canvas, minX, minY, width, height };
  }

  // ── PNG export (canvas + sticky notes) ──────────────────────────────────────
  const exportToPng = useCallback((boardName = 'boardly-export') => {
    const { canvas } = buildExportCanvas();
    const link = document.createElement('a');
    link.download = `${boardName.replace(/[^a-z0-9-_]+/gi, '-').toLowerCase()}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isDark]);

  // ── SVG export ───────────────────────────────────────────────────────────────
  const exportToSvg = useCallback((boardName = 'boardly-export') => {
    const active = elementsRef.current.filter((el) => !el.deleted && el.type !== 'frame');
    if (active.length === 0) return;

    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    active.forEach((el) => {
      const b = getElementBounds(el);
      minX = Math.min(minX, b.x);
      minY = Math.min(minY, b.y);
      maxX = Math.max(maxX, b.x + b.w);
      maxY = Math.max(maxY, b.y + b.h);
    });
    minX -= 48; minY -= 48; maxX += 48; maxY += 48;
    const W = Math.max(400, Math.ceil(maxX - minX));
    const H = Math.max(300, Math.ceil(maxY - minY));
    const ox = -minX, oy = -minY;

    const bg = isDark ? '#121318' : '#F7F7F8';
    const parts = [
      `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">`,
      `<rect width="${W}" height="${H}" fill="${bg}"/>`,
    ];

    active.forEach((el) => {
      if (el.type === 'note') {
        const d = el.data || {};
        const x = (d.x || 0) + ox, y = (d.y || 0) + oy;
        const w = d.w || 200, h = d.h || 200;
        const fill = d.color || '#FFE58F';
        const text = (d.text || '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
        const author = (d.creatorName || '').replace(/&/g,'&amp;').replace(/</g,'&lt;');
        parts.push(
          `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="12" fill="${fill}" filter="drop-shadow(0 4px 6px rgba(0,0,0,0.12))"/>`,
          `<text x="${x+14}" y="${y+32}" font-family="Caveat,cursive" font-size="22" fill="#1E1E24" xml:space="preserve">${text}</text>`,
          `<text x="${x+14}" y="${y+h-10}" font-family="Inter,sans-serif" font-size="11" fill="#5C5C66">${author}</text>`,
        );
        return;
      }
      const d = el.data || {};
      const ink = d.color || (isDark ? '#F2F2F7' : '#1E1E24');
      const sw  = d.size || 4;
      const base = `stroke="${ink}" stroke-width="${sw}" fill="none" stroke-linecap="round" stroke-linejoin="round"`;

      if (el.type === 'stroke') {
        const pts = d.points || [];
        if (pts.length < 2) return;
        let path = `M ${pts[0].x+ox} ${pts[0].y+oy}`;
        for (let i = 1; i < pts.length - 1; i++) {
          const mx = (pts[i].x + pts[i+1].x)/2 + ox;
          const my = (pts[i].y + pts[i+1].y)/2 + oy;
          path += ` Q ${pts[i].x+ox} ${pts[i].y+oy} ${mx} ${my}`;
        }
        path += ` L ${pts[pts.length-1].x+ox} ${pts[pts.length-1].y+oy}`;
        parts.push(`<path d="${path}" ${base}/>`);
      } else if (el.type === 'line') {
        parts.push(`<line x1="${d.x1+ox}" y1="${d.y1+oy}" x2="${d.x2+ox}" y2="${d.y2+oy}" ${base}/>`);
      } else if (el.type === 'rect') {
        parts.push(`<rect x="${d.x+ox}" y="${d.y+oy}" width="${d.w}" height="${d.h}" ${base}/>`);
      } else if (el.type === 'circle') {
        const cx = d.x + d.w/2 + ox, cy = d.y + d.h/2 + oy;
        const rx = Math.abs(d.w)/2, ry = Math.abs(d.h)/2;
        parts.push(`<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" ${base}/>`);
      } else if (el.type === 'text') {
        const fontSize = Math.max(20, (d.size || 4) * 5 + 12);
        const escaped = (d.text || '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
        parts.push(`<text x="${d.x+ox}" y="${d.y+oy}" font-family="Caveat,cursive" font-size="${fontSize}" font-weight="500" fill="${ink}">${escaped}</text>`);
      }
    });

    parts.push('</svg>');
    const blob = new Blob([parts.join('\n')], { type: 'image/svg+xml' });
    const link = document.createElement('a');
    link.download = `${boardName.replace(/[^a-z0-9-_]+/gi, '-').toLowerCase()}.svg`;
    link.href = URL.createObjectURL(blob);
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 10000);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isDark]);

  // ── JSON export ──────────────────────────────────────────────────────────────
  const exportToJson = useCallback((boardName = 'boardly-export') => {
    const active = elementsRef.current.filter((el) => !el.deleted);
    const payload = {
      version: 1,
      exportedAt: new Date().toISOString(),
      boardName,
      elements: active.map(({ elementId, type, data }) => ({ elementId, type, data })),
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const link = document.createElement('a');
    link.download = `${boardName.replace(/[^a-z0-9-_]+/gi, '-').toLowerCase()}.json`;
    link.href = URL.createObjectURL(blob);
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 10000);
  }, []);

  return {
    viewport,
    screenToWorld,
    zoomStep,
    resetZoom,
    fitToScreen,
    setViewportExact: setViewport,
    handleRemoteStroke,
    commitNewElement,
    deleteElementById,
    pushUndo,
    undo,
    redo,
    canUndo: historyCounts.undo > 0,
    canRedo: historyCounts.redo > 0,
    exportToPng,
    exportToSvg,
    exportToJson,
    pointerHandlers: {
      onPointerDown: handlePointerDown,
      onPointerMove: handlePointerMove,
      onPointerUp: handlePointerUp,
      onPointerCancel: handlePointerUp,
      onWheel: handleWheel,
    },
  };
}

