package com.pw.playlist_notes.repository;

import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import com.pw.playlist_notes.model.Notes;

public interface NoteRepository extends JpaRepository<Notes, Long> {
    Optional<Notes> findByVideoId(Long videoId);

    @Modifying
    @Query("DELETE FROM Notes n WHERE n.video.playlist.id = :playlistId")
    void deleteAllByPlaylistId(@Param("playlistId") Long playlistId);
}
