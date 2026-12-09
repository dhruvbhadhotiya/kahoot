import { useEffect } from 'react';
import { Route, Routes, useLocation } from 'react-router-dom';
import AppShell from './components/layout/AppShell.jsx';
import { RequireAuth } from './components/RouteGuards.jsx';

import Landing from './pages/Landing.jsx';
import Login from './pages/Login.jsx';
import Register from './pages/Register.jsx';
import Join from './pages/Join.jsx';
import Play from './pages/Play.jsx';
import NotFound from './pages/NotFound.jsx';
import QuizList from './pages/host/QuizList.jsx';
import QuizBuilder from './pages/host/QuizBuilder.jsx';
import HostGame from './pages/host/HostGame.jsx';
import ReportList from './pages/host/ReportList.jsx';
import Report from './pages/host/Report.jsx';
import Library from './pages/host/Library.jsx';
import Admin from './pages/admin/Admin.jsx';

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
    </>
  );
}
