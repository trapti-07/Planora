import React from 'react';

export default function StatCard({ label, value, icon: Icon, hint = '' }) {
  return (
    <div className="stat-card">
      <div>
        <div className="stat-label">{label}</div>
        <div className="stat-value">{value}</div>
        {hint && <div className="form-hint" style={{ marginTop: 2 }}>{hint}</div>}
      </div>
      {Icon && (
        <div className="stat-icon">
          <Icon size={22} />
        </div>
      )}
    </div>
  );
}
