import React from 'react';
import { useAuth } from '../context/AuthContext';

export default function ToastContainer() {
  const { toasts } = useAuth();

  if (!toasts.length) return null;

  return (
    <div className="toast-container" aria-live="polite">
      {toasts.map((t) => (
        <div
          key={t.id}
          className={`toast ${t.type === 'error' ? 'toast-error' : 'toast-success'}`}
        >
          {t.message}
        </div>
      ))}
    </div>
  );
}
