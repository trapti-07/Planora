import React, { useState, useEffect } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Calendar, Clock, MapPin, Users, CheckCircle2 } from 'lucide-react';
import api from '../api/axios';
import BrandLogo from '../components/BrandLogo';
import LoadingSpinner from '../components/LoadingSpinner';
import { useAuth, getRoleHomeRoute } from '../context/AuthContext';

export default function EventDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [event, setEvent] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    api
      .get(`/events/${id}`)
      .then((res) => {
        if (active) setEvent(res.data.event);
      })
      .catch((err) => {
        if (active) setError(err.response?.data?.message || 'Unable to load event details.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [id]);

  return (
    <div style={{ minHeight: '100vh', background: '#f8fafc' }}>
      <header className="public-header">
        <Link to={getRoleHomeRoute(user?.role)} style={{ textDecoration: 'none' }}>
          <BrandLogo />
        </Link>
        <button type="button" className="btn btn-outline btn-sm" onClick={() => navigate(-1)}>
          <ArrowLeft size={15} />
          Back to Dashboard
        </button>
      </header>

      <main style={{ maxWidth: 820, margin: '0 auto', padding: '28px 18px' }}>
        {loading ? (
          <LoadingSpinner text="Loading event details..." />
        ) : error ? (
          <div className="alert alert-error">{error}</div>
        ) : event ? (
          <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 }}>
              <div>
                <span className="badge badge-navy" style={{ marginBottom: 8 }}>{event.category}</span>
                <h1 style={{ margin: 0, color: '#0f1e3d', fontSize: '1.5rem' }}>{event.title}</h1>
              </div>
              <span className="badge badge-approved">{event.status}</span>
            </div>

            {event.posterUrl && (
              <img
                src={event.posterUrl}
                alt={event.title}
                style={{ width: '100%', maxHeight: 280, objectFit: 'cover', borderRadius: 8 }}
              />
            )}

            <p style={{ margin: 0, color: '#334155', lineHeight: 1.6 }}>{event.description}</p>

            <div className="event-meta" style={{ background: '#f8fafc', padding: 14, borderRadius: 8, border: '1px solid #e2e8f0' }}>
              <div className="event-meta-row">
                <Calendar size={16} color="#6d28d9" />
                <span><strong>Date:</strong> {new Date(event.eventDate).toLocaleDateString()}</span>
              </div>
              {event.registrationDeadline && (
                <div className="event-meta-row">
                  <Clock size={16} color="#6d28d9" />
                  <span>
                    <strong>Registration Last Date:</strong>{' '}
                    {new Date(event.registrationDeadline).toLocaleDateString()}
                  </span>
                </div>
              )}
              <div className="event-meta-row">
                <Clock size={16} color="#6d28d9" />
                <span><strong>Time:</strong> {event.startTime} – {event.endTime}</span>
              </div>
              <div className="event-meta-row">
                <MapPin size={16} color="#6d28d9" />
                <span><strong>Venue:</strong> {event.venue}</span>
              </div>
              <div className="event-meta-row">
                <Users size={16} color="#6d28d9" />
                <span>
                  <strong>Registrations:</strong> {event.registrationCount} / {event.expectedParticipants} expected
                </span>
              </div>
            </div>

            <div style={{ fontSize: '0.88rem', color: '#475569', display: 'flex', flexDirection: 'column', gap: 4 }}>
              <div><strong>Organising Department:</strong> {event.department?.name} ({event.department?.code})</div>
              <div><strong>Approval Level:</strong> {event.approvalLevel}</div>
              <div><strong>Required Facilities:</strong> {event.requiredFacilities || 'Standard setup'}</div>
              <div>
                <strong>Organiser Contact:</strong> {event.organiserContact?.name} ({event.organiserContact?.email}
                {event.organiserContact?.phone ? ` • ${event.organiserContact.phone}` : ''})
              </div>
            </div>

            {user?.role === 'Student' && (
              <div style={{ marginTop: 6 }}>
                {event.isRegistered ? (
                  <div className="alert alert-success" style={{ marginBottom: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
                    <CheckCircle2 size={18} />
                    <span>
                      You are registered as <strong>{event.myRegistration?.participationCategory}</strong>.
                    </span>
                  </div>
                ) : event.isRegistrationClosed ? (
                  <div className="alert alert-warning" style={{ marginBottom: 0 }}>
                    Registration closed on {new Date(event.registrationDeadline).toLocaleDateString()}.
                  </div>
                ) : (
                  <Link to={`/events/${event._id}/register`} className="btn btn-primary">
                    Register for This Event
                  </Link>
                )}
              </div>
            )}
          </div>
        ) : null}
      </main>
    </div>
  );
}
