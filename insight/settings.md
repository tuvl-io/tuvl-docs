# Settings

The Settings section configures project-level infrastructure and observability integrations. Changes are written to YAML config files and take effect after a reload.

![Settings page](../assets/screenshots/insight-settings.png)

---

## Navigation

The left panel groups settings into these categories (Project opens first):

| Category | Item | Purpose |
|----------|------|---------|
| General | Project | The project's identity and its listing in the public catalogue |
| General | Environment | The variables the project reads, and their values in `.env` |
| General | Developer telemetry | Sharing your development actions with a team collector |
| Infrastructure | Redis | An optional Redis for the shared sign-in and token state |
| Observability | Telemetry | OpenTelemetry trace and metric export |
| Security | API Access | Control which HTTP API surfaces are mounted |

---

## Project

The **Project** page edits `.tuvl/project.yaml`: the identity `tuvl init` gave the project.

| Field | Notes |
|-------|-------|
| Project id | Read-only. `prj_<uuidv7>-<check>`, created once; a hand-edited id fails its check and Insight refuses to register it |
| Name, Author, Developer email | The author and email are kept private |
| Organization, Organization URL | Shown in the catalogue; the URL is optional |
| Type | `PoC`, `Development` or `Production` |
| Version | The application's own semver, not the engine's |
| Description | Markdown, up to 2000 characters, with an **Edit / Preview** toggle |
| License, Repository | Optional; the repository must be an `http(s)` URL |

The **Catalogue** card below the form shows whether the project is listed on [nest.tuvl.io](https://nest.tuvl.io):
not listed, up to date, changed since the last registration, or id changed. **Register** (or **Update
listing** once listed) opens a dialog with the exact payload that will be sent. No account is needed.
The catalogue shows the name, version, organization, type, licence and description; the author and email
are kept by the Nest for contact and never shown. When the project has a git remote, the dialog offers a
one-time check: it pushes a tag to the remote with your own git credentials and removes it again. A
public repository is then listed as **Verified**, a private one as **Push confirmed**; without the check
the project is **Listed**, and the repository link is shown only once verified.

The same actions are available from the CLI: see [Project and Catalogue](../internals/project.md).

---

## Environment

Lists the variables the project reads: the engine's own, those declared in an `EnvConfig`, and every
`${VAR}` in your YAML, with a count of the missing ones and a filter (**All**, **This project**,
**Engine**). A value you enter is saved to the project's `.env`; a secret's value is written but never
shown again. **Declare** adds an undeclared variable to the `EnvConfig`. Restart the dev server for a new
value to take effect. In production the same variables come from the cluster Secret.

---

## Developer telemetry

**Share developer actions** (off by default) sends your development events to a team collector, queued
locally and sent in the background. Set the collector, choose whether events carry your initials only
or also your git name and email, and register with the collector or check your token. The collector
address is saved to `.tuvl/dev-telemetry.yaml`; commit it so the team shares it. See
[FlightLog on tuvl](../tools/flightlog/on-tuvl.md).

---

## Redis

Redis is optional. OAuth sign-in state, token revocation and session ends live in the primary Postgres
database, shared by every worker; with a reachable Redis datasource they live in Redis instead
([Redis Configuration](../configuration/redis.md)).

### Redis YAML format

```yaml
kind: RedisConfig
version: v1
enabled: true
metadata:
  name: redis-primary
spec:
  type: redis
  connection:
    host: "${REDIS_HOST:localhost}"
    port: "${REDIS_PORT:6379}"
    db: 0
    password: "${REDIS_PASSWORD:}"
```

### Redis fields

| Field | Description | Default |
|-------|-------------|---------|
| `host` | Redis server hostname | `localhost` |
| `port` | Redis port | `6379` |
| `db` | Database index (0–15) | `0` |
| `password` | AUTH password (leave blank for no auth) | _(empty)_ |

!!! note "env var syntax"
    All fields support `${ENV_VAR:default}` substitution. Set `REDIS_HOST`, `REDIS_PORT`, and `REDIS_PASSWORD` in your `.env` file or environment.

---

## Telemetry

tuvl ships with built-in [OpenTelemetry](https://opentelemetry.io/) support. Traces and metrics can be exported to any OTLP-compatible backend (Jaeger, Tempo, Honeycomb, Datadog, …).

### Telemetry YAML format

```yaml
kind: TelemetryConfig
version: v1
spec:
  enabled: true
  otlp_endpoint: http://localhost:4318
  otlp_protocol: http/protobuf     # http/protobuf (default) | grpc
  service_name: tuvl
```

### Protocol options

| `otlp_protocol` | Description |
|----------|-------------|
| `http/protobuf` | OTLP over HTTP (default), port 4318. Spans go to `<endpoint>/v1/traces`, metrics to `<endpoint>/v1/metrics` |
| `grpc` | OTLP over gRPC, port 4317. Needs `tuvl[otel-grpc]`; `tuvl ship` installs it when this is set |

Environment variables win over this file: `TUVL_OTLP_ENDPOINT`, `OTEL_EXPORTER_OTLP_ENDPOINT`,
`TUVL_OTLP_PROTOCOL`, `OTEL_EXPORTER_OTLP_PROTOCOL`. If you upgraded from a version that used gRPC and
your endpoint still ends in `:4317`, tuvl logs a warning at startup.

See [Observability](../internals/observability.md) for spans, logs and collector setup (Grafana Tempo, Honeycomb, Datadog).

---

## API Access

Control which HTTP API surfaces are mounted. This edits `.tuvl/system.yaml`
(`kind: SystemConfig`) — see [Configuration Overview](../configuration/overview.md#systemconfig-tuvlsystemyaml)
for the full knob reference.

### Expose model CRUD APIs

A toggle for `spec.api.expose_model_crud`. When off, only workflow APIs are
mounted — `/models/*` CRUD endpoints return 404. This applies in production too;
the `TUVL_EXPOSE_MODEL_CRUD` env var overrides whatever is saved here.

### Dev server mounts every system API

A toggle for `spec.api.dev_expose_all` (on by default). On, the dev server mounts every system API Insight
uses. Off, it mounts only what a production server would, so you can see that surface; parts of
Insight that need the others stop working.

### Mounted in production

`spec.api.expose`: the system route groups a production server mounts, besides `runs`, which always is.
The default is `auth`; tick `iam`, `roles`, `admin`, `artifacts` or `system` only if a deployment needs
them. `TUVL_API_EXPOSE`
overrides this file.

### API documentation

`spec.api.docs`: what `/docs`, `/redoc` and `/openapi.json` show — the default (`workflows` in dev, `off`
in production), `off`, `workflows` (your own routes only) or `all` (with the system routes).

!!! warning "Restart required to apply changes"
    The API surface is mounted once at startup. Save your config here, then
    restart the engine with `tuvl serve app` (or `tuvl dev`) for changes to take effect.
