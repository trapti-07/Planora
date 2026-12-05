import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  LayoutDashboard,
  CalendarDays,
  TicketCheck,
  FilePlus2,
  ClipboardList,
  User as UserIcon,
  Bell,
  Clock,
  MapPin,
  Eye,
} from 'lucide-react';
import api from '../../api/axios';
import DashboardLayout from '../../components/DashboardLayout';
import StatCard from '../../components/StatCard';
import LoadingSpinner from '../../components/LoadingSpinner';
import EmptyState from '../../components/EmptyState';
import ProfilePanel from '../../components/ProfilePanel';
import NotificationsPanel from '../../components/NotificationsPanel';
import ProposalDetailModal, { getStatusBadgeClass } from '../../components/ProposalDetailModal';
import { useAuth } from '../../context/AuthContext';
import { toRomanSemester } from '../../utils/formatters';

const EVENT_CATEGORIES = [
  'Technical',
  'Cultural',
  'Sports',
  'Workshop',
  'Seminar',
  'Hackathon',
  'Social',
  'Other',
];

const NAV_ITEMS = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'events', label: 'Browse Events', icon: CalendarDays },
  { id: 'registrations', label: 'My Registrations', icon: TicketCheck },
  { id: 'propose', label: 'Propose Event', icon: FilePlus2 },
  { id: 'proposals', label: 'My Proposals', icon: ClipboardList },
  { id: 'notifications', label: 'Notifications', icon: Bell },
  { id: 'profile', label: 'Profile', icon: UserIcon },
];

export default function StudentDashboard() {
  const { user, showToast } = useAuth();
  const [activeTab, setActiveTab] = useState('overview');
  const [dashboard, setDashboard] = useState(null);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);

  // Browse events state
  const [events, setEvents] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [eventFilters, setEventFilters] = useState({ search: '', category: 'All', department: '' });
  const [eventsLoading, setEventsLoading] = useState(false);

  // Registrations & proposals
  const [registrations, setRegistrations] = useState([]);
  const [proposals, setProposals] = useState([]);
  const [selectedProposalId, setSelectedProposalId] = useState(null);

  // Proposal form
  const [proposalForm, setProposalForm] = useState({
    title: '',
    description: '',
    category: 'Technical',
    eventDate: '',
    registrationDeadline: '',
    startTime: '10:00',
    endTime: '13:00',
    venue: '',
    department: user?.department?._id || '',
    expectedParticipants: '60',
    requiredFacilities: '',
    posterUrl: '',
    organiserName: user?.fullName || '',
    organiserEmail: user?.email || '',
    organiserPhone: user?.mobileNumber || '',
    requiresInstituteApproval: false,
  });
  const [submittingProposal, setSubmittingProposal] = useState(false);
  const [proposalError, setProposalError] = useState('');

  const loadOverview = useCallback(async () => {
    try {
      const [dashRes, deptRes] = await Promise.all([
        api.get('/dashboard/student'),
        api.get('/departments'),
      ]);
      setDashboard(dashRes.data);
      setUnreadCount(dashRes.data.stats?.unreadNotifications || 0);
      setDepartments(deptRes.data.departments || []);
    } catch {
      showToast('Failed to load dashboard overview', 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  const loadEvents = useCallback(async () => {
    setEventsLoading(true);
    try {
      const { data } = await api.get('/events', {
        params: {
          search: eventFilters.search,
          category: eventFilters.category,
          department: eventFilters.department || undefined,
        },
      });
      setEvents(data.events || []);
    } catch {
      showToast('Failed to load events', 'error');
    } finally {
      setEventsLoading(false);
    }
  }, [eventFilters, showToast]);

  const loadMyRegistrations = useCallback(async () => {
    try {
      const { data } = await api.get('/registrations/my');
      setRegistrations(data.registrations || []);
    } catch {
      showToast('Failed to load your registrations', 'error');
    }
  }, [showToast]);

  const loadMyProposals = useCallback(async () => {
    try {
      const { data } = await api.get('/proposals/my');
      setProposals(data.proposals || []);
    } catch {
      showToast('Failed to load your proposals', 'error');
    }
  }, [showToast]);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  useEffect(() => {
    if (activeTab === 'events') loadEvents();
    if (activeTab === 'registrations') loadMyRegistrations();
    if (activeTab === 'proposals') loadMyProposals();
  }, [activeTab, loadEvents, loadMyRegistrations, loadMyProposals]);

  const handleProposalSubmit = async (e) => {
    e.preventDefault();
    setProposalError('');
    setSubmittingProposal(true);
    try {
      await api.post('/proposals', {
        title: proposalForm.title,
        description: proposalForm.description,
        category: proposalForm.category,
        eventDate: proposalForm.eventDate,
        registrationDeadline: proposalForm.registrationDeadline || null,
        startTime: proposalForm.startTime,
        endTime: proposalForm.endTime,
        venue: proposalForm.venue,
        department: proposalForm.department || user?.department?._id,
        expectedParticipants: Number(proposalForm.expectedParticipants),
        requiredFacilities: proposalForm.requiredFacilities,
        posterUrl: proposalForm.posterUrl,
        organiserContact: {
          name: proposalForm.organiserName,
          email: proposalForm.organiserEmail,
          phone: proposalForm.organiserPhone,
        },
        requiresInstituteApproval: proposalForm.requiresInstituteApproval,
      });
      showToast('Event proposal submitted for review!');
      setProposalForm((prev) => ({
        ...prev,
        title: '',
        description: '',
        registrationDeadline: '',
        venue: '',
        requiredFacilities: '',
        posterUrl: '',
        requiresInstituteApproval: false,
      }));
      loadOverview();
      setActiveTab('proposals');
    } catch (err) {
      setProposalError(err.response?.data?.message || 'Failed to submit proposal.');
    } finally {
      setSubmittingProposal(false);
    }
  };

  return (
    <DashboardLayout
      title="Student Dashboard"
      navItems={NAV_ITEMS}
      activeTab={activeTab}
      onTabChange={setActiveTab}
      unreadCount={unreadCount}
    >
      {loading ? (
        <LoadingSpinner text="Loading student dashboard..." />
      ) : (
        <>
          {activeTab === 'overview' && (
            <>
              <div className="welcome-banner">
                <div>
                  <h2>Welcome, {user?.fullName}</h2>
                  <p>
                    {user?.enrollmentNumber} • {user?.department?.name} ({user?.department?.code}) •
                    Semester {toRomanSemester(user?.semester)}
                  </p>
                </div>
                <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                  <button type="button" className="btn btn-primary btn-sm" onClick={() => setActiveTab('events')}>
                    Browse Events
                  </button>
                  <button type="button" className="btn btn-outline btn-sm" onClick={() => setActiveTab('propose')}>
                    Propose Event
                  </button>
                </div>
              </div>

              <div className="stats-grid">
                <StatCard label="Total Published Events" value={dashboard?.stats?.totalEvents ?? 0} icon={CalendarDays} />
                <StatCard label="Registered Events" value={dashboard?.stats?.registeredEvents ?? 0} icon={TicketCheck} />
                <StatCard label="My Event Proposals" value={dashboard?.stats?.myProposals ?? 0} icon={ClipboardList} />
                <StatCard label="Pending Proposals" value={dashboard?.stats?.pendingProposals ?? 0} icon={Clock} />
              </div>

              <div className="card">
                <div className="card-header">
                  <h2 className="card-title">Upcoming Published Events</h2>
                  <button type="button" className="btn btn-outline btn-sm" onClick={() => setActiveTab('events')}>
                    View All
                  </button>
                </div>

                {!dashboard?.upcomingEvents?.length ? (
                  <EmptyState
                    title="No upcoming events available yet"
                    description="Approved and published campus events will appear here."
                  />
                ) : (
                  <div className="events-grid">
                    {dashboard.upcomingEvents.map((ev) => (
                      <div key={ev._id} className="event-card">
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <span className="badge badge-navy">{ev.category}</span>
                          <span className="form-hint">{ev.department?.code}</span>
                        </div>
                        <h3 className="event-card-title">{ev.title}</h3>
                        <div className="event-meta">
                          <div className="event-meta-row">
                            <CalendarDays size={14} color="#6d28d9" />
                            <span>{new Date(ev.eventDate).toLocaleDateString()} • {ev.startTime}–{ev.endTime}</span>
                          </div>
                          <div className="event-meta-row">
                            <MapPin size={14} color="#6d28d9" />
                            <span>{ev.venue}</span>
                          </div>
                          {ev.registrationDeadline && (
                            <div className="event-meta-row">
                              <Clock size={14} color="#6d28d9" />
                              <span>Last Date: {new Date(ev.registrationDeadline).toLocaleDateString()}</span>
                            </div>
                          )}
                        </div>
                        <div style={{ display: 'flex', gap: 8, marginTop: 'auto', paddingTop: 6 }}>
                          <Link to={`/events/${ev._id}`} className="btn btn-outline btn-sm">
                            View Details
                          </Link>
                          {!ev.isRegistrationClosed && (
                            <Link to={`/events/${ev._id}/register`} className="btn btn-primary btn-sm">
                              Register
                            </Link>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          )}

          {activeTab === 'events' && (
            <div className="card">
              <div className="card-header">
                <h2 className="card-title">Browse Published Events</h2>
              </div>

              <div className="filter-bar">
                <input
                  className="form-input search-input"
                  placeholder="Search events by title or venue..."
                  value={eventFilters.search}
                  onChange={(e) => setEventFilters({ ...eventFilters, search: e.target.value })}
                />
                <select
                  className="form-select"
                  value={eventFilters.category}
                  onChange={(e) => setEventFilters({ ...eventFilters, category: e.target.value })}
                >
                  <option value="All">All Categories</option>
                  {EVENT_CATEGORIES.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
                <select
                  className="form-select"
                  value={eventFilters.department}
                  onChange={(e) => setEventFilters({ ...eventFilters, department: e.target.value })}
                >
                  <option value="">All Departments</option>
                  {departments.map((d) => (
                    <option key={d._id} value={d._id}>{d.name} ({d.code})</option>
                  ))}
                </select>
              </div>

              {eventsLoading ? (
                <LoadingSpinner text="Loading events..." />
              ) : events.length === 0 ? (
                <EmptyState
                  title="No events available yet"
                  description="Try adjusting your filters or check back after new events are approved."
                />
              ) : (
                <div className="events-grid">
                  {events.map((ev) => (
                    <div key={ev._id} className="event-card">
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <span className="badge badge-navy">{ev.category}</span>
                        {ev.isRegistered ? (
                          <span className="badge badge-approved">Registered</span>
                        ) : ev.isRegistrationClosed ? (
                          <span className="badge badge-rejected">Registration Closed</span>
                        ) : null}
                      </div>
                      <h3 className="event-card-title">{ev.title}</h3>
                      <p style={{ margin: 0, fontSize: '0.86rem', color: '#475569' }}>
                        {ev.description.slice(0, 110)}{ev.description.length > 110 ? '...' : ''}
                      </p>
                      <div className="event-meta">
                        <div className="event-meta-row">
                          <CalendarDays size={14} color="#6d28d9" />
                          <span>{new Date(ev.eventDate).toLocaleDateString()} • {ev.startTime}–{ev.endTime}</span>
                        </div>
                        <div className="event-meta-row">
                          <MapPin size={14} color="#6d28d9" />
                          <span>{ev.venue} ({ev.department?.code})</span>
                        </div>
                        {ev.registrationDeadline && (
                          <div className="event-meta-row">
                            <Clock size={14} color="#6d28d9" />
                            <span>Last Date to Register: {new Date(ev.registrationDeadline).toLocaleDateString()}</span>
                          </div>
                        )}
                      </div>
                      <div style={{ display: 'flex', gap: 8, marginTop: 'auto', paddingTop: 6 }}>
                        <Link to={`/events/${ev._id}`} className="btn btn-outline btn-sm">
                          <Eye size={14} />
                          View Details
                        </Link>
                        {!ev.isRegistered && !ev.isRegistrationClosed && (
                          <Link
                            to={`/events/${ev._id}/register`}
                            className="btn btn-primary btn-sm"
                          >
                            Register
                          </Link>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {activeTab === 'registrations' && (
            <div className="card">
              <div className="card-header">
                <h2 className="card-title">My Event Registrations</h2>
              </div>

              {registrations.length === 0 ? (
                <EmptyState
                  title="No registrations found"
                  description="Register from Browse Events to see your registrations here."
                  action={
                    <button type="button" className="btn btn-primary btn-sm" onClick={() => setActiveTab('events')}>
                      Browse Events
                    </button>
                  }
                />
              ) : (
                <div className="table-wrapper">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Event Name</th>
                        <th>Date &amp; Time</th>
                        <th>Venue</th>
                        <th>Participation Category</th>
                        <th>Registered On</th>
                        <th>Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {registrations.map((reg) => (
                        <tr key={reg._id}>
                          <td><strong>{reg.eventName}</strong></td>
                          <td>
                            {reg.event
                              ? `${new Date(reg.event.eventDate).toLocaleDateString()} (${reg.event.startTime})`
                              : '-'}
                          </td>
                          <td>{reg.event?.venue || '-'}</td>
                          <td><span className="badge badge-navy">{reg.participationCategory}</span></td>
                          <td>{new Date(reg.registrationDate).toLocaleDateString()}</td>
                          <td>
                            {reg.event && (
                              <Link to={`/events/${reg.event._id}`} className="btn btn-outline btn-sm">
                                View Event
                              </Link>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {activeTab === 'propose' && (
            <div className="card">
              <div className="card-header">
                <h2 className="card-title">Submit Event Proposal</h2>
              </div>

              {proposalError && <div className="alert alert-error">{proposalError}</div>}

              <form onSubmit={handleProposalSubmit}>
                <div className="form-grid">
                  <div className="form-group full-width">
                    <label className="form-label">Event Title *</label>
                    <input
                      className="form-input"
                      placeholder="e.g. Annual Tech Symposium 2026"
                      value={proposalForm.title}
                      onChange={(e) => setProposalForm({ ...proposalForm, title: e.target.value })}
                      required
                    />
                  </div>

                  <div className="form-group full-width">
                    <label className="form-label">Description *</label>
                    <textarea
                      className="form-textarea"
                      rows={3}
                      placeholder="Describe event objectives, schedule, and target audience..."
                      value={proposalForm.description}
                      onChange={(e) => setProposalForm({ ...proposalForm, description: e.target.value })}
                      required
                    />
                  </div>

                  <div className="form-group">
                    <label className="form-label">Category *</label>
                    <select
                      className="form-select"
                      value={proposalForm.category}
                      onChange={(e) => setProposalForm({ ...proposalForm, category: e.target.value })}
                    >
                      {EVENT_CATEGORIES.map((c) => (
                        <option key={c} value={c}>{c}</option>
                      ))}
                    </select>
                  </div>

                  <div className="form-group">
                    <label className="form-label">Organising Department *</label>
                    <select
                      className="form-select"
                      value={proposalForm.department}
                      onChange={(e) => setProposalForm({ ...proposalForm, department: e.target.value })}
                      required
                    >
                      <option value="">Select Department</option>
                      {departments.map((d) => (
                        <option key={d._id} value={d._id}>{d.name} ({d.code})</option>
                      ))}
                    </select>
                  </div>

                  <div className="form-group">
                    <label className="form-label">Event Date *</label>
                    <input
                      type="date"
                      className="form-input"
                      value={proposalForm.eventDate}
                      onChange={(e) => setProposalForm({ ...proposalForm, eventDate: e.target.value })}
                      required
                    />
                  </div>

                  <div className="form-group">
                    <label className="form-label">Registration Last Date (Optional)</label>
                    <input
                      type="date"
                      className="form-input"
                      max={proposalForm.eventDate || undefined}
                      value={proposalForm.registrationDeadline}
                      onChange={(e) => setProposalForm({ ...proposalForm, registrationDeadline: e.target.value })}
                    />
                    <span className="form-hint">Must be on or before the Event Date.</span>
                  </div>

                  <div className="form-group">
                    <label className="form-label">Venue *</label>
                    <input
                      className="form-input"
                      placeholder="e.g. Main Auditorium"
                      value={proposalForm.venue}
                      onChange={(e) => setProposalForm({ ...proposalForm, venue: e.target.value })}
                      required
                    />
                  </div>

                  <div className="form-group">
                    <label className="form-label">Start Time *</label>
                    <input
                      type="time"
                      className="form-input"
                      value={proposalForm.startTime}
                      onChange={(e) => setProposalForm({ ...proposalForm, startTime: e.target.value })}
                      required
                    />
                  </div>

                  <div className="form-group">
                    <label className="form-label">End Time *</label>
                    <input
                      type="time"
                      className="form-input"
                      value={proposalForm.endTime}
                      onChange={(e) => setProposalForm({ ...proposalForm, endTime: e.target.value })}
                      required
                    />
                  </div>

                  <div className="form-group">
                    <label className="form-label">Expected Participants *</label>
                    <input
                      type="number"
                      min="1"
                      className="form-input"
                      value={proposalForm.expectedParticipants}
                      onChange={(e) => setProposalForm({ ...proposalForm, expectedParticipants: e.target.value })}
                      required
                    />
                  </div>

                  <div className="form-group">
                    <label className="form-label">Poster URL (Optional)</label>
                    <input
                      className="form-input"
                      placeholder="https://..."
                      value={proposalForm.posterUrl}
                      onChange={(e) => setProposalForm({ ...proposalForm, posterUrl: e.target.value })}
                    />
                  </div>

                  <div className="form-group full-width">
                    <label className="form-label">Required Facilities</label>
                    <input
                      className="form-input"
                      placeholder="e.g. Projector, PA system, 2 microphones"
                      value={proposalForm.requiredFacilities}
                      onChange={(e) => setProposalForm({ ...proposalForm, requiredFacilities: e.target.value })}
                    />
                  </div>

                  <div className="form-group">
                    <label className="form-label">Organiser Contact Name *</label>
                    <input
                      className="form-input"
                      value={proposalForm.organiserName}
                      onChange={(e) => setProposalForm({ ...proposalForm, organiserName: e.target.value })}
                      required
                    />
                  </div>

                  <div className="form-group">
                    <label className="form-label">Organiser Contact Email *</label>
                    <input
                      type="email"
                      className="form-input"
                      value={proposalForm.organiserEmail}
                      onChange={(e) => setProposalForm({ ...proposalForm, organiserEmail: e.target.value })}
                      required
                    />
                  </div>

                  <div className="form-group">
                    <label className="form-label">Organiser Contact Phone</label>
                    <input
                      className="form-input"
                      value={proposalForm.organiserPhone}
                      onChange={(e) => setProposalForm({ ...proposalForm, organiserPhone: e.target.value })}
                    />
                  </div>

                  <div className="form-group" style={{ justifyContent: 'center' }}>
                    <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer', marginTop: 18 }}>
                      <input
                        type="checkbox"
                        checked={proposalForm.requiresInstituteApproval}
                        onChange={(e) =>
                          setProposalForm({ ...proposalForm, requiresInstituteApproval: e.target.checked })
                        }
                      />
                      <span className="form-label" style={{ margin: 0 }}>
                        Requires Institute-Level (Director) Approval
                      </span>
                    </label>
                  </div>
                </div>

                <div style={{ marginTop: 20 }}>
                  <button type="submit" className="btn btn-primary" disabled={submittingProposal}>
                    {submittingProposal ? 'Submitting Proposal...' : 'Submit Event Proposal'}
                  </button>
                </div>
              </form>
            </div>
          )}

          {activeTab === 'proposals' && (
            <div className="card">
              <div className="card-header">
                <h2 className="card-title">My Event Proposals</h2>
                <button type="button" className="btn btn-primary btn-sm" onClick={() => setActiveTab('propose')}>
                  New Proposal
                </button>
              </div>

              {proposals.length === 0 ? (
                <EmptyState
                  title="No event proposals yet"
                  description="Submit a proposal to get it reviewed by your Department HOD."
                />
              ) : (
                <div className="table-wrapper">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Title</th>
                        <th>Department</th>
                        <th>Date &amp; Venue</th>
                        <th>Status</th>
                        <th>Remarks / Reason</th>
                        <th>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {proposals.map((p) => (
                        <tr key={p._id}>
                          <td><strong>{p.title}</strong></td>
                          <td>{p.department?.code}</td>
                          <td>{new Date(p.eventDate).toLocaleDateString()} • {p.venue}</td>
                          <td>
                            <span className={`badge ${getStatusBadgeClass(p.status)}`}>{p.status}</span>
                          </td>
                          <td style={{ maxWidth: 220, fontSize: '0.82rem', color: '#475569' }}>
                            {p.rejectionReason || (p.requiresInstituteApproval ? 'Institute-level' : 'Dept-level')}
                          </td>
                          <td>
                            <div style={{ display: 'flex', gap: 6 }}>
                              <button
                                type="button"
                                className="btn btn-outline btn-sm"
                                onClick={() => setSelectedProposalId(p._id)}
                              >
                                <Eye size={14} />
                                History
                              </button>
                              {p.publishedEvent && (
                                <Link
                                  to={`/events/${p.publishedEvent._id || p.publishedEvent}`}
                                  className="btn btn-primary btn-sm"
                                >
                                  View Event
                                </Link>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {activeTab === 'notifications' && <NotificationsPanel onUnreadChange={setUnreadCount} />}
          {activeTab === 'profile' && <ProfilePanel />}
        </>
      )}

      <ProposalDetailModal
        proposalId={selectedProposalId}
        isOpen={Boolean(selectedProposalId)}
        onClose={() => setSelectedProposalId(null)}
      />
    </DashboardLayout>
  );
}
