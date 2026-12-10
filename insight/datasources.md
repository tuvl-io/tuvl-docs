# Datasources

The Datasources section manages your PostgreSQL connection configuration files. Each `*.yaml` file under `datasources/` defines one named database connection.

![Datasources page](../assets/screenshots/insight-datasources.png)

---

## Datasource list

The sidebar lists every datasource of the project by name; a disabled one (`enabled: false`) carries an
**off** badge. Click one to see its settings, or **+** to add one.

---

## Connection editor

The form takes the name, host, port, database, username and password; a YAML preview beside it follows
as you type. You can also edit the YAML there, for connection options the form does not have
([Datasource Configuration](../configuration/datasources.md)); the form picks up the change.

---

## Datasource YAML format

```yaml
kind: DataSource
version: v1
enabled: true
metadata:
  name: primary_db
spec:
  type: postgres
  connection:
    host: "${POSTGRES_HOST:localhost}"
    port: "${POSTGRES_PORT:5432}"
    database: "${POSTGRES_DB:myapp}"
    username: "${POSTGRES_USER:postgres}"
    password: "${POSTGRES_PASSWORD:}"
  pooling:
    min_size: 2
    max_size: 10
```

---

## Environment variable syntax

tuvl connection fields support `${ENV_VAR_NAME:default_value}` placeholders. At startup, tuvl substitutes the value from the environment. If the variable is not set, the default after `:` is used.

| Syntax | Behaviour |
|--------|-----------|
| `${POSTGRES_HOST:localhost}` | Use `POSTGRES_HOST` env var, fallback to `localhost` |
| `${POSTGRES_PASSWORD:}` | Use `POSTGRES_PASSWORD` env var, fallback to empty string |
| `${POSTGRES_HOST}` | Use `POSTGRES_HOST` env var; startup fails with an error naming it if it is unset |

!!! tip "Local development"
    Set your credentials in a `.env` file at the project root. tuvl automatically loads `.env` on startup in dev mode.

---

## Multiple datasources

You can define multiple datasource files for different databases (e.g. `primary.yaml`, `analytics.yaml`). Each is registered by its `metadata.name` and can be referenced in model definitions:

```yaml
kind: ModelDefinition
version: v1
metadata:
  name: AnalyticsEvent
spec:
  datasource: analytics     # the metadata.name of a datasource
  tablename: events
  fields: { ... }
```

If no `datasource` key is specified, the model uses the primary datasource (`metadata.primary: true`, or
else the first Postgres datasource loaded).

---

## Automatic migrations

On startup, tuvl runs `CREATE TABLE IF NOT EXISTS` for every enabled model against its configured datasource. Existing tables are not dropped, truncated or altered — only missing tables are created, so a field added to an existing model needs a migration.

For production schema migrations, use a tool like [Alembic](https://alembic.sqlalchemy.org/).
