import React, { useEffect, useRef, useState } from 'react';

/**
 * ExportMenu — dropdown button in the TopBar offering PNG, SVG, and JSON exports
 * plus JSON import (restore board from file).
 *
 * Props:
 *   onExportPng  – () => void
 *   onExportSvg  – () => void
 *   onExportJson – () => void
 *   onImportJson – (file: File) => void
 */
export default function ExportMenu({ onExportPng, onExportSvg, onExportJson, onImportJson }) {
  const [open, setOpen] = useState(false);
  const menuRef = useRef(null);
  const fileInputRef = useRef(null);

  // Close on outside click
  useEffect(() => {
    if (!open) return undefined;
    function handleClick(e) {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, [open]);

  function pick(fn) {
    setOpen(false);
    fn?.();
  }

  function handleFileChange(e) {
    const file = e.target.files?.[0];
    if (file) {
      setOpen(false);
      onImportJson?.(file);
    }
    // Reset so the same file can be re-imported
    e.target.value = '';
  }

  return (
    <div className="export-menu-wrap" ref={menuRef}>
      <button
        type="button"
        className="topbar-icon-btn"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="true"
        aria-expanded={open}
        title="Export / Import"
      >
        Export ▾
      </button>

      {open && (
        <div className="export-dropdown" role="menu">
          <button
            type="button"
            role="menuitem"
            className="export-item"
            onClick={() => pick(onExportPng)}
          >
            <ExportIcon />
            <span>
              <strong>Export PNG</strong>
              <small>Raster image of full board</small>
            </span>
          </button>

          <button
            type="button"
            role="menuitem"
            className="export-item"
            onClick={() => pick(onExportSvg)}
          >
            <ExportIcon />
            <span>
              <strong>Export SVG</strong>
              <small>Scalable vector, great for slides</small>
            </span>
          </button>

          <button
            type="button"
            role="menuitem"
            className="export-item"
            onClick={() => pick(onExportJson)}
          >
            <ExportIcon />
            <span>
              <strong>Export JSON</strong>
              <small>Full board backup / share file</small>
            </span>
          </button>

          <div className="export-divider" role="separator" />

          <button
            type="button"
            role="menuitem"
            className="export-item"
            onClick={() => fileInputRef.current?.click()}
          >
            <ImportIcon />
            <span>
              <strong>Import JSON</strong>
              <small>Restore elements from a backup</small>
            </span>
          </button>
        </div>
      )}

      {/* Hidden file input for JSON import */}
      <input
        ref={fileInputRef}
        type="file"
        accept=".json,application/json"
        style={{ display: 'none' }}
        onChange={handleFileChange}
        aria-label="Import board JSON"
      />
    </div>
  );
}

function ExportIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
      <polyline points="7 10 12 15 17 10" />
      <line x1="12" y1="15" x2="12" y2="3" />
    </svg>
  );
}

function ImportIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
      <polyline points="17 8 12 3 7 8" />
      <line x1="12" y1="3" x2="12" y2="15" />
    </svg>
  );
}
