# PlaylistNotes — Backend Architecture & Interview Notes

A complete, codebase-grounded guide to every concept, tool, library, annotation, design choice, and trade-off in the **PlaylistNotes Spring Boot backend** (`Backend/playlist-notes/`).

---

## Table of Contents

1. [30-Second Interview Pitch](#1-30-second-interview-pitch)
2. [Current Implementation Status](#2-current-implementation-status)
3. [Architecture & Request Lifecycle](#3-architecture--request-lifecycle)
4. [Package & File Structure](#4-package--file-structure)
5. [Tech Stack, Tools & Libraries Deep Dive](#5-tech-stack-tools--libraries-deep-dive)
6. [Database Schema, Entities & State Machine](#6-database-schema-entities--state-machine)
7. [DTO Pattern & Java Records](#7-dto-pattern--java-records)
8. [REST API Contract & HTTP Status Codes](#8-rest-api-contract--http-status-codes)
9. [Service Layer & Transactions (`PlaylistService`)](#9-service-layer--transactions-playlistservice)
10. [Configuration Explained (`application.properties`)](#10-configuration-explained-applicationproperties)
11. [Frontend–Backend Integration & CORS](#11-frontendbackend-integration--cors)
12. [Known Issues & What to Improve (Code Review)](#12-known-issues--what-to-improve-code-review)
13. [Interview Q&A Cheatsheet](#13-interview-qa-cheatsheet)
14. [Quick Annotation & Term Glossary](#14-quick-annotation--term-glossary)

---

## 1. 30-Second Interview Pitch

> "I'm building the backend for **PlaylistNotes**, a web app that takes a YouTube playlist URL, tracks per-video note-generation jobs asynchronously (`QUEUED → RUNNING → DONE / FAILED`), and serves structured Markdown study notes to a React frontend.
>
> The backend uses **Java 21**, **Spring Boot 4**, **Spring Web MVC**, **Spring Data JPA / Hibernate**, **PostgreSQL**, **Jakarta Bean Validation**, **Lombok**, and **Flyway** (configured for migrations). It follows a clean **layered architecture** — `Controller → Service → Repository → PostgreSQL` — uses **Java `record` DTOs** so JPA entities are never leaked over HTTP, enforces **constructor injection** and **transactional boundaries** (`@Transactional` / `readOnly = true`), and disables Open-Session-in-View (`open-in-view=false`) to prevent accidental lazy-loading queries during JSON serialization."

---

## 2. Current Implementation Status

Be honest and precise in interviews about what is **implemented today** vs. what is **planned next**:

| Layer / Feature | Status | Details |
| :--- | :--- | :--- |
| Spring Boot app & Maven build | Done | Spring Boot `4.2.1`, Java `21`, Maven Wrapper (`mvnw`) |
| JPA Entities (`Playlist`, `videos`, `Notes`, `JobStatus`) | Done | All 3 tables + status enum modeled with relationships & constraints |
| Repositories (`PlaylistRepository`, `VideoRepository`) | Partial | `NoteRepository` not created yet; `PlaylistRepository` query method needs `OrderBy` fix |
| DTOs (all 6 Java `record` types) | Done | `CreatePlaylistRequest`, `PlaylistSummaryResponse`, `PlaylistDetailResponse`, `VideoResponse`, `NoteResponse`, `ErrorResponse` |
| Service (`PlaylistService`) | Done (CRUD + status rollup) | Create, list, get detail, delete, `recalculateStatus()` |
| REST API (`PlaylistController`) | Partial | `POST`, `GET` (all), `GET /{id}`, `DELETE /{id}` implemented; note & retry endpoints pending |
| Global Exception Handler (`@RestControllerAdvice`) | Pending | `ErrorResponse` DTO exists, but no handler maps exceptions to 404/400 yet |
| Flyway DB Migrations | Pending | Dependencies present, `spring.flyway.enabled=false`, no `db/migration/*.sql` files yet |
| Async Note Generation Worker (YouTube + LLM) | Pending | Playlists are currently saved in `QUEUED` state; background pipeline comes next |
| Unit & Integration Tests | Minimal | Only default `contextLoads()` test in `PlaylistNotesApplicationTests` |

---

## 3. Architecture & Request Lifecycle

The backend uses the classic **N-tier / Layered Architecture** so each layer has a single responsibility and stays easy to test and evolve:

```text
+--------------------------------------------+
|           React Frontend (Vite)            |
|               fetch() / JSON               |
+--------------------------------------------+
                   |  ^
      HTTP Request |  | HTTP Response
      (JSON + URL) |  | (Status + JSON DTO)
                   v  |
+--------------------------------------------+
|              Controller Layer              |
|             PlaylistController             |
|    @RestController  |  @Valid  |  DTOs     |
+--------------------------------------------+
                   |  ^
     Validated DTO |  | Response DTO
                   v  |
+--------------------------------------------+
|               Service Layer                |
|              PlaylistService               |
|     @Transactional  |  Business Logic      |
|           Entity <-> DTO Mapping           |
+--------------------------------------------+
                   |  ^
          Entities |  | Entities / Optional
                   v  |
+--------------------------------------------+
|             Repository Layer               |
|   PlaylistRepository  |  VideoRepository   |
|              Spring Data JPA               |
+--------------------------------------------+
                   |  ^
   SQL (Hibernate  |  | ResultSet
      + HikariCP)  |  | via PostgreSQL JDBC
                   v  |
+--------------------------------------------+
|            PostgreSQL Database             |
|               playlist_notes               |
|       [playlists]  [videos]  [notes]       |
+--------------------------------------------+
```

### Separation of Responsibilities

| Layer | Package | Responsibility | Should NOT do |
| :--- | :--- | :--- | :--- |
| **Controller** | `controller` | HTTP routing, parsing path/body, triggering `@Valid`, returning HTTP status codes & DTOs | Business logic, direct DB queries |
| **Service** | `service` | Business rules, transactions (`@Transactional`), orchestrating repositories, entity ↔ DTO mapping | HTTP concerns (`HttpStatus`, `ResponseEntity`) |
| **Repository** | `repository` | Data access (CRUD, queries) via Spring Data JPA | Business logic, HTTP logic |
| **Model (Entity)** | `model` | Represents database tables, columns, relationships, and lifecycle hooks | Be returned directly in REST responses |
| **DTO** | `dto` | Immutable API request/response contracts (Java `record`s) with validation rules | Hold JPA annotations or DB state |

### Trace of a Request: `POST /api/playlists`

1. Client sends `POST /api/playlists` with JSON body `{ "url": "https://youtube.com/playlist?list=..." }`.
2. **Embedded Tomcat** receives the HTTP request and dispatches it to Spring's **`DispatcherServlet`**.
3. `DispatcherServlet` matches `@RequestMapping("/api/playlists")` + `@PostMapping` on `PlaylistController.createPlaylist()`.
4. **Jackson** deserializes the JSON body into a `CreatePlaylistRequest` Java record.
5. **Jakarta Validation** (`@Valid`) checks `@NotBlank` on `url`. If blank/missing, Spring rejects the request with `400 Bad Request` before the method executes.
6. Controller calls `playlistService.createPlaylist(request.url())`.
7. Spring's **AOP transaction proxy** opens a database transaction because of `@Transactional`.
8. `PlaylistService` builds a `Playlist` entity with status `QUEUED`, `total_videos = 0`, `done_videos = 0`, and calls `P.save(playlist)`.
9. `@PrePersist` runs automatically before the SQL `INSERT`, setting `createdAt = Instant.now()` (and defaulting `status` if null).
10. Hibernate executes `INSERT INTO playlists (...) VALUES (...)` against PostgreSQL; `GenerationType.IDENTITY` retrieves the auto-generated `id`.
11. Service maps the saved `Playlist` entity to an immutable `PlaylistSummaryResponse` record.
12. Transaction commits when the service method returns cleanly.
13. Controller wraps it in `ResponseEntity.status(HttpStatus.CREATED).body(created)` → returns `201 Created` with serialized JSON.

---

## 4. Package & File Structure

```text
Backend/playlist-notes/
├── pom.xml                                  # Maven build config, Java version, dependencies, plugins
├── mvnw / mvnw.cmd                          # Maven Wrapper (consistent Maven version for every dev)
└── src/
    ├── main/
    │   ├── java/com/pw/playlist_notes/
    │   │   ├── PlaylistNotesApplication.java    # Entry point (@SpringBootApplication)
    │   │   ├── controller/
    │   │   │   └── PlaylistController.java      # REST endpoints under /api/playlists
    │   │   ├── service/
    │   │   │   └── PlaylistService.java         # Business logic, transactions, DTO mapping
    │   │   ├── repository/
    │   │   │   ├── PlaylistRepository.java      # JpaRepository<Playlist, Long>
    │   │   │   └── VideoRepository.java         # JpaRepository<videos, Long>
    │   │   ├── model/
    │   │   │   ├── JobStatus.java               # Enum: QUEUED, RUNNING, DONE, FAILED
    │   │   │   ├── Playlist.java                # @Entity -> playlists table
    │   │   │   ├── videos.java                  # @Entity -> videos table
    │   │   │   └── Notes.java                   # @Entity -> notes table
    │   │   └── dto/
    │   │       ├── CreatePlaylistRequest.java   # Input DTO with @NotBlank
    │   │       ├── PlaylistSummaryResponse.java # List / create response DTO
    │   │       ├── PlaylistDetailResponse.java  # Detail response with List<VideoResponse>
    │   │       ├── VideoResponse.java           # Single video metadata DTO
    │   │       ├── NoteResponse.java            # Video note markdown DTO (ready for future endpoint)
    │   │       └── ErrorResponse.java           # Standard { "message": "..." } error DTO
    │   └── resources/
    │       └── application.properties           # Datasource, JPA/Hibernate, and Flyway config
    └── test/
        └── java/com/pw/playlist_notes/
            └── PlaylistNotesApplicationTests.java # Smoke test (@SpringBootTest)
```

---

## 5. Tech Stack, Tools & Libraries Deep Dive

Every dependency below comes directly from [pom.xml](file:///c:/Users/Prajwal/OneDrive/Desktop/playlist-notes%20(Project_1)/Backend/playlist-notes/pom.xml).

### 5.1 Java 21 (LTS)
- **What it is:** The latest long-term-support Java release configured via `<java.version>21</java.version>`.
- **Features actually used in this backend:**
  - **`record` classes** (all 6 DTOs) — concise, immutable data carriers with automatic constructor, getters (`url()`, `id()`), `equals()`, `hashCode()`, and `toString()`.
  - **`java.time.Instant`** — UTC timestamp representation (preferred over legacy `java.util.Date` because it's immutable and timezone-safe).
  - **Stream API + `.toList()`** — clean functional transformations in `PlaylistService` (`.stream().map(...).toList()`, `.filter(...).count()`, `.anyMatch(...)`).
- **Interview bonus:** Java 21 also brings **Virtual Threads** (Project Loom), which are ideal if we later add concurrent I/O-bound YouTube subtitle fetching and LLM API calls.

### 5.2 Spring Boot `4.2.1`
- **What it is:** Opinionated framework built on Spring that eliminates boilerplate configuration.
- **Key concepts:**
  - **`spring-boot-starter-parent`:** Manages compatible dependency versions (BOM) and default plugin config so you don't need version numbers on every dependency.
  - **`@SpringBootApplication`:** Meta-annotation combining `@Configuration`, `@EnableAutoConfiguration`, and `@ComponentScan` (scans `com.pw.playlist_notes` and all subpackages).
  - **Auto-configuration:** Inspects the classpath and automatically configures beans (e.g., sees PostgreSQL driver + DataSource URL → configures `HikariCP` connection pool, `EntityManagerFactory`, `PlatformTransactionManager`).
  - **Spring Boot 4 starter modularization:** Notice this project uses `spring-boot-starter-webmvc` (and `spring-boot-starter-webmvc-test`, `spring-boot-starter-flyway`, etc.) instead of the older monolithic `spring-boot-starter-web` / single `spring-boot-starter-test`.

### 5.3 Maven & Maven Wrapper (`mvnw` / `mvnw.cmd`)
- **What it is:** Build automation and dependency management tool driven by `pom.xml`.
- **Why Maven Wrapper matters:** Anyone cloning the repo can run `./mvnw spring-boot:run` or `.\mvnw.cmd test` without manually installing the exact Maven version.
- **Build plugins in `pom.xml`:**
  - `spring-boot-maven-plugin` — packages the app into an executable "fat JAR" (including embedded Tomcat and dependencies).
  - `maven-compiler-plugin` — explicitly configures **Lombok** inside `<annotationProcessorPaths>` for both `compile` and `testCompile` phases so Lombok generates code before compilation finishes (required in modern JDKs / Maven compiler setups).

### 5.4 Spring Web MVC (`spring-boot-starter-webmvc`)
- **What it includes:** Embedded **Tomcat** server, Spring MVC (`DispatcherServlet`), and **Jackson** (JSON serialization/deserialization).
- **Annotations used in `PlaylistController`:**
  - `@RestController` = `@Controller` + `@ResponseBody` (return values are serialized directly to JSON instead of resolving an HTML view).
  - `@RequestMapping("/api/playlists")` — base path for all endpoints in the controller.
  - `@PostMapping`, `@GetMapping`, `@GetMapping("/{id}")`, `@DeleteMapping("/{id}")` — map HTTP methods + paths.
  - `@PathVariable Long id` — extracts `{id}` from the URL path and converts it to `Long`.
  - `@RequestBody` — deserializes HTTP JSON body into the Java parameter.
  - `ResponseEntity<T>` — gives full control over status code, headers, and body (used in `createPlaylist` to return `201 Created`).
  - `@ResponseStatus(HttpStatus.NO_CONTENT)` — declaratively sets `204 No Content` for `DELETE`.

### 5.5 Jakarta Bean Validation (`spring-boot-starter-validation`)
- **What it is:** Standard Java validation API (backed by **Hibernate Validator**).
- **Used in:**
  - `CreatePlaylistRequest`: `@NotBlank(message = "Playlist URL is Required") String url` (rejects `null`, `""`, and whitespace-only `"   "` strings).
  - `PlaylistController`: `@Valid` triggers validation right after JSON deserialization.
- **Why validate at the controller boundary?** Fail fast — invalid requests never reach the service or database layer.
- **Interview tip:** `@NotNull` allows `""`; `@NotEmpty` allows `"   "`; **`@NotBlank`** rejects all three (best for required strings).

### 5.6 Spring Data JPA & Hibernate (`spring-boot-starter-data-jpa`)
- **What each layer does:**
  - **JPA (Jakarta Persistence API):** The *specification* (interfaces & annotations like `@Entity`, `@Id`, `@ManyToOne`).
  - **Hibernate:** The *implementation* (ORM engine that translates Java objects/operations into SQL statements).
  - **Spring Data JPA:** Abstraction *on top of JPA* that generates repository implementations at runtime from interfaces like `extends JpaRepository<Playlist, Long>`.
- **Built-in features used:**
  - `JpaRepository<Entity, ID>` gives `save()`, `findById()`, `findAll()`, `existsById()`, `deleteById()`, pagination, and sorting for free.
  - **Derived query methods:** Spring parses method names into JPQL/SQL — e.g. `findByPlaylistIdOrderByPositionAsc(Long playlistId)` traverses `video.playlist.id` and orders by `position ASC`.
  - **Connection Pooling:** Spring Boot auto-configures **HikariCP** by default so DB connections are reused instead of reopened per request.

### 5.7 PostgreSQL (`org.postgresql:postgresql`)
- **What it is:** Production-grade relational database (RDBMS), running at `jdbc:postgresql://localhost:5432/playlist_notes`.
- **Why `<scope>runtime</scope>`?** Your Java code compiles against standard **JDBC/JPA** interfaces, not PostgreSQL-specific classes — the driver is only needed when the app runs.
- **Why a relational DB fits this project:** Clear parent–child hierarchy (`Playlist 1:N Videos 1:1 Note`), foreign key integrity, unique constraints (`(playlist_id, youtube_id)`), and ACID transactions for job status updates.

### 5.8 Flyway (`spring-boot-starter-flyway`, `flyway-database-postgresql`)
- **What it is:** Version-controlled database schema migration tool (think "Git for your SQL schema").
- **How it works (when enabled):** You place versioned SQL files like `V1__init.sql`, `V2__add_indexes.sql` in `src/main/resources/db/migration/`. On startup, Flyway tracks executed scripts in a `flyway_schema_history` table and applies only new migrations.
- **Current status:** Dependencies and `spring.flyway.locations=classpath:db/migration` are configured, **but** `spring.flyway.enabled=false` right now (development is temporarily relying on Hibernate `ddl-auto=update`).
- **Best practice for production:** Enable Flyway + set `spring.jpa.hibernate.ddl-auto=validate` so Hibernate *verifies* entities match the migrated schema without ever silently altering production tables.

### 5.9 Lombok (`org.projectlombok:lombok`)
- **What it is:** Compile-time annotation processor that generates boilerplate Java code (getters, setters, constructors, builders) into `.class` bytecode.
- **Annotations used in this project:**
  - `@RequiredArgsConstructor` (Controller & Service) — generates a constructor for all `final` fields, enabling clean **Spring constructor injection**.
  - `@Getter`, `@Setter`, `@NoArgsConstructor`, `@AllArgsConstructor`, `@Builder` (Entities).
- **Why `<optional>true</optional>`?** Consumers don't need Lombok at runtime since bytecode is already generated at compile time.
- **Crucial JPA interview point — why NOT `@Data` on `@Entity` classes?**
  - `@Data` generates `equals()`, `hashCode()`, and `toString()` using *all* fields — which can trigger unintended **lazy-loading queries**, infinite recursion on bidirectional relationships, and broken `Set`/`Map` behavior when an entity's `id` changes from `null` to a generated value on persist.

### 5.10 Spring Boot DevTools (`spring-boot-devtools`)
- **What it is:** Developer convenience dependency (`runtime`, `optional`).
- Enables fast automatic app restarts on class changes and sensible dev defaults; automatically excluded from packaged production JARs.

### 5.11 Testing Starters (`spring-boot-starter-*-test`)
- Spring Boot 4 includes modular test starters matching each main starter (`data-jpa-test`, `flyway-test`, `validation-test`, `webmvc-test`) in `<scope>test</scope>`, enabling focused slice tests later:
  - `@WebMvcTest` — test controllers with `MockMvc` (mocked service, no DB).
  - `@DataJpaTest` — test repositories & JPA mappings.
  - `@SpringBootTest` — full application context integration test (used in `PlaylistNotesApplicationTests`).

---

## 6. Database Schema, Entities & State Machine

### 6.1 Entity Relationship Diagram

```text
+-------------------------------------+
|              playlists              |
+-------------------------------------+
| PK  id            BIGINT IDENTITY   |
|     url           TEXT NOT NULL     |
|     title         VARCHAR(500)      |
|     status        VARCHAR(20)       |
|     total_videos  INT NOT NULL      |
|     done_videos   INT NOT NULL      |
|     created_at    TIMESTAMP         |
+-------------------------------------+
                  | 1
                  |  has many
                  v N
+-------------------------------------+
|               videos                |
+-------------------------------------+
| PK  id            BIGINT IDENTITY   |
| FK  playlist_id   BIGINT NOT NULL   |--+ UNIQUE (playlist_id,
|     youtube_id    VARCHAR(32)       |--+         youtube_id)
|     title         VARCHAR(500)      |
|     position      INT NOT NULL      |
|     status        VARCHAR(20)       |
|     error_message TEXT (nullable)   |
+-------------------------------------+
                  | 1
                  |  has at most one
                  v 0..1
+-------------------------------------+
|                notes                |
+-------------------------------------+
| PK  id            BIGINT IDENTITY   |
| FK  video_id      BIGINT UNIQUE     |
|     markdown      TEXT NOT NULL     |
|     generated_at  TIMESTAMP         |
+-------------------------------------+
```

| Relationship | Cardinality | Foreign Key & Constraints |
| :--- | :--- | :--- |
| `playlists` → `videos` | `1 : N` | `videos.playlist_id` → `playlists.id` (`NOT NULL`), `UNIQUE (playlist_id, youtube_id)` |
| `videos` → `notes` | `1 : 0..1` | `notes.video_id` → `videos.id` (`NOT NULL`, `UNIQUE`) |

> Note: `status` stores enum values `QUEUED`, `RUNNING`, `DONE`, or `FAILED` (`NOT NULL`). `created_at` and `generated_at` are `NOT NULL` and `updatable = false`.

### 6.2 Key JPA Annotations & Design Choices

| Feature | Where Used | Why It Matters |
| :--- | :--- | :--- |
| `@GeneratedValue(strategy = GenerationType.IDENTITY)` | All 3 entities | Uses PostgreSQL's auto-increment/identity column. Simple and reliable (note: disables Hibernate JDBC insert batching compared to `SEQUENCE`). |
| `@Enumerated(EnumType.STRING)` | `Playlist.status`, `videos.status` | Stores `"QUEUED"`, `"RUNNING"`, etc. as readable strings instead of `ORDINAL` (`0, 1, 2`). Reordering enum constants later won't silently corrupt DB rows. |
| `@ManyToOne(fetch = FetchType.LAZY, optional = false)` | `videos.playlist` | Overrides JPA's default `EAGER` fetch on `@ManyToOne`! Prevents loading the full parent `Playlist` unless actually accessed. |
| `@OneToOne(fetch = FetchType.LAZY, optional = false)` | `Notes.video` | Same — avoids unnecessary JOIN/SELECT. `unique = true` enforces true 1:1 at the DB level. |
| `@UniqueConstraint(columnNames = {"playlist_id", "youtube_id"})` | `videos` | Prevents duplicate entries of the same YouTube video within the same playlist (idempotency at the DB level). |
| `columnDefinition = "TEXT"` | `url`, `errorMessage`, `markdown` | Avoids JPA's default `VARCHAR(255)` limit — URLs, stack/error messages, and Markdown notes can easily exceed 255 characters. |
| `updatable = false` | `createdAt`, `generatedAt` | Prevents accidental overwrites of audit timestamps during SQL `UPDATE`. |
| `@PrePersist` | All 3 entities | Lifecycle callback invoked right before Hibernate inserts a new row — guarantees non-null `createdAt`, `generatedAt`, and default `status = QUEUED`. |

### 6.3 Job Status State Machine (`JobStatus`)

```text
  (created)
      |
      v
  +--------+     worker picks up     +---------+     note saved     +------+
  | QUEUED | ----------------------> | RUNNING | -----------------> | DONE |
  +--------+                         +---------+                    +------+
      ^                                   |
      |                                   | transcript / LLM error
      |                                   v
      |         user retries         +--------+
      +----------------------------- | FAILED |
                                     +--------+
```

**Playlist status rollup rule** (implemented in `PlaylistService.recalculateStatus`):
- If **any** video is `QUEUED` or `RUNNING` → Playlist is `RUNNING`
- Else if **any** video is `FAILED` → Playlist is `FAILED`
- Else → Playlist is `DONE`

---

## 7. DTO Pattern & Java Records

### Why Use DTOs Instead of Returning `@Entity` Classes?
1. **Security & encapsulation:** Prevents accidentally exposing internal fields or accepting fields clients shouldn't set (mass-assignment attacks, e.g. client sending `"status": "DONE"`).
2. **Avoid lazy-loading & JSON loops:** With `open-in-view=false`, serializing an entity with lazy relations throws `LazyInitializationException`; bidirectional relations cause infinite JSON recursion.
3. **API stability:** You can refactor DB columns (`total_videos`) without breaking the frontend JSON contract (`totalVideos`).
4. **Java `record` perks:** Immutable by default, zero boilerplate, clear contract.

### All 6 DTOs in `com.pw.playlist_notes.dto`

| DTO | Direction | Fields | Purpose |
| :--- | :--- | :--- | :--- |
| `CreatePlaylistRequest` | Request | `url` (`@NotBlank`) | Validates input for `POST /api/playlists` |
| `PlaylistSummaryResponse` | Response | `id`, `url`, `title`, `status`, `totalVideos`, `doneVideos`, `createdAt` | Returned by `POST /api/playlists` and `GET /api/playlists` (omits video list to keep payloads light) |
| `PlaylistDetailResponse` | Response | Same fields as summary + `List<VideoResponse> videos` | Returned by `GET /api/playlists/{id}` |
| `VideoResponse` | Response | `id`, `youtubeId`, `title`, `position`, `status`, `errorMessage` | Nested inside `PlaylistDetailResponse` |
| `NoteResponse` | Response | `videoId`, `title`, `markdown`, `generatedAt` | Ready for future `GET /api/videos/{id}/note` |
| `ErrorResponse` | Response | `message` | Ready for future `@RestControllerAdvice` (`{ "message": "..." }`) |

---

## 8. REST API Contract & HTTP Status Codes

Comparing the contract expected by the frontend ([README.md](file:///c:/Users/Prajwal/OneDrive/Desktop/playlist-notes%20(Project_1)/README.md) & [client.js](file:///c:/Users/Prajwal/OneDrive/Desktop/playlist-notes%20(Project_1)/src/api/client.js)) with the current backend controller:

| Method & Path | Purpose | Status Code | Why This Code? | Implemented? |
| :--- | :--- | :--- | :--- | :--- |
| `POST /api/playlists` | Submit a playlist URL | `201 Created` | A new playlist resource was created | Yes |
| `GET /api/playlists` | List all playlists (newest first) | `200 OK` | Standard successful read | Yes |
| `GET /api/playlists/{id}` | Get playlist + ordered videos | `200 OK` / `404` | Returns resource or not found (currently throws `IllegalArgumentException`) | Yes (needs 404 handler) |
| `DELETE /api/playlists/{id}` | Delete playlist | `204 No Content` | Deletion succeeded; no body needed | Yes |
| `GET /api/videos/{id}/note` | Fetch Markdown note | `200 OK` / `404` | Returns note or not ready/found | Planned |
| `POST /api/videos/{id}/retry` | Re-queue a `FAILED` video | `202 Accepted` | Request accepted for async processing, not yet finished | Planned |

*(Invalid request bodies like blank `url` return `400 Bad Request` via `@Valid`.)*

---

## 9. Service Layer & Transactions (`PlaylistService`)

### Constructor Injection via `@RequiredArgsConstructor`
```java
@Service
@RequiredArgsConstructor
public class PlaylistService {
    private final PlaylistRepository P;
    private final VideoRepository videoRepository;
    // Lombok generates: public PlaylistService(PlaylistRepository P, VideoRepository videoRepository)
}
```
Why **constructor injection** is preferred over `@Autowired` field injection:
1. Dependencies can be `final` (immutable, guaranteed initialized).
2. Spring automatically injects when there's a single constructor (no `@Autowired` needed).
3. Easy to unit-test with plain `new PlaylistService(mockRepo1, mockRepo2)` — no Spring context needed.
4. Fails fast at startup on circular dependencies.

### `@Transactional` vs `@Transactional(readOnly = true)`
- **Write methods** (`createPlaylist`, `deletePlaylist`, `recalculateStatus`): `@Transactional` ensures all DB operations inside succeed together or roll back together on runtime exceptions (atomicity).
- **Read methods** (`getAllPlaylists`, `getPlaylistById`): `@Transactional(readOnly = true)` tells Hibernate to **skip dirty checking** (no snapshots stored in memory), reducing memory/CPU overhead, and allows DB routers/drivers to direct reads to replicas.
- **Note on `recalculateStatus()`:** Because the `Playlist` entity is loaded inside `@Transactional`, Hibernate tracks changes via **dirty checking** — even without calling `P.save(playlist)`, changes would flush at commit (calling `save` is harmless/explicit).
- **How `@Transactional` works under the hood:** Spring wraps the bean in a **dynamic proxy**. Calling a `@Transactional` method from *another method in the same class* (`this.foo()`) bypasses the proxy (**self-invocation pitfall**).

---

## 10. Configuration Explained (`application.properties`)

File: [application.properties](file:///c:/Users/Prajwal/OneDrive/Desktop/playlist-notes%20(Project_1)/Backend/playlist-notes/src/main/resources/application.properties)

| Property | Current Value | What It Does |
| :--- | :--- | :--- |
| `spring.application.name` | `playlist-notes` | Names the application (useful in logs, metrics, tracing) |
| `spring.datasource.url` | `jdbc:postgresql://localhost:5432/playlist_notes` | JDBC connection string for local PostgreSQL |
| `spring.datasource.username` | `postgres` | DB user (uses `:` instead of `=` — valid in Java `.properties`, though `=` is convention) |
| `spring.datasource.password` | *(redacted — hardcoded!)* | Should be replaced with `${DB_PASSWORD}` environment variable before pushing/deploying |
| `spring.jpa.hibernate.ddl-auto` | `validate` (line 7), then **`update`** (line 11) | **Duplicate key!** Last line wins, so `update` is active. Should be `validate` in prod with Flyway |
| `spring.jpa.open-in-view` | `false` | **Best practice!** Closes Hibernate `Session` when the service transaction ends instead of holding DB connections open during HTTP JSON rendering |
| `spring.jpa.show-sql` | `false` | Keeps console clean (toggle `true` or use logging level for debugging SQL) |
| `spring.jpa.properties.hibernate.format-sql` | `true` | Pretty-prints SQL when logging is enabled |
| `spring.flyway.enabled` | `false` | Disables Flyway migrations temporarily |
| `spring.flyway.locations` | `classpath:db/migration` | Folder where Flyway looks for `V1__*.sql` scripts once enabled |

---

## 11. Frontend–Backend Integration & CORS

- **Development setup:** In [vite.config.js](file:///c:/Users/Prajwal/OneDrive/Desktop/playlist-notes%20(Project_1)/vite.config.js), Vite proxies any `/api/*` request from `http://localhost:5173` → `http://localhost:8080`.
  - Because the browser only talks to the same origin (`localhost:5173`), **no CORS preflight errors** happen during local dev.
- **Production / direct cross-origin setup:** Once frontend and backend are on different domains (or if `VITE_API_BASE_URL=http://localhost:8080` is set explicitly), you'll need CORS configured in Spring Boot (e.g., a `@Configuration` class implementing `WebMvcConfigurer.addCorsMappings()` allowing only the frontend origin, not `*` in production).
- **Mock mode:** [client.js](file:///c:/Users/Prajwal/OneDrive/Desktop/playlist-notes%20(Project_1)/src/api/client.js) switches between `mockApi` and `realApi` using `VITE_USE_MOCK=true/false`.

---

## 12. Known Issues & What to Improve (Code Review)

Great talking points when an interviewer asks: *"What bugs or improvements would you make to your current code?"*

1. **Bug — `PlaylistRepository.findAllByCreatedAtDesc()`:**
   - Missing `OrderBy`! Spring Data JPA tries to resolve a property named `createdAtDesc` and will fail at startup with `PropertyReferenceException`.
   - **Fix:** Rename to `findAllByOrderByCreatedAtDesc()`.
2. **Bug / Risk — Duplicate `ddl-auto` property:**
   - Line 7 sets `validate`, line 11 overrides it with `update`. Remove the duplicate and switch to `validate` once Flyway migrations exist.
3. **Security — Hardcoded DB password:**
   - Committed in `application.properties`. **Fix:** Use `spring.datasource.password=${DB_PASSWORD}` and inject via environment variables / secrets manager (and rotate the password if pushed publicly).
4. **Flyway is disabled:**
   - Add `src/main/resources/db/migration/V1__init_schema.sql`, set `spring.flyway.enabled=true`, and set `spring.jpa.hibernate.ddl-auto=validate`.
5. **Missing `@RestControllerAdvice` global exception handler:**
   - `getPlaylistById` / `deletePlaylist` / `recalculateStatus` throw `IllegalArgumentException`, which currently produces `500 Internal Server Error` instead of `404 Not Found`.
   - **Fix:** Add a custom `ResourceNotFoundException` + `@RestControllerAdvice` returning `ErrorResponse(message)` with proper `404` / `400` / `500` status codes.
6. **Delete foreign key cascade:**
   - `deleteById(id)` will throw a FK constraint error once `videos` or `notes` rows reference that playlist.
   - **Fix:** Add `ON DELETE CASCADE` on foreign keys in the SQL migration (or delete children explicitly / configure cascading carefully).
7. **Edge case in `recalculateStatus()`:**
   - When `allVideos` is empty (`size == 0`), both `hasActive` and `hasFailed` are `false`, so it sets playlist status to `DONE`. Wait until videos are fetched, or stay `QUEUED` when empty.
8. **Missing API features from contract:**
   - Add `NoteRepository`, `GET /api/videos/{id}/note`, `POST /api/videos/{id}/retry`, CORS config, and the async worker (e.g., `@Async` thread pool or message queue like RabbitMQ/SQS/Redis for production scale).
9. **Java & JPA naming conventions:**
   - `videos` class → `Video` (PascalCase singular).
   - `Notes.id` (`long`) → `Long` (wrapper allows `null` for unsaved transient entities).
   - `Notes` `@Table` → `@Table(name = "notes")` (explicit lowercase table name).
   - `Playlist.total_videos` / `done_videos` → `totalVideos` / `doneVideos` (keep `@Column(name = "total_videos")` for DB snake_case).
   - `PlaylistService.P` → `playlistRepository`.
   - Add DB index on `videos(playlist_id, position)` for fast ordered video lookups.
10. **Testing:**
    - Add `@WebMvcTest` for `PlaylistController`, Mockito unit tests for `PlaylistService` (especially `recalculateStatus` edge cases), and `@DataJpaTest` / Testcontainers (real PostgreSQL in Docker) for repository & migration tests.

---

## 13. Interview Q&A Cheatsheet

**Q1. Why did you choose Spring Boot over plain Spring?**
> Auto-configuration, starter POMs (compatible dependency versions), embedded Tomcat, and production-ready conventions let me focus on business logic rather than XML/manual bean wiring.

**Q2. What happens if you remove `spring.jpa.open-in-view=false`?**
> By default, Spring Boot enables Open-Session-in-View (`true`), keeping the Hibernate `Session` and JDBC connection checked out from HikariCP for the entire HTTP request — even during slow JSON serialization or external calls. Under traffic, that exhausts the connection pool and hides N+1 lazy-loading queries. Setting it to `false` forces all data fetching inside the `@Transactional` service layer.

**Q3. Explain the N+1 query problem and how it applies here.**
> If you ran 1 query to fetch `N` playlists and then lazily accessed each playlist's videos in a loop, Hibernate would run `N` extra queries (`1 + N` total). Here, `getAllPlaylists()` returns `PlaylistSummaryResponse` (which stores pre-aggregated `total_videos` / `done_videos` columns), avoiding the problem completely. For detail views, `getPlaylistById` runs 1 query for the playlist and 1 ordered query for its videos (2 queries total, never `N+1`).

**Q4. Why `EnumType.STRING` instead of `EnumType.ORDINAL`?**
> `ORDINAL` persists integers (`0, 1, 2`). If someone later inserts a new status like `CANCELLED` at the top of `JobStatus`, every existing DB row silently shifts meaning. `STRING` stores `"QUEUED"`/`"DONE"`, which is safe to evolve and easy to read in SQL queries.

**Q5. Why use `ResponseEntity` on `POST` and `@ResponseStatus` on `DELETE`?**
> `DELETE` always returns `204 No Content` with no body, so `@ResponseStatus` is concise. `POST` returns `201 Created` *with* a JSON body (and can easily add a `Location: /api/playlists/{id}` header later via `ResponseEntity`).

**Q6. What is the difference between `@PathVariable`, `@RequestParam`, and `@RequestBody`?**
> `@PathVariable` binds URL path segments (`/api/playlists/{id}`). `@RequestParam` binds query strings (`?status=FAILED`). `@RequestBody` deserializes the JSON HTTP body into a Java object.

**Q7. How would you implement the async background note generation in production?**
> Never run slow YouTube transcript fetching or LLM calls inside the HTTP request thread (causes timeouts and exhausts Tomcat threads). Return `201` / `202` immediately after saving `QUEUED` jobs to PostgreSQL. For an MVP, use a bounded `@Async` `ThreadPoolTaskExecutor` (or Java 21 virtual threads) with proper retry/backoff. At scale, push job IDs to a durable message queue (SQS/RabbitMQ/Kafka) so separate worker instances can scale independently and survive server restarts without losing jobs.

**Q8. How would you make retrying a video safe (idempotent)?**
> Check the current status atomically (e.g., conditional DB update `WHERE id = :id AND status = 'FAILED'`), reset `errorMessage = null`, set `status = QUEUED`, and enqueue the job. Combined with the `UNIQUE (playlist_id, youtube_id)` constraint on `videos` and `UNIQUE (video_id)` on `notes`, duplicate processing won't corrupt data.

**Q9. Why Flyway instead of `hibernate.ddl-auto=update`?**
> `ddl-auto=update` is unpredictable (cannot safely drop/rename columns, no rollback/history, risks locking or breaking prod tables). Flyway gives deterministic, versioned, peer-reviewed SQL migrations tracked in `flyway_schema_history`.

**Q10. How does Spring handle JSON validation errors?**
> When `@Valid` fails on `@RequestBody`, Spring throws `MethodArgumentNotValidException`. A `@RestControllerAdvice` handler can catch it, extract field error messages from `BindingResult`, and return `400 Bad Request` with the standard `ErrorResponse` JSON.

---

## 14. Quick Annotation & Term Glossary

| Term / Annotation | One-Line Meaning |
| :--- | :--- |
| `@SpringBootApplication` | Enables auto-configuration, component scanning, and configuration |
| `@RestController` | Marks a REST API controller whose return values serialize to JSON |
| `@Service` | Marks business-logic Spring bean (registered for DI) |
| `JpaRepository<T, ID>` | Spring Data interface providing CRUD + derived/JPQL query methods |
| `@Transactional` | Wraps method in a DB transaction via Spring AOP proxy |
| `readOnly = true` | Skips Hibernate dirty checking for faster, safer read queries |
| `@RequiredArgsConstructor` | Lombok: generates constructor for `final` fields (constructor DI) |
| `@Builder` | Lombok: generates fluent builder API (`Playlist.builder()...build()`) |
| `@Entity` / `@Table` | Maps a Java class to a relational database table |
| `@Id` / `@GeneratedValue` | Primary key and auto-generation strategy (`IDENTITY`) |
| `@ManyToOne` / `@OneToOne` | Defines foreign-key relationships between entities |
| `FetchType.LAZY` | Loads related entity only when accessed (not immediately) |
| `@JoinColumn` | Specifies the FK column name in the owning table |
| `@UniqueConstraint` | Enforces composite uniqueness at the database level |
| `@PrePersist` | Hook executed automatically before initial SQL `INSERT` |
| `@Valid` / `@NotBlank` | Triggers Jakarta validation; rejects `null`, `""`, whitespace |
| `record` (Java) | Immutable data-carrier class (ideal for DTOs) |
| `Instant` | Immutable UTC timestamp (`java.time`) |
| **HikariCP** | Fast default JDBC connection pool in Spring Boot |
| **Jackson** | Default library converting Java objects ↔ JSON |
| **DispatcherServlet** | Spring MVC's front controller routing HTTP requests |
| **DTO** | Data Transfer Object — decouples API contract from DB entities |
| **CORS** | Browser security rule restricting cross-origin requests unless allowed by headers |
