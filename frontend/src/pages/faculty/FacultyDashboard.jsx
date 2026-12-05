import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  LayoutDashboard,
  CalendarDays,
  Users,
  Bell,
  User as UserIcon,
  Eye,
} from 'lucide-react';
import api from '../../api/axios';
import DashboardLayout from '../../components/DashboardLayout';
import StatCard from '../../components/StatCard';
import LoadingSpinner from '../../components/LoadingSpinner';
import EmptyState from '../../components/EmptyState';
import Pagination from '../../components/Pagination';
import ProfilePanel from '../../components/ProfilePanel';
import NotificationsPanel from '../../components/NotificationsPanel';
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
  { id: 'events', label: 'Department Events', icon: CalendarDays },
  { id: 'registrations', label: 'Student Registrations', icon: Users },
  { id: 'notifications', label: 'Notifications', icon: Bell },
  { id: 'profile', label: 'Profile', icon: UserIcon },
];

export default function FacultyDashboard() {
  const { user, showToast } = useAuth();
  const [activeTab, setActiveTab] = useState('overview');
  const [dashboard, setDashboard] = useState(null);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);

  const [deptEvents, setDeptEvents] = useState([]);
  const [registrations, setRegistrations] = useState([]);
  const [regPagination, setRegPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [regFilters, setRegFilters] = useState({ search: '', category: 'All', semester: 'All', page: 1 });
  const [regLoading, setRegLoading] = useState(false);

  const loadOverview = useCallback(async () => {
    try {
      const { data } = await api.get('/dashboard/faculty');
      setDashboard(data);
      setUnreadCount(data.stats?.unreadNotifications || 0);
    } catch {
      showToast('Failed to load faculty dashboard', 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  const loadDepartmentEvents = useCallback(async () => {
    try {
      const { data } = await api.get('/events', { params: { scope: 'department' } });
      setDeptEvents(data.events || []);
    } catch {
      showToast('Failed to load department events', 'error');
    }
  }, [showToast]);

  const loadDepartmentRegistrations = useCallback(async () => {
    setRegLoading(true);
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
      showToast('Failed to load department registrations', 'error');
    } finally {
      setRegLoading(false);
    }
  }, [regFilters, showToast]);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  useEffect(() => {
    if (activeTab === 'events') loadDepartmentEvents();
    if (activeTab === 'registrations') loadDepartmentRegistrations();
  }, [activeTab, loadDepartmentEvents, loadDepartmentRegistrations]);

  return (
    <DashboardLayout
      title="Faculty Dashboard"
      navItems={NAV_ITEMS}
      activeTab={activeTab}
      onTabChange={setActiveTab}
      unreadCount={unreadCount}
    >
      {loading ? (
        <LoadingSpinner text="Loading faculty dashboard..." />
      ) : (
        <>
          {activeTab === 'overview' && (
            <>
              <div className="welcome-banner">
                <div>
                  <h2>{user?.department?.name} ({user?.department?.code})</h2>
                  <p>Faculty Overview • {user?.fullName} ({user?.designation})</p>
                </div>
                <button type="button" className="btn btn-primary btn-sm" onClick={() => setActiveTab('registrations')}>
                  View Student Registrations
                </button>
              </div>

              <div className="stats-grid">
                <StatCard label="Department Events" value={dashboard?.stats?.departmentEvents ?? 0} icon={CalendarDays} />
                <StatCard label="Upcoming Dept Events" value={dashboard?.stats?.upcomingEvents ?? 0} icon={CalendarDays} />
                <StatCard
                  label="Dept Student Registrations"
                  value={dashboard?.stats?.departmentRegistrations ?? 0}
                  icon={Users}
                  hint={`Students from ${user?.department?.code}`}
                />
              </div>

              <div className="card" style={{ marginBottom: 20 }}>
                <div className="card-header">
                  <h2 className="card-title">{user?.department?.code} Event Schedule</h2>
                  <button type="button" className="btn btn-outline btn-sm" onClick={() => setActiveTab('events')}>
                    All Dept Events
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
                          <th>Details</th>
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

              <div className="card">
                <div className="card-header">
                  <h2 className="card-title">Recent Registrations ({user?.department?.code} Students)</h2>
                  <button type="button" className="btn btn-outline btn-sm" onClick={() => setActiveTab('registrations')}>
                    View All
                  </button>
                </div>

                {!dashboard?.recentRegistrations?.length ? (
                  <EmptyState
                    title="No registrations found"
                    description={`When ${user?.department?.code} students register for any event, records appear here automatically.`}
                  />
                ) : (
                  <div className="table-wrapper">
                    <table className="data-table">
                      <thead>
                        <tr>
                          <th>Student Name</th>
                          <th>Enrollment No</th>
                          <th>Sem</th>
                          <th>Event Name</th>
                          <th>Category</th>
                          <th>Registered Date</th>
                        </tr>
                      </thead>
                      <tbody>
                        {dashboard.recentRegistrations.map((r) => (
                          <tr key={r._id}>
                            <td><strong>{r.studentName}</strong></td>
                            <td>{r.enrollmentNumber}</td>
                            <td>Sem {toRomanSemester(r.semester)}</td>
                            <td>{r.eventName}</td>
                            <td><span className="badge badge-navy">{r.participationCategory}</span></td>
                            <td>{new Date(r.registrationDate).toLocaleDateString()}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </>
          )}

          {activeTab === 'events' && (
            <div className="card">
              <div className="card-header">
                <h2 className="card-title">{user?.department?.code} Department Events</h2>
              </div>

              {deptEvents.length === 0 ? (
                <EmptyState
                  title="No department events available yet"
                  description="Approved events hosted by your department will appear here."
                />
              ) : (
                <div className="table-wrapper">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Event Title</th>
                        <th>Category</th>
                        <th>Date &amp; Time</th>
                        <th>Venue</th>
                        <th>Registrations</th>
                        <th>Details</th>
                      </tr>
                    </thead>
                    <tbody>
                      {deptEvents.map((ev) => (
                        <tr key={ev._id}>
                          <td><strong>{ev.title}</strong></td>
                          <td><span className="badge badge-navy">{ev.category}</span></td>
                          <td>{new Date(ev.eventDate).toLocaleDateString()} • {ev.startTime}–{ev.endTime}</td>
                          <td>{ev.venue}</td>
                          <td>{ev.registrationCount}</td>
                          <td>
                            <Link to={`/events/${ev._id}`} className="btn btn-outline btn-sm">
                              <Eye size={14} />
                              View Details
                            </Link>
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
                <h2 className="card-title">
                  Department Student Registration Records ({user?.department?.code})
                </h2>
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

              {regLoading ? (
                <LoadingSpinner text="Loading registration records..." />
              ) : registrations.length === 0 ? (
                <EmptyState
                  title="No registrations found"
                  description={`No registration records match your filters for ${user?.department?.code}.`}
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

          {activeTab === 'notifications' && <NotificationsPanel onUnreadChange={setUnreadCount} />}
          {activeTab === 'profile' && <ProfilePanel />}
        </>
      )}
    </DashboardLayout>
  );
}
