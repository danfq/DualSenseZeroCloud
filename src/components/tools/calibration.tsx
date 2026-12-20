import { StatRow, StickPlot, ToolCard, ToolStatus, useFrameLoop } from "@/components/tools/shared"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  applyStickCalibration,
  buildStickCalibration,
  circularityError,
  sectorOf,
  type Calibration as CalibrationData,
  type Point,
  type StickCalibration,
} from "@/lib/calibration"
import { getDualSenseSnapshot, setDualSenseCalibration, useDualSense, type ControllerState } from "@/lib/store/dualsense"
import { Check, Play, RotateCcw, SlidersVertical, Trash2, X } from "lucide-react"
import { cn } from "@/lib/utils"
import { useRef, useState } from "react"

/**
 * how long the resting center is sampled for
 */
const CENTER_DURATION_MS = 2000

/**
 * largest movement allowed while sampling the center
 */
const MAX_CENTER_NOISE = 0.15

/**
 * angular slices the range step has to cover
 */
const SECTORS = 36

/**
 * distance from the center a slice needs to count as covered
 */
const COVERAGE_RADIUS = 0.7

/**
 * cap on range samples per stick, a few minutes of rotating
 */
const MAX_RANGE_SAMPLES = 20000

type Step = "idle" | "center" | "range" | "review"

type StickKey = "left" | "right"

const STICKS: { key: StickKey; label: string }[] = [
  { key: "left", label: "Left stick" },
  { key: "right", label: "Right stick" },
]

type Draft = {
  calibration: CalibrationData
  circularity: Record<StickKey, number | null>
}

/**
 * reads one stick from an input state
 *
 * @param state input state
 * @param stick stick side
 */
const readStick = (state: ControllerState, stick: StickKey): Point =>
  stick === "left" ? { x: state.axes.leftX, y: state.axes.leftY } : { x: state.axes.rightX, y: state.axes.rightY }

/**
 * empty sector radii for both sticks
 */
const emptySectors = (): Record<StickKey, number[]> => ({ left: new Array(SECTORS).fill(0), right: new Array(SECTORS).fill(0) })

/**
 * finds the resting center of a stick and how much it moved
 *
 * @param points resting samples
 *
 * @returns {{ center: Point; noise: number }} center and noise
 */
function resolveCenter(points: Point[]) {
  const center = points.reduce((total, point) => ({ x: total.x + point.x / points.length, y: total.y + point.y / points.length }), { x: 0, y: 0 })
  const noise = Math.max(...points.map((point) => Math.hypot(point.x - center.x, point.y - center.y)))

  return { center, noise }
}

/**
 * turns sector radii into outline points
 *
 * @param radii radius per sector
 */
const sectorTrace = (radii: number[]) =>
  radii.map((radius, index) => {
    const angle = ((index + 0.5) / SECTORS) * Math.PI * 2
    return { x: Math.cos(angle) * radius, y: Math.sin(angle) * radius }
  })

/**
 * share of sectors covered by the range step
 *
 * @param radii radius per sector
 */
const coverageOf = (radii: number[]) => radii.filter((radius) => radius >= COVERAGE_RADIUS).length / SECTORS

/**
 * formats a signed reading
 *
 * @param value reading
 */
const signed = (value: number) => `${value >= 0 ? "+" : "-"}${Math.abs(value).toFixed(3)}`

/**
 * placeholder for values that are not known yet
 */
const EMPTY = "—"

/**
 * calibration values for one stick, rows always render so the card keeps its size
 *
 * @param stick stick calibration, null when not calibrated
 * @param circularity circularity error, when measured
 */
function StickStats({ stick, circularity }: { stick: StickCalibration | null; circularity?: number | null }) {
  return (
    <div className="flex flex-col divide-y">
      <StatRow label="Center" value={<span className="font-mono">{stick ? `${signed(stick.center.x)} ${signed(stick.center.y)}` : EMPTY}</span>} />
      <StatRow label="Range X" value={<span className="font-mono">{stick ? `${signed(stick.range.minX)} to ${signed(stick.range.maxX)}` : EMPTY}</span>} />
      <StatRow label="Range Y" value={<span className="font-mono">{stick ? `${signed(stick.range.minY)} to ${signed(stick.range.maxY)}` : EMPTY}</span>} />
      <StatRow label="Deadzone" value={stick ? `${Math.round(stick.deadzone * 100)}%` : EMPTY} />
      {circularity !== undefined ? (
        <StatRow label="Circularity error" value={circularity === null ? "Not measured" : `${(circularity * 100).toFixed(1)}%`} />
      ) : null}
    </div>
  )
}

/**
 * guided stick calibration
 */
function CalibrationWizard() {
  const { status, raw, input, calibration } = useDualSense()
  const [step, setStep] = useState<Step>("idle")
  const [progress, setProgress] = useState(0)
  const [error, setError] = useState<string | null>(null)
  const [sectors, setSectors] = useState(emptySectors)
  const [draft, setDraft] = useState<Draft | null>(null)

  // sampling state, kept out of react to avoid a render per sample
  const startedAt = useRef(0)
  const centerSamples = useRef<Record<StickKey, Point[]>>({ left: [], right: [] })
  const rangeSamples = useRef<Record<StickKey, Point[]>>({ left: [], right: [] })
  const sectorRadii = useRef(emptySectors())
  const resting = useRef<Record<StickKey, { center: Point; noise: number }> | null>(null)

  /**
   * stops the wizard with an error
   *
   * @param message error message
   */
  function abort(message: string) {
    setError(message)
    setStep("idle")
  }

  // step 1, resting center
  useFrameLoop((now) => {
    const { status, raw } = getDualSenseSnapshot()

    if (!status.connected) {
      abort("The controller disconnected. Reconnect it and start again.")
      return false
    }

    for (const { key } of STICKS) centerSamples.current[key].push(readStick(raw, key))

    const elapsed = now - startedAt.current
    setProgress(Math.min(elapsed / CENTER_DURATION_MS, 1))

    if (elapsed < CENTER_DURATION_MS) return

    const left = resolveCenter(centerSamples.current.left)
    const right = resolveCenter(centerSamples.current.right)

    if (left.noise > MAX_CENTER_NOISE || right.noise > MAX_CENTER_NOISE) {
      abort("The sticks moved while measuring the center. Let go of both sticks and try again.")
      return false
    }

    resting.current = { left, right }
    rangeSamples.current = { left: [], right: [] }
    sectorRadii.current = emptySectors()
    setSectors(emptySectors())
    setStep("range")

    return false
  }, step === "center")

  // step 2, outer range
  useFrameLoop(() => {
    const { status, raw } = getDualSenseSnapshot()

    if (!status.connected || !resting.current) {
      abort("The controller disconnected. Reconnect it and start again.")
      return false
    }

    let changed = false

    for (const { key } of STICKS) {
      const point = readStick(raw, key)
      const center = resting.current[key].center
      const relative = { x: point.x - center.x, y: point.y - center.y }
      const radius = Math.hypot(relative.x, relative.y)

      if (rangeSamples.current[key].length < MAX_RANGE_SAMPLES) rangeSamples.current[key].push(point)

      // ignore resting jitter, it has no meaningful angle
      if (radius < 0.2) continue

      const index = sectorOf(relative, SECTORS)

      if (radius > sectorRadii.current[key][index]) {
        sectorRadii.current[key][index] = radius
        changed = true
      }
    }

    if (changed) setSectors({ left: [...sectorRadii.current.left], right: [...sectorRadii.current.right] })
  }, step === "range")

  /**
   * starts the wizard from the center step
   */
  function start() {
    centerSamples.current = { left: [], right: [] }
    resting.current = null
    startedAt.current = performance.now()
    setProgress(0)
    setError(null)
    setDraft(null)
    setStep("center")
  }

  /**
   * builds the calibration from the collected samples
   */
  function finish() {
    if (!resting.current) return

    const build = (key: StickKey) => buildStickCalibration(resting.current![key].center, resting.current![key].noise, rangeSamples.current[key])
    const left = build("left")
    const right = build("right")

    setDraft({
      calibration: { left, right, createdAt: Date.now() },
      circularity: {
        left: circularityError(rangeSamples.current.left, left, SECTORS),
        right: circularityError(rangeSamples.current.right, right, SECTORS),
      },
    })
    setStep("review")
  }

  /**
   * saves the reviewed calibration
   */
  function save() {
    if (!draft) return

    setDualSenseCalibration(draft.calibration)
    setDraft(null)
    setStep("idle")
  }

  /**
   * leaves the wizard without saving
   */
  function cancel() {
    setDraft(null)
    setError(null)
    setStep("idle")
  }

  const covered = Math.min(coverageOf(sectors.left), coverageOf(sectors.right))

  // review
  if (step === "review" && draft) {
    return (
      <ToolCard
        title="Review"
        icon={SlidersVertical}
        description="Move the sticks to try the new calibration before saving it. The shaded ring is the deadzone.">
        <div className="grid gap-6 sm:grid-cols-2">
          {STICKS.map(({ key, label }) => (
            <div key={key} className="flex flex-col gap-4">
              <StickPlot
                label={label}
                point={applyStickCalibration(readStick(raw, key), draft.calibration[key])}
                ghost={readStick(raw, key)}
                deadzone={draft.calibration[key].deadzone}
              />
              <StickStats stick={draft.calibration[key]} circularity={draft.circularity[key]} />
            </div>
          ))}
        </div>
        <p className="text-xs text-muted-foreground">Circularity error is how far the outer edge strays from a perfect circle. Lower is rounder.</p>
        <div className="flex flex-wrap justify-end gap-2">
          <Button variant="ghost" leadingIcon={X} onClick={cancel}>
            Discard
          </Button>
          <Button variant="secondary" leadingIcon={RotateCcw} onClick={start}>
            Start over
          </Button>
          <Button leadingIcon={Check} onClick={save}>
            Save calibration
          </Button>
        </div>
      </ToolCard>
    )
  }

  // center
  if (step === "center") {
    return (
      <ToolCard title="Step 1 of 2: Center" icon={SlidersVertical} description="Let go of both sticks and keep the controller still.">
        <div className="grid gap-6 sm:grid-cols-2">
          {STICKS.map(({ key, label }) => (
            <StickPlot key={key} label={label} point={readStick(raw, key)} />
          ))}
        </div>
        <div className="h-1.5 overflow-hidden rounded-full bg-muted">
          <div className="h-full rounded-full bg-accent" style={{ width: `${progress * 100}%` }} />
        </div>
        <div className="flex justify-end">
          <Button variant="ghost" leadingIcon={X} onClick={cancel}>
            Cancel
          </Button>
        </div>
      </ToolCard>
    )
  }

  // range
  if (step === "range" && resting.current) {
    const center = resting.current

    return (
      <ToolCard
        title="Step 2 of 2: Range"
        icon={SlidersVertical}
        description="Rotate both sticks slowly around their outer edge, a few full turns each, until the outlines are complete."
        aside={<span className="font-mono text-xs text-muted-foreground tabular-nums">{Math.round(covered * 100)}%</span>}>
        <div className="grid gap-6 sm:grid-cols-2">
          {STICKS.map(({ key, label }) => {
            const point = readStick(raw, key)

            return (
              <StickPlot
                key={key}
                label={`${label} · ${Math.round(coverageOf(sectors[key]) * 100)}%`}
                point={{ x: point.x - center[key].center.x, y: point.y - center[key].center.y }}
                trace={sectorTrace(sectors[key])}
              />
            )
          })}
        </div>
        <div className="flex flex-wrap justify-end gap-2">
          <Button variant="ghost" leadingIcon={X} onClick={cancel}>
            Cancel
          </Button>
          <Button leadingIcon={Check} disabled={covered < 1} onClick={finish}>
            Finish
          </Button>
        </div>
      </ToolCard>
    )
  }

  // idle
  return (
    <ToolCard
      title="Stick calibration"
      icon={SlidersVertical}
      description="Measures the resting center and outer range of both sticks, then picks a deadzone that hides drift. The grey dot is the raw stick, the colored dot is the calibrated one."
      aside={
        <Badge
          variant={calibration ? "default" : "secondary"}
          className={cn("transition-opacity duration-300", status.phase === "detecting" ? "opacity-0" : "opacity-100")}
          title={calibration ? `Saved ${new Date(calibration.createdAt).toLocaleString()}` : undefined}>
          {calibration ? "Calibrated" : "Not calibrated"}
        </Badge>
      }>
      <div className="grid gap-6 sm:grid-cols-2">
        {STICKS.map(({ key, label }) => (
          <div key={key} className="flex flex-col gap-4">
            <StickPlot
              label={label}
              point={readStick(calibration ? input : raw, key)}
              ghost={calibration ? readStick(raw, key) : undefined}
              deadzone={calibration?.[key].deadzone}
            />
            <StickStats stick={calibration?.[key] ?? null} />
          </div>
        ))}
      </div>

      {error ? <p className="text-xs text-destructive">{error}</p> : null}

      <p className="text-xs text-muted-foreground">
        Calibration is saved in this browser and applied to every reading on DSZCloud. It doesn't change anything on the controller itself.
      </p>

      <div className="flex flex-wrap justify-end gap-2">
        <Button variant="destructive" leadingIcon={Trash2} disabled={!calibration} onClick={() => setDualSenseCalibration(null)}>
          Remove calibration
        </Button>
        <Button leadingIcon={calibration ? RotateCcw : Play} disabled={!status.connected} onClick={start}>
          {calibration ? "Recalibrate" : "Start calibration"}
        </Button>
      </div>
    </ToolCard>
  )
}

/**
 * stick calibration tool
 */
export function Calibration() {
  return (
    <div className="flex flex-col gap-6">
      <ToolStatus />
      <CalibrationWizard />
    </div>
  )
}
