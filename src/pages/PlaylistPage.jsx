import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Download, FileText, Film } from 'lucide-react';
import { apiClient } from '@/api/client';
import { usePolling } from '@/hooks/usePolling';
import { VideoRow } from '@/components/VideoRow';
import { StatusBadge } from '@/components/StatusBadge';
import { ErrorBanner } from '@/components/ErrorBanner';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { Skeleton } from '@/components/ui/skeleton';
import { downloadMarkdownFile } from '@/utils/download';
import { exportMarkdownToPdf } from '@/utils/pdf';
import { sanitizeFilename } from '@/utils/format';

export function PlaylistPage() {
  const { id } = useParams();
  const [playlist, setPlaylist] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [downloadError, setDownloadError] = useState('');
  const [isDownloadingAll, setIsDownloadingAll] = useState(false);

  const loadPlaylist = useCallback(async () => {
    try {
      const data = await apiClient.getPlaylist(id);
      setPlaylist(data);
      setError('');
    } catch (err) {
      setError(err.message || 'Could not load playlist.');
    } finally {
      setIsLoading(false);
    }
  }, [id]);

  useEffect(() => {
    setIsLoading(true);
    loadPlaylist();
  }, [loadPlaylist]);

  const orderedVideos = useMemo(() => {
    if (!playlist?.videos) return [];
    return [...playlist.videos].sort((a, b) => a.position - b.position);
  }, [playlist]);

  const doneVideos = orderedVideos.filter((v) => v.status === 'DONE');
  const failedCount = orderedVideos.filter((v) => v.status === 'FAILED').length;
  const totalCount = orderedVideos.length || playlist?.totalVideos || 0;
  const progressPercent = totalCount > 0 ? Math.round((doneVideos.length / totalCount) * 100) : 0;

  // Keep polling every 3 seconds only while at least one video is still waiting or running
  const hasActiveVideos = orderedVideos.some(
    (v) => v.status === 'QUEUED' || v.status === 'RUNNING'
  );
  usePolling(loadPlaylist, 3000, Boolean(playlist) && hasActiveVideos);

  async function handleRetryVideo(videoId) {
    setError('');
    try {
      const updatedVideo = await apiClient.retryVideo(videoId);
      setPlaylist((current) => {
        if (!current) return current;
        return {
          ...current,
          status: 'RUNNING',
          videos: current.videos.map((v) => (v.id === videoId ? updatedVideo : v)),
        };
      });
    } catch (err) {
      setError(err.message || 'Could not retry this video.');
    }
  }

  async function fetchCombinedMarkdown() {
    const notes = await Promise.all(
      doneVideos.map((video) => apiClient.getVideoNote(video.id))
    );

    return [
      `# ${playlist.title}`,
      '',
      ...notes.map((note) => `${note.markdown.trim()}\n\n---\n`),
    ].join('\n');
  }

  async function handleExportAll(format) {
    if (doneVideos.length === 0) return;

    setIsDownloadingAll(true);
    setDownloadError('');
    try {
      const combined = await fetchCombinedMarkdown();
      if (format === 'pdf') {
        exportMarkdownToPdf(`${playlist.title}-all-notes`, combined);
      } else {
        downloadMarkdownFile(`${sanitizeFilename(playlist.title)}-all-notes.md`, combined);
      }
    } catch (err) {
      setDownloadError(err.message || 'Could not export notes.');
    } finally {
      setIsDownloadingAll(false);
    }
  }

  return (
    <div className="space-y-6">
      <Link
        to="/"
        className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors"
      >
        <ArrowLeft className="h-4 w-4" />
        All playlists
      </Link>

      <ErrorBanner message={error} onRetry={loadPlaylist} />
      <ErrorBanner message={downloadError} />

      {isLoading ? (
        <div className="space-y-4" aria-label="Loading playlist">
          <Skeleton className="h-36 w-full rounded-xl" />
          <Skeleton className="h-16 w-full rounded-xl" />
          <Skeleton className="h-16 w-full rounded-xl" />
          <Skeleton className="h-16 w-full rounded-xl" />
        </div>
      ) : playlist ? (
        <>
          <Card>
            <CardHeader className="gap-4 sm:flex-row sm:items-start sm:justify-between">
              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-2.5">
                  <CardTitle className="font-serif text-2xl">{playlist.title}</CardTitle>
                  <StatusBadge status={playlist.status} />
                </div>
                <p className="text-sm text-muted-foreground">
                  {doneVideos.length} of {totalCount} done
                  {failedCount > 0 ? ` · ${failedCount} failed` : ''}
                  {hasActiveVideos ? ' · Updating automatically...' : ''}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 self-start shrink-0">
                <Button
                  variant="outline"
                  onClick={() => handleExportAll('md')}
                  disabled={doneVideos.length === 0 || isDownloadingAll}
                >
                  <Download className="h-4 w-4" />
                  {isDownloadingAll ? 'Building file...' : 'Download all notes'}
                </Button>
                <Button
                  variant="outline"
                  onClick={() => handleExportAll('pdf')}
                  disabled={doneVideos.length === 0 || isDownloadingAll}
                >
                  <FileText className="h-4 w-4" />
                  Export all PDF
                </Button>
              </div>
            </CardHeader>

            <CardContent className="space-y-2">
              <Progress value={progressPercent} />
              <p className="text-xs text-muted-foreground text-right">{progressPercent}% complete</p>
            </CardContent>
          </Card>

          {orderedVideos.length === 0 ? (
            <Card className="flex flex-col items-center justify-center gap-2 p-10 text-center">
              <div className="flex h-11 w-11 items-center justify-center rounded-full bg-secondary text-muted-foreground">
                <Film className="h-5 w-5" />
              </div>
              <p className="font-medium">No videos in this playlist</p>
              <p className="text-sm text-muted-foreground">
                The playlist appears to be empty or has no accessible videos.
              </p>
            </Card>
          ) : (
            <div className="space-y-2.5">
              {orderedVideos.map((video) => (
                <VideoRow
                  key={video.id}
                  playlistId={playlist.id}
                  video={video}
                  onRetry={handleRetryVideo}
                />
              ))}
            </div>
          )}
        </>
      ) : null}
    </div>
  );
}
