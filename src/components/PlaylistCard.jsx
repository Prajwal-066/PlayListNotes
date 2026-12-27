import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { StatusBadge } from '@/components/StatusBadge';
import { formatDate } from '@/utils/format';

export function PlaylistCard({ playlist, onDelete }) {
  // Keep delete confirmation inline instead of using a jarring browser popup
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  const percent =
    playlist.totalVideos > 0
      ? Math.round((playlist.doneVideos / playlist.totalVideos) * 100)
      : 0;

  async function handleConfirmDelete() {
    setIsDeleting(true);
    try {
      await onDelete(playlist.id);
    } finally {
      setIsDeleting(false);
      setConfirmingDelete(false);
    }
  }

  return (
    <div className="group flex flex-col gap-4 py-5 transition-colors sm:flex-row sm:items-center sm:justify-between">
      <Link
        to={`/playlists/${playlist.id}`}
        className="flex-1 min-w-0 space-y-2.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-sm"
      >
        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <h3 className="font-serif text-[1.35rem] leading-snug text-foreground group-hover:text-primary transition-colors">
            {playlist.title}
          </h3>
          <StatusBadge status={playlist.status} />
        </div>

        <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 font-mono text-[11px] text-muted-foreground tabular-nums">
          <span>
            {playlist.doneVideos} / {playlist.totalVideos} videos
          </span>
          {playlist.createdAt && <span>{formatDate(playlist.createdAt)}</span>}
          <span className="inline-flex items-center gap-2">
            <Progress value={percent} className="w-20" />
            <span>{percent}%</span>
          </span>
        </div>
      </Link>

      <div className="flex items-center gap-1.5 self-end sm:self-center shrink-0">
        {confirmingDelete ? (
          <div className="flex items-center gap-2">
            <span className="font-mono text-[11px] text-muted-foreground">Remove?</span>
            <Button
              variant="destructive"
              size="sm"
              onClick={handleConfirmDelete}
              disabled={isDeleting}
            >
              {isDeleting ? 'Removing…' : 'Confirm'}
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setConfirmingDelete(false)}
              disabled={isDeleting}
            >
              Cancel
            </Button>
          </div>
        ) : (
          <>
            <Button
              variant="ghost"
              size="icon"
              aria-label={`Delete ${playlist.title}`}
              onClick={() => setConfirmingDelete(true)}
              className="text-muted-foreground hover:text-destructive"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </Button>
            <Link
              to={`/playlists/${playlist.id}`}
              aria-label={`Open ${playlist.title}`}
              className="inline-flex h-8 w-8 items-center justify-center rounded-md text-muted-foreground hover:bg-secondary hover:text-foreground transition-colors"
            >
              <ArrowUpRight className="h-4 w-4" />
            </Link>
          </>
        )}
      </div>
    </div>
  );
}
