import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Header } from '@/components/Header';
import { HomePage } from '@/pages/HomePage';
import { PlaylistPage } from '@/pages/PlaylistPage';
import { NotePage } from '@/pages/NotePage';
import { useTheme } from '@/hooks/useTheme';

export default function App() {
  const { isDark, toggleTheme } = useTheme();

  return (
    <BrowserRouter>
      <div className="min-h-screen bg-background text-foreground">
        <Header isDark={isDark} onToggleTheme={toggleTheme} />
        <main className="mx-auto max-w-4xl px-4 py-8 sm:px-6 sm:py-10">
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/playlists/:id" element={<PlaylistPage />} />
            <Route path="/playlists/:id/videos/:videoId" element={<NotePage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </main>
      </div>
    </BrowserRouter>
  );
}
