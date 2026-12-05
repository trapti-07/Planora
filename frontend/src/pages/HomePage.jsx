import React from 'react';
import { Link, Navigate } from 'react-router-dom';
import { CalendarCheck, TicketCheck, ShieldCheck, Layers } from 'lucide-react';
import BrandLogo from '../components/BrandLogo';
import { useAuth, getRoleHomeRoute } from '../context/AuthContext';

export default function HomePage() {
  const { user, loading } = useAuth();

  if (!loading && user) {
    return <Navigate to={getRoleHomeRoute(user.role)} replace />;
  }

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', background: '#f8fafc' }}>
      <header className="public-header">
        <BrandLogo />
        <nav className="public-nav">
          <Link to="/login" className="btn btn-outline btn-sm">
            Sign In
          </Link>
          <Link to="/register" className="btn btn-primary btn-sm">
            Register
          </Link>
        </nav>
      </header>

      <main style={{ flex: 1, maxWidth: 1120, width: '100%', margin: '0 auto', padding: '48px 20px' }}>
        <section
          style={{
            background: 'linear-gradient(135deg, #0f1e3d 0%, #172b52 62%, #5b21b6 100%)',
            color: '#ffffff',
            borderRadius: 16,
            padding: '44px 36px',
            marginBottom: 36,
          }}
        >
          <span
            style={{
              display: 'inline-block',
              padding: '4px 12px',
              borderRadius: 999,
              background: 'rgba(255,255,255,0.14)',
              fontSize: '0.8rem',
              fontWeight: 600,
              marginBottom: 14,
            }}
          >
            College Event Management Portal
          </span>
          <h1 style={{ margin: '0 0 12px', fontSize: '2.1rem', lineHeight: 1.2, maxWidth: 680 }}>
            Plan, Approve, and Manage Campus Events with Planora
          </h1>
          <p style={{ margin: '0 0 24px', color: '#e2e8f0', maxWidth: 620, fontSize: '1rem' }}>
            A unified platform for Students, Faculty, HODs, Directors, and Administrators — featuring
            structured event approvals, conflict detection, and department-linked registrations.
          </p>
          <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
            <Link to="/login" className="btn btn-primary">
              Sign In to Dashboard
            </Link>
            <Link to="/register" className="btn btn-outline">
              Create Role Account
            </Link>
          </div>
        </section>

        <section
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
            gap: 18,
          }}
        >
          <div className="card">
            <CalendarCheck size={24} color="#6d28d9" />
            <h3 style={{ margin: '12px 0 6px', color: '#0f1e3d', fontSize: '1.05rem' }}>
              Multi-Stage Event Approvals
            </h3>
            <p style={{ margin: 0, color: '#475569', fontSize: '0.9rem' }}>
              Students submit proposals routed to Department HODs and forwarded to the Director for
              institute-level clearance with automatic venue and time conflict checks.
            </p>
          </div>

          <div className="card">
            <TicketCheck size={24} color="#6d28d9" />
            <h3 style={{ margin: '12px 0 6px', color: '#0f1e3d', fontSize: '1.05rem' }}>
              Direct Event Registration
            </h3>
            <p style={{ margin: 0, color: '#475569', fontSize: '0.9rem' }}>
              Students browse published events, verify their auto-filled profile details, choose
              their participation role, and receive instant confirmation.
            </p>
          </div>

          <div className="card">
            <Layers size={24} color="#6d28d9" />
            <h3 style={{ margin: '12px 0 6px', color: '#0f1e3d', fontSize: '1.05rem' }}>
              Automatic Department Records
            </h3>
            <p style={{ margin: 0, color: '#475569', fontSize: '0.9rem' }}>
              Student registrations are automatically indexed under their own assigned department for
              immediate visibility in Faculty and HOD dashboards.
            </p>
          </div>

          <div className="card">
            <ShieldCheck size={24} color="#6d28d9" />
            <h3 style={{ margin: '12px 0 6px', color: '#0f1e3d', fontSize: '1.05rem' }}>
              Strict Role-Based Security
            </h3>
            <p style={{ margin: 0, color: '#475569', fontSize: '0.9rem' }}>
              Protected JWT sessions, department-scoped staff permissions, institute-wide Director
              oversight, and complete Admin audit logging.
            </p>
          </div>
        </section>
      </main>
    </div>
  );
}
