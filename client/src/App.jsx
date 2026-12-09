import { lazy, Suspense, useEffect } from 'react';
import { Route, Routes, useLocation } from 'react-router-dom';
import AppShell from './components/layout/AppShell.jsx';
import { RequireAuth } from './components/RouteGuards.jsx';
import FullPageLoader from './components/ui/FullPageLoader.jsx';

import Landing from './pages/Landing.jsx';
import Login from './pages/Login.jsx';
import Register from './pages/Register.jsx';
import NotFound from './pages/NotFound.jsx';

const Join = lazy(() => import('./pages/Join.jsx'));
const Play = lazy(() => import('./pages/Play.jsx'));
const QuizList = lazy(() => import('./pages/host/QuizList.jsx'));
const QuizBuilder = lazy(() => import('./pages/host/QuizBuilder.jsx'));
const HostGame = lazy(() => import('./pages/host/HostGame.jsx'));
const ReportList = lazy(() => import('./pages/host/ReportList.jsx'));
const Report = lazy(() => import('./pages/host/Report.jsx'));
const Library = lazy(() => import('./pages/host/Library.jsx'));
const Admin = lazy(() => import('./pages/admin/Admin.jsx'));

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [pathname]);
  return null;
}

export default function App() {
  return (
    <>
      <ScrollToTop />
      <Suspense fallback={<FullPageLoader label="Loading…" />}>
        <Routes>
          <Route path="/" element={<Landing />} />
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route path="/join/:pin" element={<Join />} />
          <Route path="/play" element={<Play />} />

          <Route element={<RequireAuth />}>
            <Route path="/host/game/:pin" element={<HostGame />} />
            <Route element={<AppShell />}>
              <Route path="/host/quizzes" element={<QuizList />} />
              <Route path="/host/quizzes/:id/edit" element={<QuizBuilder />} />
              <Route path="/host/reports" element={<ReportList />} />
              <Route path="/host/reports/:gameId" element={<Report />} />
              <Route path="/library" element={<Library />} />
            </Route>
          </Route>

          <Route element={<RequireAuth role="ADMIN" />}>
            <Route element={<AppShell />}>
              <Route path="/admin" element={<Admin />} />
            </Route>
          </Route>

          <Route path="*" element={<NotFound />} />
        </Routes>
      </Suspense>
    </>
  );
}
