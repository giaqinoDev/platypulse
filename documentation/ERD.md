## Database Schema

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
