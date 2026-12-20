import { applyStickCalibration, readStoredCalibration, writeStoredCalibration, type Calibration } from "@/lib/calibration"
import { ChargeStatus, Dualsense, formatFirmwareVersion, WebHIDProvider, type TriggerFeedbackConfig } from "dualsense-ts"
import { useSyncExternalStore } from "react"

/**
 * lifecycle phase of the dualsense connection
 *
 * `detecting` is the ssr phase, shared by the server and the first client render
 */
export type DualSensePhase = "detecting" | "disconnected" | "connected" | "error"

/**
 * where live input is coming from
 *
 * `hid` is full access (touchpad, battery, light bar), `gamepad` is the permissionless fallback
 */
export type DualSenseSource = "hid" | "gamepad"

/**
 * connection status for the dualsense controller
 */
export type DualSenseStatus = {
  phase: DualSensePhase
  source: DualSenseSource | null
  hidSupported: boolean
  running: boolean
  connected: boolean
  wireless: boolean | null
  lastError: string | null
}

/**
 * normalized controller input state
 *
 * stick y axes are up-positive, touch axes are -1 to 1 from the touchpad center
 */
export type ControllerState = {
  connected: boolean
  buttons: {
    cross: boolean
    circle: boolean
    square: boolean
    triangle: boolean
    l1: boolean
    r1: boolean
    l2: boolean
    r2: boolean
    l3: boolean
    r3: boolean
    create: boolean
    options: boolean
    ps: boolean
    touchpad: boolean
    mute: boolean
    dpadUp: boolean
    dpadDown: boolean
    dpadLeft: boolean
    dpadRight: boolean
  }
  axes: {
    leftX: number
    leftY: number
    rightX: number
    rightY: number
    l2: number
    r2: number
  }
  touchpad: {
    left: {
      active: boolean
      x: number
      y: number
    }
    right: {
      active: boolean
      x: number
      y: number
    }
  }
  battery: {
    level: number
    charging: boolean
  }
}

/**
 * device details read over hid, null fields are unknown or still loading
 */
export type DualSenseDevice = {
  ready: boolean
  firmware: string | null
  buildDate: string | null
  hardware: string | null
  serial: string | null
  color: string | null
  board: string | null
  headphone: boolean
  microphone: boolean
}

/**
 * side of the controller, for per-side outputs
 */
export type DualSenseSide = "left" | "right"

type Snapshot = {
  status: DualSenseStatus
  /** input with the stick calibration applied */
  input: ControllerState
  /** input as reported by the controller */
  raw: ControllerState
  device: DualSenseDevice | null
  calibration: Calibration | null
  lightbar: string
}

/**
 * how long to wait for a previously permitted controller to reconnect
 */
const RECONNECT_TIMEOUT_MS = 1500

/**
 * persisted light bar color
 */
const LIGHTBAR_STORAGE_KEY = "lightbar-color"

/**
 * dualsense-ts default light bar color
 */
const DEFAULT_LIGHTBAR = "#0000ff"

/**
 * stick change deadzone, low enough to report every raw step
 *
 * dualsense-ts ignores changes under 0.05 by default, which hides drift near the center
 */
const STICK_DEADZONE = 0.001

/**
 * creates an empty controller state
 */
export function emptyControllerState(): ControllerState {
  return {
    connected: false,
    buttons: {
      cross: false,
      circle: false,
      square: false,
      triangle: false,
      l1: false,
      r1: false,
      l2: false,
      r2: false,
      l3: false,
      r3: false,
      create: false,
      options: false,
      ps: false,
      touchpad: false,
      mute: false,
      dpadUp: false,
      dpadDown: false,
      dpadLeft: false,
      dpadRight: false,
    },
    axes: {
      leftX: 0,
      leftY: 0,
      rightX: 0,
      rightY: 0,
      l2: 0,
      r2: 0,
    },
    touchpad: {
      left: { active: false, x: 0, y: 0 },
      right: { active: false, x: 0, y: 0 },
    },
    battery: {
      level: 0,
      charging: false,
    },
  }
}

const EMPTY_INPUT = emptyControllerState()

/**
 * stable snapshot used for ssr and hydration
 */
const SERVER_SNAPSHOT: Snapshot = {
  status: {
    phase: "detecting",
    source: null,
    hidSupported: true,
    running: false,
    connected: false,
    wireless: null,
    lastError: null,
  },
  input: EMPTY_INPUT,
  raw: EMPTY_INPUT,
  device: null,
  calibration: null,
  lightbar: DEFAULT_LIGHTBAR,
}

let snapshot: Snapshot = SERVER_SNAPSHOT

/**
 * set of listeners, to prevent multiple event registrations
 */
const listeners = new Set<() => void>()

// state
let initialized = false
let controller: Dualsense | null = null
let hidFrame: number | null = null
let gamepadFrame: number | null = null
let reconnectTimer: ReturnType<typeof setTimeout> | null = null
let rumbleTimer: ReturnType<typeof setTimeout> | null = null
let toneActive = false
let lastKey = ""

/**
 * emit changes
 */
function emit() {
  for (const listener of listeners) {
    listener()
  }
}

/**
 * replaces the snapshot and notifies listeners
 *
 * @param next next snapshot
 */
function setSnapshot(next: Snapshot) {
  snapshot = next
  emit()
}

/**
 * applies the stick calibration to raw input
 *
 * @param raw raw input
 * @param calibration stick calibration
 *
 * @returns {ControllerState} calibrated input
 */
function calibrateInput(raw: ControllerState, calibration: Calibration | null): ControllerState {
  if (!calibration) return raw

  const left = applyStickCalibration({ x: raw.axes.leftX, y: raw.axes.leftY }, calibration.left)
  const right = applyStickCalibration({ x: raw.axes.rightX, y: raw.axes.rightY }, calibration.right)

  return {
    ...raw,
    axes: {
      ...raw.axes,
      leftX: left.x,
      leftY: left.y,
      rightX: right.x,
      rightY: right.y,
    },
  }
}

/**
 * reads device details from the live dualsense controller
 *
 * @param ds dualsense instance
 *
 * @returns {DualSenseDevice} device details
 */
function readDeviceInfo(ds: Dualsense): DualSenseDevice {
  const firmware = ds.firmwareInfo
  const factory = ds.factoryInfo

  // dualsense-ts fills unknown values with placeholders
  const known = (value: string) => (value && value.toLowerCase() !== "unknown" ? value : null)

  return {
    ready: ds.hid.ready,
    firmware: firmware.mainFirmwareVersionRaw ? formatFirmwareVersion(firmware.mainFirmwareVersion) : null,
    buildDate: known(firmware.buildDate) ? `${firmware.buildDate} ${firmware.buildTime}` : null,
    hardware: firmware.hardwareInfo ? `0x${firmware.hardwareInfo.toString(16).padStart(4, "0")}` : null,
    serial: known(factory.serialNumber),
    color: known(factory.colorName),
    board: known(factory.boardRevision),
    headphone: ds.headphone.state,
    microphone: ds.microphone.state,
  }
}

/**
 * publishes a connected snapshot, skipping frames where nothing changed
 *
 * @param source input source
 * @param raw raw input
 */
function publishConnected(source: DualSenseSource, raw: ControllerState) {
  const wireless = source === "hid" && controller ? controller.wireless : null
  const device = source === "hid" && controller ? readDeviceInfo(controller) : null
  const key = `${source}|${wireless}|${JSON.stringify(raw)}|${JSON.stringify(device)}`
  if (key === lastKey) return
  lastKey = key

  setSnapshot({
    ...snapshot,
    status: {
      ...snapshot.status,
      phase: "connected",
      source,
      running: true,
      connected: true,
      wireless,
      lastError: null,
    },
    input: calibrateInput(raw, snapshot.calibration),
    raw,
    device,
  })
}

/**
 * publishes a disconnected snapshot
 */
function publishDisconnected() {
  if (snapshot.status.phase === "disconnected") return
  lastKey = ""

  setSnapshot({
    ...snapshot,
    status: {
      ...snapshot.status,
      phase: "disconnected",
      source: null,
      running: true,
      connected: false,
      wireless: null,
    },
    input: EMPTY_INPUT,
    raw: EMPTY_INPUT,
    device: null,
  })
}

/**
 * stores an error in the snapshot
 *
 * @param error thrown value
 */
function setErrorStatus(error: unknown) {
  const message = error instanceof Error ? error.message : String(error)
  lastKey = ""

  setSnapshot({
    ...snapshot,
    status: {
      ...snapshot.status,
      phase: "error",
      source: null,
      running: false,
      connected: false,
      wireless: null,
      lastError: message,
    },
    input: EMPTY_INPUT,
    raw: EMPTY_INPUT,
    device: null,
  })
}

/**
 * reads a snapshot from the live dualsense controller
 *
 * @param ds dualsense instance
 *
 * @returns {ControllerState} normalized input
 */
function readControllerState(ds: Dualsense): ControllerState {
  return {
    connected: ds.connection.active,
    buttons: {
      cross: ds.cross.active,
      circle: ds.circle.active,
      square: ds.square.active,
      triangle: ds.triangle.active,
      l1: ds.left.bumper.active,
      r1: ds.right.bumper.active,
      l2: ds.left.trigger.active,
      r2: ds.right.trigger.active,
      l3: ds.left.analog.button.active,
      r3: ds.right.analog.button.active,
      create: ds.create.active,
      options: ds.options.active,
      ps: ds.ps.active,
      touchpad: ds.touchpad.button.active,
      mute: ds.mute.active,
      dpadUp: ds.dpad.up.active,
      dpadDown: ds.dpad.down.active,
      dpadLeft: ds.dpad.left.active,
      dpadRight: ds.dpad.right.active,
    },
    axes: {
      leftX: ds.left.analog.x.state,
      leftY: ds.left.analog.y.state,
      rightX: ds.right.analog.x.state,
      rightY: ds.right.analog.y.state,
      l2: ds.left.trigger.pressure,
      r2: ds.right.trigger.pressure,
    },
    touchpad: {
      left: {
        active: ds.touchpad.left.contact.active,
        x: ds.touchpad.left.x.state,
        y: ds.touchpad.left.y.state,
      },
      right: {
        active: ds.touchpad.right.contact.active,
        x: ds.touchpad.right.x.state,
        y: ds.touchpad.right.y.state,
      },
    },
    battery: {
      level: ds.battery.level.state,
      charging: ds.battery.status.state === ChargeStatus.Charging,
    },
  }
}

/**
 * checks if a gamepad looks like a dualsense
 *
 * @param gamepad browser gamepad
 */
function isDualSenseGamepad(gamepad: Gamepad) {
  return /dualsense|054c.*0ce6|054c.*0df2/i.test(gamepad.id)
}

/**
 * finds the gamepad to read from, preferring a dualsense over any standard gamepad
 *
 * @returns {Gamepad | null} gamepad
 */
function findGamepad(): Gamepad | null {
  const gamepads = Array.from(navigator.getGamepads?.() ?? []).filter((gamepad): gamepad is Gamepad => gamepad !== null && gamepad.connected)

  return gamepads.find(isDualSenseGamepad) ?? gamepads.find((gamepad) => gamepad.mapping === "standard") ?? null
}

/**
 * rounds noisy analog values so idle frames do not register as changes
 *
 * @param value raw value
 */
function round(value: number) {
  return Math.round(value * 1000) / 1000
}

/**
 * reads a snapshot from a standard mapping gamepad
 *
 * @param gamepad browser gamepad
 *
 * @returns {ControllerState} normalized input
 */
function readGamepadState(gamepad: Gamepad): ControllerState {
  const pressed = (index: number) => gamepad.buttons[index]?.pressed ?? false
  const value = (index: number) => round(gamepad.buttons[index]?.value ?? 0)
  const axis = (index: number) => round(gamepad.axes[index] ?? 0)

  return {
    ...EMPTY_INPUT,
    connected: true,
    buttons: {
      cross: pressed(0),
      circle: pressed(1),
      square: pressed(2),
      triangle: pressed(3),
      l1: pressed(4),
      r1: pressed(5),
      l2: pressed(6),
      r2: pressed(7),
      l3: pressed(10),
      r3: pressed(11),
      create: pressed(8),
      options: pressed(9),
      ps: pressed(16),
      touchpad: pressed(17),
      mute: false,
      dpadUp: pressed(12),
      dpadDown: pressed(13),
      dpadLeft: pressed(14),
      dpadRight: pressed(15),
    },
    axes: {
      leftX: axis(0),
      leftY: -axis(1),
      rightX: axis(2),
      rightY: -axis(3),
      l2: value(6),
      r2: value(7),
    },
  }
}

/**
 * polls the gamepad api, the browser only exposes it through polling
 */
function gamepadTick() {
  gamepadFrame = null

  // full access takes over as soon as it is available
  if (controller?.connection.active) return

  const gamepad = findGamepad()

  if (!gamepad) {
    publishDisconnected()
    return
  }

  publishConnected("gamepad", readGamepadState(gamepad))
  gamepadFrame = requestAnimationFrame(gamepadTick)
}

/**
 * starts the gamepad polling loop
 */
function startGamepadLoop() {
  if (gamepadFrame !== null) return
  gamepadTick()
}

/**
 * stops the gamepad polling loop
 */
function stopGamepadLoop() {
  if (gamepadFrame === null) return
  cancelAnimationFrame(gamepadFrame)
  gamepadFrame = null
}

/**
 * clears the pending reconnect timeout
 */
function clearReconnectTimer() {
  if (reconnectTimer === null) return
  clearTimeout(reconnectTimer)
  reconnectTimer = null
}

/**
 * resolves the current source and publishes its state
 */
function sync() {
  if (controller?.connection.active) {
    clearReconnectTimer()
    stopGamepadLoop()
    publishConnected("hid", readControllerState(controller))
    return
  }

  // keep detecting until the hid reconnect attempt settles
  if (reconnectTimer !== null) return

  startGamepadLoop()
}

/**
 * batches hid updates into one snapshot per animation frame
 */
function scheduleSync() {
  if (hidFrame !== null) return

  hidFrame = requestAnimationFrame(() => {
    hidFrame = null
    sync()
  })
}

/**
 * converts a hex color to rgb
 *
 * @param hex color, with or without leading hash
 *
 * @returns {{ r: number; g: number; b: number } | null} rgb, or null if invalid
 */
export function hexToRgb(hex: string) {
  const match = /^#?([0-9a-f]{6}|[0-9a-f]{3})$/i.exec(hex.trim())
  if (!match) return null

  const value = match[1].length === 3 ? [...match[1]].map((char) => char + char).join("") : match[1]

  return {
    r: parseInt(value.slice(0, 2), 16),
    g: parseInt(value.slice(2, 4), 16),
    b: parseInt(value.slice(4, 6), 16),
  }
}

/**
 * normalizes a hex color to lowercase `#rrggbb`
 *
 * @param hex color
 */
function normalizeHex(hex: string) {
  const rgb = hexToRgb(hex)
  if (!rgb) return null

  return `#${[rgb.r, rgb.g, rgb.b].map((channel) => channel.toString(16).padStart(2, "0")).join("")}`
}

/**
 * reads the persisted light bar color
 */
function readStoredLightbar() {
  try {
    return normalizeHex(localStorage.getItem(LIGHTBAR_STORAGE_KEY) ?? "") ?? DEFAULT_LIGHTBAR
  } catch {
    return DEFAULT_LIGHTBAR
  }
}

/**
 * gets current dualsense snapshot
 */
export function getDualSenseSnapshot() {
  return snapshot
}

/**
 * gets the dualsense snapshot used for ssr and hydration
 */
export function getDualSenseServerSnapshot() {
  return SERVER_SNAPSHOT
}

/**
 * subscribe to dualsense events
 *
 * @param listener change callback
 */
export function subscribeDualSense(listener: () => void) {
  listeners.add(listener)

  void initDualSenseStore().catch((error) => {
    console.error("failed to initialize dualsense store", error)
    setErrorStatus(error)
  })

  return () => {
    listeners.delete(listener)
  }
}

/**
 * requests browser permission for full (webhid) access to a dualsense
 *
 * must be called from a user gesture
 */
export async function requestDualSenseConnection() {
  if (typeof window === "undefined" || !("hid" in navigator)) {
    throw new Error("WebHID is not supported in this browser")
  }

  await initDualSenseStore()

  const provider = controller?.hid.provider
  if (!(provider instanceof WebHIDProvider)) {
    throw new Error("WebHID provider is not available")
  }

  await provider.getRequest()()
}

/**
 * sets the light bar color, persisting it for future sessions
 *
 * if full access is missing, call `requestDualSenseConnection` from the same user gesture
 *
 * @param hex color
 *
 * @returns {boolean} whether the color was valid
 */
export function setDualSenseLightbar(hex: string) {
  const color = normalizeHex(hex)
  const rgb = color ? hexToRgb(color) : null
  if (!color || !rgb) return false

  try {
    localStorage.setItem(LIGHTBAR_STORAGE_KEY, color)
  } catch {
    // storage unavailable
  }

  // dualsense-ts keeps the color and sends it once a device is attached
  controller?.lightbar.set(rgb)
  setSnapshot({ ...snapshot, lightbar: color })

  return true
}

/**
 * saves or removes the stick calibration, applying it right away
 *
 * @param calibration calibration, null to remove it
 */
export function setDualSenseCalibration(calibration: Calibration | null) {
  writeStoredCalibration(calibration)

  setSnapshot({
    ...snapshot,
    calibration,
    input: snapshot.status.connected ? calibrateInput(snapshot.raw, calibration) : snapshot.input,
  })
}

/**
 * gets the controller while it is connected over hid
 *
 * @returns {Dualsense | null} controller
 */
function activeController() {
  return controller?.connection.active ? controller : null
}

/**
 * clears the pending rumble stop
 */
function clearRumbleTimer() {
  if (rumbleTimer === null) return
  clearTimeout(rumbleTimer)
  rumbleTimer = null
}

/**
 * plays a short rumble, over hid or the gamepad api
 *
 * the left motor is the strong, low frequency one, the right motor is the weak, high frequency one
 *
 * @param left left motor intensity, 0 to 1
 * @param right right motor intensity, 0 to 1
 * @param duration duration in ms
 *
 * @returns {boolean} whether the rumble could be played
 */
export function pulseDualSenseRumble(left: number, right: number, duration = 800) {
  const ds = activeController()

  if (ds) {
    clearRumbleTimer()
    ds.left.rumble(left)
    ds.right.rumble(right)

    rumbleTimer = setTimeout(() => {
      rumbleTimer = null
      ds.rumble(0)
    }, duration)

    return true
  }

  const actuator = snapshot.status.source === "gamepad" ? findGamepad()?.vibrationActuator : null
  if (!actuator) return false

  void actuator.playEffect("dual-rumble", { startDelay: 0, duration, strongMagnitude: left, weakMagnitude: right }).catch(() => {})

  return true
}

/**
 * stops any rumble in progress
 */
export function stopDualSenseRumble() {
  clearRumbleTimer()
  controller?.rumble(0)

  void findGamepad()
    ?.vibrationActuator?.reset()
    .catch(() => {})
}

/**
 * sets an adaptive trigger effect, needs hid
 *
 * @param side trigger side
 * @param config trigger effect
 *
 * @returns {boolean} whether the effect was sent
 */
export function setDualSenseTriggerEffect(side: DualSenseSide, config: TriggerFeedbackConfig) {
  const ds = activeController()
  if (!ds) return false

  ds[side].trigger.feedback.set(config)

  return true
}

/**
 * plays or stops the built-in speaker test tone, needs hid
 *
 * @param enabled whether the tone should play
 *
 * @returns {Promise<boolean>} whether the command was sent
 */
export async function setDualSenseTestTone(enabled: boolean) {
  const ds = activeController()
  if (!ds) return false

  if (enabled) await ds.startTestTone("speaker", "1khz")
  else await ds.stopTestTone()

  toneActive = enabled

  return true
}

/**
 * resets every output a tool may have changed: rumble, trigger effects and the test tone
 */
export function resetDualSenseOutputs() {
  stopDualSenseRumble()
  controller?.resetTriggerFeedback()

  if (toneActive) {
    toneActive = false
    void controller?.stopTestTone().catch(() => {})
  }
}

/**
 * initializes the dualsense store
 */
export async function initDualSenseStore() {
  if (initialized) return
  if (typeof window === "undefined") return

  initialized = true

  const hidSupported = "hid" in navigator
  const lightbar = readStoredLightbar()
  const calibration = readStoredCalibration()

  setSnapshot({ ...snapshot, status: { ...snapshot.status, hidSupported }, lightbar, calibration })

  // permissionless fallback, detected after any button press like the landing page
  window.addEventListener("gamepadconnected", sync)
  window.addEventListener("gamepaddisconnected", sync)

  if (!hidSupported) {
    sync()
    return
  }

  try {
    // low stick deadzone so drift and calibration see the real resting values
    controller = new Dualsense({
      left: { analog: { deadzone: STICK_DEADZONE } },
      right: { analog: { deadzone: STICK_DEADZONE } },
    })
    controller.lightbar.set(hexToRgb(lightbar)!)

    // update snapshot on connection or input changes
    controller.connection.on("change", scheduleSync)
    controller.on("change", scheduleSync)

    // device details load a moment after connecting, refresh once they land
    controller.connection.on("change", ({ active }) => {
      if (active) controller?.hid.onReady(scheduleSync)
    })

    // reattach a controller the user already granted access to
    const [device] = await WebHIDProvider.enumerate()
    const provider = controller.hid.provider

    if (device && provider instanceof WebHIDProvider && !provider.connected) {
      reconnectTimer = setTimeout(() => {
        reconnectTimer = null
        sync()
      }, RECONNECT_TIMEOUT_MS)

      provider.attach(device)
      return
    }

    sync()
  } catch (error) {
    clearReconnectTimer()
    controller = null

    // hid failed, the gamepad api still works
    console.error("failed to initialize webhid", error)
    sync()
  }
}

/**
 * closes and disposes of the dualsense store
 */
export function destroyDualSenseStore() {
  resetDualSenseOutputs()
  clearReconnectTimer()
  stopGamepadLoop()

  if (typeof window !== "undefined") {
    window.removeEventListener("gamepadconnected", sync)
    window.removeEventListener("gamepaddisconnected", sync)
  }

  if (hidFrame !== null) {
    cancelAnimationFrame(hidFrame)
    hidFrame = null
  }

  if (controller) {
    try {
      controller.hid.provider.disconnect()
      controller.dispose()
    } catch {
      // ignore disconnect errors during teardown
    }
  }

  controller = null
  initialized = false
  lastKey = ""

  setSnapshot(SERVER_SNAPSHOT)
}

/**
 * react hook for dualsense state
 */
export function useDualSense() {
  return useSyncExternalStore(subscribeDualSense, getDualSenseSnapshot, getDualSenseServerSnapshot)
}
