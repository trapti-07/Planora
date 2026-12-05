import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  LayoutDashboard,
  ShieldCheck,
  CalendarDays,
  Users,
  BarChart3,
  Bell,
  User as UserIcon,
  Eye,
} from 'lucide-react';
import api from '../../api/axios';
import DashboardLayout from '../../components/DashboardLayout';
import StatCard from '../../components/StatCard';
import LoadingSpinner from '../../components/LoadingSpinner';
import EmptyState from '../../components/EmptyState';
import Modal from '../../components/Modal';
import Pagination from '../../components/Pagination';
import ProfilePanel from '../../components/ProfilePanel';
import NotificationsPanel from '../../components/NotificationsPanel';
import ProposalDetailModal, { getStatusBadgeClass } from '../../components/ProposalDetailModal';
import RescheduleEventModal from '../../components/RescheduleEventModal';
import { useAuth } from '../../context/AuthContext';
import { toRomanSemester } from '../../utils/formatters';

const PARTICIPATION_CATEGORIES = [
  'Participant',
  'Volunteer',
  'Photographer',
  'Technical Support',
  'Event Management Team',
  'Other',
];

const NAV_ITEMS = [
  { id: 'overview', label: 'Institute Overview', icon: LayoutDashboard },
  { id: 'approvals', label: 'Institute Approvals', icon: ShieldCheck },
  { id: 'events', label: 'All Published Events', icon: CalendarDays },
  { id: 'registrations', label: 'All Registrations', icon: Users },
  { id: 'analytics', label: 'Reports & Analytics', icon: BarChart3 },
  { id: 'notifications', label: 'Notifications', icon: Bell },
  { id: 'profile', label: 'Profile', icon: UserIcon },
];

export default function DirectorDashboard() {
  const { user, showToast } = useAuth();
  const [activeTab, setActiveTab] = useState('overview');
  const [dashboard, setDashboard] = useState(null);
  const [departments, setDepartments] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);

  // Approvals
  const [proposals, setProposals] = useState([]);
  const [proposalScope, setProposalScope] = useState('ForwardedToDirector');
  const [selectedProposalId, setSelectedProposalId] = useState(null);
  const [reviewModal, setReviewModal] = useState({ open: false, proposal: null, decision: 'approve' });
  const [reviewReason, setReviewReason] = useState('');
  const [reviewError, setReviewError] = useState('');
  const [reviewSubmitting, setReviewSubmitting] = useState(false);

  // Events
  const [events, setEvents] = useState([]);
  const [eventDeptFilter, setEventDeptFilter] = useState('');
  const [rescheduleEvent, setRescheduleEvent] = useState(null);

  // Registrations
  const [registrations, setRegistrations] = useState([]);
  const [regPagination, setRegPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [regFilters, setRegFilters] = useState({
    departmentId: 'All',
    category: 'All',
    semester: 'All',
    search: '',
    page: 1,
  });

  const loadOverview = useCallback(async () => {
    try {
      const [dashRes, deptRes] = await Promise.all([
        api.get('/dashboard/director'),
        api.get('/departments'),
      ]);
      setDashboard(dashRes.data);
      setUnreadCount(dashRes.data.stats?.unreadNotifications || 0);
      setDepartments(deptRes.data.departments || []);
    } catch {
      showToast('Failed to load Director dashboard', 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  const loadProposals = useCallback(async () => {
    try {
      const params =
        proposalScope === 'All'
          ? { scope: 'all' }
          : { status: proposalScope, scope: 'all' };
      const { data } = await api.get('/proposals', { params });
      setProposals(data.proposals || []);
    } catch {
      showToast('Failed to load proposals', 'error');
    }
  }, [proposalScope, showToast]);

  const loadEvents = useCallback(async () => {
    try {
      const { data } = await api.get('/events', {
        params: { department: eventDeptFilter || undefined },
      });
      setEvents(data.events || []);
    } catch {
      showToast('Failed to load institute events', 'error');
    }
  }, [eventDeptFilter, showToast]);

  const loadRegistrations = useCallback(async () => {
    try {
      const { data } = await api.get('/registrations', {
        params: {
          departmentId: regFilters.departmentId,
          category: regFilters.category,
          semester: regFilters.semester,
          search: regFilters.search,
          page: regFilters.page,
          limit: 12,
        },
      });
      setRegistrations(data.registrations || []);
      setRegPagination(data.pagination || { page: 1, totalPages: 1, total: 0 });
    } catch {
      showToast('Failed to load institute registrations', 'error');
    }
  }, [regFilters, showToast]);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  useEffect(() => {
    if (activeTab === 'approvals') loadProposals();
    if (activeTab === 'events') loadEvents();
    if (activeTab === 'registrations') loadRegistrations();
  }, [activeTab, loadProposals, loadEvents, loadRegistrations]);

  const openReviewModal = (proposal, decision) => {
    setReviewError('');
    setReviewReason('');
    setReviewModal({ open: true, proposal, decision });
  };

  const handleReviewSubmit = async (e) => {
    e.preventDefault();
    setReviewError('');
    if (reviewModal.decision === 'reject' && !reviewReason.trim()) {
      setReviewError('Rejection reason is required.');
      return;
    }

    setReviewSubmitting(true);
    try {
      const { data } = await api.post(`/proposals/${reviewModal.proposal._id}/director-review`, {
        decision: reviewModal.decision,
        reason: reviewReason.trim(),
      });
      showToast(data.message || 'Decision saved.');
      setReviewModal({ open: false, proposal: null, decision: 'approve' });
      loadProposals();
      loadOverview();
    } catch (err) {
      setReviewError(err.response?.data?.message || 'Action failed.');
    } finally {
      setReviewSubmitting(false);
    }
  };

  return (
    <DashboardLayout
      title="Director Dashboard"
      navItems={NAV_ITEMS}
      activeTab={activeTab}
      onTabChange={setActiveTab}
      unreadCount={unreadCount}
    >
      {loading ? (
        <LoadingSpinner text="Loading institute overview..." />
      ) : (
        <>
          {activeTab === 'overview' && (
            <>
              <div className="welcome-banner">
                <div>
                  <h2>Institute-Wide Event Oversight</h2>
                  <p>{user?.fullName} • {user?.designation}</p>
                </div>
                <button type="button" className="btn btn-primary btn-sm" onClick={() => setActiveTab('approvals')}>
                  Pending Institute Approvals ({dashboard?.stats?.pendingInstituteApprovals ?? 0})
                </button>
              </div>

              <div className="stats-grid">
                <StatCard label="Total Published Events" value={dashboard?.stats?.totalEvents ?? 0} icon={CalendarDays} />
                <StatCard label="Total Registrations" value={dashboard?.stats?.totalRegistrations ?? 0} icon={Users} />
                <StatCard
                  label="Pending Director Approvals"
                  value={dashboard?.stats?.pendingInstituteApprovals ?? 0}
                  icon={ShieldCheck}
                />
                <StatCard label="Active Departments" value={dashboard?.stats?.totalDepartments ?? 0} icon={BarChart3} />
              </div>

              <div className="card">
                <div className="card-header">
                  <h2 className="card-title">Department-Wise Event &amp; Registration Summary</h2>
                </div>
                {!dashboard?.departmentSummaries?.length ? (
                  <EmptyState title="No departments found" />
                ) : (
                  <div className="table-wrapper">
                    <table className="data-table">
                      <thead>
                        <tr>
                          <th>Department</th>
                          <th>Code</th>
                          <th>Published Events</th>
                          <th>Student Registrations</th>
                        </tr>
                      </thead>
                      <tbody>
                        {dashboard.departmentSummaries.map((d) => (
                          <tr key={d._id}>
                            <td><strong>{d.name}</strong></td>
                            <td><span className="badge badge-navy">{d.code}</span></td>
                            <td>{d.eventsCount}</td>
                            <td>{d.registrationsCount}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </>
          )}

          {activeTab === 'approvals' && (
            <div className="card">
              <div className="card-header">
                <h2 className="card-title">Institute-Level Approvals</h2>
                <select
                  className="form-select"
                  style={{ width: 'auto' }}
                  value={proposalScope}
                  onChange={(e) => setProposalScope(e.target.value)}
                >
                  <option value="ForwardedToDirector">Pending Director Approval</option>
                  <option value="All">All Institute Proposals</option>
                  <option value="Approved">Approved</option>
                  <option value="Rejected">Rejected</option>
                </select>
              </div>

              {proposals.length === 0 ? (
                <EmptyState
                  title="No proposals pending Director review"
                  description="Proposals forwarded by department HODs for institute-level approval will appear here."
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
                        <th>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {proposals.map((p) => (
                        <tr key={p._id}>
                          <td><strong>{p.title}</strong></td>
                          <td>{p.department?.name} ({p.department?.code})</td>
                          <td>{new Date(p.eventDate).toLocaleDateString()} • {p.startTime}–{p.endTime} • {p.venue}</td>
                          <td><span className={`badge ${getStatusBadgeClass(p.status)}`}>{p.status}</span></td>
                          <td>
                            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                              <button
                                type="button"
                                className="btn btn-outline btn-sm"
                                onClick={() => setSelectedProposalId(p._id)}
                              >
                                <Eye size={14} />
                                Details
                              </button>
                              {p.status === 'ForwardedToDirector' && (
                                <>
                                  <button
                                    type="button"
                                    className="btn btn-success btn-sm"
                                    onClick={() => openReviewModal(p, 'approve')}
                                  >
                                    Approve &amp; Publish
                                  </button>
                                  <button
                                    type="button"
                                    className="btn btn-danger btn-sm"
                                    onClick={() => openReviewModal(p, 'reject')}
                                  >
                                    Reject
                                  </button>
                                </>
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

          {activeTab === 'events' && (
            <div className="card">
              <div className="card-header">
                <h2 className="card-title">All Institute Published Events</h2>
                <select
                  className="form-select"
                  style={{ width: 'auto' }}
                  value={eventDeptFilter}
                  onChange={(e) => setEventDeptFilter(e.target.value)}
                >
                  <option value="">All Departments</option>
                  {departments.map((d) => (
                    <option key={d._id} value={d._id}>{d.name} ({d.code})</option>
                  ))}
                </select>
              </div>

              {events.length === 0 ? (
                <EmptyState title="No published events yet" />
              ) : (
                <div className="table-wrapper">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Title</th>
                        <th>Department</th>
                        <th>Category</th>
                        <th>Date &amp; Venue</th>
                        <th>Registrations</th>
                        <th>Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {events.map((ev) => (
                        <tr key={ev._id}>
                          <td><strong>{ev.title}</strong></td>
                          <td>{ev.department?.code}</td>
                          <td><span className="badge badge-navy">{ev.category}</span></td>
                          <td>{new Date(ev.eventDate).toLocaleDateString()} • {ev.venue}</td>
                          <td>{ev.registrationCount}</td>
                          <td>
                            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                              <Link to={`/events/${ev._id}`} className="btn btn-outline btn-sm">
                                <Eye size={14} />
                                View
                              </Link>
                              <button
                                type="button"
                                className="btn btn-primary btn-sm"
                                onClick={() => setRescheduleEvent(ev)}
                              >
                                Reschedule
                              </button>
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

          {activeTab === 'registrations' && (
            <div className="card">
              <div className="card-header">
                <h2 className="card-title">Institute-Wide Student Registration Records</h2>
              </div>

              <div className="filter-bar">
                <input
                  className="form-input search-input"
                  placeholder="Search student, enrollment, event, or department..."
                  value={regFilters.search}
                  onChange={(e) => setRegFilters({ ...regFilters, search: e.target.value, page: 1 })}
                />
                <select
                  className="form-select"
                  value={regFilters.departmentId}
                  onChange={(e) => setRegFilters({ ...regFilters, departmentId: e.target.value, page: 1 })}
                >
                  <option value="All">All Departments</option>
                  {departments.map((d) => (
                    <option key={d._id} value={d._id}>{d.name} ({d.code})</option>
                  ))}
                </select>
                <select
                  className="form-select"
                  value={regFilters.category}
                  onChange={(e) => setRegFilters({ ...regFilters, category: e.target.value, page: 1 })}
                >
                  <option value="All">All Categories</option>
                  {PARTICIPATION_CATEGORIES.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>

              {registrations.length === 0 ? (
                <EmptyState title="No registrations found" />
              ) : (
                <>
                  <div className="table-wrapper">
                    <table className="data-table">
                      <thead>
                        <tr>
                          <th>Student Name</th>
                          <th>Enrollment No</th>
                          <th>Department</th>
                          <th>Sem</th>
                          <th>Event Name</th>
                          <th>Category</th>
                          <th>Date</th>
                        </tr>
                      </thead>
                      <tbody>
                        {registrations.map((r) => (
                          <tr key={r._id}>
                            <td><strong>{r.studentName}</strong></td>
                            <td>{r.enrollmentNumber}</td>
                            <td>{r.departmentName}</td>
                            <td>Sem {toRomanSemester(r.semester)}</td>
                            <td>{r.eventName}</td>
                            <td><span className="badge badge-navy">{r.participationCategory}</span></td>
                            <td>{new Date(r.registrationDate).toLocaleString()}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <Pagination
                    page={regPagination.page}
                    totalPages={regPagination.totalPages}
                    total={regPagination.total}
                    onPageChange={(p) => setRegFilters({ ...regFilters, page: p })}
                  />
                </>
              )}
            </div>
          )}

          {activeTab === 'analytics' && (
            <div className="grid-2">
              <div className="card">
                <div className="card-header">
                  <h2 className="card-title">Published Events by Category</h2>
                </div>
                {!dashboard?.analytics?.eventsByCategory?.length ? (
                  <EmptyState title="No event analytics available yet" />
                ) : (
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Category</th>
                        <th>Events</th>
                      </tr>
                    </thead>
                    <tbody>
                      {dashboard.analytics.eventsByCategory.map((item) => (
                        <tr key={item._id}>
                          <td>{item._id}</td>
                          <td><strong>{item.count}</strong></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>

              <div className="card">
                <div className="card-header">
                  <h2 className="card-title">Registrations by Participation Role</h2>
                </div>
                {!dashboard?.analytics?.registrationsByCategory?.length ? (
                  <EmptyState title="No registration analytics available yet" />
                ) : (
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Participation Category</th>
                        <th>Total Students</th>
                      </tr>
                    </thead>
                    <tbody>
                      {dashboard.analytics.registrationsByCategory.map((item) => (
                        <tr key={item._id}>
                          <td>{item._id}</td>
                          <td><strong>{item.count}</strong></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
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

      <RescheduleEventModal
        event={rescheduleEvent}
        isOpen={Boolean(rescheduleEvent)}
        onClose={() => setRescheduleEvent(null)}
        onSaved={() => {
          loadEvents();
          loadOverview();
        }}
      />

      <Modal
        isOpen={reviewModal.open}
        onClose={() => setReviewModal({ open: false, proposal: null, decision: 'approve' })}
        title={reviewModal.decision === 'reject' ? 'Reject Proposal' : 'Approve & Publish Institute Event'}
      >
        <form onSubmit={handleReviewSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {reviewError && <div className="alert alert-error">{reviewError}</div>}
          <p style={{ margin: 0 }}>
            Proposal: <strong>{reviewModal.proposal?.title}</strong>
          </p>
          <div className="form-group">
            <label className="form-label">
              {reviewModal.decision === 'reject' ? 'Rejection Reason *' : 'Director Remarks (Optional)'}
            </label>
            <textarea
              className="form-textarea"
              rows={3}
              required={reviewModal.decision === 'reject'}
              value={reviewReason}
              onChange={(e) => setReviewReason(e.target.value)}
            />
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
            <button
              type="button"
              className="btn btn-outline"
              onClick={() => setReviewModal({ open: false, proposal: null, decision: 'approve' })}
            >
              Cancel
            </button>
            <button
              type="submit"
              className={`btn ${reviewModal.decision === 'reject' ? 'btn-danger' : 'btn-primary'}`}
              disabled={reviewSubmitting}
            >
              {reviewSubmitting ? 'Saving...' : 'Confirm'}
            </button>
          </div>
        </form>
      </Modal>
    </DashboardLayout>
  );
}
