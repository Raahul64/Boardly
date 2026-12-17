import React from 'react';

export default function Toast({ toasts, onDismiss }) {
  if (!toasts || toasts.length === 0) return null;

  return (
    <div className="toast-container" aria-live="polite" aria-atomic="true">
      {toasts.map((toast) => (
        <div
          key={toast.id}
          className={`toast toast-${toast.type || 'info'}`}
          role="status"
          onClick={() => onDismiss?.(toast.id)}
        >
          <span>{toast.message}</span>
        </div>
      ))}
    </div>
  );
}

