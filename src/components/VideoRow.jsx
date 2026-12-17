import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, RotateCcw } from 'lucide-react';
import { StatusBadge } from '@/components/StatusBadge';
import { Button } from '@/components/ui/button';

export function VideoRow({ playlistId, video, onRetry }) {
  const [isRetrying, setIsRetrying] = useState(false);

  async function handleRetry() {
    setIsRetrying(true);
    try {
      await onRetry(video.id);
    } finally {
      setIsRetrying(false);
    }
  }

  const rowContent = (
    <div className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex items-start gap-3.5 min-w-0">
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-secondary font-mono text-xs font-medium text-muted-foreground">
          {String(video.position).padStart(2, '0')}
        </span>

        <div className="min-w-0 space-y-1">
          <p className="font-medium text-foreground truncate">{video.title}</p>
          {video.status === 'FAILED' && video.errorMessage && (
            <p className="text-xs text-red-600 dark:text-red-400">
              {video.errorMessage}
            </p>
          )}
        </div>
      </div>

      <div className="flex items-center gap-2.5 self-end sm:self-center shrink-0">
        <StatusBadge status={video.status} />

        {video.status === 'FAILED' && (
          <Button
            variant="outline"
            size="sm"
            onClick={handleRetry}
            disabled={isRetrying}
          >
            <RotateCcw className="h-3.5 w-3.5" />
            {isRetrying ? 'Retrying...' : 'Retry'}
          </Button>
        )}

        {video.status === 'DONE' && (
          <ArrowUpRight className="h-4 w-4 text-muted-foreground" />
        )}
      </div>
    </div>
  );

  // Only completed videos can be opened; queued, running, and failed ones stay non-clickable
  if (video.status === 'DONE') {
    return (
      <Link
        to={`/playlists/${playlistId}/videos/${video.id}`}
        className="block rounded-xl border border-border bg-card transition-all hover:border-primary/45 hover:bg-accent/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        {rowContent}
      </Link>
    );
  }

  return (
    <div className="rounded-xl border border-border bg-card/70 opacity-90">
      {rowContent}
    </div>
  );
}
