import { BUTTONS, HidGate, ResultBadge, StatRow, ToolCard, ToolStatus, useFrameLoop, type CheckResult } from "@/components/tools/shared"
import { Button } from "@/components/ui/button"
import { getDualSenseSnapshot, useDualSense, type ControllerState } from "@/lib/store/dualsense"
import { Activity, Cpu, Play, RotateCcw } from "lucide-react"
import { useRef, useState } from "react"

/**
 * how long the resting check samples for
 */
const CHECK_DURATION_MS = 3000

/**
 * stick drift limits, peak distance from the center while resting
 */
const STICK_LIMITS = { pass: 0.06, warn: 0.12 }

/**
 * trigger limits, peak pressure while resting
 */
const TRIGGER_LIMITS = { pass: 0.02, warn: 0.08 }

type Check = {
  label: string
  detail: string
  result: CheckResult
}

/**
 * grades a value against pass and warn limits
 *
 * @param value measured value
 * @param limits upper limits
 */
const grade = (value: number, limits: { pass: number; warn: number }): CheckResult => (value <= limits.pass ? "pass" : value <= limits.warn ? "warn" : "fail")

/**
 * formats a reading with 3 decimals
 *
 * @param value reading
 */
const fixed = (value: number) => value.toFixed(3)

/**
 * checks a resting stick for drift
 *
 * @param label stick name
 * @param points samples
 */
function stickCheck(label: string, points: { x: number; y: number }[]): Check {
  const mean = points.reduce((total, point) => ({ x: total.x + point.x / points.length, y: total.y + point.y / points.length }), { x: 0, y: 0 })
  const peak = Math.max(...points.map((point) => Math.hypot(point.x, point.y)))

  return {
    label,
    detail: `Resting offset ${fixed(Math.hypot(mean.x, mean.y))}, peak ${fixed(peak)}`,
    result: grade(peak, STICK_LIMITS),
  }
}

/**
 * checks a resting trigger
 *
 * @param label trigger name
 * @param values samples
 */
function triggerCheck(label: string, values: number[]): Check {
  const peak = Math.max(...values)

  return {
    label,
    detail: `Resting pressure ${Math.round(peak * 100)}%`,
    result: grade(peak, TRIGGER_LIMITS),
  }
}

/**
 * turns resting samples into checks
 *
 * @param samples raw input samples
 * @param hid whether the source reports mute and battery
 */
function analyze(samples: ControllerState[], hid: boolean): Check[] {
  const checks = [
    stickCheck(
      "Left stick drift",
      samples.map((sample) => ({ x: sample.axes.leftX, y: sample.axes.leftY }))
    ),
    stickCheck(
      "Right stick drift",
      samples.map((sample) => ({ x: sample.axes.rightX, y: sample.axes.rightY }))
    ),
    triggerCheck(
      "L2 at rest",
      samples.map((sample) => sample.axes.l2)
    ),
    triggerCheck(
      "R2 at rest",
      samples.map((sample) => sample.axes.r2)
    ),
  ]

  // a button held for the whole check is most likely stuck
  const held = BUTTONS.filter((button) => (hid || button.key !== "mute") && samples.every((sample) => sample.buttons[button.key]))

  checks.push({
    label: "Stuck buttons",
    detail: held.length ? `Held the whole time: ${held.map((button) => button.label).join(", ")}` : "No buttons held",
    result: held.length ? "fail" : "pass",
  })

  // the level reads 0 until the controller reports it
  const battery = samples[samples.length - 1].battery

  if (hid && battery.level > 0) {
    checks.push({
      label: "Battery",
      detail: `${Math.round(battery.level * 100)}%${battery.charging ? ", charging" : ""}`,
      result: battery.level < 0.2 && !battery.charging ? "warn" : "pass",
    })
  }

  return checks
}

/**
 * placeholder for values that are not known yet
 */
const EMPTY = "—"

/**
 * device details card
 *
 * every row always renders, so the card keeps its size while the controller connects
 */
function DeviceCard() {
  const { status, input, device } = useDualSense()
  const hid = status.source === "hid"

  /**
   * shows a device value, or its loading state
   *
   * @param value device value
   */
  const show = (value: string | null | undefined) => (!hid ? EMPTY : (value ?? (device?.ready ? "Unavailable" : "Reading…")))

  const connection = !status.connected ? EMPTY : hid ? (status.wireless ? "Bluetooth" : "USB") : "Gamepad API (limited)"
  const battery = !hid ? EMPTY : input.battery.level > 0 ? `${Math.round(input.battery.level * 100)}%${input.battery.charging ? ", charging" : ""}` : "Reading…"

  return (
    <ToolCard title="Device" icon={Cpu} description="What your controller reports about itself.">
      <div className="flex flex-col divide-y">
        <StatRow label="Connection" value={connection} />
        <HidGate feature="Battery and device details">
          <div className="flex flex-col divide-y">
            <StatRow label="Battery" value={battery} />
            <StatRow label="Firmware" value={show(device?.firmware)} />
            <StatRow label="Firmware build" value={show(device?.buildDate)} />
            <StatRow label="Hardware" value={<span className="font-mono">{show(device?.hardware)}</span>} />
            <StatRow label="Board revision" value={show(device?.board)} />
            <StatRow label="Body color" value={show(device?.color)} />
            <StatRow label="Serial number" value={<span className="font-mono">{show(device?.serial)}</span>} />
            <StatRow label="Headphones" value={!hid ? EMPTY : device?.headphone ? "Connected" : "Not connected"} />
          </div>
        </HidGate>
      </div>
    </ToolCard>
  )
}

/**
 * resting health check card
 */
function HealthCard() {
  const { status } = useDualSense()
  const [running, setRunning] = useState(false)
  const [progress, setProgress] = useState(0)
  const [checks, setChecks] = useState<Check[] | null>(null)
  const [error, setError] = useState<string | null>(null)

  // sampling state, kept out of react to avoid a render per sample
  const samples = useRef<ControllerState[]>([])
  const startedAt = useRef(0)

  useFrameLoop((now) => {
    const { status, raw } = getDualSenseSnapshot()

    if (!status.connected) {
      setRunning(false)
      setError("The controller disconnected during the check.")
      return false
    }

    // raw input, a saved calibration would hide the drift we are looking for
    samples.current.push(raw)

    const elapsed = now - startedAt.current
    setProgress(Math.min(elapsed / CHECK_DURATION_MS, 1))

    if (elapsed < CHECK_DURATION_MS) return

    setRunning(false)
    setChecks(analyze(samples.current, status.source === "hid"))
    return false
  }, running)

  /**
   * starts a new check
   */
  function start() {
    samples.current = []
    startedAt.current = performance.now()
    setProgress(0)
    setChecks(null)
    setError(null)
    setRunning(true)
  }

  const failed = checks?.filter((check) => check.result !== "pass").length ?? 0

  return (
    <ToolCard
      title="Health check"
      icon={Activity}
      description="Put the controller down and don't touch it. The check reads the sticks, triggers and buttons at rest for a few seconds."
      aside={
        <Button size="sm" leadingIcon={checks ? RotateCcw : Play} disabled={running || !status.connected} onClick={start}>
          {checks ? "Run again" : "Run check"}
        </Button>
      }>
      {running ? (
        <div className="flex flex-col gap-2">
          <div className="h-1.5 overflow-hidden rounded-full bg-muted">
            <div className="h-full rounded-full bg-accent" style={{ width: `${progress * 100}%` }} />
          </div>
          <p className="text-xs text-muted-foreground">Checking, keep your hands off the controller…</p>
        </div>
      ) : null}

      {error ? <p className="text-xs text-destructive">{error}</p> : null}

      {checks ? (
        <div className="flex flex-col gap-3">
          <p className="text-sm">{failed ? `${failed} ${failed === 1 ? "check needs" : "checks need"} attention.` : "Everything looks healthy."}</p>
          <div className="flex flex-col divide-y">
            {checks.map((check) => (
              <div key={check.label} className="flex items-center justify-between gap-4 py-2.5">
                <div className="flex flex-col gap-0.5">
                  <span className="text-sm font-medium">{check.label}</span>
                  <span className="text-xs text-muted-foreground">{check.detail}</span>
                </div>
                <ResultBadge result={check.result} />
              </div>
            ))}
          </div>
          <p className="text-xs text-muted-foreground">
            A stick warning usually means light drift that most games hide with their own deadzone. Try the calibration tool before replacing anything.
          </p>
        </div>
      ) : null}
    </ToolCard>
  )
}

/**
 * diagnostics tool, device details and a resting health check
 */
export function Diagnostics() {
  return (
    <div className="flex flex-col gap-6">
      <ToolStatus />
      <div className="grid gap-6 lg:grid-cols-2 lg:items-start">
        <DeviceCard />
        <HealthCard />
      </div>
    </div>
  )
}
