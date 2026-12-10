# Redis Configuration

Redis is optional. tuvl keeps three kinds of short-lived security state in one shared store:

| State | Without Redis | With Redis |
|-------|---------------|------------|
| OAuth sign-in state (CSRF state, PKCE verifier, device logins) | Postgres, the primary datasource (`tuvl_system_oauth_states`) | Redis |
| Token revocation (logout, refresh) | Postgres (`tuvl_system_iam_revoked_tokens`) | Redis |
| Session end (deactivation, role or password change) | Postgres (`tuvl_system_iam_session_ends`) | Redis |

Either way every worker and replica sees what another one wrote, and it survives a restart: a sign-in
callback may land on any worker, and a logout holds everywhere. Running several workers
(`tuvl serve app --workers 4`) works with Postgres alone.

---

## When to add Redis

Add Redis when you want these lookups off your database: each authenticated request checks the store, and
Redis answers are fast and expire on their own. In Postgres a worker keeps the answer for
`TUVL_SESSION_CACHE_SECONDS` (default 5) to spare the database a read per request.

When the store cannot be reached, a request with a token is refused with HTTP 503, never let in.

---

## Configuration

Create a YAML file in your project's `datasources/` directory:

```yaml title="datasources/redis-primary.yaml"
kind: DataSource
version: v1
metadata:
  name: redis-primary
spec:
  type: redis
  connection:
    host: ${REDIS_HOST:localhost}
    port: ${REDIS_PORT:6379}
    db: 0
    password: ${REDIS_PASSWORD:}    # empty string → no AUTH command sent
```

Or give one URL; it wins over the parts:

```yaml title="datasources/redis-primary.yaml"
kind: DataSource
version: v1
metadata:
  name: redis-primary
spec:
  type: redis
  connection:
    url: ${REDIS_URL}    # redis://, rediss:// (TLS) or unix:///path/to/redis.sock?db=0
```

tuvl uses the first `type: redis` datasource by `metadata.name` (sorted alphabetically) and
connects to it at startup.

### Connection Properties

| Property | Type | Default | Description |
|----------|------|---------|-------------|
| `url` | string | *(none)* | `redis://[:password@]host:port/db`, `rediss://…` for TLS, or `unix://` for a socket |
| `host` | string | `localhost` | Redis server hostname or IP |
| `port` | integer | `6379` | Redis server port |
| `db` | integer | `0` | Database index (0–15) |
| `password` | string | *(none)* | AUTH password; omit or leave blank for no auth |

### Environment Variables

```env title=".env"
REDIS_HOST=redis.internal
REDIS_PORT=6379
REDIS_PASSWORD=your-redis-password   # optional
```

### Environment Variable Syntax

The `${VAR:default}` syntax used in the YAML is resolved before connecting:

| Pattern | Behaviour |
|---------|-----------|
| `${REDIS_HOST:localhost}` | Uses `REDIS_HOST` env var; falls back to `localhost` |
| `${REDIS_PASSWORD:}` | Uses `REDIS_PASSWORD` env var; falls back to empty string (no auth) |
| `${REDIS_HOST}` | Requires `REDIS_HOST` to be set — fails startup with a clear error if missing |

---

## Startup Behaviour

At startup tuvl logs one of these events:

| Event | When | Then |
|-------|------|------|
| `redis.connected` | Redis answered | The shared state lives in Redis |
| `redis.not_configured` | No `type: redis` datasource | The shared state lives in Postgres |
| `redis.unreachable.fallback_postgres` | A Redis datasource is configured but does not answer | This process uses Postgres |

To make a deployment refuse to start without Redis, set `TUVL_REQUIRE_REDIS=true`: with no Redis
datasource, no `redis` package or an unreachable server, startup stops with an error that says which.
Use it when several workers or replicas run, so that none of them falls back to Postgres while the others
use Redis: state written in one store is not seen through the other.

---

## Using Redis for Other Purposes

The Redis client is accessible in application code for custom caching or messaging:

```python
from tuvl.core.infra.redis import get_redis_client, is_redis_available

async def my_function():
    if is_redis_available():
        redis = get_redis_client()
        await redis.set("my:key", "value", ex=300)
    else:
        # fallback path
        ...
```

---

## Docker Setup

```yaml title="docker-compose.yml"
services:
  redis:
    image: redis:7-alpine
    ports:
      - "6379:6379"
    command: redis-server --requirepass "${REDIS_PASSWORD}"
    volumes:
      - redis_data:/data

  tuvl:
    # ...
    environment:
      REDIS_HOST: redis
      REDIS_PASSWORD: "${REDIS_PASSWORD}"
    depends_on:
      - redis

volumes:
  redis_data:
```

---

## Managed Redis Services

| Provider | Notes |
|----------|-------|
| **AWS ElastiCache** | Set `host` to the primary endpoint and `password` to the auth token, or a `rediss://` `url` with in-transit encryption |
| **Redis Cloud** | `url: rediss://…` for TLS |
| **Upstash** | Use the TCP endpoint as a `rediss://` `url` (the REST API is not used) |
| **Render / Railway** | `url: ${REDIS_URL}` with the internal URL they provide |
| **Azure Cache for Redis** | `url: rediss://:<access key>@<name>.redis.cache.windows.net:6380/0` |

---

## UI Configuration

Redis can be configured directly from the tuvl UI:

1. Navigate to **Settings → Infrastructure → Redis**
2. Fill in the host, port, db index, and optional password
3. Click **Save** — the YAML file will be written to `datasources/redis-primary.yaml`

The status badge shows **Configured** when the file exists. Whether Redis answered shows in the server
logs at startup.
