# Development

Notes for running and working on DualSenseZeroCloud locally.

## Requirements

- [Bun](https://bun.sh)
- Node.js 22.23.4 or newer
- [portless](https://portless.sh), installed globally, for `bun dev`
- A Chromium-based browser, to test WebHID features

## Setup

```sh
git clone https://github.com/danfq/DualSenseZeroCloud.git
cd DualSenseZeroCloud
bun install
bun dev
```

`bun dev` runs the dev server through portless, which serves it at `http://dualsensezerocloud.localhost`. To skip portless and use a plain port, run `bun astro dev`.

## Scripts

| Command          | Description                                 |
| :--------------- | :------------------------------------------ |
| `bun dev`        | Start the dev server                        |
| `bun run build`  | Build the static site to `./dist/`          |
| `bun preview`    | Preview the production build locally        |
| `bun format`     | Format the project with `bun fmt`           |
| `bun release`    | Release a new version and deploy it         |
| `bun run deploy` | Deploy the current `main` without releasing |
| `bun clean`      | Remove `.astro` and `node_modules`          |

## Deployment

DSZCloud builds to a static site, which is served by a small Bun server ([`server.ts`](server.ts)). Everything runs on Bun, from install to build to serving.

### Docker

```sh
docker compose up -d --build
```

The image builds the site in one stage and serves it in a second, slimmer stage. The server listens on port `4321`, which can be changed with the `PORT` environment variable. The container includes a healthcheck.

### Coolify

1. Create a new resource from this repository.
2. Pick the **Docker Compose** build pack. The compose file is `docker-compose.yaml`, at the root.
3. Set the domain for the `web` service, including the port, e.g. `https://dsz.example.com:4321`. Coolify's proxy routes traffic to that port, and the site stays on standard HTTPS.
4. Deploy.

## Releases

```sh
bun release
```

This starts the [Release workflow](.github/workflows/release.yml) on `main`, through the [GitHub CLI](https://cli.github.com). The workflow:

1. Computes the next version from the [Conventional Commits](https://www.conventionalcommits.org) since the last tag, using [`@danfq/nextver`](https://github.com/danfq/nextver).
2. Commits the bumped `package.json`, tags it, and pushes both.
3. Creates a GitHub release with the grouped release notes.
4. Triggers a deployment on Coolify, through the [Deploy workflow](.github/workflows/deploy.yml).

The first release ships the current version (`1.0.0`) as-is, since there's no earlier tag to bump from. A release with no new commits fails instead of publishing an empty version.

Deployment runs as its own job, so if it fails, **Re-run failed jobs** on the workflow run retries only the deployment. To deploy without releasing, run `bun run deploy`.

### Repository Settings

| Name           | Type   | Value                                                               |
| :------------- | :----- | :------------------------------------------------------------------ |
| `DEPLOY_TOKEN` | Secret | A Coolify API token with deploy permission                          |
| `DEPLOY_URL`   | Secret | The resource's deploy webhook, from its **Webhooks** tab in Coolify |

Turn off **Auto Deploy** for the resource in Coolify, so only releases are deployed.

## Project Structure

```text
src/
├── components/
│   ├── lab/        # live controller view and Nerd Mode card
│   ├── layout/     # header, footer, and calls to action
│   ├── tools/      # diagnostics, calibration, and tests
│   └── ui/         # shared UI primitives
├── docs/legal/     # terms and privacy policy
├── layouts/        # page layouts
├── lib/
│   ├── calibration.ts    # stick calibration math
│   └── store/            # controller and preference stores
├── pages/          # routes
└── styles/         # global styles
```

## Built With

- [Astro](https://astro.build) and [React](https://react.dev)
- [Tailwind CSS](https://tailwindcss.com) and [Base UI](https://base-ui.com)
- [dualsense-ts](https://github.com/nsfm/dualsense-ts) for WebHID communication
- [Motion](https://motion.dev) and [Lucide](https://lucide.dev)
