import { Link } from 'react-router-dom';
import { BookMarked } from 'lucide-react';
import { ThemeToggle } from '@/components/ThemeToggle';
import { Badge } from '@/components/ui/badge';
import { isMockMode } from '@/api/client';

export function Header({ isDark, onToggleTheme }) {
  return (
    <header className="sticky top-0 z-20 border-b border-border bg-background/90 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-4xl items-center justify-between px-4 sm:px-6">
        <Link
          to="/"
          className="flex items-center gap-2.5 text-foreground hover:opacity-85 transition-opacity focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-md"
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-foreground shadow-xs">
            <BookMarked className="h-4 w-4" />
          </span>
          <span className="font-serif text-xl font-semibold tracking-tight">
            PlaylistNotes
          </span>
        </Link>

        <div className="flex items-center gap-2.5">
          {isMockMode && (
            <Badge variant="secondary" className="font-mono text-[11px] font-medium">
              mock data
            </Badge>
          )}
          <ThemeToggle isDark={isDark} onToggle={onToggleTheme} />
        </div>
      </div>
    </header>
  );
}
