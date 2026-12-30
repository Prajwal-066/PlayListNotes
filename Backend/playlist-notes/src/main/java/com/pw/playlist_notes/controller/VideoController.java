package com.pw.playlist_notes.controller;

import org.springframework.http.HttpStatus;
// import org.springframework.http.HttpStatusCode;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.pw.playlist_notes.dto.NoteResponse;
import com.pw.playlist_notes.dto.VideoResponse;
import com.pw.playlist_notes.service.VideoService;

import lombok.RequiredArgsConstructor;

@RestController
@RequestMapping("/api/videos")
@RequiredArgsConstructor
public class VideoController {
    private final VideoService vs;

    
    @GetMapping("/{id}/note")
    public NoteResponse getVideoNote(@PathVariable Long id){
        return vs.getVideoNote(id);
    }

    @PostMapping("/{id}/retry")
    public ResponseEntity<VideoResponse> retryVideo(@PathVariable Long id){
        VideoResponse updated = vs.retryVideo(id);

        return ResponseEntity.status(HttpStatus.ACCEPTED).body(updated);
    }
}
