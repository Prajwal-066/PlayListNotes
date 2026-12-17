import { useState } from 'react';
import { ArrowRight, Link2 } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { validateYouTubePlaylistUrl } from '@/utils/youtube';

export function PlaylistForm({ onSubmit, isSubmitting }) {
  const [url, setUrl] = useState('');
  const [error, setError] = useState('');

  async function handleSubmit(event) {
    event.preventDefault();

    const validationError = validateYouTubePlaylistUrl(url);
    if (validationError) {
      setError(validationError);
      return;
    }

    setError('');
    try {
      await onSubmit(url.trim());
      setUrl('');
    } catch (err) {
      setError(err.message || 'Could not start generating notes.');
    }
  }

  return (
    <Card className="p-3 sm:p-4 shadow-sm">
      <form onSubmit={handleSubmit} noValidate className="space-y-2.5">
        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <label htmlFor="playlist-url" className="sr-only">
              YouTube playlist URL
            </label>
            <Link2
              aria-hidden="true"
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
            />
            <Input
              id="playlist-url"
              type="url"
              placeholder="https://www.youtube.com/playlist?list=..."
              value={url}
              onChange={(event) => {
                setUrl(event.target.value);
                if (error) setError('');
              }}
              aria-invalid={Boolean(error)}
              aria-describedby={error ? 'playlist-url-error' : 'playlist-url-hint'}
              disabled={isSubmitting}
              className="h-12 pl-10 text-sm sm:text-base"
            />
          </div>

          <Button
            type="submit"
            size="lg"
            disabled={isSubmitting}
            className="h-12 px-6 text-sm font-semibold sm:w-auto"
          >
            {isSubmitting ? 'Starting...' : 'Generate notes'}
            <ArrowRight className="h-4 w-4" />
          </Button>
        </div>

        {error ? (
          <p
            id="playlist-url-error"
            role="alert"
            className="px-1 text-sm font-medium text-red-600 dark:text-red-400"
          >
            {error}
          </p>
        ) : (
          <p id="playlist-url-hint" className="px-1 text-xs text-muted-foreground">
            Works with any public YouTube playlist link containing <span className="font-mono">?list=...</span>
          </p>
        )}
      </form>
    </Card>
  );
}
