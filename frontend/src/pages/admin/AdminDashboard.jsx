import React, { useState, useEffect, useCallback } from 'react';
import {
  LayoutDashboard,
  Users,
  Building2,
  FileText,
  Bell,
  User as UserIcon,
  Plus,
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
import { useAuth } from '../../context/AuthContext';
import { SEMESTER_NUMBERS, toRomanSemester } from '../../utils/formatters';

const NAV_ITEMS = [
  { id: 'overview', label: 'System Overview', icon: LayoutDashboard },
  { id: 'users', label: 'Manage Users', icon: Users },
  { id: 'departments', label: 'Manage Departments', icon: Building2 },
  { id: 'logs', label: 'Audit Logs', icon: FileText },
  { id: 'notifications', label: 'Notifications', icon: Bell },
  { id: 'profile', label: 'Profile', icon: UserIcon },
];

export default function AdminDashboard() {
  const { user, showToast } = useAuth();
  const [activeTab, setActiveTab] = useState('overview');
  const [overview, setOverview] = useState(null);
  const [loading, setLoading] = useState(true);
  const [unreadCount, setUnreadCount] = useState(0);

  // Users
  const [users, setUsers] = useState([]);
  const [userPagination, setUserPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [userFilters, setUserFilters] = useState({ search: '', role: 'All', status: 'All', page: 1 });
  const [createUserModal, setCreateUserModal] = useState(false);
  const [newUserForm, setNewUserForm] = useState({
    fullName: '',
    email: '',
    password: '',
    role: 'Faculty',
    department: '',
    employeeId: '',
    designation: 'Assistant Professor',
    enrollmentNumber: '',
    semester: '1',
    mobileNumber: '',
  });
  const [editUserModal, setEditUserModal] = useState({
    open: false,
    target: null,
    role: '',
    department: '',
    isActive: true,
    newPassword: '',
  });

  // Departments
  const [departments, setDepartments] = useState([]);
  const [deptModal, setDeptModal] = useState({ open: false, editing: null, name: '', code: '', description: '' });

  // Audit logs
  const [logs, setLogs] = useState([]);
  const [logPagination, setLogPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [logSearch, setLogSearch] = useState('');
  const [logPage, setLogPage] = useState(1);

  const loadOverview = useCallback(async () => {
    try {
      const [ovRes, deptRes, notifRes] = await Promise.all([
        api.get('/admin/overview'),
        api.get('/departments/all'),
        api.get('/notifications'),
      ]);
      setOverview(ovRes.data);
      setDepartments(deptRes.data.departments || []);
      setUnreadCount(notifRes.data.unreadCount || 0);
    } catch {
      showToast('Failed to load admin overview', 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  const loadUsers = useCallback(async () => {
    try {
      const { data } = await api.get('/admin/users', {
        params: {
          search: userFilters.search,
          role: userFilters.role,
          status: userFilters.status === 'All' ? undefined : userFilters.status,
          page: userFilters.page,
          limit: 12,
        },
      });
      setUsers(data.users || []);
      setUserPagination(data.pagination || { page: 1, totalPages: 1, total: 0 });
    } catch {
      showToast('Failed to load users', 'error');
    }
  }, [userFilters, showToast]);

  const loadAuditLogs = useCallback(async () => {
    try {
      const { data } = await api.get('/admin/audit-logs', {
        params: { search: logSearch, page: logPage, limit: 15 },
      });
      setLogs(data.logs || []);
      setLogPagination(data.pagination || { page: 1, totalPages: 1, total: 0 });
    } catch {
      showToast('Failed to load audit logs', 'error');
    }
  }, [logSearch, logPage, showToast]);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  useEffect(() => {
    if (activeTab === 'users') loadUsers();
    if (activeTab === 'logs') loadAuditLogs();
  }, [activeTab, loadUsers, loadAuditLogs]);

  const handleCreateUser = async (e) => {
    e.preventDefault();
    try {
      await api.post('/admin/users', newUserForm);
      showToast(`${newUserForm.role} account created successfully.`);
      setCreateUserModal(false);
      setNewUserForm({
        fullName: '',
        email: '',
        password: '',
        role: 'Faculty',
        department: '',
        employeeId: '',
        designation: '',
        enrollmentNumber: '',
        semester: '1',
        mobileNumber: '',
      });
      loadUsers();
      loadOverview();
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed to create user', 'error');
    }
  };

  const handleUpdateUser = async (e) => {
    e.preventDefault();
    try {
      await api.patch(`/admin/users/${editUserModal.target._id}`, {
        role: editUserModal.role,
        department: editUserModal.department || null,
        isActive: editUserModal.isActive,
        ...(editUserModal.newPassword ? { newPassword: editUserModal.newPassword } : {}),
      });
      showToast('User account updated.');
      setEditUserModal({ open: false, target: null, role: '', department: '', isActive: true, newPassword: '' });
      loadUsers();
      loadOverview();
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed to update user', 'error');
    }
  };

  const toggleUserStatus = async (targetUser) => {
    try {
      await api.patch(`/admin/users/${targetUser._id}`, { isActive: !targetUser.isActive });
      showToast(`Account ${targetUser.isActive ? 'deactivated' : 'activated'}.`);
      loadUsers();
      loadOverview();
    } catch (err) {
      showToast(err.response?.data?.message || 'Status update failed', 'error');
    }
  };

  const handleSaveDepartment = async (e) => {
    e.preventDefault();
    try {
      if (deptModal.editing) {
        await api.put(`/departments/${deptModal.editing._id}`, {
          name: deptModal.name,
          code: deptModal.code,
          description: deptModal.description,
        });
        showToast('Department updated.');
      } else {
        await api.post('/departments', {
          name: deptModal.name,
          code: deptModal.code,
          description: deptModal.description,
        });
        showToast('Department created.');
      }
      setDeptModal({ open: false, editing: null, name: '', code: '', description: '' });
      loadOverview();
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed to save department', 'error');
    }
  };

  const toggleDeptStatus = async (dept) => {
    try {
      await api.put(`/departments/${dept._id}`, { isActive: !dept.isActive });
      showToast(`Department ${dept.isActive ? 'deactivated' : 'activated'}.`);
      loadOverview();
    } catch (err) {
      showToast(err.response?.data?.message || 'Update failed', 'error');
    }
  };

  return (
    <DashboardLayout
      title="Admin Dashboard"
      navItems={NAV_ITEMS}
      activeTab={activeTab}
      onTabChange={setActiveTab}
      unreadCount={unreadCount}
    >
      {loading ? (
        <LoadingSpinner text="Loading admin panel..." />
      ) : (
        <>
          {activeTab === 'overview' && (
            <>
              <div className="welcome-banner">
                <div>
                  <h2>Planora System Administration</h2>
                  <p>Signed in as {user?.fullName} ({user?.email})</p>
                </div>
                <button type="button" className="btn btn-primary btn-sm" onClick={() => setActiveTab('users')}>
                  Manage Accounts
                </button>
              </div>

              <div className="stats-grid">
                <StatCard label="Total Users" value={overview?.stats?.totalUsers ?? 0} icon={Users} />
                <StatCard label="Active Users" value={overview?.stats?.activeUsers ?? 0} icon={Users} />
                <StatCard label="Departments" value={overview?.stats?.totalDepartments ?? 0} icon={Building2} />
                <StatCard label="Published Events" value={overview?.stats?.totalEvents ?? 0} icon={FileText} />
              </div>

              <div className="grid-2">
                <div className="card">
                  <div className="card-header">
                    <h2 className="card-title">Users by Role</h2>
                  </div>
                  {!overview?.usersByRole?.length ? (
                    <EmptyState title="No users found" />
                  ) : (
                    <table className="data-table">
                      <thead>
                        <tr>
                          <th>Role</th>
                          <th>Count</th>
                        </tr>
                      </thead>
                      <tbody>
                        {overview.usersByRole.map((r) => (
                          <tr key={r._id}>
                            <td><strong>{r._id}</strong></td>
                            <td>{r.count}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </div>

                <div className="card">
                  <div className="card-header">
                    <h2 className="card-title">Recent System Activity</h2>
                    <button type="button" className="btn btn-outline btn-sm" onClick={() => setActiveTab('logs')}>
                      All Logs
                    </button>
                  </div>
                  {!overview?.recentLogs?.length ? (
                    <EmptyState title="No system activity yet" />
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                      {overview.recentLogs.slice(0, 6).map((log) => (
                        <div key={log._id} style={{ padding: 10, borderRadius: 6, border: '1px solid #e2e8f0', fontSize: '0.84rem' }}>
                          <div><strong>{log.action}</strong> • {log.actorEmail}</div>
                          <div style={{ color: '#475569' }}>{log.details}</div>
                          <div style={{ color: '#64748b', fontSize: '0.75rem' }}>
                            {new Date(log.createdAt).toLocaleString()}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </>
          )}

          {activeTab === 'users' && (
            <div className="card">
              <div className="card-header">
                <h2 className="card-title">User &amp; Role Management</h2>
                <button type="button" className="btn btn-primary btn-sm" onClick={() => setCreateUserModal(true)}>
                  <Plus size={15} />
                  Create Staff / User Account
                </button>
              </div>

              <div className="filter-bar">
                <input
                  className="form-input search-input"
                  placeholder="Search name, email, employee ID, or enrollment..."
                  value={userFilters.search}
                  onChange={(e) => setUserFilters({ ...userFilters, search: e.target.value, page: 1 })}
                />
                <select
                  className="form-select"
                  value={userFilters.role}
                  onChange={(e) => setUserFilters({ ...userFilters, role: e.target.value, page: 1 })}
                >
                  <option value="All">All Roles</option>
                  {['Student', 'Faculty', 'HOD', 'Director', 'Admin'].map((r) => (
                    <option key={r} value={r}>{r}</option>
                  ))}
                </select>
                <select
                  className="form-select"
                  value={userFilters.status}
                  onChange={(e) => setUserFilters({ ...userFilters, status: e.target.value, page: 1 })}
                >
                  <option value="All">All Status</option>
                  <option value="active">Active</option>
                  <option value="inactive">Deactivated</option>
                </select>
              </div>

              {users.length === 0 ? (
                <EmptyState title="No users match the filter" />
              ) : (
                <>
                  <div className="table-wrapper">
                    <table className="data-table">
                      <thead>
                        <tr>
                          <th>Name</th>
                          <th>Email</th>
                          <th>Role</th>
                          <th>Department</th>
                          <th>ID / Enrollment</th>
                          <th>Status</th>
                          <th>Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {users.map((u) => (
                          <tr key={u._id}>
                            <td><strong>{u.fullName}</strong></td>
                            <td>{u.email}</td>
                            <td><span className="badge badge-navy">{u.role}</span></td>
                            <td>{u.department ? `${u.department.code}` : 'Institute'}</td>
                            <td>{u.enrollmentNumber || u.employeeId || '-'}</td>
                            <td>
                              <span className={`badge ${u.isActive ? 'badge-active' : 'badge-inactive'}`}>
                                {u.isActive ? 'Active' : 'Inactive'}
                              </span>
                            </td>
                            <td>
                              {u.role !== 'Admin' && (
                                <div style={{ display: 'flex', gap: 6 }}>
                                  <button
                                    type="button"
                                    className="btn btn-outline btn-sm"
                                    onClick={() =>
                                      setEditUserModal({
                                        open: true,
                                        target: u,
                                        role: u.role,
                                        department: u.department?._id || '',
                                        isActive: u.isActive,
                                        newPassword: '',
                                      })
                                    }
                                  >
                                    Edit Role/Dept
                                  </button>
                                  <button
                                    type="button"
                                    className={`btn btn-sm ${u.isActive ? 'btn-danger' : 'btn-success'}`}
                                    onClick={() => toggleUserStatus(u)}
                                  >
                                    {u.isActive ? 'Deactivate' : 'Activate'}
                                  </button>
                                </div>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <Pagination
                    page={userPagination.page}
                    totalPages={userPagination.totalPages}
                    total={userPagination.total}
                    onPageChange={(p) => setUserFilters({ ...userFilters, page: p })}
                  />
                </>
              )}
            </div>
          )}

          {activeTab === 'departments' && (
            <div className="card">
              <div className="card-header">
                <h2 className="card-title">Manage Departments</h2>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() => setDeptModal({ open: true, editing: null, name: '', code: '', description: '' })}
                >
                  <Plus size={15} />
                  Add Department
                </button>
              </div>

              {departments.length === 0 ? (
                <EmptyState title="No departments configured" />
              ) : (
                <div className="table-wrapper">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Code</th>
                        <th>Department Name</th>
                        <th>Description</th>
                        <th>Status</th>
                        <th>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {departments.map((d) => (
                        <tr key={d._id}>
                          <td><strong>{d.code}</strong></td>
                          <td>{d.name}</td>
                          <td>{d.description || '-'}</td>
                          <td>
                            <span className={`badge ${d.isActive ? 'badge-active' : 'badge-inactive'}`}>
                              {d.isActive ? 'Active' : 'Inactive'}
                            </span>
                          </td>
                          <td>
                            <div style={{ display: 'flex', gap: 6 }}>
                              <button
                                type="button"
                                className="btn btn-outline btn-sm"
                                onClick={() =>
                                  setDeptModal({
                                    open: true,
                                    editing: d,
                                    name: d.name,
                                    code: d.code,
                                    description: d.description || '',
                                  })
                                }
                              >
                                Edit
                              </button>
                              <button
                                type="button"
                                className={`btn btn-sm ${d.isActive ? 'btn-danger' : 'btn-success'}`}
                                onClick={() => toggleDeptStatus(d)}
                              >
                                {d.isActive ? 'Deactivate' : 'Activate'}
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

          {activeTab === 'logs' && (
            <div className="card">
              <div className="card-header">
                <h2 className="card-title">System Audit Logs</h2>
              </div>

              <div className="filter-bar">
                <input
                  className="form-input search-input"
                  placeholder="Search logs by action, actor email, or details..."
                  value={logSearch}
                  onChange={(e) => {
                    setLogSearch(e.target.value);
                    setLogPage(1);
                  }}
                />
              </div>

              {logs.length === 0 ? (
                <EmptyState title="No audit logs found" />
              ) : (
                <>
                  <div className="table-wrapper">
                    <table className="data-table">
                      <thead>
                        <tr>
                          <th>Timestamp</th>
                          <th>Action</th>
                          <th>Actor</th>
                          <th>Role</th>
                          <th>Details</th>
                        </tr>
                      </thead>
                      <tbody>
                        {logs.map((l) => (
                          <tr key={l._id}>
                            <td>{new Date(l.createdAt).toLocaleString()}</td>
                            <td><span className="badge badge-navy">{l.action}</span></td>
                            <td>{l.actorEmail}</td>
                            <td>{l.actorRole}</td>
                            <td>{l.details}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <Pagination
                    page={logPagination.page}
                    totalPages={logPagination.totalPages}
                    total={logPagination.total}
                    onPageChange={setLogPage}
                  />
                </>
              )}
            </div>
          )}

          {activeTab === 'notifications' && <NotificationsPanel onUnreadChange={setUnreadCount} />}
          {activeTab === 'profile' && <ProfilePanel />}
        </>
      )}

      {/* Create User Modal */}
      <Modal
        isOpen={createUserModal}
        onClose={() => setCreateUserModal(false)}
        title="Create Account (Admin Provisioning)"
      >
        <form onSubmit={handleCreateUser} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div className="form-grid">
            <div className="form-group">
              <label className="form-label">Role *</label>
              <select
                className="form-select"
                value={newUserForm.role}
                onChange={(e) => setNewUserForm({ ...newUserForm, role: e.target.value })}
              >
                <option value="Faculty">Faculty</option>
                <option value="HOD">HOD</option>
                <option value="Director">Director</option>
                <option value="Student">Student</option>
              </select>
            </div>

            <div className="form-group">
              <label className="form-label">Full Name *</label>
              <input
                className="form-input"
                value={newUserForm.fullName}
                onChange={(e) => setNewUserForm({ ...newUserForm, fullName: e.target.value })}
                required
              />
            </div>

            <div className="form-group">
              <label className="form-label">College Email *</label>
              <input
                type="email"
                className="form-input"
                value={newUserForm.email}
                onChange={(e) => setNewUserForm({ ...newUserForm, email: e.target.value })}
                required
              />
            </div>

            <div className="form-group">
              <label className="form-label">Temporary Password *</label>
              <input
                type="password"
                className="form-input"
                minLength={6}
                value={newUserForm.password}
                onChange={(e) => setNewUserForm({ ...newUserForm, password: e.target.value })}
                required
              />
            </div>

            {['Student', 'Faculty', 'HOD'].includes(newUserForm.role) && (
              <div className="form-group">
                <label className="form-label">Department *</label>
                <select
                  className="form-select"
                  value={newUserForm.department}
                  onChange={(e) => setNewUserForm({ ...newUserForm, department: e.target.value })}
                  required
                >
                  <option value="">Select Department</option>
                  {departments.filter((d) => d.isActive).map((d) => (
                    <option key={d._id} value={d._id}>{d.name} ({d.code})</option>
                  ))}
                </select>
              </div>
            )}

            {newUserForm.role === 'Student' ? (
              <>
                <div className="form-group">
                  <label className="form-label">Enrollment Number *</label>
                  <input
                    className="form-input"
                    value={newUserForm.enrollmentNumber}
                    onChange={(e) => setNewUserForm({ ...newUserForm, enrollmentNumber: e.target.value })}
                    required
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Semester *</label>
                  <select
                    className="form-select"
                    value={newUserForm.semester}
                    onChange={(e) => setNewUserForm({ ...newUserForm, semester: e.target.value })}
                  >
                    {SEMESTER_NUMBERS.map((s) => (
                      <option key={s} value={s}>Semester {toRomanSemester(s)}</option>
                    ))}
                  </select>
                </div>
              </>
            ) : (
              <>
                <div className="form-group">
                  <label className="form-label">Employee ID *</label>
                  <input
                    className="form-input"
                    value={newUserForm.employeeId}
                    onChange={(e) => setNewUserForm({ ...newUserForm, employeeId: e.target.value })}
                    required
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Designation *</label>
                  <input
                    className="form-input"
                    value={newUserForm.designation}
                    onChange={(e) => setNewUserForm({ ...newUserForm, designation: e.target.value })}
                    required
                  />
                </div>
              </>
            )}
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
            <button type="button" className="btn btn-outline" onClick={() => setCreateUserModal(false)}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary">Create Account</button>
          </div>
        </form>
      </Modal>

      {/* Edit User Modal */}
      <Modal
        isOpen={editUserModal.open}
        onClose={() =>
          setEditUserModal({ open: false, target: null, role: '', department: '', isActive: true, newPassword: '' })
        }
        title={`Edit User: ${editUserModal.target?.fullName || ''}`}
      >
        <form onSubmit={handleUpdateUser} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div className="form-group">
            <label className="form-label">Assigned Role</label>
            <select
              className="form-select"
              value={editUserModal.role}
              onChange={(e) => setEditUserModal({ ...editUserModal, role: e.target.value })}
            >
              <option value="Student">Student</option>
              <option value="Faculty">Faculty</option>
              <option value="HOD">HOD</option>
              <option value="Director">Director</option>
            </select>
          </div>

          {['Student', 'Faculty', 'HOD'].includes(editUserModal.role) && (
            <div className="form-group">
              <label className="form-label">Assigned Department</label>
              <select
                className="form-select"
                value={editUserModal.department}
                onChange={(e) => setEditUserModal({ ...editUserModal, department: e.target.value })}
                required
              >
                <option value="">Select Department</option>
                {departments.map((d) => (
                  <option key={d._id} value={d._id}>{d.name} ({d.code})</option>
                ))}
              </select>
            </div>
          )}

          <div className="form-group">
            <label className="form-label">Reset Password (Optional)</label>
            <input
              type="password"
              className="form-input"
              placeholder="Leave blank to keep existing password (min 6 chars)"
              minLength={6}
              value={editUserModal.newPassword}
              onChange={(e) => setEditUserModal({ ...editUserModal, newPassword: e.target.value })}
            />
          </div>

          <div className="form-group">
            <label style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <input
                type="checkbox"
                checked={editUserModal.isActive}
                onChange={(e) => setEditUserModal({ ...editUserModal, isActive: e.target.checked })}
              />
              <span className="form-label" style={{ margin: 0 }}>Account Active</span>
            </label>
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
            <button
              type="button"
              className="btn btn-outline"
              onClick={() =>
                setEditUserModal({ open: false, target: null, role: '', department: '', isActive: true, newPassword: '' })
              }
            >
              Cancel
            </button>
            <button type="submit" className="btn btn-primary">Save Changes</button>
          </div>
        </form>
      </Modal>

      {/* Department Modal */}
      <Modal
        isOpen={deptModal.open}
        onClose={() => setDeptModal({ open: false, editing: null, name: '', code: '', description: '' })}
        title={deptModal.editing ? 'Edit Department' : 'Create Department'}
      >
        <form onSubmit={handleSaveDepartment} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div className="form-group">
            <label className="form-label">Department Name *</label>
            <input
              className="form-input"
              value={deptModal.name}
              onChange={(e) => setDeptModal({ ...deptModal, name: e.target.value })}
              required
            />
          </div>
          <div className="form-group">
            <label className="form-label">Department Code *</label>
            <input
              className="form-input"
              value={deptModal.code}
              onChange={(e) => setDeptModal({ ...deptModal, code: e.target.value.toUpperCase() })}
              required
            />
          </div>
          <div className="form-group">
            <label className="form-label">Description</label>
            <textarea
              className="form-textarea"
              rows={2}
              value={deptModal.description}
              onChange={(e) => setDeptModal({ ...deptModal, description: e.target.value })}
            />
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
            <button
              type="button"
              className="btn btn-outline"
              onClick={() => setDeptModal({ open: false, editing: null, name: '', code: '', description: '' })}
            >
              Cancel
            </button>
            <button type="submit" className="btn btn-primary">Save Department</button>
          </div>
        </form>
      </Modal>
    </DashboardLayout>
  );
}
