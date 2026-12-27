package com.pw.playlist_notes.dto;

import java.time.Instant;

public record NoteResponse(
    Long videoId,
    String title,
    String markdown,
    Instant generatedAt
) {
    
}
