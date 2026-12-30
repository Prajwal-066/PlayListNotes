package com.pw.playlist_notes.service;

import org.springframework.stereotype.Service;

import com.pw.playlist_notes.dto.NoteResponse;
import com.pw.playlist_notes.dto.VideoResponse;
import com.pw.playlist_notes.model.JobStatus;
import com.pw.playlist_notes.model.Notes;
import com.pw.playlist_notes.model.videos;
import org.springframework.transaction.annotation.Transactional;
import com.pw.playlist_notes.repository.NoteRepository;
import com.pw.playlist_notes.repository.VideoRepository;

// import jakarta.transaction.Transactional;
import lombok.RequiredArgsConstructor;

@Service
@RequiredArgsConstructor
public class VideoService {
    private final VideoRepository vr;
    private final NoteRepository nr;
    private final PlaylistService ps;

    @Transactional(readOnly = true)
    public NoteResponse getVideoNote(Long videoId) {
        Notes note = nr.findByVideoId(videoId)
                .orElseThrow(() -> new IllegalArgumentException("Notes not found for video: " + videoId));

        videos video = note.getVideo();

        return new NoteResponse(
                video.getId(),
                video.getTitle(),
                note.getMarkdown(),
                note.getGeneratedAt());
    }

    @Transactional
    public VideoResponse retryVideo(Long videoId) {
        videos video = vr.findById(videoId)
                .orElseThrow(() -> new IllegalArgumentException("Video not found: " + videoId));

        video.setStatus(JobStatus.QUEUED);

        if (video.getStatus() != JobStatus.FAILED) {
            throw new IllegalStateException(
                    "Only FAILED videos can be retried (current status: " + video.getStatus() + ")");
        }
        video.setErrorMessage(null);

        videos saved = vr.save(video);

        ps.recalculateStatus(video.getPlaylist().getId());

        return new VideoResponse(
                saved.getId(),
                saved.getYoutubeId(),
                saved.getTitle(),
                saved.getPosition(),
                saved.getStatus(),
                saved.getErrorMessage());

    }
}
