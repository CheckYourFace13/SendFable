# Production deploy

Pushes to `main` deploy Sendfable to the Hostinger VPS. The app stays at `/opt/sendfable`, behind the existing Nginx site, on `127.0.0.1:3010`. The workflow is [`.github/workflows/deploy-production.yml`](../.github/workflows/deploy-production.yml).

The only Compose change it makes is:

```bash
docker compose -p sendfable -f docker-compose.prod.yml up -d --build
```

That recreates containers whose config changed and keeps the named volumes (`sendfable_postgres_data`, `sendfable_redis_data`, `sendfable_uploads`, `sendfable_outbox`). The workflow does not run `docker compose down`, `docker compose down -v`, or `docker volume prune`.

## What runs

One deploy runs at a time. The concurrency group is `production-deploy` and `cancel-in-progress` is false, so a second push waits.

1. **Test and build.** The job checks out the commit that will be deployed (the push SHA, or the `ref` you pass to a manual run) and runs the same checks used before a release:

   `npm ci`, `npx prisma generate`, `npx prisma validate`, `npm test`, `npm run typecheck`, `npm run build`

   Node.js 20 matches the production image. The build uses the public site URL only. It does not receive production secrets and it is thrown away. The server rebuilds from the checkout.

2. **Check deploy secrets.** If `VPS_HOST`, `VPS_USER`, or `VPS_SSH_KEY` is missing, or this workflow file is not the one on `main`, the check writes a notice and the deploy job is skipped. The workflow stays green. Merging this workflow before the secrets exist does not touch the server.

3. **Deploy production.** The runner SSHes to the VPS and runs [`scripts/production-deploy-remote.sh`](../scripts/production-deploy-remote.sh). On the server that script:

   - Takes the Sendfable deploy lock and the shared VPS heavy-build lock (`/var/lock/vps-heavy-build.lock`, the same one `scripts/deploy-production.sh` uses) so a Next build does not overlap another build on this host. It waits up to 25 minutes, then fails without changing the checkout.
   - Records the current `HEAD` as `PREV`.
   - Fetches `origin/main`.
   - For a push, or a manual run with an empty `ref`, checks out local `main` and fast-forwards it to the tested SHA only. It does not pull a newer `main` that has not been tested. If that SHA is not a fast-forward, it stops and leaves the running containers alone.
   - For a manual run with `ref` set, checks out that commit detached. It does not move `main` backward and it does not push.
   - Refuses the new tree if newsletter auto-send files or `enqueueAutopilotAutoSend` are present (the same guard as `scripts/deploy-production.sh`). A rollback to the previous commit does not re-apply that guard.
   - Rebuilds with the Compose command above.
   - Polls `http://127.0.0.1:3010/` and `http://127.0.0.1:3010/api/health` for about two minutes. Both must return HTTP 200, and the health JSON must say `"status":"ok"` (the route returns 503 when the database is down).
   - Checks that the worker image does not contain the newsletter auto-send entrypoint.

   The runner then polls `https://sendfable.com/` and `https://sendfable.com/api/health` for about a minute.

   The job summary records the deployed SHA, the attempted SHA, and the previous SHA.

If the new build fails, or either health check fails, the script checks out `PREV`, runs the same Compose command, and health-checks again. A failed fast-forward also points local `main` back at the commit it had when the run started. That update is local only. The job then fails. If the restored commit is not healthy either, the log says production needs manual attention.

After a healthy rebuild (including a healthy rollback), the script runs `scripts/docker-disk-cleanup.sh` when that file is in the checkout. That script prunes builder cache, unused images, and stopped containers. It does not prune volumes.

`.env` is not modified. Tracked local edits in `/opt/sendfable` abort the deploy.

## Secrets

Repository secrets (Settings → Secrets and variables → Actions). Names are exact.

| Secret | Required | Purpose |
| --- | --- | --- |
| `VPS_HOST` | yes | Server hostname or IP. Not printed in logs. |
| `VPS_USER` | yes | SSH user that can deploy. |
| `VPS_SSH_KEY` | yes | ed25519 private key, including the `BEGIN` and `END` lines. No passphrase. |
| `VPS_PORT` | no | SSH port. Empty means 22. |
| `VPS_KNOWN_HOSTS` | no | Host key line from `ssh-keyscan`. When it is unset, the runner scans the key and logs the fingerprint. Compare that fingerprint with the server, then set this secret so later runs do not trust a new key. |

`VPS_KNOWN_HOSTS` is one line, the ed25519 key:

```bash
ssh-keyscan -t ed25519 -p 22 YOUR_HOST
```

If the port is not 22, the line looks like `[YOUR_HOST]:2222 ssh-ed25519 AAAA...`. On the server, confirm the fingerprint before saving it:

```bash
ssh-keygen -lf /etc/ssh/ssh_host_ed25519_key.pub
```

The workflow uses plain `ssh` with `StrictHostKeyChecking=yes`. It does not print the private key, the host, or the user.

## Roll back

**Manual run.** Actions → Deploy production → Run workflow, on branch `main`. Set `ref` to the full 40-character SHA to restore (`git rev-parse` of a commit on `main`). The test job runs against that commit. The server checks it out detached and rebuilds. Leave `ref` empty to fast-forward `main` to the workflow's own commit; that does not roll back.

**Revert on main.** `git revert` the bad commit and push `main`. Do not force-push. The push deploys the revert like any other commit.

**Automatic.** A failed build or a failed local or public health check rebuilds `PREV` and fails the job. Read the job summary for the SHA that was left running.

The target must be a commit already on `origin/main`, and `npm test`, `npm run typecheck`, and `npm run build` must pass on it. A commit that cannot pass those checks is not deployed. Use the manual steps in [PRODUCTION_ROLLBACK.md](PRODUCTION_ROLLBACK.md) only when this workflow cannot, and do not add `-v` to `docker compose down`.

Database migrations are applied on container start (`prisma migrate deploy`). Rolling the code back does not roll the schema back. Prefer a forward fix when a release includes a migration.

## One-time server setup

Do this once, as the user that will own `VPS_USER`. That user must be able to write `/opt/sendfable` (including `.git`) and run `docker` without a password prompt. `root` works. Any other user must be in the `docker` group (`sudo usermod -aG docker USER`, then a new login) and must be able to read `/opt/sendfable/.env`.

Generate an ed25519 key on the server, authorize the public half, and store the private half as `VPS_SSH_KEY`:

```bash
ssh-keygen -t ed25519 -f ~/.ssh/sendfable_actions -N "" -C "sendfable-github-actions"
mkdir -p ~/.ssh
chmod 700 ~/.ssh
cat ~/.ssh/sendfable_actions.pub >> ~/.ssh/authorized_keys
chmod 600 ~/.ssh/authorized_keys
```

Paste the contents of `~/.ssh/sendfable_actions` into the `VPS_SSH_KEY` secret, including both marker lines. Then delete the private key from the server. Leave the `.pub` line in `authorized_keys`.

```bash
rm -f ~/.ssh/sendfable_actions
```

If this user is `root`, `sshd` must allow public-key login (`PermitRootLogin prohibit-password` or `yes`). Confirm from another machine with the private key before deleting the server copy:

```bash
ssh -i sendfable_actions -o IdentitiesOnly=yes USER@HOST 'echo ok'
```

The deploy user also needs:

- A full (not shallow) git checkout at `/opt/sendfable`, on branch `main`, with a clean tree for tracked files. `origin` is this GitHub repo. `git fetch origin` must work with no prompt. The repo is public, so an `https://github.com/CheckYourFace13/SendFable` remote needs no credentials. An SSH remote uses the key at `/root/.ssh/github_deploy` when that file is readable, which is what `scripts/deploy-production.sh` already uses.
- `docker compose` v2, `git`, `curl`, `flock`, and `bash`.
- Permission to create `/var/lock/sendfable-deploy.lock` and `/var/lock/vps-heavy-build.lock`. If `/var/lock` is not writable, the Sendfable lock falls back to `/opt/sendfable/.sendfable-deploy.lock`. The heavy-build lock does not fall back, because skipping it can overlap another site's build on this VPS.
- The existing Nginx site proxying `https://sendfable.com` to `127.0.0.1:3010`. The workflow does not edit Nginx.
- `/opt/sendfable/.env` present and readable by the deploy user. Compose reads it. The workflow never prints it and never replaces it.

Do not run a manual deploy while this workflow is running. Both paths share the deploy lock when the manual path is `scripts/deploy-production.sh`.
