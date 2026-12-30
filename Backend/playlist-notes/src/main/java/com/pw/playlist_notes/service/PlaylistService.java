package com.pw.playlist_notes.service;

import java.util.List;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.pw.playlist_notes.dto.*;
import com.pw.playlist_notes.model.JobStatus;
import com.pw.playlist_notes.model.Playlist;
import com.pw.playlist_notes.model.videos;
import com.pw.playlist_notes.repository.PlaylistRepository;
import com.pw.playlist_notes.repository.VideoRepository;

import com.pw.playlist_notes.repository.NoteRepository;
import com.pw.playlist_notes.repository.PlaylistRepository;
import com.pw.playlist_notes.repository.VideoRepository;

import lombok.RequiredArgsConstructor;

@Service
@RequiredArgsConstructor

public class PlaylistService {

    private final PlaylistRepository P;
    private final VideoRepository videoRepository;
     private final NoteRepository noteRepository;

    @Transactional
    public  PlaylistSummaryResponse createPlaylist(String url){
        Playlist playlist = Playlist.builder()
                .url(url)
                .title("Pending playlist...")
                .status(JobStatus.QUEUED)
                .total_videos(0)
                .done_videos(0)
                .build();

        Playlist saved = P.save(playlist);

        return toSummary(saved);
            
    }

    @Transactional(readOnly = true)
    public List<PlaylistSummaryResponse>getAllPlaylists(){
        return P.findAllOrderByCreatedAtDesc()
                                .stream()
                                .map(this::toSummary)
                                .toList();
    }

     @Transactional(readOnly = true)
    public PlaylistDetailResponse getPlaylistById(Long id) {
        Playlist playlist = P.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("Playlist not found: " + id));

        List<VideoResponse> videoList = videoRepository
                .findByPlaylistIdOrderByPositionAsc(id)
                .stream()
                .map(this::toVideoResponse)
                .toList();

        return new PlaylistDetailResponse(
                playlist.getId(),
                playlist.getUrl(),
                playlist.getTitle(),
                playlist.getStatus(),
                playlist.getTotal_videos(),
                playlist.getDone_videos(),
                playlist.getCreatedAt(),
                videoList
        );
    }

    @Transactional
    public void deletePlaylist(Long id) {
        if (!P.existsById(id)) {
            throw new IllegalArgumentException("Playlist not found: " + id);
        }
        P.deleteById(id);

        noteRepository.deleteAllByPlaylistId(id);
        videoRepository.deleteAllByPlaylistId(id);
        P.deleteById(id);
    }

    @Transactional
    public void recalculateStatus(Long playlistId) {
        Playlist playlist = P.findById(playlistId)
                .orElseThrow(() -> new IllegalArgumentException("Playlist not found: " + playlistId));

        List<videos> allVideos = videoRepository.findByPlaylistIdOrderByPositionAsc(playlistId);

        if (allVideos.isEmpty()) {
            playlist.setTotal_videos(0);
            playlist.setDone_videos(0);
            playlist.setStatus(JobStatus.QUEUED);
            P.save(playlist);
            return;
        }

        int doneCount = (int) allVideos.stream()
                .filter(v -> v.getStatus() == JobStatus.DONE)
                .count();
        boolean hasActive = allVideos.stream()
                .anyMatch(v -> v.getStatus() == JobStatus.QUEUED || v.getStatus() == JobStatus.RUNNING);
        boolean hasFailed = allVideos.stream()
                .anyMatch(v -> v.getStatus() == JobStatus.FAILED);

        playlist.setTotal_videos(allVideos.size());
        playlist.setDone_videos(doneCount);

        if (hasActive) {
            playlist.setStatus(JobStatus.RUNNING);
        } else if (hasFailed) {
            playlist.setStatus(JobStatus.FAILED);
        } else {
            playlist.setStatus(JobStatus.DONE);
        }

        P.save(playlist);
    }

     private PlaylistSummaryResponse toSummary(Playlist p){
        return new PlaylistSummaryResponse(
            p.getId(),
            p.getUrl(),
            p.getTitle(),
            p.getStatus(),
            p.getTotal_videos(),
            p.getDone_videos(),
            p.getCreatedAt()

        );
     }

       private VideoResponse toVideoResponse(videos v) {
        return new VideoResponse(
                v.getId(),
                v.getYoutubeId(),
                v.getTitle(),
                v.getPosition(),
                v.getStatus(),
                v.getErrorMessage()
        );
    }

}
