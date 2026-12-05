import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import ProtectedRoute from './components/ProtectedRoute';
import ToastContainer from './components/Toast';

import HomePage from './pages/HomePage';
import LoginPage from './pages/LoginPage';
import RegisterSelectPage from './pages/RegisterSelectPage';
import RegisterFormPage from './pages/RegisterFormPage';
import EventDetailPage from './pages/EventDetailPage';
import EventRegisterPage from './pages/EventRegisterPage';

import StudentDashboard from './pages/student/StudentDashboard';
import FacultyDashboard from './pages/faculty/FacultyDashboard';
import HodDashboard from './pages/hod/HodDashboard';
import DirectorDashboard from './pages/director/DirectorDashboard';
import AdminDashboard from './pages/admin/AdminDashboard';

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <ToastContainer />
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterSelectPage />} />
          <Route path="/register/student" element={<RegisterFormPage role="Student" />} />
          <Route path="/register/faculty" element={<RegisterFormPage role="Faculty" />} />
          <Route path="/register/hod" element={<RegisterFormPage role="HOD" />} />
          <Route path="/register/director" element={<RegisterFormPage role="Director" />} />

          <Route
            path="/events/:id"
            element={
              <ProtectedRoute>
                <EventDetailPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/events/:id/register"
            element={
              <ProtectedRoute>
                <EventRegisterPage />
              </ProtectedRoute>
            }
          />

          <Route
            path="/student/*"
            element={
              <ProtectedRoute allowedRoles={['Student']}>
                <StudentDashboard />
              </ProtectedRoute>
            }
          />
          <Route
            path="/faculty/*"
            element={
              <ProtectedRoute allowedRoles={['Faculty']}>
                <FacultyDashboard />
              </ProtectedRoute>
            }
          />
          <Route
            path="/hod/*"
            element={
              <ProtectedRoute allowedRoles={['HOD']}>
                <HodDashboard />
              </ProtectedRoute>
            }
          />
          <Route
            path="/director/*"
            element={
              <ProtectedRoute allowedRoles={['Director']}>
                <DirectorDashboard />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/*"
            element={
              <ProtectedRoute allowedRoles={['Admin']}>
                <AdminDashboard />
              </ProtectedRoute>
            }
          />

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
