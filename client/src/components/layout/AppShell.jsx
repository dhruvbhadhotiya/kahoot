import { Outlet } from 'react-router-dom';
import HostNav from './HostNav.jsx';

export default function AppShell() {
  return (
    <div className="flex min-h-screen flex-col bg-canvas">
      <HostNav />
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
        <Outlet />
      </main>
      <footer className="border-t border-line bg-white">
        <div className="mx-auto flex w-full max-w-6xl flex-col items-center justify-between gap-2 px-4 py-5 text-xs text-muted sm:flex-row sm:px-6 lg:px-8">
          <span>QuizBlitz — live quizzes for the classroom.</span>
          <span>Built with React, Express &amp; Socket.io.</span>
        </div>
      </footer>
    </div>
  );
}
