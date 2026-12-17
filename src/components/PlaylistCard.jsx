import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, Calendar, Trash2 } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { StatusBadge } from '@/components/StatusBadge';
import { formatDate } from '@/utils/format';

export function PlaylistCard({ playlist, onDelete }) {
  // Keep delete confirmation inside the card instead of using a jarring browser popup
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
    <Card className="transition-all hover:border-primary/45 hover:shadow-sm">
      <div className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
        <Link
          to={`/playlists/${playlist.id}`}
          className="group flex-1 space-y-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-md"
        >
          <div className="flex flex-wrap items-center gap-2.5">
            <h3 className="font-serif text-lg font-semibold text-foreground group-hover:text-primary transition-colors">
              {playlist.title}
            </h3>
            <StatusBadge status={playlist.status} />
          </div>

          <div className="flex flex-wrap items-center gap-4 text-xs text-muted-foreground">
            <span className="font-mono">
              {playlist.doneVideos} / {playlist.totalVideos} videos
            </span>
            {playlist.createdAt && (
              <span className="inline-flex items-center gap-1.5">
                <Calendar className="h-3.5 w-3.5" />
                {formatDate(playlist.createdAt)}
              </span>
            )}
          </div>

          <Progress value={percent} className="h-1.5 max-w-xs" />
        </Link>

        <div className="flex items-center gap-2 self-end sm:self-center">
          {confirmingDelete ? (
            <div className="flex items-center gap-2">
              <span className="text-xs text-muted-foreground">Delete?</span>
              <Button
                variant="destructive"
                size="sm"
                onClick={handleConfirmDelete}
                disabled={isDeleting}
              >
                {isDeleting ? 'Deleting...' : 'Confirm'}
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
                <Trash2 className="h-4 w-4" />
              </Button>
              <Link
                to={`/playlists/${playlist.id}`}
                aria-label={`Open ${playlist.title}`}
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-muted-foreground hover:bg-secondary hover:text-foreground transition-colors"
              >
                <ArrowUpRight className="h-4 w-4" />
              </Link>
            </>
          )}
        </div>
      </div>
    </Card>
  );
}
