package com.pw.playlist_notes.dto;

import java.time.Instant;

import com.pw.playlist_notes.model.JobStatus;

public record PlaylistSummaryResponse(
        Long id,
        String url,
        String title,
        JobStatus status,
        int totalVideos,
        int doneVideos,
        Instant createdAt
) {}
    

