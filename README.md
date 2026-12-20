# DualSenseZeroCloud

Test, diagnose, and calibrate your DualSense controller in the browser. No installs, no accounts, and nothing leaves your device.

DSZCloud talks to your controller directly from the page, over USB or Bluetooth, and shows every button, stick, trigger, and sensor responding in real time.

## Features

- **Lab**: a live view of the controller, with every input lighting up as you use it. Nerd Mode adds a panel with raw values, touchpad positions, battery level, and light bar controls.
- **Diagnostics**: firmware, hardware, serial number, body color, and battery details, plus a resting health check that looks for stick drift, triggers that don't return to zero, and stuck buttons.
- **Calibration**: a guided two-step calibration that measures each stick's resting center and outer range, then picks a deadzone that hides drift.
- **Tests**: button and trigger coverage, rumble motors, adaptive trigger effects, the touchpad, and the built-in speaker.

> [!NOTE]
> Calibration is applied in software and saved in your browser. It never writes anything to the controller itself.

## Browser Support

DSZCloud works in two modes:

| Mode        | Browsers                         | What works                                                                           |
| :---------- | :------------------------------- | :----------------------------------------------------------------------------------- |
| Gamepad API | All modern browsers              | Buttons, sticks, triggers, and rumble (where supported)                              |
| WebHID      | Chromium-based (Chrome, Edge...) | Everything, including touchpad, battery, light bar, device info, triggers, and audio |

Browsers hide controllers until you interact with them, so press any button once to connect. For full access, use a Chromium-based browser and grant access when asked.

## Privacy

Everything runs locally in your browser. There's no backend, no account, and no analytics on controller data. Preferences such as the light bar color, Nerd Mode, and stick calibration are stored in your browser's `localStorage`.

## Getting Started

### Requirements

- [Bun](https://bun.sh)
- Node.js 22.23.4 or newer
- [portless](https://portless.sh), installed globally, for `bun dev`

### Setup

```sh
git clone https://github.com/danfq/DualSenseZeroCloud.git
cd DualSenseZeroCloud
bun install
bun dev
```

`bun dev` runs the dev server through portless, which serves it at `http://dualsensezerocloud.localhost`. To skip portless and use a plain port, run `bun astro dev`.

### Scripts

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

## License

Licensed under the [GNU Affero General Public License v3.0](LICENSE).

DualSenseZeroCloud is an independent project and isn't affiliated with or endorsed by Sony Interactive Entertainment. DualSense and PlayStation are trademarks of Sony Interactive Entertainment Inc.
