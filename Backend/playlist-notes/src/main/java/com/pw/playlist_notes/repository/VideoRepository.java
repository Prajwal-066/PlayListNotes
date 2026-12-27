package com.pw.playlist_notes.repository;

import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;

import com.pw.playlist_notes.model.videos;

public interface VideoRepository extends JpaRepository<videos, Long> {
        List<videos>findByPlaylistIdOrderByPositionAsc(Long playlistId);
}
