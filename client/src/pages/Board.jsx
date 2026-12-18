import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { useSocket } from '../hooks/useSocket';
import { generateElementId, useCanvas } from '../hooks/useCanvas';
import TopBar from '../components/TopBar';
import LeftToolbar, { STICKY_COLORS } from '../components/LeftToolbar';
import RightPanel from '../components/RightPanel';
import Canvas from '../components/Canvas';
import ShareModal from '../components/ShareModal';
import HelpPanel from '../components/HelpPanel';
import Toast from '../components/Toast';
import PresentationMode from '../components/PresentationMode';
import '../styles/board.css';
import '../styles/presentation.css';

export default function Board() {
  const { roomId } = useParams();
  const { user, token } = useAuth();
  const { isDark } = useTheme();

  const [room, setRoom] = useState(null);
  const [role, setRole] = useState('edit');
  const [elements, setElements] = useState([]);
  const [presenceList, setPresenceList] = useState([]);
  const [cursors, setCursors] = useState({});
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  const [activeTool, setActiveTool] = useState('pen');
  const [color, setColor] = useState(() => (isDark ? '#F2F2F7' : '#1E1E24'));
  const [brushSize, setBrushSize] = useState(4);
  const [noteColor, setNoteColor] = useState(STICKY_COLORS[0].hex);
  const [selectedId, setSelectedId] = useState(null);
  const [textDraft, setTextDraft] = useState(null);

  const [panelOpen, setPanelOpen] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth > 1024 : true
  );
  const [shareOpen, setShareOpen] = useState(false);
  const [saveLabel, setSaveLabel] = useState('');
  const [toasts, setToasts] = useState([]);

  // Presentation mode state — driven by socket events from the server
  const [presentationState, setPresentationState] = useState({ active: false });

  const stageRef = useRef(null);
  const helpRef = useRef(null);
  const canvasRef = useRef(null);
  const saveTimerRef = useRef(null);

  const isOwner = role === 'owner';
  const isViewOnly = role === 'view';

  // Keep default ink colour aligned with light/dark canvas theme
  useEffect(() => {
    setColor((prev) => {
      if (isDark && prev.toUpperCase() === '#1E1E24') return '#F2F2F7';
      if (!isDark && prev.toUpperCase() === '#F2F2F7') return '#1E1E24';
      return prev;
    });
  }, [isDark]);

  const addToast = useCallback((message, type = 'info') => {
    const id = `${Date.now()}-${Math.random()}`;
    setToasts((prev) => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3200);
  }, []);

  const showSavedStatus = useCallback(() => {
    setSaveLabel('Saved');
    if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    saveTimerRef.current = setTimeout(() => setSaveLabel(''), 1800);
  }, []);

  // Load room metadata and persisted elements via REST on mount
  useEffect(() => {
    let active = true;

    async function loadBoard() {
      setLoading(true);
      setLoadError('');
      try {
        const [roomRes, elemRes] = await Promise.all([
          api.get(`/rooms/${roomId}`),
          api.get(`/boards/${roomId}/elements`),
        ]);
        if (!active) return;
        const fetchedRoom = roomRes.data.room;
        setRoom(fetchedRoom);
        setRole(fetchedRoom.role);
        if (fetchedRoom.role === 'view') {
          setActiveTool('hand');
        }
        setElements(elemRes.data.elements || []);
      } catch (err) {
        if (active) {
          setLoadError(err.response?.data?.message || 'Unable to load this board.');
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    loadBoard();
    return () => {
      active = false;
    };
  }, [roomId]);

  const handleRemoteStrokeRef = useRef(null);

  const socketHandlers = useMemo(
    () => ({
      'board-state': ({ elements: serverElements, role: serverRole }) => {
        if (Array.isArray(serverElements)) {
          setElements(serverElements);
        }
        if (serverRole) {
          setRole(serverRole);
          if (serverRole === 'view') setActiveTool('hand');
        }
      },
      'draw-stroke': (payload) => {
        handleRemoteStrokeRef.current?.(payload);
      },
      'element-added': (el) => {
        setElements((prev) => {
          const exists = prev.some((item) => item.elementId === el.elementId);
          if (exists) {
            return prev.map((item) => (item.elementId === el.elementId ? { ...el, deleted: false } : item));
          }
          return [...prev, el];
        });
      },
      'element-updated': ({ elementId, data }) => {
        setElements((prev) =>
          prev.map((item) => (item.elementId === elementId ? { ...item, data } : item))
        );
      },
      'element-deleted': ({ elementId }) => {
        setElements((prev) =>
          prev.map((item) => (item.elementId === elementId ? { ...item, deleted: true } : item))
        );
      },
      'cursor-moved': (cursor) => {
        if (!cursor?.userId) return;
        setCursors((prev) => ({
          ...prev,
          [cursor.userId]: cursor,
        }));
      },
      'presence-list': (list) => {
        const nextList = list || [];
        setPresenceList(nextList);
        // Merge newly joined online users into room.participants live
        setRoom((prev) => {
          if (!prev) return prev;
          const existingIds = new Set((prev.participants || []).map((p) => p._id));
          const additions = nextList
            .filter((u) => u.userId && !existingIds.has(u.userId))
            .map((u) => ({
              _id: u.userId,
              name: u.name,
              role: u.role || 'edit',
            }));
          if (additions.length === 0) return prev;
          return {
            ...prev,
            participants: [...(prev.participants || []), ...additions],
          };
        });
      },
      'user-joined': (joined) => {
        if (joined?.userId !== user?._id) {
          addToast(`${joined.name} joined`, 'info');
        }
      },
      'user-left': (left) => {
        if (left?.userId) {
          setCursors((prev) => {
            const copy = { ...prev };
            delete copy[left.userId];
            return copy;
          });
        }
      },
      'role-updated': ({ userId, role: newRole, participants }) => {
        setRoom((prev) => (prev ? { ...prev, participants } : prev));
        if (userId === user?._id) {
          setRole(newRole);
          if (newRole === 'view') {
            setActiveTool('hand');
            setSelectedId(null);
            setTextDraft(null);
            addToast('Your access was changed to View only', 'info');
          } else {
            setActiveTool('pen');
            addToast('You now have Edit access', 'success');
          }
        }
      },
      'room-updated': ({ name }) => {
        setRoom((prev) => (prev ? { ...prev, name } : prev));
      },
      'presentation-state': (state) => {
        setPresentationState(state || { active: false });
      },
      'error-message': ({ message }) => {
        addToast(message || 'Action not permitted', 'error');
      },
    }),
    [user?._id, addToast]
  );

  const { status: connectionStatus, emit } = useSocket({
    token,
    roomId,
    handlers: socketHandlers,
  });

  const canvasApi = useCanvas({
    canvasRef,
    stageRef,
    ready: !loading && !loadError,
    isDark,
    elements,
    setElements,
    activeTool,
    color,
    brushSize,
    noteColor,
    isViewOnly,
    userName: user?.name || 'Collaborator',
    selectedId,
    setSelectedId,
    onStartTextInput: ({ screenX, screenY, worldX, worldY }) => {
      // Commit any non-empty previous text draft before opening a new one
      if (textDraft && textDraft.value.trim()) {
        canvasApi.commitNewElement({
          elementId: generateElementId(),
          type: 'text',
          deleted: false,
          data: {
            x: textDraft.worldX,
            y: textDraft.worldY,
            text: textDraft.value.trim(),
            color: textDraft.color,
            size: textDraft.size,
          },
        });
      }
      setTextDraft({
        id: Date.now(),
        screenX,
        screenY,
        worldX,
        worldY,
        value: '',
        color,
        size: brushSize,
      });
    },
    emit,
    onSavedFeedback: showSavedStatus,
  });

  handleRemoteStrokeRef.current = canvasApi.handleRemoteStroke;

  // Keyboard shortcuts for tools, undo/redo, and delete
  useEffect(() => {
    function handleKeyDown(e) {
      const tag = document.activeElement?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      const isMod = e.ctrlKey || e.metaKey;
      if (helpRef.current?.open) return;
      if (helpRef.current && !shareOpen && !isMod && !e.altKey &&
          !e.defaultPrevented && !e.isComposing && !e.target?.isContentEditable) {
        switch (e.key) {
          case '?':
            helpRef.current.showModal();
            return;
          case '+':
          case '=':
            canvasApi.zoomStep(1.2);
            return;
          case '-':
            canvasApi.zoomStep(1 / 1.2);
            return;
          case '0':
            canvasApi.resetZoom();
            return;
          case '1':
            canvasApi.fitToScreen();
            return;
        }
      }
      if (isMod && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) canvasApi.redo();
        else canvasApi.undo();
        return;
      }
      if (isMod && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        canvasApi.redo();
        return;
      }

      if ((e.key === 'Delete' || e.key === 'Backspace') && selectedId && !isViewOnly) {
        e.preventDefault();
        canvasApi.deleteElementById(selectedId);
        return;
      }

      if (isViewOnly) {
        if (e.key.toLowerCase() === 'h') setActiveTool('hand');
        return;
      }

      const keyMap = {
        v: 'select',
        h: 'hand',
        p: 'pen',
        e: 'eraser',
        n: 'note',
        t: 'text',
        r: 'rect',
        o: 'circle',
        l: 'line',
        f: 'frame',
      };
      const mapped = keyMap[e.key.toLowerCase()];
      if (mapped) {
        setActiveTool(mapped);
      }

      // Presentation arrow key navigation (owner only, while presenting)
      if (isOwner && presentationState.active) {
        if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
          e.preventDefault();
          handleNavigatePresentation(presentationState.currentFrameIndex + 1);
        } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
          e.preventDefault();
          handleNavigatePresentation(presentationState.currentFrameIndex - 1);
        } else if (e.key === 'Escape') {
          handleEndPresentation();
        }
      }
    }

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedId, isViewOnly, canvasApi, shareOpen, presentationState, isOwner]);

  function handleCommitTextDraft() {
    if (!textDraft) return;
    const trimmed = textDraft.value.trim();
    if (trimmed) {
      canvasApi.commitNewElement({
        elementId: generateElementId(),
        type: 'text',
        deleted: false,
        data: {
          x: textDraft.worldX,
          y: textDraft.worldY,
          text: trimmed,
          color: textDraft.color,
          size: textDraft.size,
        },
      });
    }
    setTextDraft(null);
  }

  function handleMoveNoteLive(elementId, updatedData) {
    setElements((prev) =>
      prev.map((el) => (el.elementId === elementId ? { ...el, data: updatedData } : el))
    );
    emit('element-update', { elementId, data: updatedData, final: false });
  }

  function handleCommitNoteUpdate(elementId, prevData, nextData) {
    setElements((prev) =>
      prev.map((el) => (el.elementId === elementId ? { ...el, data: nextData } : el))
    );
    canvasApi.pushUndo({
      op: 'update',
      elementId,
      prevData,
      nextData,
    });
    emit('element-update', { elementId, data: nextData, final: true });
    showSavedStatus();
  }

  // ── Derived: ordered frame element IDs for the presenter ───────────────────
  const frameElements = elements.filter((el) => !el.deleted && el.type === 'frame');
  const frameCount = frameElements.length;

  // ── Presentation handlers ────────────────────────────────────────────────────
  function handleStartPresentation() {
    const ids = frameElements
      .slice()
      .sort((a, b) => (a.data?.label || '').localeCompare(b.data?.label || ''))
      .map((f) => f.elementId);
    emit('presentation-start', { frameIds: ids });
  }

  function handleNavigatePresentation(index) {
    emit('presentation-navigate', { frameIndex: index });
  }

  function handleEndPresentation() {
    emit('presentation-end');
  }

  // Pan/zoom the canvas viewport to fit a specific frame element
  const handleFitFrame = useCallback((frameEl) => {
    if (!frameEl?.data) return;
    const stage = document.querySelector('.canvas-stage');
    if (!stage) return;
    const rect = stage.getBoundingClientRect();
    const d = frameEl.data;
    const fw = Math.abs(d.w || 400);
    const fh = Math.abs(d.h || 300);
    const padding = 60;
    const scale = Math.min(
      (rect.width  - padding * 2) / fw,
      (rect.height - padding * 2) / fh,
      2
    );
    const cx = d.x + fw / 2;
    const cy = d.y + fh / 2;
    // Directly set viewport via canvasApi — use fitToScreen as a proxy by temporarily
    // calling zoomAtPoint logic. We set state via a small workaround using resetZoom then patch.
    // Instead, expose a setViewport in canvasApi or use the existing fitToScreen API.
    // Here we call the internal setter indirectly by patching the stageRef bounding rect.
    // The cleanest approach: expose setViewportExact from useCanvas.
    canvasApi.setViewportExact?.({ scale, x: rect.width / 2 - cx * scale, y: rect.height / 2 - cy * scale });
  }, [canvasApi]);

  // ── JSON import ───────────────────────────────────────────────────────────────
  function handleImportJson(file) {
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const parsed = JSON.parse(e.target.result);
        if (!parsed?.elements || !Array.isArray(parsed.elements)) {
          addToast('Invalid board JSON file', 'error');
          return;
        }
        const imported = parsed.elements.map((el) => ({
          ...el,
          // Give each element a fresh ID so it doesn't clash with existing elements
          elementId: generateElementId(),
          deleted: false,
        }));
        // Emit each element to the room
        imported.forEach((el) => {
          emit('element-add', { elementId: el.elementId, type: el.type, data: el.data });
        });
        setElements((prev) => [...prev, ...imported]);
        addToast(`Imported ${imported.length} element${imported.length !== 1 ? 's' : ''}`, 'success');
      } catch {
        addToast('Could not parse JSON file', 'error');
      }
    };
    reader.readAsText(file);
  }

  async function handleRenameBoard(newName) {
    try {
      const res = await api.patch(`/rooms/${roomId}`, { name: newName });
      setRoom(res.data.room);
      addToast('Board renamed', 'success');
    } catch (err) {
      addToast(err.response?.data?.message || 'Failed to rename board', 'error');
    }
  }

  async function handleChangeMemberRole(memberUserId, newRole) {
    try {
      const res = await api.patch(`/rooms/${roomId}/members/${memberUserId}`, {
        role: newRole,
      });
      setRoom(res.data.room);
      addToast('Participant permission updated', 'success');
    } catch (err) {
      addToast(err.response?.data?.message || 'Failed to update role', 'error');
    }
  }

  function handleCopyRoomCode() {
    if (!room?.roomCode) return;
    navigator.clipboard.writeText(room.roomCode).then(
      () => addToast('Room code copied', 'success'),
      () => addToast(`Room code: ${room.roomCode}`, 'info')
    );
  }

  if (loading) {
    return (
      <div className="page-loader">
        <div className="spinner" aria-hidden="true" />
        <span>Loading whiteboard...</span>
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="auth-page">
        <div className="auth-card" style={{ textAlign: 'center' }}>
          <h1 className="auth-title">Unable to open board</h1>
          <p className="auth-subtitle">{loadError}</p>
          <Link to="/dashboard" className="btn btn-primary">
            Back to Dashboard
          </Link>
        </div>
      </div>
    );
  }

  const activeElementCount = elements.filter((el) => !el.deleted).length;

  return (
    <div className="board-shell">
      <TopBar
        boardName={room?.name}
        isOwner={isOwner}
        isViewOnly={isViewOnly}
        scale={canvasApi.viewport.scale}
        canUndo={canvasApi.canUndo}
        canRedo={canvasApi.canRedo}
        connectionStatus={connectionStatus}
        saveLabel={saveLabel}
        presentationActive={presentationState.active}
        frameCount={frameCount}
        onRenameBoard={handleRenameBoard}
        onZoomIn={() => canvasApi.zoomStep(1.2)}
        onZoomOut={() => canvasApi.zoomStep(1 / 1.2)}
        onResetZoom={canvasApi.resetZoom}
        onFitToScreen={canvasApi.fitToScreen}
        onUndo={canvasApi.undo}
        onRedo={canvasApi.redo}
        onExportPng={() => {
          canvasApi.exportToPng(room?.name || 'boardly-board');
          addToast('Exported as PNG', 'success');
        }}
        onExportSvg={() => {
          canvasApi.exportToSvg(room?.name || 'boardly-board');
          addToast('Exported as SVG', 'success');
        }}
        onExportJson={() => {
          canvasApi.exportToJson(room?.name || 'boardly-board');
          addToast('Exported as JSON', 'success');
        }}
        onImportJson={handleImportJson}
        onOpenShare={() => setShareOpen(true)}
        onStartPresentation={handleStartPresentation}
        onEndPresentation={handleEndPresentation}
      />

      <div className="board-workspace">
        <LeftToolbar
          activeTool={activeTool}
          onSelectTool={setActiveTool}
          color={color}
          onChangeColor={setColor}
          brushSize={brushSize}
          onChangeBrushSize={setBrushSize}
          noteColor={noteColor}
          onChangeNoteColor={setNoteColor}
          isViewOnly={isViewOnly}
        >
          <HelpPanel dialogRef={helpRef} isViewOnly={isViewOnly} />
        </LeftToolbar>

        <Canvas
          stageRef={stageRef}
          canvasRef={canvasRef}
          viewport={canvasApi.viewport}
          activeTool={activeTool}
          isViewOnly={isViewOnly}
          elements={elements}
          selectedId={selectedId}
          setSelectedId={setSelectedId}
          cursors={cursors}
          textDraft={textDraft}
          setTextDraft={setTextDraft}
          onCommitTextDraft={handleCommitTextDraft}
          onMoveNoteLive={handleMoveNoteLive}
          onCommitNoteUpdate={handleCommitNoteUpdate}
          onDeleteElement={canvasApi.deleteElementById}
          pointerHandlers={canvasApi.pointerHandlers}
        />

        {/* Presentation mode overlay — sits inside the workspace so it's above canvas */}
        <PresentationMode
          isOwner={isOwner}
          presentationState={presentationState}
          elements={elements}
          onStart={handleStartPresentation}
          onNavigate={handleNavigatePresentation}
          onEnd={handleEndPresentation}
          onFitFrame={handleFitFrame}
        />

        <RightPanel
          room={room}
          presenceList={presenceList}
          elementCount={activeElementCount}
          isOwner={isOwner}
          isOpen={panelOpen}
          onToggle={() => setPanelOpen((prev) => !prev)}
          onChangeMemberRole={handleChangeMemberRole}
          onCopyCode={handleCopyRoomCode}
        />
      </div>

      <ShareModal
        isOpen={shareOpen}
        room={room}
        onClose={() => setShareOpen(false)}
        onCopy={(msg) => addToast(msg, 'success')}
      />

      <Toast
        toasts={toasts}
        onDismiss={(id) => setToasts((prev) => prev.filter((t) => t.id !== id))}
      />
    </div>
  );
}

