## System Architecture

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
3. **If the package already has a report**, the latest saved snapshot is returned straight from the database, however old it is, and no external APIs are called. The response includes a `can_analyze` flag that is true once the snapshot is older than the configured cooldown (`hr_duration_between_analysis` hours).
4. **If the package has no report yet**, or the user clicks "generate new report" (`POST …/generateReport`, only allowed once the cooldown has passed), the backend fetches data from the npm Registry, npm Downloads API, GitHub and Libraries.io in parallel and crawls the package's dependency tree.
5. The raw responses are normalized into a common set of signals and scored into four category scores plus an overall health score.
6. The new snapshot, normalized signals and raw responses are saved to PostgreSQL and become the package's latest report. Older snapshots are kept as history.
7. The frontend checks the response with Zod and shows the scores, charts, dependency graph and snapshot history.
