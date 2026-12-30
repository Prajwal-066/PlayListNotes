package com.pw.playlist_notes.repository;

import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;

import com.pw.playlist_notes.model.Playlist;

public interface PlaylistRepository extends JpaRepository<Playlist, Long> {
    List<Playlist> findAllOrderByCreatedAtDesc();
}
