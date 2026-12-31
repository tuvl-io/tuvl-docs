# What's new

What changed in each release, newest first. tuvl **2.0.0** was a redesign: workflows are graphs of typed **agents**, every run is **durable and
journaled**, and projects are built **spec-first**. The full list of changes is in the
[changelog](https://github.com/tuvl-io/tuvl/blob/main/CHANGELOG.md).

!!! info "License: Apache 2.0"
    tuvl is licensed under the **Apache License, Version 2.0**, which includes an express patent grant.
    Using, modifying and selling software built on tuvl is free. [The license](license.md)

## New in 2.3.0

**A host can run a signed bundle with its own resources**, **the central sign-in becomes a directory in which applications
manage their own people**, and **`tuvl deploy` gets a development deploy**.
Install it with `uv tool install "tuvl[standard]==2.3.0"` (or `pip install "tuvl[standard]==2.3.0"`); `@tuvl/client`
2.2.0 stays the current browser client and works with a 2.3 server unchanged.

!!! warning "Before you upgrade from 2.2.0"
    Check first, with the new tuvl: `uvx --from "tuvl[standard]==2.3.0" tuvl upgrade project --to 2.3.0 --check`
    reports, with the file and line, the points it can read from your project's files (not `tzdata` or the signing
    key), and `tuvl upgrade project --to 2.3.0` applies the automatic ones. [Upgrading a project](internals/project.md#upgrading-a-project)

    - **Plain `tuvl deploy` is now a development deploy.** Production needs `tuvl deploy --prod`: change every CI job,
      script and runbook that runs `tuvl deploy` and means production. `--archive` and `--bundle` imply `--prod`.
    - **A production server never serves `POST /auth/bootstrap`**, even when it exposes `iam`. Make the first
      administrator with `TUVL_BOOTSTRAP_ADMIN_EMAIL` and `TUVL_BOOTSTRAP_ADMIN_PASSWORD` at the first start, or with
      `tuvl iam reset-admin <email>`. A server that already has an administrator needs nothing.
    - **A web UI served from a bundle is not shown in a frame of another site** until `TUVL_UI_FRAME_ANCESTORS` names
      its parents (`scheme://host[:port]`, separated by commas).
    - **On an OpenID provider, `tuvl lint project --strict` can turn red.** A workflow that any signed-in person may start
      is now a warning: give it a `required_scope` or a `required_group`, or mark it `public`. `tuvl lint project` shows
      this one; the upgrade check does not.
    - **Run `tuvl generate lock` once after the upgrade.** `tuvl.lock` records the tuvl version, so `tuvl ship` stops
      (V024) until it is regenerated.
    - **`tuvl ship --format bundle` also packs the non-Python files under `agents/`.** A file there over 5 MiB stops the
      ship: keep large files out of `agents/`.
    - **`tzdata` is a new dependency** of `tuvl`, so schedule time zones resolve the same way on every system.
    - **A production deploy to a cloud that takes bundles needs your signing key** (`--sign-key` or
      `TUVL_BUNDLE_SIGN_KEY`). Any other cloud gets the archive as before.
    - **A `FederationProvider` file whose `enabled` is neither `true` nor `false` no longer loads.** The text `"false"` in
      quotes now means off; before, it left the provider on.

    Nothing has to be run for the database: the engine adds the tables and columns of the central sign-in at its first
    start. In a project, run `tuvl update skills` to get the updated skills. From a 2.3.0 beta, the first four points
    apply. Every point, with its detail, is in the [changelog](https://github.com/tuvl-io/tuvl/blob/main/CHANGELOG.md).

**Deploying**

- **A development deploy.** On a platform that offers one, `tuvl deploy` sends the working folder to the project's
  development sandbox and prints its address. Files git ignores, environment files and key files are never packed. A
  platform without development sandboxes stops the command before anything is sent.
  [CLI reference](internals/cli.md#shipping-and-operations)
- **Regions.** `--region` names the region of a platform that has several, for both kinds of deploy; a project can keep it
  in `config.yaml` as `spec.deploy.region`.
- **Bundles to a cloud.** `tuvl deploy --prod` sends a signed bundle, with the web UI inside, to a cloud that takes one.
  [Deploying to a tuvl cloud](internals/bundles.md#deploying-to-a-tuvl-cloud)
- **Releases from CI.** `tuvl publish` sends a signed bundle to a host's version store without deploying it.
  `--version-from-tag` takes the version from the git tag, and a bundle records the commit and tag it was built from.
  [Publishing a version](internals/bundles.md#publishing-a-version)

**Plugin bundles**

- **A bundle names what the app needs**: its datasources, stores, models, outbound hosts and schedules. It carries the
  app's migrations, the files its `code` agents read and its web UI, which it serves on the API's origin.
  [The manifest](internals/bundles.md#bundle-manifestjson), [a web UI in the bundle](internals/bundles.md#a-web-ui-in-the-bundle)
- **For hosts.** A host supplies the datasources, stores and models at start, re-seals a verified bundle for its own
  workers and asks the app when it may sleep. [Resources from the host](internals/bundles.md#resources-from-the-host),
  [re-sealing](internals/bundles.md#re-sealing-for-another-signer-or-recipient),
  [sleeping an idle app](internals/bundles.md#sleeping-an-idle-app)
- **Schema migrations.** `tuvl db migrate` applies the pending `migrations/*.sql` of a project or a bundle, each once,
  before a release starts. [App schema migrations](internals/migrations.md)
- **`tuvl iam --bundle`** manages the users of an app that has no project folder.
  [Maintenance tasks](internals/bundles.md#embedding-maintenance-tasks)

**Central IAM and single sign-on**

- **Applications manage their own people.** A client with a `directory` block creates and invites its own users, gives
  them its roles, and removes a user it created who has not signed in yet. [Users an application creates](internals/sso.md#users-an-application-creates)
- **`require_role`** turns away a person who holds none of an application's roles.
  [Only users who hold a role](internals/sso.md#only-users-who-hold-a-role)
- **The sign-in form on the application's own page.** The central IAM still holds the accounts and checks the password.
  [The application's own sign-in page](internals/sso.md#the-applications-own-sign-in-page)
- **Applications are added while the IAM runs**, with no file and no restart.
  [Applications added while it runs](internals/sso.md#applications-added-while-it-runs)
- **Directories.** A person is in exactly one directory, and each application is given access to the directories it needs.
  [Directories](internals/sso.md#directories)
- **Who holds which role.** The people list filters by role and by the client that made a person, and can carry each
  person's client roles. The IAM records who gave a client role and when, and `GET /auth/me` gives a person their own.
  [What an administrator sees](internals/sso.md#what-an-administrator-sees)
- **The account chooser.** `prompt: select_account` in a `FederationProvider` file makes a provider such as Google ask
  which account to use. [Federation providers](internals/auth.md#5-federation-providers)

**Runtime and operations**

- Scheduled workflows follow a time zone (`trigger.schedule.timezone`) and can catch up after a late start
  (`TUVL_SCHEDULE_CATCH_UP_SECONDS`). [Scheduler](internals/runtime.md#scheduler)
- `TUVL_TELEMETRY_EXPORTER=none` keeps trace ids in the logs without exporting.
  [Tracing without exporting](internals/observability.md#tracing-without-exporting)
- `TUVL_REDIS_KEY_PREFIX` sets the start of every key tuvl writes to Redis.
- Webhooks and the `http` tool's `{{ }}` host can go through an outbound proxy (`TUVL_OUTBOUND_PROXY`).
  [Webhooks](internals/webhooks.md#security)
- `tuvl check storage` tests the two behaviours that differ between S3-compatible services.
  [Blob storage](internals/storage.md)

**Coding agents and tooling**

- `tuvl upgrade project` and the `tuvl-upgrade` skill cover 2.2 to 2.3.
- `tuvl lint project --strict` no longer fails a project that has no model; it is a note now.
- Insight can open behind a front that has signed the person in (`TUVL_DEV_TRUSTED_SUBJECT_HEADER`, development mode
  only). Use it only behind a front that removes the header from incoming requests.

**Fixed**

- Federated sign-in works when the app is served under a path prefix.
- Signing out, removing a person or removing an application no longer fails with a server error while the same sign-in
  is refreshed, and neither does a refresh token that several requests present at once.
- A person the central IAM turns away after one of its federation providers sees a page with a link back to the sign-in
  page, not a JSON error.
- `tuvl ship` refuses a `Storage` file with a written-out credential; before, the build passed and the app failed when it
  loaded the store.

**Security**

- **The one-time setup route is served by a development server only.** Before, a production server that exposed `iam`
  served it, and until the first administrator existed anyone who reached the server could become administrator.
- **`tuvl-insight` needs `pypdf>=7.2.0`**, which fixes an advisory about crafted PDF files.

## New in 2.2.0

**One tuvl application can be the sign-in for all the others**, and **a project can ship as one signed, encrypted
file** that a host runs without the project directory or Insight.
Image and archive shipping and directory-mode `tuvl dev` / `tuvl serve app` work as before.
Install it with `uv tool install "tuvl[standard]==2.2.0"` (or `pip install "tuvl[standard]==2.2.0"`); `@tuvl/client`
2.2.0 goes with it (`npm install @tuvl/client`).

!!! warning "Before you upgrade from 2.1.1"
    Check first, with the new tuvl: `uvx --from "tuvl[standard]==2.2.0" tuvl upgrade project --to 2.2.0 --check`
    reports which of these points apply to your project, with the file and line, and `tuvl upgrade project --to 2.2.0`
    applies the automatic ones. [Upgrading a project](internals/project.md#upgrading-a-project)

    - **Connection settings that were ignored now apply.** If a `DataSource` or Redis `connection` already has a `url`,
      it is now used instead of `host`, `port` and the other parts. The same goes for `statement_cache_size` and `ssl`
      under a `DataSource`'s `pooling`.
    - A log query on the `host`, `port` or `database` fields of `postgres.engine.building` has to use `where`.
    - **Multi-tenant:** apply `tuvl generate rls` before the upgrade and run as a role that is neither a superuser nor
      `BYPASSRLS`; a production server now refuses to start otherwise.
    - **Run `tuvl generate lock` once after the upgrade.** `tuvl.lock` records the tuvl version, so `tuvl ship` stops
      (V024) until it is regenerated; the content hash of structured artifacts (guardrails, judges, rules, hooks, MCP
      servers) changes too.
    - **Approve your specs again before the next `tuvl ship`.** An approval now covers the front matter's `workflow:`
      as well as the body, and the ship gate is stricter for approved specs: a missing task list, a step without a
      task, or an agent or workflow that no spec lists stops it. `tuvl verify spec` also reports triggers the spec's
      `Trigger:` line does not declare (R001), decide rules past the spec's (R007) and code blocks in `# Data` or
      `# Flows` (S001).
    - **Approvals need a person.** `tuvl approve spec` needs a terminal (as `tuvl approve deploy` does), approving in
      Insight asks for the six-digit code the terminal running `tuvl dev` shows, and a deploy approval needs an audit
      ledger that verifies; approvals recorded by 2.1.1 do not count.
    - **Coding agents and Insight jobs no longer inherit the dev server's environment**: only the documented
      variables pass ([Coding agents](internals/coding-agents.md)).
    - **A `parallel` step's branches are linted**: an `llm` branch needs `budget.max_tokens` and `budget.timeout`.
    - **A guardrail with a JSON-Schema keyword the engine does not apply** (`oneOf`, `anyOf`, `format`, `$ref`, …) now
      stops the load; `tuvl lint project` reports it first.
    - **Clients of `/models` routes send every required `uuid`, `date` and `timestamp` field**; a missing one is `422`.
    - **A local store's `root`** has to be under `./data/`, in a hidden directory or outside the project. YAML under
      `data/`, `idea/` or the top-level `deploy/` folder is no longer loaded.
    - **`tuvl ship` refuses a few layouts:** delete `deploy/Dockerfile.dockerignore`, replace symbolic links in shipped
      folders with the files, and regenerate a `deploy/Dockerfile` kept from an older tuvl with
      `tuvl ship --no-image --force`.
    - **`bigint` and `numeric` model fields** are `BIGINT` and `NUMERIC` columns in new tables; an existing column keeps
      its type, and the server logs `models.column_type.differs` for each until you alter it.
    - **`/api/artifacts` with `artifacts:write`** uploads prose only; structured artifacts take `iam:admin`.
    - **A `roles:manage` holder** manages only the roles they hold themselves.
    - **Developer telemetry with a token from the environment** also needs `TUVL_DEV_TELEMETRY_SERVER`; `token_env` and
      `--token-env` are gone.
    - **An `http` tool's URL:** a value fills only the part of the URL it is written in. `url: "{{ url }}"` is refused,
      a value in the path is one segment, a value in the query is one value, and a host that comes from a value gets no
      `${VAR}` in the URL or headers unless the URL names its domain.
    - **An abort:** a pause or steer sent while an abort is pending answers `409`, and a route on `aborted` no longer
      catches an operator's abort (only the supervisor's).
    - **Run exports and pinned fixtures** show a `secure` input as `*****`.
    - **The Claude Code guard of the tuvl agent** no longer lets `tuvl lint`, `verify`, `check system`, `list` or `show`
      through without asking: your permission settings decide them.

    In a project, run `tuvl update skills` to get the updated skills. Every point, with its detail, is in the
    [changelog](https://github.com/tuvl-io/tuvl/blob/main/CHANGELOG.md). From 2.2.0b1, nothing in your YAML has to
    change: `tuvl upgrade project --to 2.2.0` moves the pins, updates the skills and regenerates `tuvl.lock`.

**Central IAM and single sign-on**

- **tuvl as an OpenID provider.** `TUVL_OIDC_ISSUER` turns an application into the organisation's sign-in: a
  built-in sign-in page, single sign-on across applications, standard OpenID Connect (code flow with PKCE, RS256),
  so tools such as Grafana can use it too. Applications are `kind: OIDCClient` files. [Single sign-on](internals/sso.md)
- **Each application keeps its roles; the central IAM assigns them.** Applications publish their roles; administrators
  give them per application (`tuvl iam app-roles assign ada@corp.example hr manager`), or through one role that
  carries several (`finance-team` → HR employee, Sales viewer).
- **`provider: tuvl`.** An application signs in through the central IAM with a federation file naming its `issuer`;
  roles are applied at every sign-in and refresh, a sign-out there reaches the application at its next refresh, and
  password sign-in is off unless the file allows it. [Federation](security/federation.md#a-central-tuvl-iam)

**Plugin bundles**

- **Ship a bundle.** `tuvl ship --format bundle` writes a signed, encrypted `.tuvlpkg` of the runtime contracts, `code`
  agents and locks, with a static manifest of the agents, environment variables and outbound hosts. Agent code is read,
  never imported. [Shipping](getting-started/shipping.md#plugin-bundles)
- **Verify and serve it.** `tuvl verify bundle` checks one; `tuvl serve app --bundle` runs it in production mode after
  the checks pass. [Plugin bundles](internals/bundles.md)
- **For hosts.** `BundleRuntime` loads a bundle in two phases and starts it from an explicit environment; a
  `CodeExecutor` chooses where `code` agents run.
  [Embedding](internals/bundles.md#embedding-bundleruntime)
- **Secrets stay put.** While a bundle runs, secret values are redacted from logs, recorded errors and traces; a
  custom executor gets them only when it asks; a `.env` in a directory never supplies bundle keys.

**Runtime**

- A `DataSource` takes a `connection.url`, a Unix socket directory as `host`, and `statement_cache_size` for PgBouncer
  in transaction mode; Redis takes `redis://`, `rediss://` and `unix://` URLs.
  [Datasource connections](internals/runtime.md#datasource-connections)

**Sign-in**

- `GET /auth/me` also returns the signed-in user's `email`, `first_name`, `last_name`, `federated_provider` and
  `created_at`, so an app can show who is signed in without `iam:admin`. `@tuvl/client` 2.2.0 types them in
  `getMe()`; its 2.1.1 keeps working against a 2.2 server.

**Coding agents and tooling**

- **`tuvl upgrade project --to VERSION`** reports which upgrade points apply to a project, with the file and line, and
  applies the automatic ones on a clean git tree; the `tuvl-upgrade` skill guides a coding agent through the rest.
  [Upgrading a project](internals/project.md#upgrading-a-project)
- **You can hand the spec and deploy approvals to the coding agent you run yourself**:
  `TUVL_AGENT_APPROVALS=spec,deploy` in the shell that starts it, or `agent_approvals: [spec, deploy]` in
  `.tuvl/agent.yaml`. The default stays a person at a terminal, an agent that tuvl starts never gets them, and the
  record names the agent. [Letting your agent approve](internals/coding-agents.md#letting-your-agent-approve)

- The dev MCP server gains `bundle_preview` and `verify_bundle`; neither signs, ships or takes a private key.
- Skills for shipping, `code` agents and data cover bundles and connection URLs, and the agent plugin asks before
  `tuvl ship --format bundle`.
- An edition of the agent plugin for Anthropic's directory, without hooks or scripts.
- The `tuvl-install` skill points to uv's installation instructions instead of piping a downloaded script into a shell.
- The agent plugin passes Antigravity's strict validation, and `tuvl-insight`'s third-party notices match its UI.

**Fixed**

- The federation admin API (and so Insight) refuses a `custom` provider without its three endpoints and scope, and
  `pkce: false` for `provider: tuvl`; such a `custom` file answers `501` at sign-in instead of `500`, and a `tuvl`
  provider always uses PKCE. An issuer given as a `${VAR}` is accepted.
- The dev API refuses to save a `storage/` file the engine could not load, instead of leaving `tuvl dev` unable to
  restart; `tuvl import idea --initials` keeps the rest of `.tuvl/agent.yaml`.
- Insight saves, opens and deletes federation providers again; it used to send `name.yaml` where the API takes the
  provider name, which older versions stored as `federation/name.yaml.yaml`
  ([#133](https://github.com/tuvl-io/tuvl/issues/133)).
- A provider defined in two files no longer lets the stale copy decide the `client_id`: the first file is used, the
  other is reported, and `tuvl validate` names both. Check `federation/` for `*.yaml.yaml` files left by older
  versions ([#134](https://github.com/tuvl-io/tuvl/issues/134)).

**Security**

- **Files from outside are never project documents.** A caller's upload under `data/` or a YAML file in an imported
  idea could become a public workflow, an administrator role or a command at the next start.
- **A tool call that waits for approval runs only when approved**; before, an abort followed by a steer or a pause let
  it through.
- **A telemetry file in a checkout no longer chooses what is sent, or where.** It could send any environment variable
  to any server from any `tuvl` command.
- **Sessions and limits:** a logged-out token stays logged out with Redis; the body limit no longer depends on a
  header; a role manager cannot join a role that works as a group.
- **Multi-tenant mode:** uploaded artifacts belong to their tenant, and production does not start without the
  row-level-security policies.
- **Secrets and models:** guardrails fail closed, an input named like a `secure` field is masked, and outbound URLs
  and SAS tokens stay out of logs and errors.
- The Insight UI build no longer resolves `cross-spawn` and `minimatch` versions with known advisories (development
  tools only; nothing in the published packages). CI's dependency audit now covers development dependencies.
- A bundle that names a path as both a file and a directory is refused during verification.
- **A loop runs a tool call a person approved once.** A retry, a restart or a crash ran it again without a new
  approval; a loop's `workflow:` tool also started a second child run.
- **An abort always aborts:** a later steer or pause no longer replaces it, it ends a loop and a run that is about to
  wait, and it reaches the run's child runs.
- **Secure fields:** run exports redact the run's input, output and error, and a `decide` model and agent memory see
  `secure` fields masked unless `policy.allow_secure_to_llm`.
- **A value in an `http` tool's URL** can no longer change the host or the endpoint, or receive the author's headers.
- **Insight's Federation, Datasources, Redis and Models pages keep what their forms do not show.** A save dropped
  `allowed_users` (anyone with an account at the provider could sign in), a password, or a model's access rules.
- **Development surfaces:** the `/dev` gate holds with a root path, and the Claude Code guard starts on the Python a
  Mac ships with.

**Insight**

- **Storage creates and edits stores with a form**, as the other configuration pages do, with the file's YAML beside
  it and **Advanced** to edit the YAML as text; a save from the form keeps the file's comments.
  [Blob Storage](internals/storage.md#command-line-and-insight)
- **Federation asks each provider type for what it takes**: a central tuvl IAM its issuer, client, role options and
  local sign-in; a custom provider its three endpoints and scope; Google, GitHub and Microsoft show their built-in
  addresses as the values an override replaces. [Federation](insight/federation.md#configuring-a-provider-in-the-portal)

- **Insight stays responsive while it checks the project.** Validation, task status, verification, codegen and test
  runs run in a process of their own: the dev server keeps answering, and a check no longer reloads what the running
  app serves. The Specs page derives task status without the offline tests (**Status with tests** runs them), and the
  Workflows page and the spec editor show "Loading" until a file arrives.

## New in 2.1.1

**Coding agents get tuvl's knowledge and stop at the decisions that belong to a person.** Also safer dependency minimums.
Install it with `uv tool install "tuvl[standard]==2.1.1"` (or `pip install "tuvl[standard]==2.1.1"`).

!!! warning "Before you upgrade from 2.1.0"
    - **`tuvl deploy` can now stop for approval.** Run by a coding agent, or by a script with no terminal and neither
      `CI=true` nor `GITHUB_ACTIONS=true`, it exits 3 until a person runs `tuvl approve deploy DIGEST`. A deploy from
      cron, or from a CI system that sets neither variable, is affected. A person at a terminal and GitHub Actions see no
      change.
    - **`cryptography>=50.0.0` is required.** An environment that pins an older one has to lift the pin.

    Nothing in your YAML has to change. In a project, run `tuvl update skills` to get the new skills.

**Security**

- **Safer dependency minimums.** `cryptography>=50.0.0` and `opentelemetry-api>=1.45.2`. The 2.1.0 lockfile already used
  fixed versions, but the declared minimums still let an environment keep or pick a version with a known vulnerability.

**Coding agents**

- **The tuvl agent, for every coding agent.** Two new skills, `tuvl-agent` and `tuvl-install`, and a plugin for Claude
  Code, Codex, GitHub Copilot CLI, Cursor, Gemini CLI and Antigravity at
  [tuvl-io/tuvl-agents](https://github.com/tuvl-io/tuvl-agents). `tuvl init` also writes `GEMINI.md`.
  [Coding agents](internals/coding-agents.md)
- **Approvals only a person can give.** `tuvl approve spec` refuses inside a recognised agent's shell, and a deploy an
  agent starts waits for `tuvl approve deploy`. These checks stop an agent acting on its own initiative. They are not a
  security boundary, and an agent recognised only by having no terminal is not held at `tuvl deploy` when `CI=true` is set
  in its shell. [What each agent reads](internals/coding-agents.md#what-each-agent-reads)
- **Model tiers per task.** `tuvl use agent <agent> --tier light=… --tier standard=… --tier deep=…` picks the model for
  each task `tuvl generate code --spec` runs.

**Command line**

- **`tuvl upgrade self`** moves this machine's tuvl to another version from PyPI. It shows the command and how to undo it,
  and a person confirms by typing the version. `--check` changes nothing; only `--to` moves to an older version.
  [CLI reference](internals/cli.md)

**Packaging**

- The website is [tuvl.org](https://tuvl.org). README links work on PyPI, and `tuvl-insight` has project links there.
- `@tuvl/client` 2.1.1 is released alongside; its code is the same as in 2.1.0.

## New in 2.1.0

**Production IAM, an environment manifest, a thinner engine, `tuvl deploy`, and a security and reliability review.** Install it with
`uv tool install "tuvl[standard]"` (or `pip install -U "tuvl[standard]"`). Nothing in your YAML has to change; read *Before you upgrade*
below if you run a production server.

**Identity and access**

- **`tuvl iam` manages users, roles and scopes inside the deployment.** `kubectl exec -it deploy/<app> -- tuvl iam roles list`:
  the administrator signs in and the command works on the database directly. Roles can be disabled, the last administrator
  cannot be removed, and `reset-admin` is the break-glass. [Production IAM](internals/auth.md#production-iam)
- **Roles and the first administrator are seeded once.** A `kind: RoleSeed` document and `TUVL_BOOTSTRAP_ADMIN_EMAIL` /
  `_PASSWORD` create them on the first boot of an empty database, under an advisory lock, and never touch a database that
  already has users.
- **Set-password links.** `POST /auth/admin/users/{id}/invite`, or `tuvl iam users invite`, makes a one-time link that lets a user
  choose their own password. [Set-password links](security/iam.md#set-password-links)
- **Role management from your own screen.** A separate `roles` API group (scope `roles:manage`, off in production until you expose it)
  lists roles, adds and removes members, and disables or enables a role.
- **Approvals by scope.** A `human` agent or a loop tool's `approval` rule can say `required_scope` instead of, or as well as,
  `required_group`, so a role created at runtime can decide approvals. `PATCH /auth/admin/roles/{role_id}` edits a role's
  description and active flag.
- **Rotate the signing key without signing anyone out.** `TUVL_SIGNING_KEY_PREVIOUS` keeps verifying the tokens already issued.
  [Rotating the key](security/tokens.md#rotating-the-key-without-signing-anyone-out)

**Project and deployment**

- **`kind: EnvConfig` declares the environment a project needs.** Variables get a description, `secret`, `required` and a
  `default`; `tuvl lint project` checks them, `tuvl ship` writes the Secret list, the chart values and `.env.example` from
  them, a production server refuses to start without a required one, and Insight has a **Settings → Environment** page.
  [Environment variables](internals/environment.md)
- **`tuvl deploy` deploys to a tuvl cloud.** It packages the project, uploads it with a client token and follows the build
  and the deployment. `--check-dns` tells whether a name is free and points at the cloud, `--set-hostname` renames the deployed app,
  `--admin-email` creates the app's administrator with a password made on your machine, and the project's web UI is deployed
  with it (the backend is served as `api.<name>`). [Deploy to a tuvl cloud](getting-started/shipping.md#tuvl-deploy-deploy-to-a-tuvl-cloud)
- **`tuvl` is the engine; the developer tooling is in `tuvl-insight`.** The production wheel has 160 modules instead of 264.
  `tuvl[standard]` installs both, and it is still one `tuvl` command: on a bare install the development commands answer with how
  to install them. [Core and Insight](internals/core-and-insight.md)

**Operations**

- **`GET /ready`** is the readiness probe (the Helm chart uses it); `/health` also fails when the worker's poll loop is gone.
- **`tuvl prune runs --older-than 30d`** removes finished runs with their journal, checkpoints and drafts (`TUVL_RUN_RETENTION_DAYS`
  does it from the worker). [Runtime](internals/runtime.md)
- **Boot says how many unfinished runs a changed workflow will fail**, and the runtime page has a runbook for deploying one.
- **`loop.tool_choice: required`** holds every model turn of a loop to a tool call; `TUVL_LLM_MAX_CONNECTIONS` caps model connections.
  [Loop and tools](internals/loop-and-tools.md)
- **Google Cloud Storage works with HMAC keys.** [Blob storage](internals/storage.md)

**Security and reliability.** A review of the engine before 2.1 closed these:

- Wrong passwords are slowed per login and per address (`429` with `Retry-After`), and one password rule (8 to 72 bytes) holds everywhere.
- A browser sign-in through a provider must finish in the browser that started it, and Google and Microsoft use PKCE.
- Fields marked `secure: true` are left out of CRUD responses unless the token has `<model>:read_secure`, and are masked in prompts and tool results.
- The `http` tool reads `${VAR}` only from the workflow's own text, cannot be sent to an inside host or the cloud-metadata address by input, and reads at most 10 MiB.
- A JSON body over 1 MiB is `413`; a protected trigger answers `401` before it reads the body; an anonymous caller of a public trigger gets the kind of error, not its text.
- Workers survive a failing database call, a run whose worker is lost is finished rather than stranded, lists page in a stable order, `PATCH` can set a field to `null`, and a refused write is `409` or `422`, not `500`.

**Before you upgrade a production setup:** the REST IAM admin routes (`/auth/bootstrap`, `/auth/admin/*`) are no longer mounted
in production by default (use `tuvl iam`, or add `iam` to `spec.api.expose`); the extras `tuvl[codegen]`, `[test]`, `[tui]`,
`[review]` and `[pdf]` are gone (use `tuvl[standard]`); and tuvl's Python modules for the tooling moved to `tuvl_insight`.
Clients also see the behaviour changes above: `429` on repeated wrong passwords, secure fields needing `read_secure`, `400` for an OAuth
callback without its cookie, and no error text for an anonymous caller of a public trigger. New `tuvl_system_*` tables and four run
indexes are created at the next boot; a project made by `tuvl init` on a beta should now depend on `tuvl[standard]>=2.1.0` and run `uv lock --upgrade`.

The full list is in the [changelog](https://github.com/tuvl-io/tuvl/blob/main/CHANGELOG.md).

## New in 2.0.3

A security patch release. Only dependencies change; nothing here changes how an existing project runs.

- **Patched Python dependencies.** `PyJWT`, `starlette`, `python-multipart`, `mcp`, `cryptography`, `pypdf`, `anyio`,
  `certifi`, `idna`, `opentelemetry-api` and `pydantic-settings` move to releases that fix their published advisories.
  tuvl signs and verifies its tokens with local EdDSA keys only, so most `PyJWT` advisories (key sets, PEM handling) did not
  reach it; the form-parsing ones reach the upload endpoints, and the `mcp` ones reach `/mcp` when the export is on.
- **Higher minimum versions.** `PyJWT[crypto]>=2.15.0`, `starlette>=1.3.1`, `python-multipart>=0.0.31`, `mcp>=1.30.0`
  (extra `mcp`) and `pypdf>=6.21.4` (extra `pdf`), so an install that resolves to the lowest allowed version is no longer
  vulnerable. Upgrade with `uv tool upgrade tuvl`, or `pip install -U "tuvl[standard]"`.
- **The Insight UI's dependencies are updated** (`vite`, `react-router-dom`, `js-yaml`, `minimatch` and others). Its typecheck,
  lint, unit tests and browser smoke tests pass on the new versions.

The full list is in the [changelog](https://github.com/tuvl-io/tuvl/blob/main/CHANGELOG.md).

## New in 2.0.2

A patch release. Nothing here changes how an existing project runs.

- **`tuvl` starts on Windows.** Every command failed at import with `No module named 'fcntl'`. The telemetry outbox locks now
  work on Windows, commands started from Insight run there too, and CI installs the wheel and starts the CLI on Windows.
- **Gemini loop agents keep their tool-call signatures.** Gemini 3 returns an opaque `thought_signature` with each tool call
  and rejects the next request if it is missing. tuvl now keeps it and sends it back, in streaming and non-streaming calls.
- **A `note:` line under a spec step.** `- note: <text>` is free text no check reads, for saying why a step is built the way it
  is. When a step line does not parse, the error now lists the lines a step takes.
  [Spec-driven development](internals/spec-driven.md)
- **The spec checker follows what the engine builds.** `tool storage` and `tool http` steps can route the signals they emit
  (`not_found`, `http_404`), an optional trigger input written `` `x`? (str) `` is kept, and an `Input:` field that does not
  parse is reported instead of dropped.
- **`llm.memory.retention` no longer breaks `tuvl run tests`.** The retention sweep did nothing useful on the offline SQLite
  test database and crashed; it now skips it.
- **The `agent-code` skill lists the effects the schema accepts:** `read`, `write` and `destructive` (default `write`).

The full list is in the [changelog](https://github.com/tuvl-io/tuvl/blob/main/CHANGELOG.md).

## New in 2.0.1

A patch release: a token's `iat` is never ahead of the clock, the first memory-retention and draft sweeps no longer wait for
the machine to have been up, and `tuvl-insight` has a project description on PyPI. Releases are published from the public
repository with provenance.

## New in 2.0.0b10

<div class="grid cards" markdown>

-   **Answers that stream**

    ---

    `llm: { stream_tokens: true }` sends the text of one output field to the run's event stream while the model writes it.
    The result, validation, token count and retries are the same as without it; a rejected or retried answer tells the client
    to drop the draft; and the validator refuses it next to an output guardrail, because text a guardrail could still refuse
    must not be shown. Insight shows the draft under the running step, and `@tuvl/client` has `handle.onToken(...)`.
    Existing clients are unchanged: drafts come only with `?drafts=true`.
    [API](internals/api.md), [Engines](internals/engines.md)

-   **Steps that run side by side**

    ---

    The new `parallel` engine runs two to sixteen read-only branches (database reads, HTTP GETs, storage reads, `llm`, read-only
    `code`) at the same time and joins their outputs, so a step takes as long as its slowest branch. The branches are declared in
    the YAML, checked before anything runs (V040-V042), priced as the sum of their budgets, journaled branch by branch and mocked
    one by one in offline tests; a worker killed mid-fan-out is resumed on another. A `loop` also runs the read-only tool calls of
    one model turn together. [Engines](internals/engines.md#parallel-different-read-only-lookups-at-the-same-time)

-   **Agents that remember, under your rules**

    ---

    `llm.memory` and `loop.memory` put an owner's earlier turns into the prompt and store the result afterwards. The owner is
    the signed-in user, the tenant or a named input, chosen in YAML and never by the model; recalled text is fenced as data;
    secure fields are refused; the recalled tokens count against the policy's cost cap; and every recall is journaled. A person
    can be forgotten (`tuvl prune memory`, or a button in Insight), and `retention` and `tuvl.memory_compact` keep it small.
    [Engines](internals/engines.md#remembering-across-runs-llmmemory-loopmemory), [Memory in Insight](insight/memory.md)

-   **A Memory page and a parallel step in Insight**

    ---

    Browse what agents remember, per collection and owner, and forget one memory or one person. The canvas has a
    **Run lookups in parallel** preset, and the run timeline names each branch with its time.
    [Insight](internals/insight.md)

-   **Skills for what b8 and b9 added**

    ---

    The coding-agent skill set now covers triggers, file uploads, webhooks and per-signal outputs (`tuvl-workflow`), the
    collection tool, and the new streaming, parallel and memory features. `tuvl update skills` adds them to a project.

</div>

## New in 2.0.0b9

<div class="grid cards" markdown>

-   **Collections in workflows**

    ---

    A `loop` agent can search a collection as a tool (`- collection: kb_docs`): the model supplies the query, and `top_k` and
    the filter are fixed in the YAML. In Insight the vector search and ingest steps pick their collection from the configured ones,
    and a **Retrieve and answer** step adds a search routed into an answering model that cites its sources.
    [Loop and tools](internals/loop-and-tools.md), [Embeddings & Collections](insight/embeddings-collections.md)

-   **A better agent panel in Insight**

    ---

    An `llm` or `loop` agent picks its AI model from the configured presets, takes its prompt, steering, skills, MCP servers and
    judge from stored artifacts pinned to a version, and the whole agent can be edited as YAML. [Insight](internals/insight.md)

-   **Ideas from Insight**

    ---

    Upload an idea (files, a folder or text) on the Ideas page and **generate a spec** from it with your coding agent, after
    asking for consent. [Authoring](internals/authoring.md)

-   **Provenance on PyPI**

    ---

    `tuvl` and `tuvl-insight` are published with PEP 740 attestations again, and the release fails if PyPI has none for any file.

</div>

## New in 2.0.0b8

<div class="grid cards" markdown>

-   **Commands are actions: `tuvl <verb> <thing>`**

    ---

    The pipeline reads in order: `init`, `import idea`, `generate spec`, `approve spec`, `generate tasks`,
    `generate code`, `verify spec`, `run tests`, `ship`. Each verb makes one promise: `generate` writes files,
    `lint` runs static rules, `verify` checks that two things are in step, `check` asks whether something works
    now, `list` and `show` only read. The earlier names are gone; run `tuvl generate code` once after upgrading.
    [Command reference](internals/cli.md)

-   **Specs and tasks in Insight and the terminal UI**

    ---

    Approve, send back, reopen and derive tasks from Insight or the terminal UI. A task opens in a panel you
    can drag and pop out, with what it builds, what it waits for and the spec section it came from. **Graph**
    draws the tasks as a tree in execution order. A blocked task says why; a failed run keeps a report of
    every attempt. `tuvl show task` prints the same. [Insight](internals/insight.md)

-   **Webhooks and file uploads**

    ---

    A workflow can send a signed notification when a run completes, fails or waits for a person, and a trigger
    can accept `multipart/form-data` and pass the run a reference, never the bytes.
    [Webhooks](internals/webhooks.md), [API](internals/api.md)

-   **Production server and keys**

    ---

    `tuvl serve app` shuts down cleanly behind an ingress and exposes only the route groups you choose
    (`spec.api.expose`). `TUVL_SIGNING_KEY` is the only name for the signing key. [Authentication](internals/auth.md)

-   **Nest: the public catalogue**

    ---

    Applications built with tuvl can be listed at [nest.tuvl.io](https://nest.tuvl.io). `tuvl register project` shows the exact
    payload first and asks; sign-in is GitHub's device flow. Run your own with `--nest URL` or `TUVL_NEST_URL`.
    [Project and catalogue](internals/project.md)

-   **Tools: Laya Serve and Flightlog**

    ---

    A new [Tools](tools/index.md) section. **Laya Serve** is the container image of the Laya decision model that `decide` agents can
    use. **Flightlog** is the collector for developer telemetry, as a small Python service and as a tuvl project.

-   **Developer telemetry (optional)**

    ---

    Share what developers do on a project through a collector your team runs, and see what the others did in Insight and with
    `tuvl list team-activity`. A token per developer, initials from registration, token rotation, and a private certificate authority.
    [Developer telemetry](internals/dev-telemetry.md)

-   **Failures and branches in Insight**

    ---

    A failed task keeps a report of what was tried and why it failed. Tasks are drawn as a graph, and a tree of branches shows
    parallel work, commits and what should merge first. Long jobs started from Insight survive a reload.
    [Insight](internals/insight.md)

</div>

## Highlights

<div class="grid cards" markdown>

-   **Authoring with your coding agent, acceptance without one**

    ---

    `tuvl init` finds the agents you have; `tuvl import idea` numbers an idea, `generate spec` has your agent
    draft the spec on a branch, a person approves it, `generate tasks` derives the tasks, and `generate code --spec`
    builds each task on its own pull request. Every step is in a local audit ledger, and `tuvl dev` shows
    the path in a terminal UI. [Authoring](internals/authoring.md)

-   **Typed agents, nine engines**

    ---

    `code`, `tool` (db / http / storage / mcp), `decide`, `llm`, `loop`, `map`, `parallel`, `human`, `pending` — one
    contract (`inputs`, `outputs`, signals) for all of them. Named ends replace `Response` steps.
    [Engines](internals/engines.md)

-   **Checked before it runs**

    ---

    `tuvl lint project` checks contracts, data flow, types and policy (V001–V036) and prints each
    workflow's determinism profile and worst-case token cost.
    [Agentic Manual](internals/tuvl-agentic-manual.md)

-   **Durable runtime**

    ---

    Runs, journal and checkpoints in Postgres; leases so any worker continues any run; waits for
    people and tool approvals; compensation; pause, resume, abort, steer; replay.
    [Runtime](internals/runtime.md)

-   **Rules first, models bounded**

    ---

    `decide` evaluates rules before a decision model and never falls back silently; `loop` has hard
    budgets, per-tool approval and a supervisor; judges are calibrated and cached.
    [Decide](internals/decide.md) · [Loop and tools](internals/loop-and-tools.md) · [Judges](internals/judges.md)

-   **Spec-driven**

    ---

    The coding agent builds; tuvl referees. `tuvl lint spec` checks the spec, `tuvl verify spec`
    checks the build against it, and task status is derived, never self-reported. `tuvl generate code`,
    `tuvl run tests` and `tuvl generate lock` are deterministic; `tuvl serve mcp` and 14 skills for coding agents.
    [Spec-driven development](internals/spec-driven.md)

-   **Fan-out with `map`**

    ---

    `engine: map` runs a child workflow once for every item of a list, a few at a time. Each item is
    a run of its own with its own journal, a crashed parent follows the children it already
    started, and `on_error: collect` keeps going and routes `partial`. `tuvl lint project` prices it at
    the child's worst case times `max_items`. [Engines](internals/engines.md#map-a-workflow-for-every-item-of-a-list)

-   **Blob storage**

    ---

    Named stores in `storage/*.yaml` for S3 and compatible services, Azure Blob, Google Cloud
    Storage and local disk, used by `tool: { use: storage }` and `ctx.storage(name)`. Built on
    tuvl's own HTTP client, so no cloud SDK is installed. Keys, prefixes and read-only stores are
    checked before a run (V030–V034). [Blob Storage](internals/storage.md)

-   **Insight 2.0**

    ---

    Specs and task board, a canvas over the same YAML, runs with breakpoints and step mode,
    approvals, change-engine checks against pinned fixtures, judge calibration.
    [Insight](internals/insight.md)

-   **REST, SSE, MCP**

    ---

    gRPC is gone. OpenAPI is generated from contracts; workflows can be exported as MCP tools;
    `@tuvl/client` 2.0 generates typed clients. [API](internals/api.md)

-   **Ship and scale**

    ---

    `tuvl ship` gates on validation and the lock, pins the engine version and installs only the
    features your project uses; the Helm chart can split API and worker pods.
    [Shipping](getting-started/shipping.md#only-what-the-project-uses)

-   **Project identity and the catalogue**

    ---

    `tuvl init` writes `.tuvl/project.yaml` with a self-checking id, author, type and version. Edit it
    with `tuvl set project` or in Insight, and list the project on [nest.tuvl.io](https://nest.tuvl.io)
    with `tuvl register project` or the Register button. [Project and Catalogue](internals/project.md)

-   **Verb-first commands**

    ---

    Commands read as `tuvl <verb> <noun>`: `tuvl generate code`, `tuvl list specs`, `tuvl verify spec`,
    `tuvl set project`, `tuvl review code`, `tuvl serve app`. The server shuts down cleanly
    on a stop signal. [CLI reference](internals/cli.md)

-   **Schedules, uploads and webhooks**

    ---

    API and schedule triggers are switchable and a scheduled run carries its input
    (`trigger.schedule: { cron, enabled, input }`, validated as V019). The `file` type and
    `http.upload` take multipart uploads (V037). `spec.webhooks` sends signed, minimal
    notifications when a run ends. [Webhooks](internals/webhooks.md) · [API](internals/api.md)

-   **A lighter install: built-in model client**

    ---

    tuvl calls models with its own HTTP client instead of litellm, exports telemetry over
    OTLP/HTTP instead of gRPC, and keeps `mcp`, `redis`, `pgvector` and the development tools out of
    the base install. A bare install is about 65 MB, down from 320 MB in 2.0.0b4, and a shipped
    image adds only the [extras](getting-started/installation.md#extras) the project uses.
    OpenAI, Anthropic, Gemini, Azure OpenAI, Bedrock, Vertex AI, Cohere, Ollama and any
    OpenAI-compatible endpoint or gateway are built in. [Models and Providers](internals/models.md)

</div>

The [examples](examples/example-projects.md) show every pattern on 2.0.
