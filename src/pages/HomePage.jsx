import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { apiClient } from '@/api/client';
import { PlaylistForm } from '@/components/PlaylistForm';
import { PlaylistCard } from '@/components/PlaylistCard';
import { ErrorBanner } from '@/components/ErrorBanner';
import { Skeleton } from '@/components/ui/skeleton';

const PROCESS_NOTES = [
  {
    index: '01',
    label: 'Paste a playlist',
    detail: 'Any public YouTube course or lecture series is queued video by video.',
  },
  {
    index: '02',
    label: 'Extract & summarize',
    detail: 'Transcripts are pulled and structured into clean Markdown as they finish.',
  },
  {
    index: '03',
    label: 'Read or export',
    detail: 'Study directly in the browser or download the full set as .md or PDF.',
  },
];

export function HomePage() {
  const navigate = useNavigate();
  const [playlists, setPlaylists] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');

  const loadPlaylists = useCallback(async () => {
    setIsLoading(true);
    setError('');
    try {
      const data = await apiClient.getPlaylists();
      setPlaylists(data);
    } catch (err) {
      setError(err.message || 'Could not load playlists.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadPlaylists();
  }, [loadPlaylists]);

  async function handleCreatePlaylist(url) {
    setIsSubmitting(true);
    try {
      const created = await apiClient.createPlaylist(url);
      // Take the user straight to the new playlist so they can watch notes being generated
      navigate(`/playlists/${created.id}`);
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleDeletePlaylist(id) {
    setError('');
    try {
      await apiClient.deletePlaylist(id);
      setPlaylists((current) => current.filter((item) => item.id !== id));
    } catch (err) {
      setError(err.message || 'Could not delete playlist.');
    }
  }

  return (
    <div className="space-y-16 py-2 sm:py-6">
      <section className="space-y-8">
        <div className="max-w-2xl space-y-4">
          <h1 className="font-serif text-4xl leading-[1.08] tracking-tight text-foreground sm:text-6xl">
            Turn long playlists into{' '}
            <span className="italic text-primary">readable notes.</span>
          </h1>
          <p className="max-w-xl text-sm leading-relaxed text-muted-foreground sm:text-base">
            Paste a YouTube playlist URL to pull transcripts and produce structured Markdown
            notes for every video—without scrubbing through hours of footage.
          </p>
        </div>

        <div className="max-w-2xl">
          <PlaylistForm onSubmit={handleCreatePlaylist} isSubmitting={isSubmitting} />
        </div>

        <dl className="grid gap-6 border-t border-border pt-6 sm:grid-cols-3 sm:gap-8">
          {PROCESS_NOTES.map((item) => (
            <div key={item.index} className="space-y-1.5">
              <dt className="flex items-baseline gap-2">
                <span className="font-mono text-[11px] text-primary tabular-nums">
                  {item.index}
                </span>
                <span className="text-sm font-medium text-foreground">{item.label}</span>
              </dt>
              <dd className="text-xs leading-relaxed text-muted-foreground">
                {item.detail}
              </dd>
            </div>
          ))}
        </dl>
      </section>

      <section aria-labelledby="recent-playlists-heading" className="space-y-4">
        <div className="flex items-baseline justify-between border-b border-foreground/80 pb-2.5">
          <h2
            id="recent-playlists-heading"
            className="font-serif text-2xl tracking-tight text-foreground sm:text-[1.75rem]"
          >
            Library
          </h2>
          {!isLoading && playlists.length > 0 && (
            <span className="font-mono text-[11px] text-muted-foreground tabular-nums">
              {playlists.length} {playlists.length === 1 ? 'playlist' : 'playlists'}
            </span>
          )}
        </div>

        <ErrorBanner message={error} onRetry={loadPlaylists} />

        {isLoading ? (
          <div className="divide-y divide-border border-b border-border" aria-label="Loading playlists">
            <div className="py-5 space-y-2.5">
              <Skeleton className="h-5 w-1/2 rounded-sm" />
              <Skeleton className="h-3.5 w-1/4 rounded-sm" />
            </div>
            <div className="py-5 space-y-2.5">
              <Skeleton className="h-5 w-2/5 rounded-sm" />
              <Skeleton className="h-3.5 w-1/3 rounded-sm" />
            </div>
          </div>
        ) : playlists.length === 0 && !error ? (
          <div className="border-b border-border py-12 text-center space-y-1.5">
            <p className="font-serif text-xl text-foreground">No playlists yet</p>
            <p className="text-sm text-muted-foreground">
              Paste a YouTube playlist URL above to generate your first set of notes.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-border border-b border-border">
            {playlists.map((playlist) => (
              <PlaylistCard
                key={playlist.id}
                playlist={playlist}
                onDelete={handleDeletePlaylist}
              />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
