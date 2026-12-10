# Models

The Models section lets you view and edit your `ModelDefinition` YAML files. tuvl uses these definitions to auto-generate SQLModel classes, Pydantic schemas, and CRUD API endpoints at startup.

![Models page](../assets/screenshots/insight-models.png)

---

## Model list

The sidebar lists every model by name, with its versions (`schema_version`). Each version can be
switched on or off, or forked to a new version.

---

## Editor

Open a model to see its fields and relations; **Edit** opens a form with the table name, datasource,
a row per field (type, primary key, required, unique, index, default, user input, secure, description)
and the relations. The YAML panel beside it shows the document and takes edits too. **Save** writes the
file under `models/`; `tuvl dev` reloads it.

---

## ModelDefinition schema

```yaml
kind: ModelDefinition
version: v1
enabled: true
metadata:
  name: Candidate          # PascalCase — used as the Python class name
spec:
  tablename: candidates    # PostgreSQL table name; default: the name in lower case
  fields:
    - name: id
      type: uuid
      primary_key: true    # a uuid primary key without a default is generated
    - name: full_name
      type: string
      required: true
    - name: email
      type: string
      required: true
      unique: true
    - name: experience_years
      type: integer
      default: 0
    - name: skills
      type: jsonb
    - name: status
      type: enum
      enum_values: [pending, hired, rejected]
      default: pending
    - name: created_at
      type: timestamptz
  api:
    crud: [list, read, create, update]   # the REST routes this model exposes; none by default
```

### Field types

| Type | Python annotation |
|------|-------------------|
| `string`, `text`, `varchar` | `str` |
| `integer`, `bigint`, `smallint` | `int` |
| `numeric`, `float` | `float` |
| `boolean` | `bool` |
| `uuid` | `uuid.UUID` |
| `date` | `datetime.date` |
| `timestamp`, `timestamptz` | `datetime.datetime` (`timestamptz` stores the time zone) |
| `jsonb` | any JSON value |
| `bytea` | `bytes` |
| `enum` | `str`, stored as a Postgres enum of `enum_values` |

A model has exactly the fields you declare: declare its primary key. A field named `created_at` or
`updated_at` of type `timestamp`/`timestamptz` with no default is set to the current time; any other
date or timestamp field is set only with `default: now` (or `today`).

---

## Auto-generated APIs

A model's CRUD routes are mounted at `/models/<name in lower case>/`, and only the operations listed in
`spec.api.crud`:

| Method | Path | Operation |
|--------|------|-----------|
| `GET` | `/models/candidate/` | `list` (supports `?limit`, `?offset`, `filter[field]=…`) |
| `POST` | `/models/candidate/` | `create` |
| `GET` | `/models/candidate/{id}` | `read` |
| `PATCH` | `/models/candidate/{id}` | `update` (partial) |
| `DELETE` | `/models/candidate/{id}` | `delete` |

The routes need the scopes `candidate:read`, `candidate:write` and `candidate:delete`, unless
`spec.access` names others. `expose_model_crud: false` in `.tuvl/system.yaml` removes every CRUD route.

!!! note "Swagger UI"
    The generated endpoints appear in the **API Docs** section of the Insight portal and in the standard `/docs` Swagger UI.

---

## Using a model in a workflow

List the model in the workflow's `spec.models`, then read and write it with a `tool` agent
(`use: db`) or `ctx.db` in a `code` agent:

```yaml
- id: save_candidate
  description: Store the candidate
  engine: tool
  inputs:  { name: str, email: str }
  outputs: { candidate: Candidate }
  tool: { use: db, model: Candidate, op: create, values: { full_name: "{{ name }}", email: "{{ email }}" } }
  routes: { default: END, conflict: END.duplicate, error: END.failed }
```

Operations: `create`, `read`, `update`, `delete`, `list`, `upsert`. Models are also types:
`Candidate`, `Candidate.create`, `list[Candidate]`.

---

## Versions

Every model definition is versioned by `metadata.schema_version`. Several versions of a model can live
in `models/`; the sidebar switches each on or off and forks one into a new version.
