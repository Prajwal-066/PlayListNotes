import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ListVideo } from 'lucide-react';
import { apiClient } from '@/api/client';
import { PlaylistForm } from '@/components/PlaylistForm';
import { PlaylistCard } from '@/components/PlaylistCard';
import { ErrorBanner } from '@/components/ErrorBanner';
import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';

const WORKFLOW_STEPS = [
  {
    step: '01',
    title: 'Paste any playlist',
    description: 'Drop in a YouTube course or lecture series link to queue every video.',
  },
  {
    step: '02',
    title: 'Watch live progress',
    description: 'Subtitles are fetched and turned into structured Markdown per video.',
  },
  {
    step: '03',
    title: 'Read or export .md',
    description: 'Browse notes cleanly in the browser or download the whole playlist at once.',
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
    <div className="space-y-14">
      <section className="paper-grid relative overflow-hidden rounded-2xl border border-border bg-card/60 px-5 py-8 sm:px-9 sm:py-12">
        <div className="mx-auto max-w-2xl space-y-6">
          <div className="space-y-3">
            <p className="inline-flex items-center gap-2 rounded-full border border-border bg-background px-3 py-1 font-mono text-xs text-muted-foreground">
              <span className="h-1.5 w-1.5 rounded-full bg-primary" aria-hidden="true" />
              YouTube playlists → Markdown study notes
            </p>
            <h1 className="font-serif text-3xl font-semibold tracking-tight text-foreground sm:text-5xl sm:leading-[1.1]">
              Turn long playlists into{' '}
              <span className="italic text-primary">readable study notes.</span>
            </h1>
            <p className="max-w-xl text-sm leading-relaxed text-muted-foreground sm:text-base">
              Skip scrubbing through hours of lectures. Paste a playlist link to extract
              transcripts, summarize each video into clean notes, and save everything as Markdown.
            </p>
          </div>

          <PlaylistForm onSubmit={handleCreatePlaylist} isSubmitting={isSubmitting} />

          <div className="grid gap-4 border-t border-border/80 pt-6 sm:grid-cols-3">
            {WORKFLOW_STEPS.map((item) => (
              <div key={item.step} className="space-y-1">
                <span className="font-mono text-xs font-medium text-primary">
                  {item.step}
                </span>
                <h2 className="text-sm font-semibold text-foreground">{item.title}</h2>
                <p className="text-xs leading-relaxed text-muted-foreground">
                  {item.description}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section aria-labelledby="recent-playlists-heading" className="space-y-5">
        <div className="flex items-baseline justify-between border-b border-border pb-3">
          <h2
            id="recent-playlists-heading"
            className="font-serif text-2xl font-semibold tracking-tight"
          >
            Your playlists
          </h2>
          {!isLoading && playlists.length > 0 && (
            <span className="font-mono text-xs text-muted-foreground">
              {playlists.length} {playlists.length === 1 ? 'playlist' : 'playlists'}
            </span>
          )}
        </div>

        <ErrorBanner message={error} onRetry={loadPlaylists} />

        {isLoading ? (
          <div className="space-y-3" aria-label="Loading playlists">
            <Skeleton className="h-24 w-full rounded-xl" />
            <Skeleton className="h-24 w-full rounded-xl" />
          </div>
        ) : playlists.length === 0 && !error ? (
          <Card className="flex flex-col items-center justify-center gap-2.5 p-10 text-center">
            <div className="flex h-11 w-11 items-center justify-center rounded-full bg-secondary text-muted-foreground">
              <ListVideo className="h-5 w-5" />
            </div>
            <p className="font-serif text-lg font-medium text-foreground">No playlists yet</p>
            <p className="max-w-sm text-sm text-muted-foreground">
              Paste a YouTube playlist URL above to generate your first set of study notes.
            </p>
          </Card>
        ) : (
          <div className="space-y-3">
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
