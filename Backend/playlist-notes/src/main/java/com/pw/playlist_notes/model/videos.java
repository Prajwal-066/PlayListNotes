package com.pw.playlist_notes.model;

import jakarta.persistence.*;
import lombok.*;

@Entity
@Table(
    name = "videos",
    uniqueConstraints = @UniqueConstraint(columnNames = {"playlist_id", "youtube_id"})
)
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder

public class videos {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "playlist_id", nullable = false)
    private Playlist playlist;

    @Column(name = "youtube_id", nullable = false, length = 32)
    private String youtubeId;

     @Column(nullable = false, length = 500)
    private String title;

    @Column(nullable = false)
    private int position;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private JobStatus status;

    @Column(name = "error_message", columnDefinition = "TEXT")
    private String errorMessage;

    @PrePersist
    void onCreate(){
        if(status == null){
            status = JobStatus.QUEUED;
        }
    }
}
