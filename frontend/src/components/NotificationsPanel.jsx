import React, { useState, useEffect, useCallback } from 'react';
import { Bell, CheckCheck } from 'lucide-react';
import api from '../api/axios';
import LoadingSpinner from './LoadingSpinner';
import EmptyState from './EmptyState';
import { useAuth } from '../context/AuthContext';

export default function NotificationsPanel({ onUnreadChange }) {
  const { showToast } = useAuth();
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);

  const loadNotifications = useCallback(async () => {
    try {
      const { data } = await api.get('/notifications');
      setNotifications(data.notifications || []);
      if (onUnreadChange) onUnreadChange(data.unreadCount || 0);
    } catch {
      showToast('Failed to load notifications', 'error');
    } finally {
      setLoading(false);
    }
  }, [onUnreadChange, showToast]);

  useEffect(() => {
    loadNotifications();
  }, [loadNotifications]);

  const markRead = async (id) => {
    try {
      await api.patch(`/notifications/${id}/read`);
      loadNotifications();
    } catch {
      showToast('Could not mark notification as read', 'error');
    }
  };

  const markAllRead = async () => {
    try {
      await api.patch('/notifications/read-all');
      showToast('All notifications marked as read');
      loadNotifications();
    } catch {
      showToast('Could not update notifications', 'error');
    }
  };

  if (loading) return <LoadingSpinner text="Loading notifications..." />;

  return (
    <div className="card">
      <div className="card-header">
        <h2 className="card-title">Notifications</h2>
        {notifications.some((n) => !n.isRead) && (
          <button type="button" className="btn btn-outline btn-sm" onClick={markAllRead}>
            <CheckCheck size={15} />
            Mark All Read
          </button>
        )}
      </div>

      {notifications.length === 0 ? (
        <EmptyState
          title="No notifications yet"
          description="Updates on event approvals, proposals, and registrations will appear here."
        />
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {notifications.map((n) => (
            <div
              key={n._id}
              style={{
                padding: 14,
                borderRadius: 8,
                border: '1px solid #e2e8f0',
                background: n.isRead ? '#ffffff' : '#f5f3ff',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'flex-start',
                gap: 12,
              }}
            >
              <div style={{ display: 'flex', gap: 10, flex: 1 }}>
                <Bell size={18} color={n.isRead ? '#64748b' : '#6d28d9'} style={{ marginTop: 2, flexShrink: 0 }} />
                <div style={{ flex: 1 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    <span style={{ fontWeight: 600, color: '#0f1e3d', fontSize: '0.94rem' }}>{n.title}</span>
                    {!n.isRead && <span className="badge badge-forwarded">Unread</span>}
                  </div>
                  <div style={{ color: '#475569', fontSize: '0.88rem', marginTop: 2 }}>{n.message}</div>
                  {n.eventDetails?.eventTitle && (
                    <div
                      style={{
                        marginTop: 8,
                        padding: '8px 10px',
                        borderRadius: 6,
                        background: '#ffffff',
                        border: '1px solid #e2e8f0',
                        fontSize: '0.82rem',
                        color: '#334155',
                        display: 'grid',
                        gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))',
                        gap: 6,
                      }}
                    >
                      <div><strong>Event:</strong> {n.eventDetails.eventTitle}</div>
                      {n.eventDetails.eventDate && (
                        <div><strong>Date:</strong> {new Date(n.eventDetails.eventDate).toLocaleDateString()}</div>
                      )}
                      {n.eventDetails.startTime && (
                        <div><strong>Time:</strong> {n.eventDetails.startTime} – {n.eventDetails.endTime}</div>
                      )}
                      {n.eventDetails.venue && (
                        <div><strong>Venue:</strong> {n.eventDetails.venue}</div>
                      )}
                      {n.eventDetails.organisingDepartment && (
                        <div><strong>Organising Dept:</strong> {n.eventDetails.organisingDepartment}</div>
                      )}
                      {n.eventDetails.participationCategory && (
                        <div><strong>Role:</strong> {n.eventDetails.participationCategory}</div>
                      )}
                    </div>
                  )}
                  <div style={{ color: '#64748b', fontSize: '0.76rem', marginTop: 6 }}>
                    {new Date(n.createdAt).toLocaleString()} • {n.type}
                  </div>
                </div>
              </div>
              {!n.isRead && (
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  onClick={() => markRead(n._id)}
                >
                  Mark Read
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
