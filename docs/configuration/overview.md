# Configuration Overview

tuvl uses YAML files for all configuration. This keeps your logic declarative and version-controllable.

## Configuration Types

| Kind | Directory | Purpose |
|------|-----------|---------|
| `ModelDefinition` | `models/` | Data model schemas |
| `Workflow` | `workflows/` | Business logic flows |
| `DataSource` | `datasources/` | Database connections |
| `AgentModel` | `llms/` | LLM and decision models |
| `Storage` | `storage/` | Named blob stores: S3, Azure Blob, GCS, local disk ([Blob Storage](../internals/storage.md)) |
| `Artifact` | `artifacts/` | Named, versioned assets — prompts, steering, skills, guardrails, hooks, MCP servers — referenced via `artifact://name[@version]` |
| `EmbeddingConfig`, `CollectionConfig` | any | Embedding models and vector collections (also as `EmbeddingRegistry`, `CollectionRegistry` lists) |
| `FederationProvider` | `federation/` | Sign-in with an external identity provider ([Federation](../security/federation.md)) |
| `OIDCClient` | any | An application allowed to sign its users in through this server |
| `RoleSeed` | any | Roles and scopes seeded once into a fresh production database |
| `EnvConfig` | any | The project's environment variables: required, secret, default. A production server refuses to start while a required one is missing |
| `Test`, `TaskPlan` | `tests/`, `specs/` | Development documents; a production server never loads them |
| `SystemConfig` | `.tuvl/system.yaml` | Project-level, boot-time settings: API surface, deployment mode |

tuvl reads every `*.yaml` file in the project and goes by its `kind`, so the directories are a convention.
Nothing under `idea/` or `data/`, or under a directory whose name starts with a dot, is read as a project
document.

## Environment Variables

Sensitive values use environment variable substitution:

```yaml
connection:
  host: "${POSTGRES_HOST}"
  password: "${POSTGRES_PASSWORD}"
```

### Syntax

| Pattern | Behavior |
|---------|----------|
| `${VAR}` | Required — fails if not set |
| `${VAR:default}` | Optional — uses default if not set |

### Example

```yaml
spec:
  connection:
    host: "${POSTGRES_HOST}"           # Required
    port: ${POSTGRES_PORT:5432}        # Default: 5432
    database: "${POSTGRES_DB:tuvl}"    # Default: tuvl
```

## File Organization

```
project/
├── .env                 # Secret values (git-ignored)
├── .env.example         # Template (safe to commit)
├── models/
│   ├── user.yaml
│   └── order.yaml
├── workflows/
│   ├── onboarding.yaml
│   └── checkout.yaml
├── datasources/
│   └── postgres.yaml
└── llms/
    └── default.yaml     # AgentModel: the model presets
```

## Common Patterns

### YAML Anchors

Reduce duplication with anchors:

```yaml
agents:
  - id: summarise
    # …
    budget: &llm_budget { timeout: 30s, max_tokens: 1500, retry: { attempts: 2, errors: [timeout, parse_error] } }
  - id: reply
    # …
    budget: *llm_budget
```

Define the anchor where it is first used: documents are strict, so an extra top-level key just to hold
an anchor is rejected.

### Multi-Document Files

tuvl reads each YAML document separately using `yaml.safe_load_all`. This lets you
pack multiple definitions into a single file — useful for colocating related versions:

```yaml
# models/all.yaml
kind: "ModelDefinition"
metadata:
  name: "User"
  schema_version: "v1"
spec:
  tablename: "users"
  # ...

---

kind: "ModelDefinition"
metadata:
  name: "User"
  schema_version: "v2"  # new version in same file
enabled: false           # staged — activate via admin API
spec:
  tablename: "users"
  # ...
```

The same pattern works for `Workflow` documents. Every version — enabled or disabled —
is stored in the corresponding `*_VERSION_REGISTRY` so the admin API can list, toggle,
and fork it.

### `schema_version`

`metadata.schema_version` tags a definition with a version string. It defaults to
`"v1"` when omitted. Multiple definitions sharing the same `metadata.name` but
different `schema_version` values coexist in the registry independently.

### `enabled`

Setting `enabled: false` excludes a definition from active use (no route mounted, no
CRUD endpoints) but keeps it visible and manageable through the admin API. Omitting the
field is equivalent to `enabled: true`.

## SystemConfig (`.tuvl/system.yaml`)

Boot-time settings that shape the mounted API surface, read once at startup. **Restart required**
for a change to take effect. Each setting can also be set in the environment, and the environment
wins over `.tuvl/system.yaml`.

```yaml
kind: SystemConfig
metadata:
  name: system
spec:
  api:
    expose_model_crud: false   # default: true
    expose: [auth]             # system route groups a production server mounts
    docs: workflows            # off | workflows | all
    dev_expose_all: true       # false: the dev server mounts only what production would
    cors_origins:              # default: none
      - https://app.example.com
      - http://localhost:5173
  deployment_mode: single_tenant   # single_tenant | multi_tenant
```

| Key | Environment | What it does |
|---|---|---|
| `expose_model_crud` | `TUVL_EXPOSE_MODEL_CRUD` | `false` unmounts every auto-generated `/models/*` CRUD router: the routes are absent entirely, not merely scope-denied, leaving only hand-authored `Workflow` triggers exposed. |
| `expose` | `TUVL_API_EXPOSE` | Which of `auth`, `iam`, `roles`, `admin`, `artifacts`, `system` a production server mounts (default `auth`; `runs` always is). |
| `docs` | `TUVL_API_DOCS` | What `/docs`, `/redoc` and `/openapi.json` show: `off`, `workflows` or `all`. |
| `dev_expose_all` | `TUVL_DEV_EXPOSE_ALL` | `false` makes the dev server mount what production would. |
| `cors_origins` | `TUVL_CORS_ORIGINS` | Browser origins (`scheme://host[:port]`, no trailing slash) allowed to call the API from another origin. None by default, in dev too. |

The first four are explained in [API](../internals/api.md#which-routes-a-server-exposes); `cors_origins` has its
own section, [Calling from a browser](../internals/api.md#calling-from-a-browser). In dev mode,
`expose_model_crud` is also editable from the Insight [Settings page](../insight/settings.md#api-access)'s
API Access section.

See [Authorization Surfaces](../security/iam.md#authorization-surfaces) for the CRUD
and workflow-trigger auth model this knob sits alongside.

`deployment_mode` is written by `tuvl init` (`multi_tenant` with `--multi-tenant`). The first start with a
database records it there for good; later starts use the recorded mode and log a warning when the file
says otherwise. A value other than `single_tenant` or `multi_tenant`, or a `system.yaml` that cannot be
read, stops the server at startup.

## Validation

`tuvl lint project` checks every document against its schema before you run it. At startup a file that is not valid YAML is logged and left out in development; a
production server (`tuvl serve app`) refuses to start and names every such file. A document that parses
but cannot be registered (a model without `metadata.name`, or two models on one table, for example) stops startup with an error
that names the file.

## Hot Reloading (Development)

`tuvl dev` restarts the engine when a `.yaml` or `.yml` file in the project changes; there is nothing to
turn on. `tuvl serve app` does not reload.

## Next Steps

- [Datasources](datasources.md) — Database configuration
- [Agents](agents.md) — LLM provider setup
