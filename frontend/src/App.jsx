import { lazy, Suspense } from 'react';
import { ToastProvider } from './ui';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './auth/AuthContext';
import ProtectedRoute from './components/ProtectedRoute';
import Layout from './components/Layout';
import LoginPage from './pages/LoginPage';
const AccessDenied = lazy(() => import('./pages/AccessDenied'));
const NotFound = lazy(() => import('./pages/NotFound'));
const VerifyChallan = lazy(() => import('./pages/VerifyChallan'));
const StudentDashboard = lazy(() => import('./pages/student/Dashboard'));
const StudentFees = lazy(() => import('./pages/student/Fees'));
const StudentRegistration = lazy(() => import('./pages/student/Registration'));
const MyCourses = lazy(() => import('./pages/student/MyCourses'));
const StudentDateSheet = lazy(() => import('./pages/student/DateSheet'));
const TakeExam = lazy(() => import('./pages/student/TakeExam'));
const StudentResults = lazy(() => import('./pages/student/Results'));
const AdminDashboard = lazy(() => import('./pages/admin/Dashboard'));
const AdminCourses = lazy(() => import('./pages/admin/Courses'));
const AdminChallans = lazy(() => import('./pages/admin/Challans'));
const AdminWindow = lazy(() => import('./pages/admin/Window'));
const AdminExams = lazy(() => import('./pages/admin/Exams'));
const AdminPublishResults = lazy(() => import('./pages/admin/PublishResults'));
const TeacherDashboard = lazy(() => import('./pages/teacher/Dashboard'));

function HomeRedirect() {
  const { user, loading, isAuthenticated } = useAuth();
  if (loading) return <div className="page-loading">Loading...</div>;
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  if (user.role === 'admin') return <Navigate to="/admin/dashboard" replace />;
  if (user.role === 'teacher') return <Navigate to="/teacher/dashboard" replace />;
  return <Navigate to="/student/dashboard" replace />;
}

export default function App() {
  return (
    <AuthProvider>
      <ToastProvider>
      <BrowserRouter>
        <Suspense fallback={<div className="page-loading"><span className="spinner" /></div>}>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/access-denied" element={<AccessDenied />} />
          <Route path="/verify-challan" element={<VerifyChallan />} />

          <Route element={<ProtectedRoute roles={['student', 'admin', 'teacher']} />}>
            <Route element={<Layout />}>
              <Route path="/" element={<HomeRedirect />} />

              <Route element={<ProtectedRoute roles={['student']} />}>
                <Route path="/student/dashboard" element={<StudentDashboard />} />
                <Route path="/student/fees" element={<StudentFees />} />
                <Route path="/student/registration" element={<StudentRegistration />} />
                <Route path="/student/courses" element={<MyCourses />} />
                <Route path="/student/datesheet" element={<StudentDateSheet />} />
                <Route path="/student/exam" element={<TakeExam />} />
                <Route path="/student/results" element={<StudentResults />} />
              </Route>

              <Route element={<ProtectedRoute roles={['admin']} />}>
                <Route path="/admin/dashboard" element={<AdminDashboard />} />
                <Route path="/admin/courses" element={<AdminCourses />} />
                <Route path="/admin/challans" element={<AdminChallans />} />
                <Route path="/admin/window" element={<AdminWindow />} />
                <Route path="/admin/exams" element={<AdminExams />} />
                <Route path="/admin/results" element={<AdminPublishResults />} />
              </Route>

              <Route element={<ProtectedRoute roles={['teacher']} />}>
                <Route path="/teacher/dashboard" element={<TeacherDashboard />} />
              </Route>
            </Route>
          </Route>

          <Route path="*" element={<NotFound />} />
        </Routes>
        </Suspense>
      </BrowserRouter>
      </ToastProvider>
    </AuthProvider>
  );
}
