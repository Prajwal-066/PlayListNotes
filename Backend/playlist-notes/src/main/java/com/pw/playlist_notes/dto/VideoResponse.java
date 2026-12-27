package com.pw.playlist_notes.dto;

import com.pw.playlist_notes.model.JobStatus;

/**
 * VideoResponse
 */
public record VideoResponse(
    Long id,
    String youtubeId,
    String title,
    int position,
    JobStatus status,
    String errorMessage

) {

}
