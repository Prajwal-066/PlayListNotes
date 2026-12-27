package com.pw.playlist_notes.controller;

import java.util.List;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import com.pw.playlist_notes.dto.PlaylistSummaryResponse;
import com.pw.playlist_notes.dto.*;
// import com.pw.playlist_notes.model.Playlist;
import com.pw.playlist_notes.service.PlaylistService;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;

@RestController
@RequestMapping("/api/playlists")
@RequiredArgsConstructor
public class PlaylistController {
    private final PlaylistService playlistService;

    @PostMapping
    public ResponseEntity<PlaylistSummaryResponse>createPlaylist(
        @Valid @RequestBody CreatePlaylistRequest request)
        {
            PlaylistSummaryResponse created = playlistService.createPlaylist(request.url());
            return ResponseEntity.status(HttpStatus.CREATED).body(created);
        }

    @GetMapping
    public List<PlaylistSummaryResponse>
     getPlaylists(){
        return playlistService.getAllPlaylists();
    }

    @GetMapping("/{id}")
    public PlaylistDetailResponse getPlaylist(@PathVariable Long id){
        return playlistService.getPlaylistById(id);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deletePlaylist(@PathVariable Long id){
        playlistService.deletePlaylist(id);
    }
   
}
