package com.pw.playlist_notes.dto;

import java.time.Instant;
import java.util.List;

import com.pw.playlist_notes.model.JobStatus;

public record PlaylistDetailResponse(
        Long id,
        String url,
        String title,
        JobStatus status,
        int totalVideos,
        int doneVideos,
        Instant createdAt,
        List<VideoResponse> videos
) {
    
}
