import { BUTTONS, HidGate, HidNotice, ToolCard, ToolStatus, type ButtonKey } from "@/components/tools/shared"
import { Button } from "@/components/ui/button"
import {
  pulseDualSenseRumble,
  resetDualSenseOutputs,
  setDualSenseTestTone,
  setDualSenseTriggerEffect,
  useDualSense,
  type DualSenseSide,
} from "@/lib/store/dualsense"
import { cn } from "@/lib/utils"
import { TriggerEffect, type TriggerFeedbackConfig } from "dualsense-ts"
import { Gamepad2, Hand, RotateCcw, Square, Volume2, Vibrate, Zap } from "lucide-react"
import { useEffect, useState } from "react"

/**
 * trigger pressure that counts as a full pull
 */
const FULL_PULL = 0.98

/**
 * rumble strengths
 */
const RUMBLE_LEVELS = [
  { label: "Low", value: 0.3 },
  { label: "Medium", value: 0.6 },
  { label: "High", value: 1 },
]

/**
 * adaptive trigger presets
 */
const TRIGGER_PRESETS: { label: string; description: string; config: TriggerFeedbackConfig }[] = [
  { label: "Off", description: "Default linear feel", config: { effect: TriggerEffect.Off } },
  { label: "Resistance", description: "Constant resistance from early in the pull", config: { effect: TriggerEffect.Feedback, position: 0.2, strength: 0.8 } },
  { label: "Weapon", description: "Builds up, then snaps like a trigger", config: { effect: TriggerEffect.Weapon, start: 0.3, end: 0.6, strength: 1 } },
  { label: "Vibration", description: "Buzzes while pulled", config: { effect: TriggerEffect.Vibration, position: 0.1, amplitude: 0.8, frequency: 30 } },
]

/**
 * segmented picker, used for small option sets
 *
 * @param options options to show
 * @param value selected label
 * @param disabled whether the picker is disabled
 * @param onChange selection callback
 */
function Segmented({
  options,
  value,
  disabled = false,
  onChange,
}: {
  options: string[]
  value: string
  disabled?: boolean
  onChange: (value: string) => void
}) {
  return (
    <div className="inline-flex flex-wrap gap-1 rounded-4xl bg-muted p-1">
      {options.map((option) => (
        <button
          key={option}
          type="button"
          aria-pressed={value === option}
          disabled={disabled}
          onClick={() => onChange(option)}
          className={cn(
            "h-7 rounded-4xl px-3 text-xs font-medium transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50 disabled:pointer-events-none disabled:opacity-50",
            value === option ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
          )}>
          {option}
        </button>
      ))}
    </div>
  )
}

/**
 * trigger pressure bar with the highest pull reached
 *
 * @param label trigger name
 * @param value current pressure
 * @param peak highest pressure reached
 */
function TriggerBar({ label, value, peak }: { label: string; value: number; peak?: number }) {
  return (
    <div className="flex items-center gap-3 text-xs">
      <span className="w-6 shrink-0 font-medium text-muted-foreground">{label}</span>
      <div className="relative h-2 flex-1 overflow-hidden rounded-full bg-muted">
        <div className="h-full rounded-full bg-accent" style={{ width: `${Math.min(value, 1) * 100}%` }} />
        {peak !== undefined && peak > 0 ? (
          <div className="absolute inset-y-0 w-0.5 bg-foreground/60" style={{ left: `calc(${Math.min(peak, 1) * 100}% - 2px)` }} />
        ) : null}
      </div>
      <span className="w-10 shrink-0 text-right font-mono tabular-nums">{Math.round((peak ?? value) * 100)}%</span>
    </div>
  )
}

/**
 * button and trigger coverage test
 */
function InputsTest() {
  const { status, input } = useDualSense()
  const [tested, setTested] = useState<Set<ButtonKey>>(() => new Set())
  const [peaks, setPeaks] = useState({ l2: 0, r2: 0 })

  // the gamepad api has no mute button, it stays visible but doesn't count
  const unsupported: ButtonKey[] = status.source === "gamepad" ? ["mute"] : []
  const buttons = BUTTONS.filter((button) => !unsupported.includes(button.key))

  // collect every button pressed and the deepest trigger pulls
  useEffect(() => {
    const pressed = BUTTONS.filter((button) => input.buttons[button.key]).map((button) => button.key)

    if (pressed.some((key) => !tested.has(key))) setTested((current) => new Set([...current, ...pressed]))
    if (input.axes.l2 > peaks.l2 || input.axes.r2 > peaks.r2) {
      setPeaks((current) => ({ l2: Math.max(current.l2, input.axes.l2), r2: Math.max(current.r2, input.axes.r2) }))
    }
  }, [input, tested, peaks])

  /**
   * clears the results
   */
  function reset() {
    setTested(new Set())
    setPeaks({ l2: 0, r2: 0 })
  }

  const done = buttons.filter((button) => tested.has(button.key)).length
  const triggersDone = [peaks.l2, peaks.r2].filter((peak) => peak >= FULL_PULL).length
  const complete = done === buttons.length && triggersDone === 2

  return (
    <ToolCard
      title="Buttons & triggers"
      icon={Gamepad2}
      description="Press every button once and pull both triggers all the way."
      className="lg:col-span-2"
      aside={
        <div className="flex items-center gap-3">
          <span className={cn("font-mono text-xs tabular-nums", complete ? "text-emerald-600 dark:text-emerald-400" : "text-muted-foreground")}>
            {done + triggersDone}/{buttons.length + 2}
          </span>
          <Button size="sm" variant="secondary" leadingIcon={RotateCcw} onClick={reset}>
            Reset
          </Button>
        </div>
      }>
      <div className="flex flex-wrap gap-1.5">
        {BUTTONS.map((button) => (
          <span
            key={button.key}
            title={unsupported.includes(button.key) ? "Needs full access" : undefined}
            className={cn(
              "inline-flex h-7 items-center justify-center rounded-full px-3 text-xs font-medium transition-colors duration-75",
              unsupported.includes(button.key) && "opacity-40",
              input.buttons[button.key]
                ? "bg-accent text-accent-foreground"
                : tested.has(button.key)
                  ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400"
                  : "bg-muted text-muted-foreground"
            )}>
            {button.label}
          </span>
        ))}
      </div>

      <div className="flex flex-col gap-2">
        <TriggerBar label="L2" value={input.axes.l2} peak={peaks.l2} />
        <TriggerBar label="R2" value={input.axes.r2} peak={peaks.r2} />
      </div>

      {complete ? <p className="text-xs text-emerald-700 dark:text-emerald-400">Every button and trigger works.</p> : null}
    </ToolCard>
  )
}

/**
 * rumble motor test
 */
function RumbleTest() {
  const { status } = useDualSense()
  const [level, setLevel] = useState(RUMBLE_LEVELS[1])
  const [unsupported, setUnsupported] = useState(false)

  /**
   * plays a rumble pulse
   *
   * @param left left motor on
   * @param right right motor on
   */
  function pulse(left: boolean, right: boolean) {
    setUnsupported(!pulseDualSenseRumble(left ? level.value : 0, right ? level.value : 0))
  }

  return (
    <ToolCard title="Rumble" icon={Vibrate} description="The left motor is strong and deep, the right one is lighter and sharper.">
      <Segmented
        options={RUMBLE_LEVELS.map((option) => option.label)}
        value={level.label}
        onChange={(label) => setLevel(RUMBLE_LEVELS.find((option) => option.label === label) ?? RUMBLE_LEVELS[1])}
      />
      <div className="flex flex-wrap gap-2">
        <Button variant="secondary" disabled={!status.connected} onClick={() => pulse(true, false)}>
          Left motor
        </Button>
        <Button variant="secondary" disabled={!status.connected} onClick={() => pulse(false, true)}>
          Right motor
        </Button>
        <Button variant="secondary" disabled={!status.connected} onClick={() => pulse(true, true)}>
          Both
        </Button>
      </div>
      {unsupported ? <HidNotice feature="Rumble" /> : null}
    </ToolCard>
  )
}

/**
 * adaptive trigger test, needs hid
 */
function TriggerEffectTest() {
  const { status, input } = useDualSense()
  const [preset, setPreset] = useState(TRIGGER_PRESETS[0])
  const hid = status.source === "hid"

  /**
   * applies a preset to both triggers
   *
   * @param label preset label
   */
  function apply(label: string) {
    const next = TRIGGER_PRESETS.find((option) => option.label === label) ?? TRIGGER_PRESETS[0]
    const sides: DualSenseSide[] = ["left", "right"]

    if (sides.every((side) => setDualSenseTriggerEffect(side, next.config))) setPreset(next)
  }

  // dualsense-ts restores effects on reconnect, so clear them when access drops to match the picker
  useEffect(() => {
    if (hid) return

    resetDualSenseOutputs()
    setPreset(TRIGGER_PRESETS[0])
  }, [hid])

  return (
    <ToolCard title="Adaptive triggers" icon={Zap} description="Pick an effect, then pull L2 and R2 to feel it.">
      <HidGate feature="Adaptive triggers">
        <div className="flex flex-col gap-5">
          <div className="flex flex-col gap-2">
            <Segmented options={TRIGGER_PRESETS.map((option) => option.label)} value={preset.label} disabled={!hid} onChange={apply} />
            <p className="text-xs text-muted-foreground">{preset.description}</p>
          </div>
          <div className="flex flex-col gap-2">
            <TriggerBar label="L2" value={input.axes.l2} />
            <TriggerBar label="R2" value={input.axes.r2} />
          </div>
        </div>
      </HidGate>
    </ToolCard>
  )
}

/**
 * formats a touch axis with a fixed width
 *
 * @param value touch axis, -1 to 1
 */
const formatTouch = (value: number) => `${value >= 0 ? "+" : "-"}${Math.abs(value).toFixed(2)}`

/**
 * touchpad test, needs hid
 */
function TouchpadTest() {
  const { input } = useDualSense()
  const touches = [input.touchpad.left, input.touchpad.right]
  const clicked = input.buttons.touchpad

  return (
    <ToolCard title="Touchpad" icon={Hand} description="Slide one or two fingers across the touchpad, and press it to click.">
      <HidGate feature="Touch positions">
        <div className="flex flex-col gap-3">
          {/* the real touchpad is 1920 by 1080 */}
          <div
            className={cn("relative w-full overflow-hidden rounded-2xl border bg-muted transition-colors", clicked && "border-accent bg-accent/15")}
            style={{ aspectRatio: "1920 / 1080" }}>
            {touches.map((touch, index) =>
              touch.active ? (
                <span
                  key={index}
                  className="absolute flex size-7 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-accent text-[10px] font-semibold text-accent-foreground"
                  style={{ left: `${((touch.x + 1) / 2) * 100}%`, top: `${((touch.y + 1) / 2) * 100}%` }}>
                  {index + 1}
                </span>
              ) : null
            )}
            {!touches.some((touch) => touch.active) ? (
              <span className="absolute inset-0 flex items-center justify-center text-xs text-muted-foreground">{clicked ? "Click" : "Touch here"}</span>
            ) : null}
          </div>

          {/* live readout */}
          <div className="grid grid-cols-2 gap-3 font-mono text-xs tabular-nums">
            {touches.map((touch, index) => (
              <div key={index} className={cn("rounded-2xl bg-muted px-3 py-2", touch.active ? "text-foreground" : "text-muted-foreground")}>
                <span className="font-sans font-medium">T{index + 1}</span> {touch.active ? `${formatTouch(touch.x)} ${formatTouch(touch.y)}` : "idle"}
              </div>
            ))}
          </div>
        </div>
      </HidGate>
    </ToolCard>
  )
}

/**
 * speaker test tone, needs hid
 */
function SpeakerTest() {
  const { status } = useDualSense()
  const [playing, setPlaying] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const hid = status.source === "hid"

  /**
   * starts or stops the tone
   */
  async function toggle() {
    setError(null)

    try {
      if (await setDualSenseTestTone(!playing)) setPlaying(!playing)
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    }
  }

  // the tone stops with the connection
  useEffect(() => {
    if (!hid) setPlaying(false)
  }, [hid])

  return (
    <ToolCard title="Speaker" icon={Volume2} description="Plays a 1 kHz tone through the built-in speaker.">
      <HidGate feature="The speaker test" className="min-h-20">
        <div className="flex flex-col items-start gap-2">
          <Button variant={playing ? "default" : "secondary"} leadingIcon={playing ? Square : Volume2} disabled={!hid} onClick={() => void toggle()}>
            {playing ? "Stop tone" : "Play tone"}
          </Button>
          {error ? <p className="text-xs text-destructive">{error}</p> : null}
        </div>
      </HidGate>
    </ToolCard>
  )
}

/**
 * interactive controller tests
 */
export function Tests() {
  // leave the controller as we found it
  useEffect(() => () => resetDualSenseOutputs(), [])

  return (
    <div className="flex flex-col gap-6">
      <ToolStatus />
      <div className="grid gap-6 lg:grid-cols-2 lg:items-start">
        <InputsTest />
        <RumbleTest />
        <TriggerEffectTest />
        <TouchpadTest />
        <SpeakerTest />
      </div>
    </div>
  )
}
