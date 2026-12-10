# Access Tokens

tuvl authenticates callers with **access tokens**: JSON Web Tokens (JWTs) signed with the
server's Ed25519 key (`alg: EdDSA`). A token carries the caller's identity, IAM roles and
scopes; it can't be forged or altered without the key, and any service holding tuvl's public
key can verify it.

---

## Token Structure

A token is three base64url parts — header, claims, signature — sent in every API request as
an HTTP Bearer token:

```http
Authorization: Bearer eyJhbGciOiJFZERTQSIsImtpZCI6Ii4uLiJ9.eyJpc3MiOiJ0dXZsIiwuLi59.c2ln…
```

```json title="header"
{ "alg": "EdDSA", "typ": "JWT", "kid": "tX6By-eOwUtPXkJI" }
```

```json title="claims"
{
  "iss": "tuvl",
  "sub": "550e8400-e29b-41d4-a716-446655440000",
  "groups": ["hr_manager"],
  "scopes": ["requisition:write", "candidate:read"],
  "tenant": "acme",
  "idp": "central",
  "iat": 1747094400.123,
  "exp": 1747180800,
  "jti": "9f2c…"
}
```

| Claim | Meaning |
|---|---|
| `iss` | Always `tuvl` |
| `sub` | The user id |
| `groups` | The user's IAM role names |
| `scopes` | The scopes those roles grant |
| `tenant` | The tenant id — multi-tenant deployments only |
| `idp` | The central tuvl IAM (`provider: tuvl`) the session started at — only for such a sign-in |
| `iat` | Issued at (seconds, millisecond precision) |
| `exp` | Expiry (seconds) — omitted only when `TUVL_TOKEN_TTL_SECONDS=0` |
| `jti` | A unique token id |

!!! warning "Claims are readable, not secret"
    A JWT is signed, not encrypted: anyone holding a token can read its claims (that's how
    clients show who is signed in). Keep secrets and personal data out of tokens.

---

## Token Lifecycle

```mermaid
stateDiagram-v2
    [*] --> Minted: POST /auth/token\nor OAuth callback
    Minted --> Active: Valid, not expired, not revoked
    Active --> Expired: exp passed
    Active --> Revoked: POST /auth/logout\nor POST /auth/refresh (old token)
    Active --> Ended: user deactivated, deleted,\nor a role/scope taken away
    Active --> Refreshed: POST /auth/refresh (new token issued)
    Expired --> [*]
    Revoked --> [*]
    Ended --> [*]
```

---

## Token TTL

The default lifetime is **86400 seconds (24 hours)**. Change it per deployment:

```env title=".env"
TUVL_TOKEN_TTL_SECONDS=3600   # 1 hour
```

Setting `TUVL_TOKEN_TTL_SECONDS=0` omits `exp` entirely. This is **not recommended for
production** — such tokens end only by revocation or a session end.

A token from a sign-in through a central tuvl IAM carries `idp` and lasts no longer than the IAM vouches
for the session: its `expires_in` (`TUVL_OIDC_ACCESS_TOKEN_SECONDS` there, 600 by default), or 600 seconds
when it gives none. Refreshing such a token asks the IAM again; while it cannot be reached, the refresh
answers `503`.

An expired token is refused by signature verification itself:

```json
HTTP/1.1 401 Unauthorized
{"detail": "Token has expired or failed authorization checks."}
```

---

## Token Refresh

A client may request a new token before expiry:

```bash
curl -X POST http://localhost:8885/auth/refresh \
  -H "Authorization: Bearer <current_token>"
```

The server:
1. Verifies the current token (valid, not expired, not revoked)
2. Looks up the user in the database (must still be active)
3. Mints a new token with a fresh TTL and the user's current roles
4. **Revokes the old token** by adding it to the blacklist

```json
{ "access_token": "<new token>", "token_type": "bearer" }
```

Clients can tell when to refresh by reading `exp` — `@tuvl/client` has `isTokenExpired(token)`.

---

## Revocation and Session Ends

**Revocation.** Logout and refresh revoke the token, and every request checks for that, so it's
refused even before `exp`. A revocation is stored under the token's `jti` — the raw token is never
persisted.

**Session ends.** When a user's access shrinks — deactivated, password changed, deleted, a
role removed, or a role they hold deleted or stripped of a scope — tuvl records *sessions
ended now* for that user, and every token issued before then is refused with
`401 Session ended — sign in again.` Granting access ends nothing; it arrives at the next
sign-in.

### Storage backends

| Backend | When used | Scope |
|---------|-----------|-------|
| **Redis** | A `type: redis` datasource is configured and reachable | Shared across all workers |
| **Postgres** | Otherwise: the primary datasource | Shared across all workers |

Either way a revocation or session end written by one worker, or by `tuvl iam`, holds on every worker
and survives a restart. With Postgres each worker keeps an answer for `TUVL_SESSION_CACHE_SECONDS`
(default 5). When the store cannot be reached, a request with a token is refused with
`503`, never let in. See [Redis Configuration](../configuration/redis.md).

Entries live as long as a token can (the token TTL), then expire on their own.

---

## Signing Keys

Tokens are signed with an **Ed25519** private key managed by `TuvlKeyManager`.

### Persistent mode (required for production)

```env title=".env"
TUVL_SIGNING_KEY=<64-hex-char Ed25519 private key>
```

Generate a key with the CLI:

```bash
tuvl generate key            # prints the key and the .env line to paste
tuvl generate key --write    # writes TUVL_SIGNING_KEY into the project .env (mode 0600)
```

!!! warning "Required for `tuvl serve app`"
    Production mode fails closed if no signing key is set — it will **not** fall back to an
    ephemeral key the way `tuvl dev` does. Keep the key stable: changing `TUVL_SIGNING_KEY` on
    its own invalidates every existing token. To rotate without signing anyone out, use
    `TUVL_SIGNING_KEY_PREVIOUS` (below).

### Rotating the key without signing anyone out

`TUVL_SIGNING_KEY_PREVIOUS` takes one or more retired private keys (64 hex characters each, comma-separated).
They sign nothing; their public keys verify tokens already issued and are published at `/auth/jwks.json` after
the current key, and the token header's `kid` picks the key. A rolling deploy runs old and new pods side by side,
so rotate in three steps:

1. Make a key (`tuvl generate key`) and deploy with it in `TUVL_SIGNING_KEY_PREVIOUS` while `TUVL_SIGNING_KEY` still holds the current one.
2. Deploy again with the two swapped: `TUVL_SIGNING_KEY` is the new key, `TUVL_SIGNING_KEY_PREVIOUS` the old one.
3. After the longest token lifetime has passed (`TUVL_TOKEN_TTL_SECONDS`, 24 hours by default), remove `TUVL_SIGNING_KEY_PREVIOUS`.

A value that is not 64 hex characters stops the boot, naming the variable. Revocations and session ends do not
depend on the key. [Key management](../internals/auth.md#10-key-management)

??? note "Generate without the CLI"
    ```bash
    python3 -c "from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PrivateKey as K; from cryptography.hazmat.primitives import serialization as s; print(K.generate().private_bytes(s.Encoding.Raw, s.PrivateFormat.Raw, s.NoEncryption()).hex())"
    ```

### Ephemeral mode (development only)

Without a signing key:

- **Production mode** (the default): the server **refuses to start** with a `RuntimeError`.
- **Dev mode** (`tuvl dev`): a fresh key is generated in memory; tokens are invalid after a
  restart, and a warning says so.

### Verifying tokens elsewhere

tuvl publishes its public key as a JSON Web Key Set:

```bash
curl http://localhost:8885/auth/jwks.json
# {"keys":[{"kty":"OKP","crv":"Ed25519","x":"…","kid":"tX6By-eOwUtPXkJI","alg":"EdDSA","use":"sig"}]}
```

A gateway or another service can verify tuvl tokens offline with it — accept `EdDSA` only,
and check `iss: tuvl` and `exp`. Offline verification can't see revocations or session ends;
call `GET /auth/me` when those matter.

---

## Security Guarantees

| Property | How it is achieved |
|----------|--------------------|
| **Integrity** | Ed25519 signature — any change to header or claims invalidates the token |
| **No algorithm confusion** | Only `EdDSA` is accepted: `alg: none` and HMAC tokens keyed with the public key are refused |
| **Required claims** | `iss`, `sub` and `iat` must be present; `iss` must be `tuvl`; claims are shape-checked |
| **Expiry** | `exp` is signed and checked on every request |
| **Revocation** | Revoked `jti`s in Redis or Postgres, shared by every worker |
| **Immediate access removal** | Session ends refuse tokens issued before a user's access shrank |
| **Name injection prevention** | Scope/group values validated against `^[\w:.\-/]+$` before minting |

---

## Token Inspection

The claims are readable with any JWT tool (the signature isn't checked by these):

```bash
python3 -c "import jwt,sys; print(jwt.decode(sys.argv[1], options={'verify_signature': False}))" "$TOKEN"
```

From TypeScript, `readToken(token)` in `@tuvl/client` returns the claims.
