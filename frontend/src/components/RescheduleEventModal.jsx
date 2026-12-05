import React, { useState, useEffect } from 'react';
import api from '../api/axios';
import Modal from './Modal';
import { useAuth } from '../context/AuthContext';

export default function RescheduleEventModal({ event, isOpen, onClose, onSaved }) {
  const { showToast } = useAuth();
  const [form, setForm] = useState({
    eventDate: '',
    startTime: '10:00',
    endTime: '12:00',
    venue: '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (event) {
      setError('');
      setForm({
        eventDate: event.eventDate ? new Date(event.eventDate).toISOString().split('T')[0] : '',
        startTime: event.startTime || '10:00',
        endTime: event.endTime || '12:00',
        venue: event.venue || '',
      });
    }
  }, [event]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!event) return;
    setError('');
    setSubmitting(true);
    try {
      const { data } = await api.patch(`/events/${event._id}/schedule`, form);
      showToast(data.message || 'Event schedule updated.');
      onSaved();
      onClose();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to update event schedule.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={`Update Event Schedule: ${event?.title || ''}`}>
      <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        {error && <div className="alert alert-error">{error}</div>}
        <p style={{ margin: 0, fontSize: '0.86rem', color: '#475569' }}>
          Changing the date or time will automatically notify all registered students (across all
          departments) as well as the organising department&apos;s Faculty and HOD.
        </p>

        <div className="form-grid">
          <div className="form-group">
            <label className="form-label">Event Date *</label>
            <input
              type="date"
              className="form-input"
              value={form.eventDate}
              onChange={(e) => setForm({ ...form, eventDate: e.target.value })}
              required
            />
          </div>
          <div className="form-group">
            <label className="form-label">Venue *</label>
            <input
              className="form-input"
              value={form.venue}
              onChange={(e) => setForm({ ...form, venue: e.target.value })}
              required
            />
          </div>
          <div className="form-group">
            <label className="form-label">Start Time *</label>
            <input
              type="time"
              className="form-input"
              value={form.startTime}
              onChange={(e) => setForm({ ...form, startTime: e.target.value })}
              required
            />
          </div>
          <div className="form-group">
            <label className="form-label">End Time *</label>
            <input
              type="time"
              className="form-input"
              value={form.endTime}
              onChange={(e) => setForm({ ...form, endTime: e.target.value })}
              required
            />
          </div>
        </div>

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
          <button type="button" className="btn btn-outline" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="btn btn-primary" disabled={submitting}>
            {submitting ? 'Updating...' : 'Save Schedule'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
