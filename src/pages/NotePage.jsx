import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { Check, ChevronLeft, ChevronRight, Copy, Download, FileText } from 'lucide-react';
import { apiClient } from '@/api/client';
import { ErrorBanner } from '@/components/ErrorBanner';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { downloadMarkdownFile } from '@/utils/download';
import { exportMarkdownToPdf } from '@/utils/pdf';
import { formatDate, sanitizeFilename } from '@/utils/format';

export function NotePage() {
  const { id, videoId } = useParams();
  const [note, setNote] = useState(null);
  const [playlist, setPlaylist] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);

  const loadNoteAndPlaylist = useCallback(async () => {
    setIsLoading(true);
    setError('');
    try {
      const [noteData, playlistData] = await Promise.all([
        apiClient.getVideoNote(videoId),
        apiClient.getPlaylist(id).catch(() => null),
      ]);
      setNote(noteData);
      setPlaylist(playlistData);
    } catch (err) {
      setError(err.message || 'Could not load this note.');
      setNote(null);
    } finally {
      setIsLoading(false);
    }
  }, [id, videoId]);

  useEffect(() => {
    loadNoteAndPlaylist();
    setCopied(false);
  }, [loadNoteAndPlaylist]);

  // Build previous/next links using only videos whose notes are actually finished
  const { prevVideo, nextVideo } = useMemo(() => {
    if (!playlist?.videos) {
      return { prevVideo: null, nextVideo: null };
    }
    const doneInOrder = [...playlist.videos]
      .filter((v) => v.status === 'DONE')
      .sort((a, b) => a.position - b.position);

    const currentIndex = doneInOrder.findIndex((v) => String(v.id) === String(videoId));
    if (currentIndex === -1) {
      return { prevVideo: null, nextVideo: null };
    }

    return {
      prevVideo: currentIndex > 0 ? doneInOrder[currentIndex - 1] : null,
      nextVideo: currentIndex < doneInOrder.length - 1 ? doneInOrder[currentIndex + 1] : null,
    };
  }, [playlist, videoId]);

  async function handleCopy() {
    if (!note?.markdown) return;
    try {
      await navigator.clipboard.writeText(note.markdown);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setError('Could not copy to clipboard in this browser.');
    }
  }

  function handleDownload() {
    if (!note?.markdown) return;
    downloadMarkdownFile(`${sanitizeFilename(note.title)}.md`, note.markdown);
  }

  function handleExportPdf() {
    if (!note?.markdown) return;
    try {
      exportMarkdownToPdf(note.title, note.markdown);
    } catch (err) {
      setError(err.message || 'Could not export this note as PDF.');
    }
  }

  return (
    <div className="space-y-8 py-2">
      <nav
        aria-label="Breadcrumb"
        className="flex flex-wrap items-center gap-2 font-mono text-xs text-muted-foreground"
      >
        <Link to="/" className="hover:text-foreground transition-colors">
          Library
        </Link>
        <span aria-hidden="true">/</span>
        <Link to={`/playlists/${id}`} className="hover:text-foreground transition-colors">
          {playlist?.title || 'Playlist'}
        </Link>
        {note?.title && (
          <>
            <span aria-hidden="true">/</span>
            <span className="text-foreground truncate max-w-xs sm:max-w-md">
              {note.title}
            </span>
          </>
        )}
      </nav>

      <ErrorBanner message={error} onRetry={loadNoteAndPlaylist} />

      {isLoading ? (
        <div className="space-y-5 max-w-[68ch]" aria-label="Loading note">
          <Skeleton className="h-10 w-3/4 rounded-sm" />
          <Skeleton className="h-4 w-1/4 rounded-sm" />
          <div className="border-t border-border pt-6 space-y-3">
            <Skeleton className="h-4 w-full rounded-sm" />
            <Skeleton className="h-4 w-5/6 rounded-sm" />
            <Skeleton className="h-28 w-full rounded-sm" />
            <Skeleton className="h-4 w-3/4 rounded-sm" />
          </div>
        </div>
      ) : note ? (
        <>
          <header className="space-y-4 border-b border-foreground/80 pb-5">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
              <div className="space-y-1.5 min-w-0">
                <h1 className="font-serif text-3xl leading-[1.15] tracking-tight text-foreground sm:text-4xl">
                  {note.title}
                </h1>
                {note.generatedAt && (
                  <p className="font-mono text-[11px] text-muted-foreground">
                    Generated {formatDate(note.generatedAt)}
                  </p>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <Button variant="outline" size="sm" onClick={handleCopy}>
                  {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                  {copied ? 'Copied' : 'Copy'}
                </Button>
                <Button variant="outline" size="sm" onClick={handleDownload}>
                  <Download className="h-3.5 w-3.5" />
                  .md
                </Button>
                <Button variant="outline" size="sm" onClick={handleExportPdf}>
                  <FileText className="h-3.5 w-3.5" />
                  PDF
                </Button>
              </div>
            </div>
          </header>

          <article className="markdown-body py-2">
            <ReactMarkdown remarkPlugins={[remarkGfm]}>
              {note.markdown}
            </ReactMarkdown>
          </article>

          <nav
            aria-label="Note pagination"
            className="flex items-center justify-between gap-4 border-t border-border pt-6"
          >
            {prevVideo ? (
              <Link to={`/playlists/${id}/videos/${prevVideo.id}`}>
                <Button variant="outline" size="sm">
                  <ChevronLeft className="h-3.5 w-3.5" />
                  Previous
                </Button>
              </Link>
            ) : (
              <Button variant="outline" size="sm" disabled>
                <ChevronLeft className="h-3.5 w-3.5" />
                Previous
              </Button>
            )}

            {nextVideo ? (
              <Link to={`/playlists/${id}/videos/${nextVideo.id}`}>
                <Button variant="outline" size="sm">
                  Next
                  <ChevronRight className="h-3.5 w-3.5" />
                </Button>
              </Link>
            ) : (
              <Button variant="outline" size="sm" disabled>
                Next
                <ChevronRight className="h-3.5 w-3.5" />
              </Button>
            )}
          </nav>
        </>
      ) : null}
    </div>
  );
}
