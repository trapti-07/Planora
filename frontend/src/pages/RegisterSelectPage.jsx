import React from 'react';
import { Link, Navigate, useSearchParams } from 'react-router-dom';
import { GraduationCap, BookOpen, Building2, Award } from 'lucide-react';
import BrandLogo from '../components/BrandLogo';
import { useAuth, getRoleHomeRoute } from '../context/AuthContext';

const ROLE_OPTIONS = [
  {
    key: 'student',
    title: 'Student Registration',
    description: 'Browse published events, register for events, and submit event proposals.',
    fields: 'Requires Enrollment Number, Department & Semester',
    icon: GraduationCap,
  },
  {
    key: 'faculty',
    title: 'Faculty Registration',
    description: 'Monitor department events and view student registration records.',
    fields: 'Requires Employee ID, Department & Designation',
    icon: BookOpen,
  },
  {
    key: 'hod',
    title: 'HOD Registration',
    description: 'Review department event proposals, check conflicts, and view department reports.',
    fields: 'Requires Employee ID, Department & Designation',
    icon: Building2,
  },
  {
    key: 'director',
    title: 'Director Registration',
    description: 'Oversee institute-wide events, approvals, department summaries, and analytics.',
    fields: 'Requires Employee ID & Designation',
    icon: Award,
  },
];

export default function RegisterSelectPage() {
  const { user } = useAuth();
  const [searchParams] = useSearchParams();
  const redirectParam = searchParams.get('redirect');
  const querySuffix = redirectParam ? `?redirect=${encodeURIComponent(redirectParam)}` : '';

  if (user) {
    return <Navigate to={redirectParam || getRoleHomeRoute(user.role)} replace />;
  }

  return (
    <div style={{ minHeight: '100vh', background: '#f8fafc' }}>
      <header className="public-header">
        <Link to="/" style={{ textDecoration: 'none' }}>
          <BrandLogo />
        </Link>
        <div className="public-nav">
          <Link to="/login" className="btn btn-outline btn-sm">
            Sign In
          </Link>
        </div>
      </header>

      <div className="auth-page">
        <div className="auth-card wide">
          <h1 className="auth-title">Create a Planora Account</h1>
          <p className="auth-subtitle">
            Select your institutional role to open its dedicated registration form. Administrator accounts
            are provisioned securely via system setup only.
          </p>

          <div className="grid-2" style={{ marginTop: 12 }}>
            {ROLE_OPTIONS.map((opt) => {
              const Icon = opt.icon;
              return (
                <Link
                  key={opt.key}
                  to={`/register/${opt.key}${querySuffix}`}
                  style={{
                    border: '1px solid #cbd5e1',
                    borderRadius: 10,
                    padding: 18,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 8,
                    background: '#ffffff',
                    color: '#0f172a',
                    textDecoration: 'none',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <div
                      style={{
                        width: 38,
                        height: 38,
                        borderRadius: 8,
                        background: '#f5f3ff',
                        color: '#6d28d9',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      <Icon size={20} />
                    </div>
                    <strong style={{ color: '#0f1e3d', fontSize: '1rem' }}>{opt.title}</strong>
                  </div>
                  <p style={{ margin: 0, fontSize: '0.86rem', color: '#475569' }}>{opt.description}</p>
                  <span style={{ fontSize: '0.78rem', color: '#6d28d9', fontWeight: 500 }}>
                    {opt.fields}
                  </span>
                </Link>
              );
            })}
          </div>

          <p style={{ marginTop: 22, marginBottom: 0, textAlign: 'center', fontSize: '0.9rem', color: '#475569' }}>
            Already registered? <Link to={`/login${querySuffix}`}>Sign in here</Link>
          </p>
        </div>
      </div>
    </div>
  );
}
