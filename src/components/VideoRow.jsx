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
    <div className="flex flex-col gap-2.5 py-3.5 px-2 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex items-baseline gap-4 min-w-0">
        <span className="w-6 shrink-0 font-mono text-xs text-muted-foreground tabular-nums">
          {String(video.position).padStart(2, '0')}
        </span>

        <div className="min-w-0 space-y-1">
          <p className="text-sm font-medium text-foreground truncate">{video.title}</p>
          {video.status === 'FAILED' && video.errorMessage && (
            <p className="text-xs text-destructive">{video.errorMessage}</p>
          )}
        </div>
      </div>

      <div className="flex items-center gap-3 self-end sm:self-center shrink-0">
        <StatusBadge status={video.status} />

        {video.status === 'FAILED' && (
          <Button
            variant="outline"
            size="sm"
            onClick={handleRetry}
            disabled={isRetrying}
          >
            <RotateCcw className="h-3.5 w-3.5" />
            {isRetrying ? 'Retrying…' : 'Retry'}
          </Button>
        )}

        {video.status === 'DONE' && (
          <ArrowUpRight className="h-4 w-4 text-muted-foreground group-hover:text-primary transition-colors" />
        )}
      </div>
    </div>
  );

  // Only completed videos can be opened; queued, running, and failed ones stay non-clickable
  if (video.status === 'DONE') {
    return (
      <Link
        to={`/playlists/${playlistId}/videos/${video.id}`}
        className="group block transition-colors hover:bg-secondary/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-sm"
      >
        {rowContent}
      </Link>
    );
  }

  return <div className="opacity-75">{rowContent}</div>;
}
