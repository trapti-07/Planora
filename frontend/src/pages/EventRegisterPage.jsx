import React, { useState, useEffect } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Calendar, Clock, MapPin, CheckCircle2, TicketCheck } from 'lucide-react';
import api from '../api/axios';
import BrandLogo from '../components/BrandLogo';
import LoadingSpinner from '../components/LoadingSpinner';
import { useAuth, getRoleHomeRoute } from '../context/AuthContext';
import { toRomanSemester } from '../utils/formatters';

const PARTICIPATION_CATEGORIES = [
  'Participant',
  'Volunteer',
  'Photographer',
  'Technical Support',
  'Event Management Team',
  'Other',
];

export default function EventRegisterPage() {
  const { id } = useParams();
  const { user, showToast } = useAuth();

  const [event, setEvent] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [category, setCategory] = useState('Participant');
  const [submitting, setSubmitting] = useState(false);
  const [confirmedReg, setConfirmedReg] = useState(null);

  useEffect(() => {
    let active = true;
    api
      .get(`/events/${id}`)
      .then((res) => {
        if (!active) return;
        setEvent(res.data.event);
        if (res.data.event.myRegistration) {
          setConfirmedReg(res.data.event.myRegistration);
        }
      })
      .catch((err) => {
        if (active) setError(err.response?.data?.message || 'Failed to load event details.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [id]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const { data } = await api.post(`/events/${id}/register`, {
        participationCategory: category,
      });
      setConfirmedReg(data.registration);
      showToast('Event registration confirmed!');
    } catch (err) {
      setError(err.response?.data?.message || 'Registration failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div style={{ minHeight: '100vh', background: '#f8fafc' }}>
      <header className="public-header">
        <Link to={getRoleHomeRoute(user?.role)} style={{ textDecoration: 'none' }}>
          <BrandLogo />
        </Link>
        <Link to={getRoleHomeRoute(user?.role)} className="btn btn-outline btn-sm">
          Back to Dashboard
        </Link>
      </header>

      <main style={{ maxWidth: 720, margin: '0 auto', padding: '28px 18px' }}>
        {loading ? (
          <LoadingSpinner text="Loading event registration..." />
        ) : !event ? (
          <div className="alert alert-error">{error || 'Event not found.'}</div>
        ) : (
          <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <TicketCheck size={24} color="#6d28d9" />
              <div>
                <h1 style={{ margin: 0, fontSize: '1.3rem', color: '#0f1e3d' }}>
                  Event Registration
                </h1>
                <span style={{ fontSize: '0.84rem', color: '#64748b' }}>
                  Confirm your participation details
                </span>
              </div>
            </div>

            <div
              style={{
                background: '#f8fafc',
                padding: 16,
                borderRadius: 10,
                border: '1px solid #e2e8f0',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                <h2 style={{ margin: 0, fontSize: '1.15rem', color: '#0f1e3d' }}>{event.title}</h2>
                <span className="badge badge-navy">{event.category}</span>
              </div>
              <p style={{ margin: '8px 0 12px', color: '#475569', fontSize: '0.9rem' }}>
                {event.description}
              </p>
              <div className="event-meta">
                <div className="event-meta-row">
                  <Calendar size={15} color="#6d28d9" />
                  <span>{new Date(event.eventDate).toLocaleDateString()}</span>
                </div>
                <div className="event-meta-row">
                  <Clock size={15} color="#6d28d9" />
                  <span>{event.startTime} – {event.endTime}</span>
                </div>
                <div className="event-meta-row">
                  <MapPin size={15} color="#6d28d9" />
                  <span>{event.venue} • Hosted by {event.department?.name} ({event.department?.code})</span>
                </div>
                {event.registrationDeadline && (
                  <div className="event-meta-row">
                    <Clock size={15} color="#6d28d9" />
                    <span>
                      Last Date to Register: {new Date(event.registrationDeadline).toLocaleDateString()}
                    </span>
                  </div>
                )}
              </div>
            </div>

            {user?.role !== 'Student' ? (
              <div className="alert alert-warning" style={{ marginBottom: 0 }}>
                Only Student accounts can register for events. You are signed in as{' '}
                <strong>{user?.role}</strong>.
              </div>
            ) : event.isRegistrationClosed && !confirmedReg ? (
              <div className="alert alert-warning" style={{ marginBottom: 0 }}>
                The registration last date ({new Date(event.registrationDeadline).toLocaleDateString()}) for this event has passed.
              </div>
            ) : confirmedReg ? (
              <div
                style={{
                  background: '#ecfdf5',
                  border: '1px solid #a7f3d0',
                  borderRadius: 10,
                  padding: 20,
                  color: '#065f46',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }}>
                  <CheckCircle2 size={24} />
                  <h3 style={{ margin: 0, fontSize: '1.1rem' }}>Registration Confirmed</h3>
                </div>
                <p style={{ margin: '0 0 12px', fontSize: '0.92rem' }}>
                  Your registration has been saved and automatically recorded under{' '}
                  <strong>{confirmedReg.departmentName}</strong> for Faculty &amp; HOD review.
                </p>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 8, fontSize: '0.86rem' }}>
                  <div><strong>Student:</strong> {confirmedReg.studentName}</div>
                  <div><strong>Enrollment:</strong> {confirmedReg.enrollmentNumber}</div>
                  <div><strong>Department:</strong> {confirmedReg.departmentName}</div>
                  <div><strong>Semester:</strong> {toRomanSemester(confirmedReg.semester)}</div>
                  <div><strong>Category:</strong> {confirmedReg.participationCategory}</div>
                  <div>
                    <strong>Registered On:</strong>{' '}
                    {new Date(confirmedReg.registrationDate).toLocaleString()}
                  </div>
                </div>
                <div style={{ marginTop: 16 }}>
                  <Link to="/student" className="btn btn-primary btn-sm">
                    Go to Student Dashboard
                  </Link>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                {error && <div className="alert alert-error">{error}</div>}

                <div>
                  <h3 style={{ margin: '0 0 10px', fontSize: '1rem', color: '#0f1e3d' }}>
                    Student Profile (Auto-filled)
                  </h3>
                  <div className="form-grid">
                    <div className="form-group">
                      <label className="form-label">Student Name</label>
                      <input className="form-input" value={user.fullName} disabled />
                    </div>
                    <div className="form-group">
                      <label className="form-label">Enrollment Number</label>
                      <input className="form-input" value={user.enrollmentNumber} disabled />
                    </div>
                    <div className="form-group">
                      <label className="form-label">Assigned Department</label>
                      <input
                        className="form-input"
                        value={`${user.department?.name} (${user.department?.code})`}
                        disabled
                      />
                    </div>
                    <div className="form-group">
                      <label className="form-label">Semester</label>
                      <input className="form-input" value={`Semester ${toRomanSemester(user.semester)}`} disabled />
                    </div>
                  </div>
                </div>

                <div className="form-group">
                  <label className="form-label" htmlFor="participation-category">
                    Select Participation Category *
                  </label>
                  <select
                    id="participation-category"
                    className="form-select"
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    required
                  >
                    {PARTICIPATION_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>

                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
                  <Link to={`/events/${event._id}`} className="btn btn-outline">
                    Cancel
                  </Link>
                  <button type="submit" className="btn btn-primary" disabled={submitting}>
                    {submitting ? 'Confirming Registration...' : 'Confirm Event Registration'}
                  </button>
                </div>
              </form>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
