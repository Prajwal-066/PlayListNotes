import { Link } from 'react-router-dom';
import { ThemeToggle } from '@/components/ThemeToggle';
import { Badge } from '@/components/ui/badge';
import { isMockMode } from '@/api/client';

export function Header({ isDark, onToggleTheme }) {
  return (
    <header className="sticky top-0 z-20 border-b border-border bg-background/95 backdrop-blur-sm">
      <div className="mx-auto flex h-14 max-w-4xl items-center justify-between px-4 sm:px-6">
        <Link
          to="/"
          className="inline-flex items-baseline gap-2 text-foreground hover:opacity-75 transition-opacity focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-sm"
        >
          <span className="font-serif text-[1.45rem] leading-none tracking-tight">
            PlaylistNotes
          </span>
          <span
            aria-hidden="true"
            className="hidden font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground sm:inline"
          >
            Index
          </span>
        </Link>

        <div className="flex items-center gap-3">
          {isMockMode && (
            <Badge variant="secondary" className="text-[10px] uppercase tracking-wider">
              mock
            </Badge>
          )}
          <ThemeToggle isDark={isDark} onToggle={onToggleTheme} />
        </div>
      </div>
    </header>
  );
}
