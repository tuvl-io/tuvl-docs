# Federation

The Federation section configures sign-in through an external identity provider. Once configured, users can sign in with Google, GitHub, Microsoft, a custom OAuth2 provider or a central tuvl IAM instead of (or in addition to) email and password. Each provider is a `kind: FederationProvider` file in `federation/`; the page reads and writes those files. The full reference is [Federated Login](../security/federation.md).

![Federation page](../assets/screenshots/insight-federation.png)

---

## How federation works

1. The user clicks **Sign in with Google** (or another provider); the app sends the browser to `/auth/oauth/<provider>/start`.
2. tuvl redirects to the provider's OAuth2 authorisation endpoint.
3. After the user consents, the provider redirects back to `https://<your-tuvl-host>/auth/oauth/<provider>/callback`.
4. tuvl exchanges the code, reads the user's profile, and finds or creates the tuvl user ([Account Linking](../security/federation.md#account-linking)).
5. tuvl issues its own access token: in the URL fragment (`#token=…`) of `TUVL_OAUTH_UI_REDIRECT_URL` when that is set, otherwise as JSON.

---

## Supported providers

| Provider | `spec.provider` |
|----------|-----------------|
| Google | `google` |
| GitHub | `github` |
| Microsoft (Entra) | `microsoft` |
| Any other OAuth2 / OIDC provider | `custom`, with `auth_url`, `token_url` and `userinfo_url` |
| A central tuvl IAM | `tuvl`, with `issuer` ([A central tuvl IAM](../security/federation.md#a-central-tuvl-iam)) |

---

## Provider YAML format

```yaml title="federation/google.yaml"
kind: FederationProvider
version: v1
enabled: true
metadata:
  name: google          # the <provider> in /auth/oauth/<provider>/…
spec:
  provider: google
  client_id: ${GOOGLE_CLIENT_ID}
  client_secret: ${GOOGLE_CLIENT_SECRET}
  scope: "openid email profile"   # optional; a space-separated string
```

For any other provider:

```yaml title="federation/my_sso.yaml"
kind: FederationProvider
version: v1
enabled: true
metadata:
  name: my_sso
spec:
  provider: custom
  client_id: ${SSO_CLIENT_ID}
  client_secret: ${SSO_CLIENT_SECRET}
  auth_url: https://sso.example.com/oauth2/authorize
  token_url: https://sso.example.com/oauth2/token
  userinfo_url: https://sso.example.com/oauth2/userinfo
  scope: "openid email profile"
```

---

## Configuring a provider in the portal

Click **+** to open the form. It asks each provider type for what that type takes:

| Section | Fields | Provider types |
|---------|--------|----------------|
| Provider | Provider type, Name (used in its URLs; fixed once saved), Description, Enabled | all |
| Credentials | Client ID and Client secret (`${ENV_VAR}` references); Tenant for Microsoft (`common` by default) | Google, GitHub, Microsoft, custom |
| Central IAM | Issuer (it can be a `${VAR}`), and the client ID and secret the central IAM gave this application | tuvl |
| Endpoints | Auth, Token and Userinfo URLs, Scope (required), PKCE | custom |
| Roles and local sign-in | Sync roles, Publish roles, Local sign-in (`off`, `admins` or `all`) | tuvl |
| Access control | Allowed domains (empty allows any), Allowed users (GitHub logins), Default role | all; Allowed users for GitHub |
| Overrides | Auth, Token and Userinfo URLs, Scope and PKCE, shown against the type's built-in values | Google, GitHub, Microsoft |

Choosing another type resets the settings of the old one, so a GitHub provider does not keep Google's scope. The
file's YAML is beside the form and editable under **Advanced**. A save the server would refuse is stopped with the
reason, and a field the type does not use is named and left out when the file is saved. Saving a provider restarts
`tuvl dev`, which reloads the federation files.

-------|-------------|
| Name | The provider's name, used in its URLs; fixed once saved |
| Description | Optional label |
| Provider type | Google, GitHub, Microsoft / Azure AD, Custom OAuth2 or tuvl |
| Enabled | Toggle without deleting the config |
| Client ID, Client secret | Use `${ENV_VAR}` syntax to reference environment variables |
| Access Control | Email domains allowed to sign in (`allowed_domains`); empty allows any |
| Scope | Space-separated OAuth2 scopes; the provider's default when empty |
| Tenant ID | Microsoft only; `common` by default |
| Auth, Token, Userinfo URL overrides | Required for a custom provider; optional for the others |

The form has no field for `issuer`, `default_role`, `allowed_users`, `pkce` or the `tuvl` provider's
role settings: set those in the YAML file.

---

## Callback URL

Register the following redirect URI in your OAuth2 provider console:

```
https://<your-tuvl-host>/auth/oauth/<provider-name>/callback
```

For example, if tuvl runs at `https://myapp.example.com` with provider name `google`:

```
https://myapp.example.com/auth/oauth/google/callback
```

tuvl builds it from `TUVL_OAUTH_BASE_URL` (default `http://localhost:8885`); set that to your public address.

The sign-in state that must survive until the callback is kept in Postgres, or in Redis when one is configured, so the callback may land on any worker.

---

## Roles for new users

By default, federated users are created with no roles. Assign roles after the first login via the [IAM panel](iam.md), or name a role every new user of this provider gets:

```yaml
spec:
  provider: google
  client_id: ${GOOGLE_CLIENT_ID}
  client_secret: ${GOOGLE_CLIENT_SECRET}
  allowed_domains: ["mycompany.com"]
  default_role: employee      # must already exist
```

With `provider: tuvl` the central IAM decides who holds the roles it manages (`sync_roles`).
