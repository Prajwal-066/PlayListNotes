package com.pw.playlist_notes.repository;

import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import com.pw.playlist_notes.model.videos;

public interface VideoRepository extends JpaRepository<videos, Long> {
        List<videos>findByPlaylistIdOrderByPositionAsc(Long playlistId);

            @Modifying
    @Query("DELETE FROM videos v WHERE v.playlist.id = :playlistId")
    void deleteAllByPlaylistId(@Param("playlistId") Long playlistId);
}
