import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './auth/AuthContext';
import ProtectedRoute from './components/ProtectedRoute';
import Layout from './components/Layout';
import LoginPage from './pages/LoginPage';
import AccessDenied from './pages/AccessDenied';
import NotFound from './pages/NotFound';
import VerifyChallan from './pages/VerifyChallan';
import StudentDashboard from './pages/student/Dashboard';
import StudentFees from './pages/student/Fees';
import StudentRegistration from './pages/student/Registration';
import MyCourses from './pages/student/MyCourses';
import StudentDateSheet from './pages/student/DateSheet';
import TakeExam from './pages/student/TakeExam';
import StudentResults from './pages/student/Results';
import AdminDashboard from './pages/admin/Dashboard';
import AdminCourses from './pages/admin/Courses';
import AdminChallans from './pages/admin/Challans';
import AdminWindow from './pages/admin/Window';
import AdminExams from './pages/admin/Exams';
import AdminPublishResults from './pages/admin/PublishResults';
import TeacherDashboard from './pages/teacher/Dashboard';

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
      <BrowserRouter>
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
      </BrowserRouter>
    </AuthProvider>
  );
}
