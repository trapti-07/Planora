import React from 'react';

export default function LoadingSpinner({ text = 'Loading...' }) {
  return (
    <div className="loading-box" role="status">
      <div className="spinner" />
      <span>{text}</span>
    </div>
  );
}
