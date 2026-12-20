/**
 * 2d point, used for stick positions
 */
export type Point = { x: number; y: number }

/**
 * software calibration for a single analog stick
 *
 * values are raw stick readings, -1 to 1
 */
export type StickCalibration = {
  center: Point
  range: {
    minX: number
    maxX: number
    minY: number
    maxY: number
  }
  deadzone: number
}

/**
 * software calibration for both sticks
 */
export type Calibration = {
  left: StickCalibration
  right: StickCalibration
  createdAt: number
}

/**
 * persisted calibration
 */
const STORAGE_KEY = "stick-calibration"

/**
 * smallest usable distance between the center and a range edge
 */
const MIN_RANGE = 0.3

/**
 * clamps a value to a range
 *
 * @param value value
 * @param min lower bound
 * @param max upper bound
 */
export const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value))

/**
 * rounds a value to 3 decimals, matching the store precision
 *
 * @param value value
 */
const round = (value: number) => Math.round(value * 1000) / 1000

/**
 * maps one raw axis onto -1 to 1 around its center, without clamping
 *
 * @param value raw axis value
 * @param center axis center
 * @param min lowest raw value seen
 * @param max highest raw value seen
 */
function normalizeAxis(value: number, center: number, min: number, max: number) {
  const offset = value - center
  const span = offset >= 0 ? max - center : center - min

  return offset / Math.max(span, MIN_RANGE)
}

/**
 * maps a raw stick position through the calibrated center and range, without deadzone or clamping
 *
 * @param point raw stick position
 * @param calibration stick calibration
 *
 * @returns {Point} normalized position
 */
export function normalizeStick(point: Point, calibration: StickCalibration): Point {
  const { center, range } = calibration

  return {
    x: normalizeAxis(point.x, center.x, range.minX, range.maxX),
    y: normalizeAxis(point.y, center.y, range.minY, range.maxY),
  }
}

/**
 * applies a stick calibration, including a radial deadzone and an outer clamp
 *
 * @param point raw stick position
 * @param calibration stick calibration
 *
 * @returns {Point} calibrated position
 */
export function applyStickCalibration(point: Point, calibration: StickCalibration): Point {
  const normalized = normalizeStick(point, calibration)
  const magnitude = Math.hypot(normalized.x, normalized.y)

  if (magnitude <= calibration.deadzone) return { x: 0, y: 0 }

  // rescale so movement starts at 0 right outside the deadzone, and never leaves the unit circle
  const scaled = Math.min((magnitude - calibration.deadzone) / (1 - calibration.deadzone), 1)
  const factor = scaled / magnitude

  return {
    x: round(normalized.x * factor),
    y: round(normalized.y * factor),
  }
}

/**
 * gets the sector index for a point around the origin
 *
 * @param point position relative to the center
 * @param sectors sector count
 */
export function sectorOf(point: Point, sectors: number) {
  const angle = Math.atan2(point.y, point.x)
  const normalized = (angle + Math.PI * 2) % (Math.PI * 2)

  return Math.min(Math.floor((normalized / (Math.PI * 2)) * sectors), sectors - 1)
}

/**
 * builds a stick calibration from a resting center and a set of range samples
 *
 * @param center resting center
 * @param noise largest distance from the center while resting
 * @param points samples taken while rotating the stick
 *
 * @returns {StickCalibration} calibration
 */
export function buildStickCalibration(center: Point, noise: number, points: Point[]): StickCalibration {
  const range = { minX: center.x, maxX: center.x, minY: center.y, maxY: center.y }

  for (const point of points) {
    range.minX = Math.min(range.minX, point.x)
    range.maxX = Math.max(range.maxX, point.x)
    range.minY = Math.min(range.minY, point.y)
    range.maxY = Math.max(range.maxY, point.y)
  }

  // resting noise plus a small margin, rounded up to the next hundredth
  const deadzone = clamp(Math.ceil((noise + 0.03) * 100) / 100, 0.03, 0.25)

  return {
    center: { x: round(center.x), y: round(center.y) },
    range: {
      minX: round(range.minX),
      maxX: round(range.maxX),
      minY: round(range.minY),
      maxY: round(range.maxY),
    },
    deadzone,
  }
}

/**
 * average circularity error, how far the outer edge strays from a perfect circle
 *
 * @param points samples taken while rotating the stick
 * @param calibration stick calibration
 * @param sectors sector count
 *
 * @returns {number | null} error from 0 to 1, or null without full coverage
 */
export function circularityError(points: Point[], calibration: StickCalibration, sectors = 36) {
  const radii = new Array<number>(sectors).fill(0)

  for (const point of points) {
    const normalized = normalizeStick(point, calibration)
    const index = sectorOf(normalized, sectors)
    radii[index] = Math.max(radii[index], Math.hypot(normalized.x, normalized.y))
  }

  if (radii.some((radius) => radius === 0)) return null

  return radii.reduce((total, radius) => total + Math.abs(radius - 1), 0) / sectors
}

/**
 * checks if a value looks like a stick calibration
 *
 * @param value parsed value
 */
function isStickCalibration(value: unknown): value is StickCalibration {
  const stick = value as StickCalibration
  const numbers = [stick?.center?.x, stick?.center?.y, stick?.range?.minX, stick?.range?.maxX, stick?.range?.minY, stick?.range?.maxY, stick?.deadzone]

  return numbers.every((number) => typeof number === "number" && Number.isFinite(number))
}

/**
 * reads the persisted calibration
 *
 * @returns {Calibration | null} calibration
 */
export function readStoredCalibration(): Calibration | null {
  try {
    const value = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "null") as Calibration | null
    if (!value || !isStickCalibration(value.left) || !isStickCalibration(value.right)) return null

    return value
  } catch {
    return null
  }
}

/**
 * persists a calibration, removing it when null
 *
 * @param calibration calibration
 */
export function writeStoredCalibration(calibration: Calibration | null) {
  try {
    if (calibration) localStorage.setItem(STORAGE_KEY, JSON.stringify(calibration))
    else localStorage.removeItem(STORAGE_KEY)
  } catch {
    // storage unavailable
  }
}
