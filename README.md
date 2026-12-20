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

## Getting Started

1. Connect your DualSense over USB or Bluetooth.
2. Open DSZCloud and press any button on the controller. Browsers hide controllers until you interact with them.
3. For full access (touchpad, battery, light bar, and more), use a Chromium-based browser and grant access when asked.

## Browser Support

| Mode        | Browsers                            | What works                                                                           |
| :---------- | :---------------------------------- | :----------------------------------------------------------------------------------- |
| Gamepad API | All modern browsers                 | Buttons, sticks, triggers, and rumble (where supported)                              |
| WebHID      | Chromium-based (Chrome, Edge, etc.) | Everything, including touchpad, battery, light bar, device info, triggers, and audio |

## Privacy

Everything runs locally in your browser. There's no account, no analytics, and controller data is never sent anywhere. A few preferences, such as the theme and stick calibration, are saved in your browser. See the [Privacy Policy](src/docs/legal/privacy.md) for details.

## Contributing

Found a bug or have an idea? [Open an issue](https://github.com/danfq/DualSenseZeroCloud/issues). To run the project locally, see [DEV.md](DEV.md).

## License

Licensed under the [GNU Affero General Public License v3.0](LICENSE).

DualSenseZeroCloud is an independent project and isn't affiliated with or endorsed by Sony Interactive Entertainment. DualSense and PlayStation are trademarks of Sony Interactive Entertainment Inc.
