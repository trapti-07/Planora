import React, { useState, useEffect } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { Eye, EyeOff } from 'lucide-react';
import api from '../api/axios';
import BrandLogo from '../components/BrandLogo';
import LoadingSpinner from '../components/LoadingSpinner';
import { useAuth, getRoleHomeRoute } from '../context/AuthContext';
import { SEMESTER_NUMBERS, toRomanSemester } from '../utils/formatters';

export default function RegisterFormPage({ role }) {
  const { user, setSession, showToast } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const redirectParam = searchParams.get('redirect');

  const [departments, setDepartments] = useState([]);
  const [devStatus, setDevStatus] = useState({ devVerificationEnabled: false, testRecords: null });
  const [loadingInit, setLoadingInit] = useState(true);
  const [showTestRef, setShowTestRef] = useState(false);

  const [form, setForm] = useState({
    fullName: '',
    enrollmentNumber: '',
    employeeId: '',
    email: '',
    department: '',
    semester: '',
    designation: '',
    mobileNumber: '',
    password: '',
    confirmPassword: '',
    devVerificationCode: '',
  });

  const [submitting, setSubmitting] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [error, setError] = useState('');

  const isStudent = role === 'Student';
  const needsDepartment = role === 'Student' || role === 'Faculty' || role === 'HOD';
  const roleTestRecords = devStatus.testRecords?.[role] || [];

  useEffect(() => {
    let active = true;
    async function loadInit() {
      try {
        if (isStudent) {
          const deptRes = await api.get('/departments');
          if (!active) return;
          setDepartments(deptRes.data.departments || []);
        } else {
          const [deptRes, devRes] = await Promise.all([
            api.get('/departments'),
            api.get('/auth/dev-status'),
          ]);
          if (!active) return;
          setDepartments(deptRes.data.departments || []);
          setDevStatus(devRes.data);
        }
      } catch {
        if (active) setError('Unable to load registration prerequisites.');
      } finally {
        if (active) setLoadingInit(false);
      }
    }
    loadInit();
    return () => {
      active = false;
    };
  }, [isStudent]);

  if (user) {
    return <Navigate to={redirectParam || getRoleHomeRoute(user.role)} replace />;
  }

  const handleChange = (e) => {
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const applyTestRecord = (rec) => {
    const matchedDept = departments.find((d) => d.code === rec.departmentCode);
    setForm((prev) => ({
      ...prev,
      email: rec.email || '',
      enrollmentNumber: rec.enrollmentNumber || '',
      employeeId: rec.employeeId || '',
      department: matchedDept ? matchedDept._id : '',
      semester: rec.semester ? String(rec.semester) : prev.semester,
      designation: rec.designation || prev.designation,
      devVerificationCode: rec.devVerificationCode || '',
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (form.password !== form.confirmPassword) {
      setError('Password and Confirm Password do not match.');
      return;
    }

    setSubmitting(true);
    try {
      let response;
      if (isStudent) {
        const studentPayload = {
          fullName: form.fullName.trim(),
          enrollmentNumber: form.enrollmentNumber.trim(),
          email: form.email.trim(),
          department: form.department,
          semester: Number(form.semester),
          mobileNumber: form.mobileNumber.trim(),
          password: form.password,
          confirmPassword: form.confirmPassword,
        };
        response = await api.post('/auth/register/student', studentPayload);
      } else {
        const staffPayload = {
          role,
          fullName: form.fullName.trim(),
          email: form.email.trim(),
          password: form.password,
          confirmPassword: form.confirmPassword,
          mobileNumber: form.mobileNumber.trim(),
          employeeId: form.employeeId.trim(),
          designation: form.designation.trim(),
          devVerificationCode: form.devVerificationCode.trim(),
          ...(needsDepartment ? { department: form.department } : {}),
        };
        response = await api.post('/auth/register', staffPayload);
      }

      const { data } = response;
      setSession(data.token, data.user);
      showToast(`${role} registration successful!`);
      navigate(redirectParam || getRoleHomeRoute(data.user.role), { replace: true });
    } catch (err) {
      setError(err.response?.data?.message || 'Registration failed. Please verify your details.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div style={{ minHeight: '100vh', background: '#f8fafc' }}>
      <header className="public-header">
        <Link to="/" style={{ textDecoration: 'none' }}>
          <BrandLogo />
        </Link>
        <div className="public-nav">
          <Link to="/register" className="btn btn-outline btn-sm">
            Change Role
          </Link>
          <Link to="/login" className="btn btn-primary btn-sm">
            Sign In
          </Link>
        </div>
      </header>

      <div className="auth-page">
        <div className="auth-card wide">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
            <h1 className="auth-title">{role} Registration</h1>
            <span className="badge badge-navy">{role} Form</span>
          </div>
          <p className="auth-subtitle">
            Complete all required {role.toLowerCase()} details below.
          </p>

          {loadingInit ? (
            <LoadingSpinner text="Loading registration form..." />
          ) : !isStudent && !devStatus.devVerificationEnabled ? (
            <div className="alert alert-warning">
              <strong>Production Mode Active:</strong> Staff self-registration via development test verification is
              disabled. Please contact your Administrator for account provisioning.
            </div>
          ) : (
            <>
              {!isStudent && (
                <div className="alert alert-info">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                    <span>
                      <strong>Development Mode Only:</strong> Official college records are not connected yet.
                      Identity and role are verified on the backend against synthetic test records.
                    </span>
                    <button
                      type="button"
                      className="btn btn-outline btn-sm"
                      onClick={() => setShowTestRef((v) => !v)}
                    >
                      {showTestRef ? 'Hide Test Records' : 'View Dev Test Records'}
                    </button>
                  </div>

                  {showTestRef && roleTestRecords.length > 0 && (
                    <div style={{ marginTop: 12, overflowX: 'auto' }}>
                      <table className="data-table" style={{ fontSize: '0.8rem' }}>
                        <thead>
                          <tr>
                            <th>Employee ID</th>
                            <th>Test Email</th>
                            {needsDepartment && <th>Dept</th>}
                            <th>Dev Code</th>
                            <th>Action</th>
                          </tr>
                        </thead>
                        <tbody>
                          {roleTestRecords.map((rec) => (
                            <tr key={rec.email}>
                              <td>{rec.employeeId}</td>
                              <td>{rec.email}</td>
                              {needsDepartment && <td>{rec.departmentCode}</td>}
                              <td><code>{rec.devVerificationCode}</code></td>
                              <td>
                                <button
                                  type="button"
                                  className="btn btn-primary btn-sm"
                                  onClick={() => applyTestRecord(rec)}
                                >
                                  Fill
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}

              {error && <div className="alert alert-error">{error}</div>}

              <form onSubmit={handleSubmit}>
                <div className="form-grid">
                  <div className="form-group">
                    <label className="form-label" htmlFor="reg-fullName">Full Name *</label>
                    <input
                      id="reg-fullName"
                      name="fullName"
                      className="form-input"
                      placeholder="Enter full name"
                      value={form.fullName}
                      onChange={handleChange}
                      required
                    />
                  </div>

                  {isStudent ? (
                    <div className="form-group">
                      <label className="form-label" htmlFor="reg-enrollment">Enrollment Number *</label>
                      <input
                        id="reg-enrollment"
                        name="enrollmentNumber"
                        className="form-input"
                        placeholder="e.g. STU-CSE-001"
                        value={form.enrollmentNumber}
                        onChange={handleChange}
                        required
                      />
                    </div>
                  ) : (
                    <div className="form-group">
                      <label className="form-label" htmlFor="reg-employeeId">Employee ID *</label>
                      <input
                        id="reg-employeeId"
                        name="employeeId"
                        className="form-input"
                        placeholder="e.g. FAC-CSE-001"
                        value={form.employeeId}
                        onChange={handleChange}
                        required
                      />
                    </div>
                  )}

                  <div className="form-group">
                    <label className="form-label" htmlFor="reg-email">College Email *</label>
                    <input
                      id="reg-email"
                      name="email"
                      type="email"
                      className="form-input"
                      placeholder="you@planora.test"
                      value={form.email}
                      onChange={handleChange}
                      required
                    />
                  </div>

                  {needsDepartment && (
                    <div className="form-group">
                      <label className="form-label" htmlFor="reg-department">Department *</label>
                      <select
                        id="reg-department"
                        name="department"
                        className="form-select"
                        value={form.department}
                        onChange={handleChange}
                        required
                      >
                        <option value="">Select Department</option>
                        {departments.map((d) => (
                          <option key={d._id} value={d._id}>
                            {d.name} ({d.code})
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  {isStudent ? (
                    <div className="form-group">
                      <label className="form-label" htmlFor="reg-semester">Semester *</label>
                      <select
                        id="reg-semester"
                        name="semester"
                        className="form-select"
                        value={form.semester}
                        onChange={handleChange}
                        required
                      >
                        <option value="">Select Semester</option>
                        {SEMESTER_NUMBERS.map((s) => (
                          <option key={s} value={s}>
                            Semester {toRomanSemester(s)}
                          </option>
                        ))}
                      </select>
                    </div>
                  ) : (
                    <div className="form-group">
                      <label className="form-label" htmlFor="reg-designation">Designation *</label>
                      <input
                        id="reg-designation"
                        name="designation"
                        className="form-input"
                        placeholder={
                          role === 'Director'
                            ? 'Institute Director'
                            : role === 'HOD'
                            ? 'Head of Department'
                            : 'Assistant Professor'
                        }
                        value={form.designation}
                        onChange={handleChange}
                        required
                      />
                    </div>
                  )}

                  <div className="form-group">
                    <label className="form-label" htmlFor="reg-mobile">
                      Mobile Number *
                    </label>
                    <input
                      id="reg-mobile"
                      name="mobileNumber"
                      type="tel"
                      className="form-input"
                      placeholder="Enter mobile number"
                      value={form.mobileNumber}
                      onChange={handleChange}
                      required
                    />
                  </div>

                  {!isStudent && (
                    <div className="form-group">
                      <label className="form-label" htmlFor="reg-devCode">
                        Dev Test Verification Code *
                      </label>
                      <input
                        id="reg-devCode"
                        name="devVerificationCode"
                        className="form-input"
                        placeholder="From Dev Test Records"
                        value={form.devVerificationCode}
                        onChange={handleChange}
                        required
                      />
                    </div>
                  )}

                  <div className="form-group">
                    <label className="form-label" htmlFor="reg-password">Password *</label>
                    <div className="password-input-wrap">
                      <input
                        id="reg-password"
                        name="password"
                        type={showPassword ? 'text' : 'password'}
                        className="form-input"
                        placeholder="Minimum 6 characters"
                        value={form.password}
                        onChange={handleChange}
                        required
                        minLength={6}
                      />
                      <button
                        type="button"
                        className="password-toggle-btn"
                        onClick={() => setShowPassword((v) => !v)}
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                      >
                        {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                      </button>
                    </div>
                  </div>

                  <div className="form-group">
                    <label className="form-label" htmlFor="reg-confirmPassword">Confirm Password *</label>
                    <div className="password-input-wrap">
                      <input
                        id="reg-confirmPassword"
                        name="confirmPassword"
                        type={showConfirmPassword ? 'text' : 'password'}
                        className="form-input"
                        placeholder="Re-enter password"
                        value={form.confirmPassword}
                        onChange={handleChange}
                        required
                        minLength={6}
                      />
                      <button
                        type="button"
                        className="password-toggle-btn"
                        onClick={() => setShowConfirmPassword((v) => !v)}
                        aria-label={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'}
                      >
                        {showConfirmPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                      </button>
                    </div>
                  </div>
                </div>

                <div style={{ marginTop: 20, display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
                  <Link to="/register" className="btn btn-outline">
                    Back
                  </Link>
                  <button type="submit" className="btn btn-primary" disabled={submitting}>
                    {submitting ? 'Creating Account...' : `Register as ${role}`}
                  </button>
                </div>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
