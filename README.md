<p align="left">
  <img src="./documentation/Platypulse_logo.svg" alt="Platypulse Logo" width="150" />
</p>

# Platypulse

🚀 <a href="https://platypulse-frontend.onrender.com/home" target="_blank" rel="noopener">Live Demo</a>

**Platypulse** is an open-source package health analysis platform that evaluates the overall health of public npm packages. It aggregates data from multiple sources, including the npm Registry, GitHub, and Libraries.io, to generate a unified health report for each package.

By aggregating data from multiple sources and applying a weighted scoring model, Platypulse provides developers with a consolidated overview of package health to help inform dependency selection and management decisions. Rather than relying on a single metric, Platypulse evaluates packages across four dimensions: **Activity, Maintenance, Adoption, and Risk**. These signals are combined into a weighted score that provides a broader picture of a package's current health.


## The Problem

Modern software development relies heavily on third party dependencies. However, evaluating whether a package is reliable and actively maintained often requires developers to manually investigate information scattered across multiple platforms.

A package may have millions of downloads but little recent maintenance, or frequent updates but unresolved security concerns. Looking at individual metrics in isolation can make it difficult to assess these trade offs.

Platypulse addresses this problem by consolidating relevant package data into a single, structured report, helping developers make more informed decisions about the dependencies they introduce into their projects.

## Intended Users

Platypulse is designed for developers who want greater visibility into the health of their dependencies. It can be used when:

- **Evaluating new dependencies:** Assess a package before introducing it into a project.
- **Reviewing existing dependencies:** Identify packages that may be inactive, poorly maintained, or present potential risks.
- **Comparing alternatives:** Evaluate competing packages using a consistent set of health indicators.

The goal is to make package evaluation more transparent and accessible by turning scattered ecosystem data into actionable insights.

## Key Features

- **Package Health Scoring:** Generates an aggregate health score (0–100) based on four categories: Activity, Maintenance, Adoption, and Risk.
- **Multi-Source Data Aggregation:** Collects package metadata, download statistics, repository activity, contributor information, and dependency data from external APIs.
- **Dependency Analysis:** Examines package dependencies, including dependency depth and deprecated dependencies, to help identify potential maintenance and security risks.
- **Historical Reporting:** Stores timestamped health reports, allowing users to review previous scores and track changes in package health over time.
- **Detailed Health Reports:** Provides category-level score breakdowns alongside the underlying package signals used to calculate each score.
- **Rate Limiting:** Implements API request throttling to manage resource consumption and protect backend endpoints.

## System Architecture
Platypulse follows a **React frontend / Spring Boot backend architecture**, with PostgreSQL providing persistent storage.

```mermaid
---
config:
  theme: base
  themeVariables:
    primaryColor: "#E8F1FB"
    primaryBorderColor: "#3B6EA8"
    primaryTextColor: "#1F2937"
    lineColor: "#5B7FA6"
    clusterBkg: "#F7FAFD"
    clusterBorder: "#9DB8D6"
    fontFamily: "Segoe UI, Helvetica, Arial, sans-serif"
  flowchart:
    nodeSpacing: 40
    rankSpacing: 55
    curve: basis
    wrappingWidth: 260
---
flowchart TB
    user(["👤 Developer · browser"])

    subgraph FE["Frontend · React 19 + TypeScript + Vite"]
        pages["Pages<br/>Home · Report · Snapshots"]
        hooks["Fetch hooks<br/>Zod validation · request cancelling"]
        viz["Visualizations<br/>Recharts · D3 Tree · XYFlow"]
    end

    subgraph BE["Backend · Java 25 + Spring Boot 4.1 · Docker"]
        api["REST API<br/>GET …/latest<br/>POST …/generateReport<br/>Bucket4j rate limiting"]
        orch["Report service<br/>serves the latest saved report,<br/>builds a new one only when needed"]
        collect["Data collection<br/>WebClient + Reactor · dependency tree crawler"]
        extract["Signal extraction<br/>raw data → normalized signals"]
        score["Health scoring<br/>Activity · Maintenance · Adoption · Risk"]
        persist["Persistence<br/>Spring Data JPA · Hibernate"]
    end

    subgraph EXT["External APIs"]
        npmreg["npm Registry"]
        npmdl["npm Downloads"]
        gh["GitHub"]
        lib["Libraries.io"]
    end

    db[("PostgreSQL<br/>packages · snapshots · signals")]

    user --> pages
    pages --> viz
    pages --> hooks
    hooks <-->|"REST / JSON"| api
    api --> orch
    orch -->|"no report yet, or refresh<br/>after N-hour cooldown"| collect
    collect -->|"parallel HTTP calls"| EXT
    collect --> extract --> score --> persist
    orch -->|"report exists → read<br/>latest snapshot"| persist
    persist <--> db
```

### How a request flows

1. The user searches for a package in the React app, which calls `GET …/latest` on the backend.
2. The rate limiter checks the request, then the report service looks up the package in PostgreSQL.
3. **If the package already has a report**, the latest saved snapshot is returned straight from the database and no external APIs are called. The response includes a flag that is true once the snapshot is older than the configured cooldown.
4. **If the package has no report yet**, or the user clicks "generate new report" (`POST …/generateReport`, only allowed once the cooldown has passed), the backend fetches data from the npm Registry, npm Downloads API, GitHub and Libraries.io in parallel and crawls the package's dependency tree.
5. The raw responses are normalized into a common set of signals and scored into four category scores plus an overall health score.
6. The new snapshot, normalized signals and raw responses are saved to PostgreSQL and become the package's latest report. Older snapshots are kept as history.
7. The frontend checks the response with Zod and shows the scores, charts, dependency graph and snapshot history.

### Data Pipeline

1. **Data Collection:** Retrieves package information from the npm Registry, npm Downloads API, GitHub API, and Libraries.io.
2. **Signal Extraction:** Normalizes raw API responses into a unified set of package health metrics.
3. **Health Scoring:** Applies weighted scoring algorithms to calculate individual category scores and an aggregate package health score.
4. **Persistence:** Stores generated reports, normalized signals, and raw API responses in PostgreSQL.
5. **Presentation:** Exposes REST endpoints consumed by the React frontend to display package reports and historical snapshots.

## Scoring Model

Platypulse evaluates package health across four weighted dimensions:

| Category | Weight | Signals Evaluated |
|---|---:|---|
| Activity | 15% | Commit frequency, commit recency, release recency |
| Maintenance | 30% | Issue responsiveness, contributor distribution, release cadence |
| Adoption | 35% | Weekly downloads, dependent packages, GitHub community activity |
| Risk | 20% | Archived repositories, dependency depth, deprecated dependencies |

Each category receives an individual score, which contributes to the final weighted aggregate score.

## Database Design

```mermaid
---
config:
  theme: base
  themeVariables:
    primaryColor: "#E8F1FB"
    primaryBorderColor: "#3B6EA8"
    primaryTextColor: "#1F2937"
    lineColor: "#5B7FA6"
    tertiaryColor: "#F7FAFD"
    fontFamily: "Segoe UI, Helvetica, Arial, sans-serif"
  er:
    minEntityWidth: 160
    entityPadding: 18
    nodeSpacing: 70
    rankSpacing: 80
---
erDiagram
    direction TB

    ecosystem ||--o{ packages : "contains"
    packages ||--o{ package_health_snapshots : "scored as"
    packages |o--o| package_health_snapshots : "latest report"
    package_health_snapshots ||--o| raw_signals : "raw data"
    package_health_snapshots ||--o| universal_signals : "normalized signals"

    ecosystem {
        integer id PK "identity"
        varchar(50) eco UK "e.g. npm"
        varchar(50) language
    }

    packages {
        uuid id PK "gen_random_uuid()"
        integer eco_id FK "ecosystem.id"
        varchar(255) package_name "unique with eco_id"
        uuid latest_report_id FK "nullable"
    }

    package_health_snapshots {
        uuid id PK "gen_random_uuid()"
        uuid package_id FK "on delete cascade"
        numeric aggregate_score "(5,2) · 0–100"
        numeric activity_score "(5,2) · 0–100"
        numeric maintenance_score "(5,2) · 0–100"
        numeric adoption_score "(5,2) · 0–100"
        numeric risk_score "(5,2) · 0–100"
        timestamptz created_at "default now()"
        varchar(255) algorithm_v "scoring version"
    }

    raw_signals {
        uuid id PK "gen_random_uuid()"
        uuid health_score_id FK,UK "on delete cascade"
        timestamptz fetched_at "default now()"
        jsonb raw_data "npm, GitHub, Libraries.io"
    }

    universal_signals {
        uuid id PK "gen_random_uuid()"
        uuid health_score_id FK,UK "on delete cascade"
        timestamptz calculated_at "default now()"
        float8 days_since_last_release "activity"
        float8 days_since_last_commit "activity"
        float8 commits_last_90_days "activity"
        float8 commits_last_30_days "activity"
        float8 releases_per_year "releases"
        float8 total_releases "releases"
        float8 downloads_per_week "popularity"
        float8 stars "popularity"
        float8 forks "popularity"
        float8 dependent_repos "popularity"
        float8 dependent_packages "popularity"
        float8 open_issues "issues"
        float8 closed_issues "issues"
        float8 contributors_count "contributors"
        float8 commits_count "contributors"
        float8 top_contributor_commit_count "contributors"
        float8 direct_dependencies_count "dependencies"
        float8 direct_deprecated_dependencies "dependencies"
        float8 dependencies_depth "dependencies"
        float8 repo_age_days "repository"
        boolean is_archived "repository"
    }
```

### Tables

| Table | Purpose |
|---|---|
| `ecosystem` | A package registry Platypulse supports (currently npm). |
| `packages` | One row per package per ecosystem. `latest_report_id` points to the newest snapshot so the latest report can be found quickly. |
| `package_health_snapshots` | One row each time a package is scored, holding the aggregate score and the four category scores (each checked to be 0–100). Together they make up the package's score history. |
| `raw_signals` | The unprocessed npm, GitHub and Libraries.io responses behind a snapshot, stored as JSONB. One per snapshot. |
| `universal_signals` | The normalized metrics the scoring model reads to produce a snapshot. One per snapshot. |

### Indexes

- `index_package_lookup` on `packages (eco_id, package_name)`: finds a package by name.
- `index_package_health_snapshot` on `package_health_snapshots (package_id, created_at DESC)`: gets a package's newest snapshots first.

### High-Level Infrastructure

| Component | Technology | Responsibility |
|---|---|---|
| Frontend | React, TypeScript, Vite | User interface and data visualization |
| Backend | Java, Spring Boot | REST API, data aggregation, signal extraction, and scoring |
| Database | PostgreSQL | Package metadata, health reports, and historical snapshots |
| External APIs | npm, GitHub, Libraries.io | Package and repository data collection |

## Technology Stack

**Frontend**
- React 19
- TypeScript
- Vite
- React Router
- Recharts
- React D3 Tree / XYFlow
- Zod

**Backend**
- Java 25
- Spring Boot 4.1
- Spring WebMVC & WebFlux
- Spring Data JPA / Hibernate
- Reactor (`Mono`) for asynchronous API workflows
- Jackson for JSON processing
- MapStruct for entity mapping
- Lombok
- Bucket4j for rate limiting

**Database & Infrastructure**
- PostgreSQL
- Maven
- REST APIs
- GitHub API, npm Registry, Libraries.io

---
