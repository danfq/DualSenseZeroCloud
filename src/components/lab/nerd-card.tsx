import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { hexToRgb, requestDualSenseConnection, setDualSenseLightbar, useDualSense, type ControllerState } from "@/lib/store/dualsense"
import { cn } from "@/lib/utils"
import { BatteryCharging, BatteryMedium, Bluetooth, Cable, Glasses, Usb } from "lucide-react"
import { useState, type FormEvent, type ReactNode } from "react"

/**
 * light bar presets
 */
const PALETTE = [
  { name: "Sony Blue", hex: "#0000ff" },
  { name: "Cyan", hex: "#00e5ff" },
  { name: "Teal", hex: "#008080" },
  { name: "Green", hex: "#00e676" },
  { name: "Yellow", hex: "#ffd600" },
  { name: "Orange", hex: "#ff6d00" },
  { name: "Red", hex: "#ff1744" },
  { name: "Pink", hex: "#e91e63" },
  { name: "Purple", hex: "#aa00ff" },
  { name: "White", hex: "#ffffff" },
]

type ButtonKey = keyof ControllerState["buttons"]

type ButtonChip = { key: ButtonKey; label: string }

/**
 * button chips, grouped the way they sit on the controller
 */
const BUTTON_GROUPS: Record<"left" | "right" | "shoulderLeft" | "shoulderRight" | "system", ButtonChip[]> = {
  // d-pad and face buttons
  left: [
    { key: "dpadUp", label: "↑" },
    { key: "dpadDown", label: "↓" },
    { key: "dpadLeft", label: "←" },
    { key: "dpadRight", label: "→" },
  ],
  right: [
    { key: "triangle", label: "△" },
    { key: "circle", label: "○" },
    { key: "cross", label: "✕" },
    { key: "square", label: "□" },
  ],

  // bumpers, triggers and stick clicks
  shoulderLeft: [
    { key: "l1", label: "L1" },
    { key: "l2", label: "L2" },
    { key: "l3", label: "L3" },
  ],
  shoulderRight: [
    { key: "r1", label: "R1" },
    { key: "r2", label: "R2" },
    { key: "r3", label: "R3" },
  ],

  // system buttons, left to right as on the controller
  system: [
    { key: "create", label: "Create" },
    { key: "touchpad", label: "Pad" },
    { key: "ps", label: "PS" },
    { key: "mute", label: "Mute" },
    { key: "options", label: "Options" },
  ],
}

/**
 * formats a signed axis value with a fixed width
 *
 * @param value axis value
 */
const formatAxis = (value: number) => `${value >= 0 ? "+" : "-"}${Math.abs(value).toFixed(2)}`

/**
 * titled card section
 *
 * @param title section title
 * @param aside optional right aligned content
 */
function Section({ title, aside, children }: { title: string; aside?: ReactNode; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-(--nerd-inner-gap)">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-[11px] font-medium tracking-[0.14em] text-muted-foreground uppercase">{title}</h3>
        {aside}
      </div>
      {children}
    </section>
  )
}

/**
 * row of button chips that light up while pressed
 *
 * @param buttons chips to render
 * @param pressed current button state
 * @param dimmed buttons the current source cannot report
 */
function ChipRow({
  buttons,
  pressed,
  dimmed = [],
  className,
}: {
  buttons: ButtonChip[]
  pressed: ControllerState["buttons"]
  dimmed?: ButtonKey[]
  className?: string
}) {
  return (
    <div className={cn("flex gap-1.5", className)}>
      {buttons.map((button) => (
        <span
          key={button.key}
          className={cn(
            "inline-flex h-7 min-w-7 items-center justify-center rounded-full px-2.5 text-xs font-medium transition-colors duration-75",
            pressed[button.key] ? "bg-accent text-accent-foreground" : "bg-muted text-muted-foreground",
            dimmed.includes(button.key) && "opacity-40"
          )}>
          {button.label}
        </span>
      ))}
    </div>
  )
}

/**
 * signed axis row, bar grows from the center
 *
 * @param label axis name
 * @param value axis value, -1 to 1
 */
function AxisRow({ label, value }: { label: string; value: number }) {
  const magnitude = Math.min(Math.abs(value), 1) * 50

  return (
    <div className="flex items-center gap-2 text-xs">
      <span className="w-6 shrink-0 font-medium text-muted-foreground">{label}</span>
      <div className="relative h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
        <div className="absolute inset-y-0 left-1/2 w-px bg-border" />
        <div className="absolute inset-y-0 rounded-full bg-accent" style={value >= 0 ? { left: "50%", width: `${magnitude}%` } : { right: "50%", width: `${magnitude}%` }} />
      </div>
      <span className="w-12 shrink-0 text-right font-mono tabular-nums">{formatAxis(value)}</span>
    </div>
  )
}

/**
 * unsigned trigger row, bar grows from the left
 *
 * @param label trigger name
 * @param value trigger pressure, 0 to 1
 */
function TriggerRow({ label, value }: { label: string; value: number }) {
  return (
    <div className="flex items-center gap-2 text-xs">
      <span className="w-6 shrink-0 font-medium text-muted-foreground">{label}</span>
      <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
        <div className="h-full rounded-full bg-accent" style={{ width: `${Math.min(value, 1) * 100}%` }} />
      </div>
      <span className="w-12 shrink-0 text-right font-mono tabular-nums">{Math.round(value * 100)}%</span>
    </div>
  )
}

/**
 * realtime diagnostics shown next to the controller in nerd mode
 */
export function NerdCard({ className }: { className?: string }) {
  const { status, input, lightbar } = useDualSense()
  const [hex, setHex] = useState("")
  const [error, setError] = useState<string | null>(null)

  const hid = status.source === "hid"
  const touches = [input.touchpad.left, input.touchpad.right]

  /**
   * applies a light bar color, asking for full access first if needed
   *
   * @param color hex color
   */
  async function applyColor(color: string) {
    setError(null)

    if (!setDualSenseLightbar(color)) {
      setError("Use a hex color like #e91e63")
      return
    }

    if (hid) return

    try {
      await requestDualSenseConnection()
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    }
  }

  /**
   * submits the custom hex field
   *
   * @param event form event
   */
  function submitHex(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    void applyColor(hex.startsWith("#") ? hex : `#${hex}`)
  }

  const preview = hexToRgb(hex) ? (hex.startsWith("#") ? hex : `#${hex}`) : lightbar

  return (
    <div
      className={cn(
        // spacing scales with the available height (the parent is a size container), so the card breathes on tall screens
        // and only falls back to scrolling once even the minimum spacing no longer fits
        "flex max-h-full w-full flex-col gap-(--nerd-gap) overflow-y-auto overscroll-contain rounded-3xl border bg-card p-(--nerd-pad) text-card-foreground shadow-sm [scrollbar-width:thin]",
        "[--nerd-gap:clamp(1rem,4.5cqh,2rem)] [--nerd-inner-gap:clamp(0.5rem,1.6cqh,0.875rem)] [--nerd-pad:clamp(1.25rem,3.5cqh,1.75rem)]",
        className
      )}>
      {/* header */}
      <div className="flex items-start justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h2 className="flex items-center gap-2 text-base font-semibold">
            <Glasses className="size-4.5" />
            Nerd Mode
          </h2>
          <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
            {hid ? "WebHID" : "Gamepad API"}
            {hid && status.wireless !== null ? (
              <>
                <span aria-hidden>·</span>
                {status.wireless ? <Bluetooth className="size-3" /> : <Usb className="size-3" />}
                {status.wireless ? "Bluetooth" : "USB"}
              </>
            ) : null}
          </p>
        </div>
        {hid ? (
          <Badge variant="outline" className="mt-0.5">
            {input.battery.charging ? <BatteryCharging data-icon="inline-start" /> : <BatteryMedium data-icon="inline-start" />}
            {Math.round(input.battery.level * 100)}%
          </Badge>
        ) : null}
      </div>

      {/* buttons */}
      <Section title="Buttons">
        <div className="flex flex-col gap-2">
          {/* d-pad | face buttons */}
          <div className="grid grid-cols-2 gap-6">
            <ChipRow buttons={BUTTON_GROUPS.left} pressed={input.buttons} />
            <ChipRow buttons={BUTTON_GROUPS.right} pressed={input.buttons} className="justify-end" />
          </div>

          {/* left shoulder | right shoulder */}
          <div className="grid grid-cols-2 gap-6">
            <ChipRow buttons={BUTTON_GROUPS.shoulderLeft} pressed={input.buttons} />
            <ChipRow buttons={BUTTON_GROUPS.shoulderRight} pressed={input.buttons} className="justify-end" />
          </div>

          {/* system */}
          <ChipRow buttons={BUTTON_GROUPS.system} pressed={input.buttons} dimmed={hid ? [] : ["mute"]} className="justify-between" />
        </div>
      </Section>

      {/* axes, sticks and triggers side by side */}
      <Section title="Axes">
        <div className="grid grid-cols-2 gap-x-6 gap-y-(--nerd-inner-gap)">
          <AxisRow label="LX" value={input.axes.leftX} />
          <AxisRow label="RX" value={input.axes.rightX} />
          <AxisRow label="LY" value={input.axes.leftY} />
          <AxisRow label="RY" value={input.axes.rightY} />
          <TriggerRow label="L2" value={input.axes.l2} />
          <TriggerRow label="R2" value={input.axes.r2} />
        </div>
      </Section>

      {/* touchpad */}
      <Section title="Touchpad">
        {hid ? (
          <div className="grid grid-cols-2 gap-3 font-mono text-xs tabular-nums">
            {touches.map((touch, index) => (
              <div key={index} className={cn("rounded-2xl bg-muted px-3 py-2", touch.active ? "text-foreground" : "text-muted-foreground")}>
                <span className="font-sans font-medium">T{index + 1}</span> {touch.active ? `${formatAxis(touch.x)} ${formatAxis(touch.y)}` : "idle"}
              </div>
            ))}
          </div>
        ) : (
          <p className="text-xs text-muted-foreground">Touch positions need full access. Pick a light bar color to grant it.</p>
        )}
      </Section>

      {/* light bar */}
      <Section title="Light Bar" aside={<span className="font-mono text-xs text-muted-foreground uppercase">{lightbar}</span>}>
        <div className="flex flex-wrap justify-between gap-2 no-webhid:pointer-events-none no-webhid:opacity-50">
          {PALETTE.map((color) => (
            <button
              key={color.hex}
              type="button"
              title={color.name}
              aria-label={color.name}
              aria-pressed={lightbar === color.hex}
              onClick={() => void applyColor(color.hex)}
              className={cn(
                "size-7 rounded-full ring-1 ring-border transition-transform outline-none hover:scale-110 focus-visible:ring-3 focus-visible:ring-ring/50",
                lightbar === color.hex && "ring-2 ring-foreground ring-offset-2 ring-offset-card"
              )}
              style={{ backgroundColor: color.hex }}
            />
          ))}
        </div>

        <form onSubmit={submitHex} className="flex items-center gap-2 no-webhid:pointer-events-none no-webhid:opacity-50">
          <div className="flex h-9 flex-1 items-center gap-2 rounded-4xl border bg-background px-3 focus-within:ring-3 focus-within:ring-ring/30">
            <span className="size-3.5 shrink-0 rounded-full ring-1 ring-border" style={{ backgroundColor: preview }} />
            <input
              value={hex}
              onChange={(event) => setHex(event.target.value)}
              placeholder={lightbar}
              maxLength={7}
              spellCheck={false}
              aria-label="Custom hex color"
              className="w-full bg-transparent font-mono text-xs outline-none placeholder:text-muted-foreground"
            />
          </div>
          <Button type="submit" variant="secondary" disabled={!hexToRgb(hex)}>
            Apply
          </Button>
        </form>

        {/* resolved before paint via html[data-webhid] */}
        <p className="hidden text-xs text-muted-foreground no-webhid:block">Light bar control needs WebHID, available in Chromium-based browsers.</p>

        {error ? <p className="text-xs text-destructive">{error}</p> : null}

        {!hid ? (
          <p className="flex items-center gap-1 text-xs text-muted-foreground no-webhid:hidden">
            <Cable className="size-3" />
            Applying a color will ask for access to your controller.
          </p>
        ) : null}
      </Section>
    </div>
  )
}
