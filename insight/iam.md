# IAM — Users, Roles & Scopes

The IAM section of the Insight portal is the browser-based interface for managing users, roles, and permission scopes. It mirrors the [IAM concepts](../security/iam.md) documented in the Security section.

![IAM page](../assets/screenshots/insight-iam.png)

---

## Overview

The dashboard shows four counters at the top:

| Counter | Meaning |
|---------|---------|
| Total users | All users in the database |
| Active | Users whose account is active (not deactivated) |
| Roles | Total number of defined roles |
| Scopes | Unique scopes across all roles |

Below the counters, tabs switch between the **users** and **roles** views.

---

## Users

### Listing users

The users table shows email, phone number, display name (first and last name), authentication method (password / federated), assigned roles, and whether the account is active. Use the search box to filter by email, phone number, or name.

### Creating a user

Click **+ New User** to open the creation dialog:

| Field | Description |
|-------|-------------|
| Email | Unique email address — can be used as the login username |
| Phone | Optional phone number — can also be used as the login username |
| First/Last Name | Basic user details |
| Password | Initial password (bcrypt-hashed at rest) |

A new user is active; assign roles from the user's row afterwards.

### Editing a user

From a user's row you can:

- **Edit user**: change the phone number, names or password, or switch **Account active** off to
  deactivate the account without deleting it
- **Assign role**, or remove one
- **Delete user** permanently

---

## Roles

### Listing roles

The roles tab shows every defined role and the scopes it grants.

### Creating a role

Click **+ New Role**:

| Field | Description |
|-------|-------------|
| Name | Unique role identifier (snake_case) |
| Description | Optional |
| Scopes | `resource:action` strings, added one at a time |

**Edit scopes** changes a role's scopes later; **Delete role** removes it.

### Built-in scopes

| Scope | Gates |
|-------|-------|
| `iam:admin` | All `/auth/admin/*` endpoints, including this IAM panel; passes every other scope check |
| `runs:read` | Reading every run of the tenant (the person who started a run may always read it) |
| `runs:control` | Pausing, resuming, aborting and steering runs |
| `approvals:decide` | Deciding a pending approval |
| `roles:manage` | The `/auth/roles/*` membership routes |
| `artifacts:read`, `artifacts:write` | Listing and uploading artifacts (`/api/artifacts`) |
| `mcp:connect` | Connecting to the workflows' MCP export (`/mcp`) |
| `<model>:read`, `:write`, `:delete` | A model's CRUD routes (unless `spec.access` names others) |
| `<model>:read_secure` | Reading the model's `secure: true` fields |

Other scopes are yours to define: a workflow asks for one with `metadata.required_scope`, a `human` step
or an approval with `required_scope`. The full list is in [IAM](../security/iam.md).

---

## Access requirements

!!! warning "iam:admin scope required"
    To view or modify users and roles through the portal, your session token must carry the `iam:admin` scope. In dev mode this is granted automatically to the dev-key session. If you see the "IAM admin access required" banner, check that you started the server with `tuvl dev` and are logged in with the dev key.

---

## Bootstrap

When running `tuvl dev` for the first time against an empty database, use the bootstrap endpoint to create the first superadmin before any users exist. A production server never serves `/auth/bootstrap`: set `TUVL_BOOTSTRAP_ADMIN_EMAIL` and `TUVL_BOOTSTRAP_ADMIN_PASSWORD` for the first start, or run `tuvl iam reset-admin <email>`. It mounts `/auth/admin/*` only when `iam` is in `spec.api.expose` ([IAM reference](../security/iam.md#bootstrap)):

```bash
curl -X POST http://localhost:8885/auth/bootstrap \
  -H "Content-Type: application/json" \
  -d '{"email": "admin@example.com", "phone_number": "+15551234567", "first_name": "Admin", "password": "change-me-now"}'
```

See the [IAM reference](../security/iam.md#bootstrap) for full details.

---

## REST API

All IAM operations are also available via the REST API under `/auth/admin/`:

| Method | Path | Action |
|--------|------|--------|
| `GET` | `/auth/admin/users` | List all users |
| `POST` | `/auth/admin/users` | Create a user |
| `GET` | `/auth/admin/users/{id}` | Get a user |
| `PATCH` | `/auth/admin/users/{id}` | Update a user |
| `DELETE` | `/auth/admin/users/{id}` | Delete a user |
| `POST` | `/auth/admin/users/{id}/invite` | Make a one-time link for the user to set their own password |
| `POST`, `DELETE` | `/auth/admin/users/{id}/roles/{role_id}` | Assign or remove a role |
| `GET` | `/auth/admin/roles` | List all roles |
| `POST` | `/auth/admin/roles` | Create a role |
| `PATCH` | `/auth/admin/roles/{id}` | Change a role's description, or disable it |
| `PATCH` | `/auth/admin/roles/{id}/scopes` | Change a role's scopes |
| `DELETE` | `/auth/admin/roles/{id}` | Delete a role |
