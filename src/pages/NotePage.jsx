import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { Check, ChevronLeft, ChevronRight, Copy, Download, FileText } from 'lucide-react';
import { apiClient } from '@/api/client';
import { ErrorBanner } from '@/components/ErrorBanner';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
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
    <div className="space-y-6">
      <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
        <Link to="/" className="hover:text-foreground transition-colors">
          Playlists
        </Link>
        <span aria-hidden="true">/</span>
        <Link to={`/playlists/${id}`} className="hover:text-foreground transition-colors">
          {playlist?.title || 'Playlist'}
        </Link>
        {note?.title && (
          <>
            <span aria-hidden="true">/</span>
            <span className="text-foreground font-medium truncate max-w-xs sm:max-w-md">
              {note.title}
            </span>
          </>
        )}
      </nav>

      <ErrorBanner message={error} onRetry={loadNoteAndPlaylist} />

      {isLoading ? (
        <Card className="p-6 space-y-4" aria-label="Loading note">
          <Skeleton className="h-8 w-2/3" />
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-5/6" />
          <Skeleton className="h-32 w-full" />
          <Skeleton className="h-4 w-3/4" />
        </Card>
      ) : note ? (
        <>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-1">
              <h1 className="font-serif text-2xl font-semibold tracking-tight sm:text-3xl">{note.title}</h1>
              {note.generatedAt && (
                <p className="text-xs text-muted-foreground">
                  Generated {formatDate(note.generatedAt)}
                </p>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Button variant="outline" size="sm" onClick={handleCopy}>
                {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                {copied ? 'Copied' : 'Copy markdown'}
              </Button>
              <Button variant="outline" size="sm" onClick={handleDownload}>
                <Download className="h-4 w-4" />
                Download as .md
              </Button>
              <Button variant="outline" size="sm" onClick={handleExportPdf}>
                <FileText className="h-4 w-4" />
                Export PDF
              </Button>
            </div>
          </div>

          <Card>
            <CardContent className="p-6 sm:p-8">
              <article className="markdown-body">
                <ReactMarkdown remarkPlugins={[remarkGfm]}>
                  {note.markdown}
                </ReactMarkdown>
              </article>
            </CardContent>
          </Card>

          <div className="flex items-center justify-between gap-4 pt-2">
            {prevVideo ? (
              <Link to={`/playlists/${id}/videos/${prevVideo.id}`}>
                <Button variant="outline">
                  <ChevronLeft className="h-4 w-4" />
                  Previous video
                </Button>
              </Link>
            ) : (
              <Button variant="outline" disabled>
                <ChevronLeft className="h-4 w-4" />
                Previous video
              </Button>
            )}

            {nextVideo ? (
              <Link to={`/playlists/${id}/videos/${nextVideo.id}`}>
                <Button variant="outline">
                  Next video
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </Link>
            ) : (
              <Button variant="outline" disabled>
                Next video
                <ChevronRight className="h-4 w-4" />
              </Button>
            )}
          </div>
        </>
      ) : null}
    </div>
  );
}
