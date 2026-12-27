import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Download, FileText } from 'lucide-react';
import { apiClient } from '@/api/client';
import { usePolling } from '@/hooks/usePolling';
import { VideoRow } from '@/components/VideoRow';
import { StatusBadge } from '@/components/StatusBadge';
import { ErrorBanner } from '@/components/ErrorBanner';
import { Button } from '@/components/ui/button';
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
    <div className="space-y-8 py-2">
      <Link
        to="/"
        className="inline-flex items-center gap-1.5 font-mono text-xs text-muted-foreground hover:text-foreground transition-colors"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        Library
      </Link>

      <ErrorBanner message={error} onRetry={loadPlaylist} />
      <ErrorBanner message={downloadError} />

      {isLoading ? (
        <div className="space-y-6" aria-label="Loading playlist">
          <div className="space-y-3">
            <Skeleton className="h-9 w-2/3 rounded-sm" />
            <Skeleton className="h-4 w-1/3 rounded-sm" />
          </div>
          <div className="divide-y divide-border border-y border-border">
            <Skeleton className="h-12 w-full rounded-none" />
            <Skeleton className="h-12 w-full rounded-none" />
            <Skeleton className="h-12 w-full rounded-none" />
          </div>
        </div>
      ) : playlist ? (
        <>
          <header className="space-y-5">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-3">
                  <StatusBadge status={playlist.status} />
                  {hasActiveVideos && (
                    <span className="font-mono text-[11px] text-muted-foreground">
                      refreshing automatically
                    </span>
                  )}
                </div>
                <h1 className="font-serif text-3xl leading-tight tracking-tight text-foreground sm:text-4xl">
                  {playlist.title}
                </h1>
                <p className="font-mono text-xs text-muted-foreground tabular-nums">
                  {doneVideos.length} of {totalCount} ready
                  {failedCount > 0 ? ` · ${failedCount} failed` : ''}
                  {` · ${progressPercent}%`}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => handleExportAll('md')}
                  disabled={doneVideos.length === 0 || isDownloadingAll}
                >
                  <Download className="h-3.5 w-3.5" />
                  {isDownloadingAll ? 'Exporting…' : 'Export .md'}
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => handleExportAll('pdf')}
                  disabled={doneVideos.length === 0 || isDownloadingAll}
                >
                  <FileText className="h-3.5 w-3.5" />
                  Export PDF
                </Button>
              </div>
            </div>

            <Progress value={progressPercent} />
          </header>

          {orderedVideos.length === 0 ? (
            <div className="border-y border-border py-12 text-center space-y-1.5">
              <p className="font-serif text-xl text-foreground">No videos found</p>
              <p className="text-sm text-muted-foreground">
                The playlist appears to be empty or has no accessible videos.
              </p>
            </div>
          ) : (
            <section aria-label="Videos">
              <div className="flex items-center justify-between border-b border-foreground/80 px-2 pb-2 font-mono text-[10px] uppercase tracking-[0.1em] text-muted-foreground">
                <span>Video</span>
                <span>Status</span>
              </div>
              <div className="divide-y divide-border border-b border-border">
                {orderedVideos.map((video) => (
                  <VideoRow
                    key={video.id}
                    playlistId={playlist.id}
                    video={video}
                    onRetry={handleRetryVideo}
                  />
                ))}
              </div>
            </section>
          )}
        </>
      ) : null}
    </div>
  );
}
