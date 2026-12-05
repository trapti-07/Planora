import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  LayoutDashboard,
  ClipboardCheck,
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
import { SEMESTER_NUMBERS, toRomanSemester } from '../../utils/formatters';

const PARTICIPATION_CATEGORIES = [
  'Participant',
  'Volunteer',
  'Photographer',
  'Technical Support',
  'Event Management Team',
  'Other',
];

const NAV_ITEMS = [
  { id: 'overview', label: 'Department Overview', icon: LayoutDashboard },
  { id: 'proposals', label: 'Event Proposals', icon: ClipboardCheck },
  { id: 'events', label: 'Department Events', icon: CalendarDays },
  { id: 'registrations', label: 'Student Registrations', icon: Users },
  { id: 'reports', label: 'Department Reports', icon: BarChart3 },
  { id: 'notifications', label: 'Notifications', icon: Bell },
  { id: 'profile', label: 'Profile', icon: UserIcon },
];

export default function HodDashboard() {
  const { user, showToast } = useAuth();
  const [activeTab, setActiveTab] = useState('overview');
  const [dashboard, setDashboard] = useState(null);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);

  // Proposals
  const [proposals, setProposals] = useState([]);
  const [proposalFilter, setProposalFilter] = useState('Pending');
  const [selectedProposalId, setSelectedProposalId] = useState(null);
  const [reviewModal, setReviewModal] = useState({ open: false, proposal: null, decision: 'approve' });
  const [reviewReason, setReviewReason] = useState('');
  const [reviewSubmitting, setReviewSubmitting] = useState(false);
  const [reviewError, setReviewError] = useState('');

  // Events
  const [deptEvents, setDeptEvents] = useState([]);
  const [rescheduleEvent, setRescheduleEvent] = useState(null);

  // Registrations
  const [registrations, setRegistrations] = useState([]);
  const [regPagination, setRegPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [regFilters, setRegFilters] = useState({ search: '', category: 'All', semester: 'All', page: 1 });

  const loadOverview = useCallback(async () => {
    try {
      const { data } = await api.get('/dashboard/hod');
      setDashboard(data);
      setUnreadCount(data.stats?.unreadNotifications || 0);
    } catch {
      showToast('Failed to load HOD dashboard', 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  const loadProposals = useCallback(async () => {
    try {
      const { data } = await api.get('/proposals', {
        params: proposalFilter === 'All' ? {} : { status: proposalFilter },
      });
      setProposals(data.proposals || []);
    } catch {
      showToast('Failed to load department proposals', 'error');
    }
  }, [proposalFilter, showToast]);

  const loadDeptEvents = useCallback(async () => {
    try {
      const { data } = await api.get('/events', { params: { scope: 'department' } });
      setDeptEvents(data.events || []);
    } catch {
      showToast('Failed to load department events', 'error');
    }
  }, [showToast]);

  const loadRegistrations = useCallback(async () => {
    try {
      const { data } = await api.get('/registrations/department', {
        params: {
          search: regFilters.search,
          category: regFilters.category,
          semester: regFilters.semester,
          page: regFilters.page,
          limit: 12,
        },
      });
      setRegistrations(data.registrations || []);
      setRegPagination(data.pagination || { page: 1, totalPages: 1, total: 0 });
    } catch {
      showToast('Failed to load student registrations', 'error');
    }
  }, [regFilters, showToast]);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  useEffect(() => {
    if (activeTab === 'proposals') loadProposals();
    if (activeTab === 'events') loadDeptEvents();
    if (activeTab === 'registrations') loadRegistrations();
  }, [activeTab, loadProposals, loadDeptEvents, loadRegistrations]);

  const openReviewModal = (proposal, decision) => {
    setReviewError('');
    setReviewReason('');
    setReviewModal({ open: true, proposal, decision });
  };

  const handleReviewSubmit = async (e) => {
    e.preventDefault();
    setReviewError('');
    if (reviewModal.decision === 'reject' && !reviewReason.trim()) {
      setReviewError('Please enter a rejection reason.');
      return;
    }

    setReviewSubmitting(true);
    try {
      const { data } = await api.post(`/proposals/${reviewModal.proposal._id}/hod-review`, {
        decision: reviewModal.decision,
        reason: reviewReason.trim(),
      });
      showToast(data.message || 'Proposal updated.');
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
      title="HOD Dashboard"
      navItems={NAV_ITEMS}
      activeTab={activeTab}
      onTabChange={setActiveTab}
      unreadCount={unreadCount}
    >
      {loading ? (
        <LoadingSpinner text="Loading HOD dashboard..." />
      ) : (
        <>
          {activeTab === 'overview' && (
            <>
              <div className="welcome-banner">
                <div>
                  <h2>{user?.department?.name} ({user?.department?.code})</h2>
                  <p>Head of Department Portal • {user?.fullName}</p>
                </div>
                <button type="button" className="btn btn-primary btn-sm" onClick={() => setActiveTab('proposals')}>
                  Review Pending Proposals ({dashboard?.stats?.pendingProposals ?? 0})
                </button>
              </div>

              <div className="stats-grid">
                <StatCard label="Pending Proposals" value={dashboard?.stats?.pendingProposals ?? 0} icon={ClipboardCheck} />
                <StatCard label="Department Events" value={dashboard?.stats?.departmentEvents ?? 0} icon={CalendarDays} />
                <StatCard
                  label="Dept Student Registrations"
                  value={dashboard?.stats?.departmentRegistrations ?? 0}
                  icon={Users}
                />
                <StatCard label="Approved Proposals" value={dashboard?.stats?.approvedProposals ?? 0} icon={BarChart3} />
              </div>

              <div className="grid-2">
                <div className="card">
                  <div className="card-header">
                    <h2 className="card-title">Proposal Summary</h2>
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 10, fontSize: '0.92rem' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                      <span>Pending Review</span>
                      <strong>{dashboard?.stats?.pendingProposals ?? 0}</strong>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                      <span>Forwarded to Director</span>
                      <strong>{dashboard?.stats?.forwardedProposals ?? 0}</strong>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                      <span>Approved &amp; Published</span>
                      <strong>{dashboard?.stats?.approvedProposals ?? 0}</strong>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                      <span>Rejected</span>
                      <strong>{dashboard?.stats?.rejectedProposals ?? 0}</strong>
                    </div>
                  </div>
                </div>

                <div className="card">
                  <div className="card-header">
                    <h2 className="card-title">Quick Actions</h2>
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                    <button type="button" className="btn btn-primary" onClick={() => setActiveTab('proposals')}>
                      Manage Department Proposals
                    </button>
                    <button type="button" className="btn btn-outline" onClick={() => setActiveTab('registrations')}>
                      View {user?.department?.code} Student Registrations
                    </button>
                    <button type="button" className="btn btn-outline" onClick={() => setActiveTab('reports')}>
                      View Department Reports
                    </button>
                  </div>
                </div>
              </div>
              <div className="card" style={{ marginTop: 18 }}>
                <div className="card-header">
                  <h2 className="card-title">{user?.department?.code} Event Schedule</h2>
                  <button type="button" className="btn btn-outline btn-sm" onClick={() => setActiveTab('events')}>
                    Manage Events
                  </button>
                </div>

                {!dashboard?.departmentEvents?.length ? (
                  <EmptyState
                    title="No department events scheduled yet"
                    description={`Approved and published ${user?.department?.code} events will appear here.`}
                  />
                ) : (
                  <div className="table-wrapper">
                    <table className="data-table">
                      <thead>
                        <tr>
                          <th>Event Title</th>
                          <th>Category</th>
                          <th>Date</th>
                          <th>Time</th>
                          <th>Venue</th>
                          <th>Action</th>
                        </tr>
                      </thead>
                      <tbody>
                        {dashboard.departmentEvents.map((ev) => (
                          <tr key={ev._id}>
                            <td><strong>{ev.title}</strong></td>
                            <td><span className="badge badge-navy">{ev.category}</span></td>
                            <td>{new Date(ev.eventDate).toLocaleDateString()}</td>
                            <td>{ev.startTime} – {ev.endTime}</td>
                            <td>{ev.venue}</td>
                            <td>
                              <Link to={`/events/${ev._id}`} className="btn btn-outline btn-sm">
                                <Eye size={14} />
                                View
                              </Link>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </>
          )}

          {activeTab === 'proposals' && (
            <div className="card">
              <div className="card-header">
                <h2 className="card-title">{user?.department?.code} Event Proposals</h2>
                <select
                  className="form-select"
                  style={{ width: 'auto' }}
                  value={proposalFilter}
                  onChange={(e) => setProposalFilter(e.target.value)}
                >
                  <option value="Pending">Pending Only</option>
                  <option value="All">All Proposals</option>
                  <option value="ForwardedToDirector">Forwarded to Director</option>
                  <option value="Approved">Approved</option>
                  <option value="Rejected">Rejected</option>
                </select>
              </div>

              {proposals.length === 0 ? (
                <EmptyState
                  title="No proposals found"
                  description={`No ${proposalFilter === 'All' ? '' : proposalFilter.toLowerCase()} proposals in ${user?.department?.code}.`}
                />
              ) : (
                <div className="table-wrapper">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Event Title</th>
                        <th>Proposed By</th>
                        <th>Date &amp; Time</th>
                        <th>Venue</th>
                        <th>Scope</th>
                        <th>Status</th>
                        <th>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {proposals.map((p) => (
                        <tr key={p._id}>
                          <td><strong>{p.title}</strong></td>
                          <td>{p.proposedBy?.fullName}<br /><span className="form-hint">{p.proposedBy?.enrollmentNumber}</span></td>
                          <td>{new Date(p.eventDate).toLocaleDateString()}<br /><span className="form-hint">{p.startTime}–{p.endTime}</span></td>
                          <td>{p.venue}</td>
                          <td>{p.requiresInstituteApproval ? 'Institute' : 'Department'}</td>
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
                              {p.status === 'Pending' && (
                                <>
                                  {p.requiresInstituteApproval ? (
                                    <button
                                      type="button"
                                      className="btn btn-primary btn-sm"
                                      onClick={() => openReviewModal(p, 'forward')}
                                    >
                                      Forward to Director
                                    </button>
                                  ) : (
                                    <>
                                      <button
                                        type="button"
                                        className="btn btn-success btn-sm"
                                        onClick={() => openReviewModal(p, 'approve')}
                                      >
                                        Approve
                                      </button>
                                      <button
                                        type="button"
                                        className="btn btn-navy btn-sm"
                                        onClick={() => openReviewModal(p, 'forward')}
                                      >
                                        Forward
                                      </button>
                                    </>
                                  )}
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
                <h2 className="card-title">{user?.department?.code} Published Events</h2>
              </div>

              {deptEvents.length === 0 ? (
                <EmptyState title="No department events available yet" />
              ) : (
                <div className="table-wrapper">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Event Title</th>
                        <th>Category</th>
                        <th>Date &amp; Time</th>
                        <th>Venue</th>
                        <th>Approval Level</th>
                        <th>Registrations</th>
                        <th>Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {deptEvents.map((ev) => (
                        <tr key={ev._id}>
                          <td><strong>{ev.title}</strong></td>
                          <td><span className="badge badge-navy">{ev.category}</span></td>
                          <td>{new Date(ev.eventDate).toLocaleDateString()} • {ev.startTime}–{ev.endTime}</td>
                          <td>{ev.venue}</td>
                          <td>{ev.approvalLevel}</td>
                          <td>{ev.registrationCount}</td>
                          <td>
                            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                              <Link to={`/events/${ev._id}`} className="btn btn-outline btn-sm">
                                <Eye size={14} />
                                View Event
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
                <h2 className="card-title">{user?.department?.code} Student Registration Records</h2>
              </div>

              <div className="filter-bar">
                <input
                  className="form-input search-input"
                  placeholder="Search student name, enrollment, or event..."
                  value={regFilters.search}
                  onChange={(e) => setRegFilters({ ...regFilters, search: e.target.value, page: 1 })}
                />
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
                <select
                  className="form-select"
                  value={regFilters.semester}
                  onChange={(e) => setRegFilters({ ...regFilters, semester: e.target.value, page: 1 })}
                >
                  <option value="All">All Semesters</option>
                  {SEMESTER_NUMBERS.map((s) => (
                    <option key={s} value={s}>Semester {toRomanSemester(s)}</option>
                  ))}
                </select>
              </div>

              {registrations.length === 0 ? (
                <EmptyState
                  title="No registrations found"
                  description={`Student registrations for ${user?.department?.code} appear automatically after event registration.`}
                />
              ) : (
                <>
                  <div className="table-wrapper">
                    <table className="data-table">
                      <thead>
                        <tr>
                          <th>Student Name</th>
                          <th>Enrollment No</th>
                          <th>Department</th>
                          <th>Semester</th>
                          <th>Event Name</th>
                          <th>Participation Category</th>
                          <th>Registration Date</th>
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

          {activeTab === 'reports' && (
            <div className="grid-2">
              <div className="card">
                <div className="card-header">
                  <h2 className="card-title">Registrations by Participation Category</h2>
                </div>
                {!dashboard?.reports?.categoryBreakdown?.length ? (
                  <EmptyState title="No registration data yet" />
                ) : (
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Category</th>
                        <th>Count</th>
                      </tr>
                    </thead>
                    <tbody>
                      {dashboard.reports.categoryBreakdown.map((item) => (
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
                  <h2 className="card-title">Registrations by Semester</h2>
                </div>
                {!dashboard?.reports?.semesterBreakdown?.length ? (
                  <EmptyState title="No semester data yet" />
                ) : (
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Semester</th>
                        <th>Registrations</th>
                      </tr>
                    </thead>
                    <tbody>
                      {dashboard.reports.semesterBreakdown.map((item) => (
                        <tr key={item._id}>
                          <td>Semester {toRomanSemester(item._id)}</td>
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
          loadDeptEvents();
          loadOverview();
        }}
      />

      <Modal
        isOpen={reviewModal.open}
        onClose={() => setReviewModal({ open: false, proposal: null, decision: 'approve' })}
        title={
          reviewModal.decision === 'reject'
            ? 'Reject Event Proposal'
            : reviewModal.decision === 'forward'
            ? 'Forward Proposal to Director'
            : 'Approve & Publish Event'
        }
      >
        <form onSubmit={handleReviewSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {reviewError && <div className="alert alert-error">{reviewError}</div>}
          <p style={{ margin: 0, color: '#334155' }}>
            Proposal: <strong>{reviewModal.proposal?.title}</strong>
          </p>
          <div className="form-group">
            <label className="form-label">
              {reviewModal.decision === 'reject' ? 'Rejection Reason *' : 'Review Comment (Optional)'}
            </label>
            <textarea
              className="form-textarea"
              rows={3}
              required={reviewModal.decision === 'reject'}
              placeholder={
                reviewModal.decision === 'reject'
                  ? 'Provide a clear reason for rejecting this proposal...'
                  : 'Optional remarks for the approval log...'
              }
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
              {reviewSubmitting ? 'Processing...' : 'Confirm Decision'}
            </button>
          </div>
        </form>
      </Modal>
    </DashboardLayout>
  );
}
