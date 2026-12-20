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

| Command         | Description                          |
| :-------------- | :----------------------------------- |
| `bun dev`       | Start the dev server                 |
| `bun run build` | Build the static site to `./dist/`   |
| `bun preview`   | Preview the production build locally |
| `bun format`    | Format the project with `bun fmt`    |
| `bun clean`     | Remove `.astro` and `node_modules`   |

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
