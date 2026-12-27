import { useState } from 'react';
import { ArrowRight } from 'lucide-react';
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
    <form onSubmit={handleSubmit} noValidate className="space-y-2.5">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-stretch">
        <div className="flex-1">
          <label htmlFor="playlist-url" className="sr-only">
            YouTube playlist URL
          </label>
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
            className="h-12 font-mono text-[13px] sm:text-sm"
          />
        </div>

        <Button
          type="submit"
          size="lg"
          disabled={isSubmitting}
          className="h-12 px-6 text-sm font-medium shrink-0"
        >
          {isSubmitting ? 'Starting…' : 'Generate notes'}
          <ArrowRight className="h-4 w-4" />
        </Button>
      </div>

      {error ? (
        <p
          id="playlist-url-error"
          role="alert"
          className="text-xs font-medium text-destructive"
        >
          {error}
        </p>
      ) : (
        <p id="playlist-url-hint" className="font-mono text-[11px] text-muted-foreground">
          Accepts any public YouTube playlist link with ?list=...
        </p>
      )}
    </form>
  );
}
