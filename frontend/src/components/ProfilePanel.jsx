import React, { useState } from 'react';
import api from '../api/axios';
import { useAuth } from '../context/AuthContext';
import { SEMESTER_NUMBERS, toRomanSemester } from '../utils/formatters';

export default function ProfilePanel() {
  const { user, refreshUser, showToast } = useAuth();
  const [form, setForm] = useState({
    fullName: user?.fullName || '',
    mobileNumber: user?.mobileNumber || '',
    semester: user?.semester ? String(user.semester) : '1',
    designation: user?.designation || '',
    currentPassword: '',
    newPassword: '',
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      const payload = {
        fullName: form.fullName.trim(),
        mobileNumber: form.mobileNumber.trim(),
      };
      if (user.role === 'Student') {
        payload.semester = Number(form.semester);
      } else {
        payload.designation = form.designation.trim();
      }
      if (form.newPassword) {
        payload.currentPassword = form.currentPassword;
        payload.newPassword = form.newPassword;
      }

      await api.put('/auth/profile', payload);
      await refreshUser();
      setForm((prev) => ({ ...prev, currentPassword: '', newPassword: '' }));
      showToast('Profile updated successfully.');
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to update profile.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="card">
      <div className="card-header">
        <h2 className="card-title">My Profile</h2>
        <span className="badge badge-navy">{user?.role}</span>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      <form onSubmit={handleSubmit}>
        <div className="form-grid">
          <div className="form-group">
            <label className="form-label">Full Name</label>
            <input
              className="form-input"
              value={form.fullName}
              onChange={(e) => setForm({ ...form, fullName: e.target.value })}
              required
            />
          </div>

          <div className="form-group">
            <label className="form-label">College Email</label>
            <input className="form-input" value={user?.email || ''} disabled />
          </div>

          {user?.role === 'Student' ? (
            <>
              <div className="form-group">
                <label className="form-label">Enrollment Number</label>
                <input className="form-input" value={user?.enrollmentNumber || ''} disabled />
              </div>
              <div className="form-group">
                <label className="form-label">Semester</label>
                <select
                  className="form-select"
                  value={form.semester}
                  onChange={(e) => setForm({ ...form, semester: e.target.value })}
                >
                  {SEMESTER_NUMBERS.map((s) => (
                    <option key={s} value={s}>
                      Semester {toRomanSemester(s)}
                    </option>
                  ))}
                </select>
              </div>
            </>
          ) : (
            <>
              <div className="form-group">
                <label className="form-label">Employee ID</label>
                <input className="form-input" value={user?.employeeId || ''} disabled />
              </div>
              <div className="form-group">
                <label className="form-label">Designation</label>
                <input
                  className="form-input"
                  value={form.designation}
                  onChange={(e) => setForm({ ...form, designation: e.target.value })}
                />
              </div>
            </>
          )}

          {user?.department && (
            <div className="form-group">
              <label className="form-label">Assigned Department</label>
              <input
                className="form-input"
                value={`${user.department.name} (${user.department.code})`}
                disabled
              />
            </div>
          )}

          <div className="form-group">
            <label className="form-label">Mobile Number</label>
            <input
              className="form-input"
              value={form.mobileNumber}
              onChange={(e) => setForm({ ...form, mobileNumber: e.target.value })}
            />
          </div>

          <div className="form-group">
            <label className="form-label">Current Password (for password change)</label>
            <input
              type="password"
              className="form-input"
              placeholder="Leave blank if unchanged"
              value={form.currentPassword}
              onChange={(e) => setForm({ ...form, currentPassword: e.target.value })}
            />
          </div>

          <div className="form-group">
            <label className="form-label">New Password</label>
            <input
              type="password"
              className="form-input"
              placeholder="Min 6 characters"
              value={form.newPassword}
              onChange={(e) => setForm({ ...form, newPassword: e.target.value })}
            />
          </div>
        </div>

        <div style={{ marginTop: 18 }}>
          <button type="submit" className="btn btn-primary" disabled={saving}>
            {saving ? 'Saving...' : 'Save Changes'}
          </button>
        </div>
      </form>
    </div>
  );
}
