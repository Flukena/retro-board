# Production deployment

This stack is intended for a publicly reachable HTTPS host with trusted-link
rooms. Read `SECURITY.md` before deploying; an open room containing mutually
untrusted participants is outside the supported security model.

## One-time setup

1. Copy `.env.example` to `.env` and point
   `CLOUDFLARED_CREDENTIALS_FILE` at the tunnel credential JSON. Keep that JSON
   outside version control and restrict it to the deployment account.
2. Copy `cloudflared.prod.example.yml` to the ignored
   `cloudflared.prod.yml`. Set its tunnel ID and hostname.
3. Set the same exact HTTPS origin in `YJS_ALLOWED_ORIGINS` in
   `docker-compose.prod.yml`. If the hostname is not
   `retroroom.party`, also replace the explicit WebSocket origin in
   `nginx.conf`'s Content Security Policy. Before retaining HSTS
   `includeSubDomains`, verify that every child of the chosen public hostname
   is HTTPS-capable.
4. Configure Cloudflare edge rate limiting or a managed challenge for
   `/yjs/api/rooms`, and rate-limit `/yjs/api/room-session`,
   `/yjs/rooms/*/upload`, `/yjs/rooms/*/images/*`, plus WebSocket upgrade
   bursts on `/yjs/rooms/*`. Do not configure an interactive challenge on
   authenticated session, upload, image, or WebSocket routes: the app expects
   the relay's response, not an HTML challenge page. Local limits bound one
   process, but anonymous room creation and authenticated traffic still need
   distributed abuse protection at the public edge.
5. Arrange encrypted, access-controlled backups of both `yjs_data` and
   `yjs_uploads`. The LevelDB backup must include `.room-session-key` and be
   restored together with uploads.

The bundled backup command stops only Yjs long enough to capture both named
volumes at one point in time, encrypts the archive with GPG AES-256, checks that
it decrypts, and restarts the original Yjs container even on failure. Create a
random passphrase file with mode `600` outside the repository, then run:

```sh
BACKUP_KEY_FILE=/absolute/path/to/backup.key ./scripts/backup-production.sh /absolute/backup-directory
BACKUP_KEY_FILE=/absolute/path/to/backup.key ./scripts/verify-production-backup.sh /absolute/backup-directory/retro-board-YYYYMMDDTHHMMSSZ.tar.gpg
```

The verification command extracts to a temporary directory, opens the restored
LevelDB, decodes every document and checks every account record. Keep the passphrase separately from the
encrypted archives and copy archives to a different machine or storage account;
a backup that exists only on the Docker host does not cover host failure. Run
verification periodically and before a risky migration or release.

Never enable `YJS_ALLOW_INSECURE_HTTP`, `YJS_ALLOW_LEGACY_URL_TOKENS`, or
`YJS_ALLOW_LEGACY_ROOMS` in normal production operation. Enable a legacy flag
only for a bounded migration, then remove it.

## Google sign-in

Sign-in is off until the relay has all three variables below and a non-empty
`YJS_ALLOWED_ORIGINS`. It is always off on the Public Wall relay, so do not set
Google variables on that container. Never commit real values; keep them in the
ignored `.env` or a protected secret store.

| Variable | Value |
| --- | --- |
| `GOOGLE_OAUTH_CLIENT_ID` | OAuth client id from Google Cloud |
| `GOOGLE_OAUTH_CLIENT_SECRET` | OAuth client secret |
| `GOOGLE_OAUTH_REDIRECT_URI` | `https://retroroom.party/yjs/api/auth/google/callback` |

Google Cloud console, once:

1. Create or pick a project, then **OAuth consent screen**: user type
   **External**, app name, support email, and publish it to production.
2. Scopes: only `openid`, `email` and `profile`.
3. **Credentials**: create an OAuth client of type **Web application**.
4. **Authorized JavaScript origins**: `https://retroroom.party`.
5. **Authorized redirect URIs**: exactly the `GOOGLE_OAUTH_REDIRECT_URI` value.

Local development uses `http://localhost:1234/api/auth/google/callback`
against `npm run yjs:dev`, with the stub from `scripts/fake-google-oidc.mjs`
instead of Google.

**Egress.** The relay calls `https://oauth2.googleapis.com` (port 443) to
exchange the sign-in code. Today the `yjs` service sits only on `app_internal`,
which is `internal: true` and has no outbound access, so sign-in cannot
complete. Enabling it needs a Compose change that gives `yjs` a network with
egress; the Compose `yjs` service must keep publishing no ports. Because the
token is trusted by TLS alone, the change is general egress, not a
hostname filter. This change needs owner approval and is not part of the
documentation step.

**Account data and backups.** Accounts are stored in the relay LevelDB
(`yjs_data`), so the existing backup already covers them. The account cookie key is
`<db dir>/.account-session-key` (or `YJS_ACCOUNT_SESSION_SECRET`); back it up with
the volume. Deleting it, or changing the secret, signs every user out but loses
no accounts. `scripts/verify-production-backup.sh` decodes every account
record and checks that the `sub:` and `email:` indexes point at existing
accounts and that every account is in both its `sub:` and its `email:` index, without
writing to the restored copy.

## Encrypted rooms

- **Socket path.** Locked boards use `/yjs/rooms/<handle>/e2e` (and
  `/yjs/rooms/<handle>/e2e-blobs[/<id>]`). The tunnel already routes
  `^/yjs(/.*)?$` to `yjs:1234` and nginx is not on that path, so no tunnel or
  nginx change is needed.
- **Backups.** `scripts/verify-production-backup.sh` also runs
  `scripts/verify-backup-e2e.mjs`: lock record, snapshot digest, contiguous log,
  blob inventory and `.e2e` file sizes must agree. Staged and orphan blob
  counts are informational. Backups contain the verifier of every locked room;
  see SECURITY.md on offline guessing.
- **Blob files.** Encrypted images are `<handle>.<uuid>.e2e` under uploads.
  After a rotation, old-epoch blobs are deleted after a 24 h grace; blob
  uploads that no inventory lists, and stale blob temp files, are swept at
  startup after 1 h.
- **Limits.** `YJS_MAX_PENDING_STORE_BYTES` must stay at least
  `YJS_MAX_DOCUMENT_BYTES` (both 32 MiB by default). If it is lower, the largest
  encrypted snapshots are refused with a rate rejection.

## Room management

- **Guest sweep.** The relay retires guest rooms (created without signing in
  from this release on) 24 h after last use, checked hourly on the maintenance
  tick. It never touches legacy, owned, orphaned or Public Wall rooms; their
  60-day retirement stays operator-triggered. A deleted room's tombstone lives
  in the LevelDB document `retro-relay-deletions` and is cleared when its files
  are gone.
- **Room count.** Count rooms before the deploy and again right after. The two
  must be equal: nothing existing may be retired by the release. A drop means
  stop and roll back.
- **No new routes.** The tunnel and nginx need no change; the delete route is a
  POST under `/api/account/rooms`.
- See `docs/plans/2026-11-12-room-management-rollout.md`.

## Release gate

Run these checks from a clean release checkout:

```sh
npm ci --ignore-scripts --no-audit --no-fund
npm test
npm run build
npm audit --audit-level=high
docker compose -f docker-compose.prod.yml config --quiet
docker compose -f docker-compose.prod.yml build --pull --no-cache volume-init yjs web cloudflared
./scripts/scan-production-images.sh
```

Scan the exact locally built images that will be deployed; a successful CI
build is not a substitute for this step because Alpine security packages are
refreshed during each image build. For a mature release pipeline, push, sign,
and promote the already-scanned CI image digests instead of rebuilding them on
the production host.

The pinned JavaScript build/runtime image is Node.js 24 LTS. The tunnel image
is built from Cloudflare's immutable `2026.8.3` source commit with a verified
archive checksum, Go 1.26.12, and narrowly updated security
dependencies; CI scans every runtime image and rejects unfixed High or
Critical findings. Re-resolve and review source, dependency, action, and
base-image pins during planned maintenance; do not downgrade to an
end-of-life runtime.

The Compose defaults cap each encoded document at 32 MiB and all resident
documents together at 96 MiB inside the 768 MiB Yjs container. If these values
are changed, budget for decoded CRDT overhead and sync buffers as well as raw
wire bytes. Do not lower the one-minute compaction/measurement intervals for a
public deployment without load-testing adversarial churn.

Review `git status --short` before release. Do not upload browser traces, board
exports, local uploads, `.env` files, or tunnel credentials as build artifacts.

Deploy only after the edge hostname, exact Origin allowlist, tunnel route, and
backups have been verified. The production Compose file publishes no host
ports; Cloudflare Tunnel is deliberately the sole ingress.

```sh
docker compose -f docker-compose.prod.yml up -d --no-build
docker compose -f docker-compose.prod.yml ps
```

On an existing installation, keep the same Compose project name during build,
scan, and deploy so Docker reuses the existing named data volumes. Changing
the project name creates different volumes and can make persisted boards appear
missing.

After recreating the stack, inspect it rather than assuming the Compose policy
was applied: application services must have no published host ports, run as
non-root, use a read-only root filesystem, drop Linux capabilities, and reach
the public network only through the pinned tunnel container.

Verify the application flow through the public hostname: create a room,
exchange its link in a separate browser profile, synchronize an edit, upload
and load an image, then confirm an invalid link cannot open a WebSocket.

## Stack resource budget

Every production service, including the one-shot volume initializer, uses the
same `cpuset: "0,1"`. All containers therefore share two Docker virtual CPUs;
their individual CPU quotas do not grant access to additional CPUs. The host
must expose CPU IDs 0 and 1. This restriction survives container restarts and
Compose recreation without changing images, admission or security settings.

Existing memory limits remain 768 MiB for each relay, 128 MiB for web and
256 MiB for each tunnel. The initializer is limited to 128 MiB. Their combined
ceiling, counting even the initializer alongside all long-running services,
is 2,304 MiB (2,415,919,104 bytes), below the requested 3,000,000,000-byte
budget. This counts container memory; Docker daemon and load-generator
processes outside the production containers are separate.

Run `node scripts/check-resource-budget.mjs` before applying Compose changes.
It checks the fully resolved service definitions, including inherited Public
and tunnel settings, without loading secrets or resolving service env files.
It rejects missing limits, divergent CPU sets and combined memory above 3 GB.
Docker resource updates can apply the shared CPU pair to existing containers
without restarting them; inspect both configured and effective cgroup limits
afterwards. Manually started containers sharing the project must also use the
same CPU pair and be included in the live memory total.

## Capacity profile

Private relays load `config/room-capacity.env`. Their supported test envelope is
32 WebSocket connections per room (one tab uses one connection), with 64
connections per IP for shared office networks. This replaces the previous
untested 64-connection room admission limit. It is not a claim of unlimited
simultaneously busy rooms or browser rendering capacity.

The profile budgets for each client sending 10 combined cursor/view updates
and approximately 17 small geometry edits per second. Broadcasts cost one
send per recipient: 32 clients can generate about 864 inbound messages and
27,648 outbound sends per second. Room budgets are 1,024 inbound and 32,768
outbound messages/second, with bounded bursts. Global budgets are shared by
all rooms. Existing per-sender limits, byte quotas, document/memory limits,
invalid-session limits, sync-response limits, and persistence-backlog limits
remain in force.

The 65,536 uncompacted-update ceiling allows a minute of small concurrent
drags; the 24 MiB uncompacted-byte ceiling and 60-second compaction interval
remain unchanged. Large selections, images, unusually large awareness states,
maximum-size boards, and many simultaneously busy rooms can still reach other
limits. All clients need the deployed own-identity awareness filter and 100ms
combined motion publisher; old tabs must refresh.

The `32 application providers` integration test reads this exact profile,
exchanges separate sessions from one IP, seeds approximately 1 MiB of text,
and runs 32 providers with motion and independent 60ms document writes for
70 seconds. It checks continuous membership, final convergence, repeated
compaction, persisted final values, and restart/session readiness. A separate
flooding-sender test checks that the per-connection safeguard still disconnects
the offender without evicting a healthy peer. Run it against the production
Node image with the same 1.5 CPU / 768 MiB resource limits before increasing
these settings. This validates transport and persistence, not rendering a
large number of board items in 32 browsers.

Changing this env file requires recreating **only Yjs** with the already
verified image (`up -d --no-deps --no-build yjs`). It briefly disconnects all
rooms. Agree an operational pause with active users first, let edits sync,
and preserve the old effective environment as a Compose override for rollback.
A rollback also recreates Yjs; do not restart the tunnel or change named volumes.
Afterwards verify readiness, the effective environment, unchanged web/tunnel
container IDs, and graceful-drain/startup logs.

Public additionally loads `config/public-room-capacity.env` and admits500
connections per room/IP. Private admission stays32 per room and64 perIP.
Public has separate session/upgrade and full-sync response budgets, a192KiB
aggregate awareness bound and bounded131,072 recipient sends/second and32MiB/s
room egress. Per-sender flood checks, storage, upload and persistence safeguards
are unchanged. Public incremental awareness broadcasts coalesce for50ms;
full rosters remain targeted and document/sync frames remain immediate. This cap is not a promise that500 clients can each publish
cursor and geometry updates at10Hz simultaneously: that workload exceeded
finite fanout budgets in the earlier experiment.

Before this Public increase, run the isolated500-provider `mixed` workload
(10 active publishers at10Hz motion /2Hz edits; remaining providers retain
presence), verify all500 remain connected and converge, then verify persisted
final edits after graceful drain under the production1.5CPU/768MiB limits.
The `all-active` workload remains available as a separate overload probe.
After deploying only `yjs-public`, test browser-native connections through
`https://retroroom.party/public`, record existing users plus test awareness
slots, remove all test awareness, and confirm canonical Public cards were not
changed. Production testing may reach500 room slots before all500 test clients
join because real users occupy slots too.

## Operations

Portable board exports use a ZIP archive up to 1 GiB containing `board.json`
and binary raster files under `images/`. Image bytes are stored once per source
without base64. Import reads the manifest first and uploads one image at a time;
the archive is never decoded as a single JSON string or sent through WebSocket.
Existing JSON (up to 256 MiB) and CSV (25 MiB) imports remain supported.
Each image still has a 5 MiB limit and the normalized board update a 1 MiB limit.
Production upload storage allows 5 GiB / 10,000 files per room and 8 GiB / 50,000
files globally. Retained images from past imports also count toward these quotas.
The Public relay has the same independent limits and stores images on
`/Volumes/ssd-fluke/BaseData/retro-board/public-wall-uploads`, separately from
its database and all private uploads. Create this directory on the mounted
operator SSD before `volume-init`; Compose refuses to create a missing bind
source. Existing backups from before Public uploads remain verifiable when
their public board has no referenced image files. New backups include
`public-uploads/` and verification rejects missing referenced Public images.
Public snapshot restoration validates all referenced image files before
publishing a replacement room, hardlinks them into its new handle and rewrites
only the image URLs. Historical aliases remain available to later restores;
global byte accounting counts each physical file once, while room byte and
file quotas and the global file count still include the relevant aliases.

Monitor `/yjs/readyz`, container restarts, both persistent-volume usage, room
count, and bursts of `429`, `503`, or `507` responses. Alert with enough free
space to intervene before a configured quota or filesystem limit is reached.
A readiness failure means the relay has stopped accepting work to avoid
acknowledging data it cannot persist, or that it cannot use its upload
directory. In the second case boards keep syncing but images fail, and the
relay logs `[yjs] upload directory unavailable`; the check runs on the
one-minute maintenance tick. Put the directory back, then restart that relay:
a running container does not see a bind source that was deleted and recreated.
Until then the container is unhealthy, and Compose will not start services that
wait for it.

Before any one-shot LevelDB migration or room retirement, stop writes and take
a volume backup. Never put a live room token directly into an issue, shell
history shared with others, or centralized log field. Supply `YJS_WIPE_DOCS`
through a protected deployment secret, remove it after the successful one-shot
restart, and verify the old capability and opaque handle are rejected. A room
wipe does not delete upload files; authenticated room-bound URLs become
unreachable, while historical `/images/<id>` compatibility URLs remain public
until their files are separately removed under an explicit retention process.

The room capability remains in the URL fragment while the board is open, and
creator capabilities are retained in that browser profile for refresh/recent
navigation. Use a trusted profile and clear recent entries before sharing the
device.
