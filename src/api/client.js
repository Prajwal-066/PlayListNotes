// Switch between real backend requests and fake local data with one env flag
const USE_MOCK = import.meta.env.VITE_USE_MOCK === 'true';

// In local dev without VITE_API_BASE_URL set, use relative paths so the Vite proxy forwards "/api" to localhost:8080 without CORS errors
const RAW_BASE_URL = import.meta.env.VITE_API_BASE_URL;
const API_BASE_URL = (
  RAW_BASE_URL !== undefined && RAW_BASE_URL !== ''
    ? RAW_BASE_URL
    : import.meta.env.DEV
      ? ''
      : 'http://localhost:8080'
).replace(/\/+$/, '');

// ---------------------------------------------------------------------------
// Real HTTP client (uses plain fetch)
// ---------------------------------------------------------------------------

async function request(path, options = {}) {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
    ...options,
  });

  if (response.status === 204) {
    return null;
  }

  let data = null;
  const contentType = response.headers.get('content-type') || '';
  if (contentType.includes('application/json')) {
    data = await response.json();
  }

  if (!response.ok) {
    // Show the human-readable error message from the backend when available
    const message = data?.message || `Request failed with status ${response.status}`;
    throw new Error(message);
  }

  return data;
}

const realApi = {
  createPlaylist(url) {
    return request('/api/playlists', {
      method: 'POST',
      body: JSON.stringify({ url }),
    });
  },

  getPlaylists() {
    return request('/api/playlists');
  },

  getPlaylist(id) {
    return request(`/api/playlists/${id}`);
  },

  getVideoNote(videoId) {
    return request(`/api/videos/${videoId}/note`);
  },

  retryVideo(videoId) {
    return request(`/api/videos/${videoId}/retry`, {
      method: 'POST',
    });
  },

  deletePlaylist(id) {
    return request(`/api/playlists/${id}`, {
      method: 'DELETE',
    });
  },
};

// ---------------------------------------------------------------------------
// Mock API client (used when VITE_USE_MOCK=true; never touches the network)
// ---------------------------------------------------------------------------

let nextPlaylistId = 3;
let nextVideoId = 200;

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function buildSampleMarkdown(video) {
  return `# ${video.title}

## Overview
These study notes were generated automatically from the video transcript. They highlight the core ideas, examples, and practical takeaways.

## Key Concepts
- **Core mental model**: Break complex problems into small, composable steps before optimizing.
- **Trade-offs matter**: Every design choice balances simplicity, performance, and maintainability.
- **Verify early**: Test assumptions with small examples before scaling up.

## Code Example
\`\`\`java
public class NoteSummary {
    public static void main(String[] args) {
        var topics = java.util.List.of("Subtitles", "Chunking", "LLM Notes");
        topics.forEach(System.out::println);
    }
}
\`\`\`

## Quick Comparison

| Aspect | Naive Approach | Recommended Approach |
| :--- | :--- | :--- |
| Clarity | Hard to follow | Structured with headings |
| Review speed | Slow re-watch | Skimmable in 2 minutes |
| Retention | Low | High with examples |

> **Takeaway:** Revisit this section after practicing the example above to lock in the concepts.
`;
}

// Seeded playlists so the user can explore the UI right away in mock mode
const mockPlaylists = [
  {
    id: 2,
    url: 'https://www.youtube.com/playlist?list=PLmockJavaStreams2026',
    title: 'Java Streams & Concurrency',
    status: 'RUNNING',
    totalVideos: 5,
    doneVideos: 2,
    createdAt: new Date(Date.now() - 1000 * 60 * 12).toISOString(),
    videos: [
      {
        id: 101,
        youtubeId: 'jS1a01',
        title: '1. Introduction to Java Streams',
        position: 1,
        status: 'DONE',
        errorMessage: null,
      },
      {
        id: 102,
        youtubeId: 'jS1a02',
        title: '2. Map, Filter, and Reduce Patterns',
        position: 2,
        status: 'DONE',
        errorMessage: null,
      },
      {
        id: 103,
        youtubeId: 'jS1a03',
        title: '3. Collectors and Grouping By',
        position: 3,
        status: 'FAILED',
        errorMessage: 'Subtitles unavailable for this video. Try retrying.',
      },
      {
        id: 104,
        youtubeId: 'jS1a04',
        title: '4. Parallel Streams Pitfalls',
        position: 4,
        status: 'RUNNING',
        errorMessage: null,
      },
      {
        id: 105,
        youtubeId: 'jS1a05',
        title: '5. Virtual Threads in Practice',
        position: 5,
        status: 'QUEUED',
        errorMessage: null,
      },
    ],
  },
  {
    id: 1,
    url: 'https://www.youtube.com/playlist?list=PLmockSystemDesign2026',
    title: 'System Design Fundamentals',
    status: 'DONE',
    totalVideos: 3,
    doneVideos: 3,
    createdAt: new Date(Date.now() - 1000 * 60 * 60 * 24 * 2).toISOString(),
    videos: [
      {
        id: 11,
        youtubeId: 'sd01',
        title: '1. Caching Strategies & Eviction Policies',
        position: 1,
        status: 'DONE',
        errorMessage: null,
      },
      {
        id: 12,
        youtubeId: 'sd02',
        title: '2. Load Balancing & Consistent Hashing',
        position: 2,
        status: 'DONE',
        errorMessage: null,
      },
      {
        id: 13,
        youtubeId: 'sd03',
        title: '3. Message Queues & Backpressure',
        position: 3,
        status: 'DONE',
        errorMessage: null,
      },
    ],
  },
];

// Keep playlist summary counts in sync whenever any of its videos change status
function recalculatePlaylist(playlist) {
  const doneCount = playlist.videos.filter((v) => v.status === 'DONE').length;
  const hasActive = playlist.videos.some((v) => v.status === 'QUEUED' || v.status === 'RUNNING');
  const hasFailed = playlist.videos.some((v) => v.status === 'FAILED');

  playlist.doneVideos = doneCount;
  playlist.totalVideos = playlist.videos.length;

  if (hasActive) {
    playlist.status = 'RUNNING';
  } else if (hasFailed) {
    playlist.status = 'FAILED';
  } else {
    playlist.status = 'DONE';
  }
}

// Gradually move a playlist's videos through QUEUED -> RUNNING -> DONE (with one optional failure to test Retry)
function simulatePlaylistProgress(playlistId, failVideoIndex = -1) {
  const timer = setInterval(() => {
    const playlist = mockPlaylists.find((p) => p.id === playlistId);
    if (!playlist) {
      clearInterval(timer);
      return;
    }

    const runningVideo = playlist.videos.find((v) => v.status === 'RUNNING');
    if (runningVideo) {
      const idx = playlist.videos.indexOf(runningVideo);
      if (idx === failVideoIndex) {
        runningVideo.status = 'FAILED';
        runningVideo.errorMessage = 'LLM request timed out while summarizing transcript.';
      } else {
        runningVideo.status = 'DONE';
        runningVideo.errorMessage = null;
      }
      recalculatePlaylist(playlist);
      return;
    }

    const nextQueued = playlist.videos.find((v) => v.status === 'QUEUED');
    if (nextQueued) {
      nextQueued.status = 'RUNNING';
      recalculatePlaylist(playlist);
      return;
    }

    recalculatePlaylist(playlist);
    clearInterval(timer);
  }, 2200);
}

// Kick off simulated progress for the seeded RUNNING playlist right away
simulatePlaylistProgress(2);

function toPlaylistSummary(playlist) {
  return {
    id: playlist.id,
    url: playlist.url,
    title: playlist.title,
    status: playlist.status,
    totalVideos: playlist.totalVideos,
    doneVideos: playlist.doneVideos,
    createdAt: playlist.createdAt,
  };
}

const mockApi = {
  async createPlaylist(url) {
    await wait(350);
    const id = nextPlaylistId++;
    const titles = [
      '1. Course Setup & Overview',
      '2. Core Building Blocks',
      '3. Handling Edge Cases',
      '4. Performance & Scaling',
      '5. Final Project Walkthrough',
    ];

    const videos = titles.map((title, index) => ({
      id: nextVideoId++,
      youtubeId: `mock_${id}_${index + 1}`,
      title,
      position: index + 1,
      status: index === 0 ? 'RUNNING' : 'QUEUED',
      errorMessage: null,
    }));

    const newPlaylist = {
      id,
      url,
      title: `Playlist #${id} — Study Notes`,
      status: 'RUNNING',
      totalVideos: videos.length,
      doneVideos: 0,
      createdAt: new Date().toISOString(),
      videos,
    };

    // Put newest playlist at the top of the list
    mockPlaylists.unshift(newPlaylist);

    // Intentionally fail the 3rd video so the Retry button can always be tested
    simulatePlaylistProgress(id, 2);

    return toPlaylistSummary(newPlaylist);
  },

  async getPlaylists() {
    await wait(250);
    return mockPlaylists.map(toPlaylistSummary);
  },

  async getPlaylist(id) {
    await wait(200);
    const numericId = Number(id);
    const playlist = mockPlaylists.find((p) => p.id === numericId);
    if (!playlist) {
      throw new Error('Playlist not found.');
    }
    recalculatePlaylist(playlist);
    return {
      ...toPlaylistSummary(playlist),
      videos: playlist.videos.map((v) => ({ ...v })),
    };
  },

  async getVideoNote(videoId) {
    await wait(200);
    const numericId = Number(videoId);
    for (const playlist of mockPlaylists) {
      const video = playlist.videos.find((v) => v.id === numericId);
      if (video) {
        if (video.status !== 'DONE') {
          throw new Error('This note is not ready yet.');
        }
        return {
          videoId: video.id,
          title: video.title,
          markdown: buildSampleMarkdown(video),
          generatedAt: new Date().toISOString(),
        };
      }
    }
    throw new Error('Video note not found.');
  },

  async retryVideo(videoId) {
    await wait(250);
    const numericId = Number(videoId);
    for (const playlist of mockPlaylists) {
      const video = playlist.videos.find((v) => v.id === numericId);
      if (video) {
        video.status = 'RUNNING';
        video.errorMessage = null;
        recalculatePlaylist(playlist);

        // Simulate the retried video finishing cleanly after a short delay
        setTimeout(() => {
          video.status = 'DONE';
          video.errorMessage = null;
          recalculatePlaylist(playlist);
        }, 2500);

        return { ...video };
      }
    }
    throw new Error('Video not found.');
  },

  async deletePlaylist(id) {
    await wait(200);
    const numericId = Number(id);
    const index = mockPlaylists.findIndex((p) => p.id === numericId);
    if (index === -1) {
      throw new Error('Playlist not found.');
    }
    mockPlaylists.splice(index, 1);
    return null;
  },
};

export const apiClient = USE_MOCK ? mockApi : realApi;
export const isMockMode = USE_MOCK;
