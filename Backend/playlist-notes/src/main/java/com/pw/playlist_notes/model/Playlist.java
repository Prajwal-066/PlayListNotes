package com.pw.playlist_notes.model;

import jakarta.persistence.*;
import lombok.*;
import java.time.Instant;

@Entity
@Table(name = "playlists")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder

public class Playlist {
    @Id
    @GeneratedValue(strategy=GenerationType.IDENTITY)
    private Long id;

    @Column(nullable=false, columnDefinition = "TEXT")
    private String url;

    @Column(length=500)
    private String title;

    @Enumerated(EnumType.STRING)
    @Column(nullable=false, length=20)
    private JobStatus status;

    @Column(name="total_videos", nullable = false)
    private int total_videos;

     @Column(name="done_videos", nullable = false)
    private int done_videos;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;


     @PrePersist
    void onCreate() {
        if (createdAt == null) {
            createdAt = Instant.now();
        }
        if (status == null) {
            status = JobStatus.QUEUED;
        }
    }

    
}
