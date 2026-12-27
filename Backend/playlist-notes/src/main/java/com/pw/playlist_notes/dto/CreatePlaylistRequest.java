package com.pw.playlist_notes.dto;

import jakarta.validation.constraints.NotBlank;

public record CreatePlaylistRequest(@NotBlank(message = "Playlist URL is Required") String url) {}


