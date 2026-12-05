import React, { useState } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { Eye, EyeOff } from 'lucide-react';
import api from '../api/axios';
import BrandLogo from '../components/BrandLogo';
import { useAuth, getRoleHomeRoute } from '../context/AuthContext';

export default function LoginPage() {
  const { user, setSession, showToast } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const redirectParam = searchParams.get('redirect');

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  if (user) {
    return <Navigate to={redirectParam || getRoleHomeRoute(user.role)} replace />;
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!email.trim() || !password) {
      setError('Please enter both your college email and password.');
      return;
    }

    setSubmitting(true);
    try {
      const  {data}  = await api.post('/auth/login', {
        email: email.trim(),
        password,
      });
      setSession(data.token, data.user);
      showToast(`Welcome back, ${data.user.fullName}`);
      navigate(redirectParam || getRoleHomeRoute(data.user.role), { replace: true });
    } catch (err) {
      setError(err.response?.data?.message || 'Login failed. Please check your credentials.');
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
          <Link to="/register" className="btn btn-primary btn-sm">
            Register
          </Link>
        </div>
      </header>

      <div className="auth-page">
        <div className="auth-card">
          <h1 className="auth-title">Sign In to Planora</h1>
          <p className="auth-subtitle">
            Enter your registered college email and password to access your dashboard.
          </p>

          {redirectParam && (
            <div className="alert alert-info">
              Please log in to continue to event registration.
            </div>
          )}

          {error && <div className="alert alert-error">{error}</div>}

          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div className="form-group">
              <label className="form-label" htmlFor="login-email">
                College Email
              </label>
              <input
                id="login-email"
                type="email"
                className="form-input"
                placeholder="you@planora.test"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="login-password">
                Password
              </label>
              <div className="password-input-wrap">
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  className="form-input"
                  placeholder="Enter your password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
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

            <button type="submit" className="btn btn-primary" disabled={submitting}>
              {submitting ? 'Signing in...' : 'Sign In'}
            </button>
          </form>

          <p style={{ marginTop: 20, marginBottom: 0, textAlign: 'center', fontSize: '0.9rem', color: '#475569' }}>
            Need an account?{' '}
            <Link to={redirectParam ? `/register?redirect=${encodeURIComponent(redirectParam)}` : '/register'}>
              Choose role registration
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
