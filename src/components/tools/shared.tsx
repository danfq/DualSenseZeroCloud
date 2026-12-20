import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { requestDualSenseConnection, useDualSense, type ControllerState } from "@/lib/store/dualsense"
import { cn } from "@/lib/utils"
import { Cable, CircleCheck, CircleX, Gamepad2, Hourglass, TriangleAlert, type LucideIcon } from "lucide-react"
import { useEffect, useRef, useState, type ReactNode } from "react"

export type ButtonKey = keyof ControllerState["buttons"]

/**
 * every controller button with a readable label
 */
export const BUTTONS: { key: ButtonKey; label: string }[] = [
  { key: "cross", label: "Cross" },
  { key: "circle", label: "Circle" },
  { key: "square", label: "Square" },
  { key: "triangle", label: "Triangle" },
  { key: "dpadUp", label: "D-pad Up" },
  { key: "dpadDown", label: "D-pad Down" },
  { key: "dpadLeft", label: "D-pad Left" },
  { key: "dpadRight", label: "D-pad Right" },
  { key: "l1", label: "L1" },
  { key: "r1", label: "R1" },
  { key: "l2", label: "L2" },
  { key: "r2", label: "R2" },
  { key: "l3", label: "L3" },
  { key: "r3", label: "R3" },
  { key: "create", label: "Create" },
  { key: "options", label: "Options" },
  { key: "ps", label: "PS" },
  { key: "touchpad", label: "Touchpad" },
  { key: "mute", label: "Mute" },
]

/**
 * outcome of a single check
 */
export type CheckResult = "pass" | "warn" | "fail"

/**
 * runs a callback on every animation frame while active
 *
 * @param callback frame callback, gets the frame timestamp and returns false to stop the loop
 * @param active whether the loop runs
 */
export function useFrameLoop(callback: (now: number) => boolean | void, active: boolean) {
  const callbackRef = useRef(callback)
  callbackRef.current = callback

  useEffect(() => {
    if (!active) return

    let frame = requestAnimationFrame(function tick(now) {
      if (callbackRef.current(now) === false) return
      frame = requestAnimationFrame(tick)
    })

    return () => cancelAnimationFrame(frame)
  }, [active])
}

/**
 * titled card used by every tool
 *
 * @param title card title
 * @param description short explanation
 * @param icon title icon
 * @param aside optional right aligned content
 */
export function ToolCard({
  title,
  description,
  icon: Icon,
  aside,
  className,
  children,
}: {
  title: string
  description?: ReactNode
  icon?: LucideIcon
  aside?: ReactNode
  className?: string
  children: ReactNode
}) {
  return (
    <section className={cn("flex flex-col gap-5 rounded-3xl border bg-card p-6 text-card-foreground shadow-sm", className)}>
      <div className="flex items-start justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h2 className="flex items-center gap-2 text-base font-semibold">
            {Icon ? <Icon className="size-4.5" /> : null}
            {title}
          </h2>
          {description ? <p className="text-xs text-muted-foreground">{description}</p> : null}
        </div>
        {aside}
      </div>
      {children}
    </section>
  )
}

/**
 * colored badge for a check result
 *
 * @param result check result
 */
export function ResultBadge({ result }: { result: CheckResult }) {
  const Icon = result === "pass" ? CircleCheck : result === "warn" ? TriangleAlert : CircleX

  return (
    <Badge
      variant={result === "fail" ? "destructive" : "secondary"}
      className={cn(
        result === "pass" && "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400",
        result === "warn" && "bg-amber-500/15 text-amber-700 dark:text-amber-400"
      )}>
      <Icon data-icon="inline-start" />
      {result === "pass" ? "Pass" : result === "warn" ? "Warning" : "Fail"}
    </Badge>
  )
}

/**
 * connection badge shown above every tool
 *
 * ssr renders the `detecting` phase with the badge reserved but hidden, so nothing shifts once the phase settles
 */
export function ToolStatus() {
  const { status } = useDualSense()
  const detecting = status.phase === "detecting"

  return (
    <div
      aria-hidden={detecting}
      className={cn("flex h-5 shrink-0 items-center justify-center transition-opacity duration-300", detecting ? "opacity-0" : "opacity-100")}>
      <Badge variant={status.connected ? "default" : "secondary"}>
        {status.connected ? <Gamepad2 data-icon="inline-start" /> : <Hourglass data-icon="inline-start" />}
        {status.connected ? "Controller connected" : "Waiting for controller, press any button"}
      </Badge>
    </div>
  )
}

/**
 * covers content that needs webhid with a notice while only the gamepad api is available
 *
 * the content always renders underneath, so the card keeps its size in every state
 *
 * @param feature what needs full access
 */
export function HidGate({ feature, className, children }: { feature: string; className?: string; children: ReactNode }) {
  const { status } = useDualSense()
  const locked = status.source === "gamepad"

  return (
    <div className={cn("relative", className)}>
      <div aria-hidden={locked} inert={locked} className={cn("transition-opacity duration-300", locked && "opacity-15")}>
        {children}
      </div>
      {locked ? (
        <div className="absolute inset-0 flex items-center justify-center">
          <HidNotice feature={feature} />
        </div>
      ) : null}
    </div>
  )
}

/**
 * explains that a feature needs webhid, with a button to grant it
 *
 * @param feature what needs full access
 */
export function HidNotice({ feature }: { feature: string }) {
  const { status } = useDualSense()
  const [error, setError] = useState<string | null>(null)

  /**
   * asks the browser for full access
   */
  async function grant() {
    setError(null)

    try {
      await requestDualSenseConnection()
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    }
  }

  return (
    <div className="flex flex-col items-center gap-2 text-center text-xs text-muted-foreground">
      <p className="flex items-center gap-1.5">
        <Cable className="size-3.5 shrink-0" />
        {status.hidSupported ? `${feature} needs full access to your controller.` : `${feature} needs WebHID, available in Chromium-based browsers.`}
      </p>
      {status.hidSupported ? (
        <Button size="sm" variant="secondary" leadingIcon={Gamepad2} onClick={() => void grant()}>
          Grant full access
        </Button>
      ) : null}
      {error ? <p className="text-destructive">{error}</p> : null}
    </div>
  )
}

/**
 * square stick plot with a unit circle guide
 *
 * @param label stick name
 * @param point main dot, -1 to 1 and up-positive
 * @param ghost secondary dot, for comparing raw and calibrated values
 * @param trace outline points, drawn as a closed shape
 * @param deadzone deadzone ring radius, 0 to 1
 */
export function StickPlot({
  label,
  point,
  ghost,
  trace,
  deadzone,
  className,
}: {
  label: string
  point: { x: number; y: number }
  ghost?: { x: number; y: number }
  trace?: { x: number; y: number }[]
  deadzone?: number
  className?: string
}) {
  // svg y grows downwards, sticks are up-positive
  const toSvg = (value: { x: number; y: number }) => ({ cx: value.x * 45, cy: -value.y * 45 })

  return (
    <div className={cn("flex flex-col items-center gap-2", className)}>
      <svg viewBox="-50 -50 100 100" className="aspect-square w-full max-w-48" aria-hidden>
        <circle r="45" className="fill-muted stroke-border" strokeWidth="0.75" />
        <line x1="-45" x2="45" className="stroke-border" strokeWidth="0.5" />
        <line y1="-45" y2="45" className="stroke-border" strokeWidth="0.5" />
        {deadzone ? <circle r={deadzone * 45} className="fill-accent/15 stroke-accent/50" strokeWidth="0.5" strokeDasharray="1.5 1.5" /> : null}
        {trace && trace.length > 2 ? (
          <polygon
            points={trace.map((value) => `${value.x * 45},${-value.y * 45}`).join(" ")}
            className="fill-accent/10 stroke-accent"
            strokeWidth="0.75"
            strokeLinejoin="round"
          />
        ) : null}
        {ghost ? <circle {...toSvg(ghost)} r="2.5" className="fill-muted-foreground/40" /> : null}
        <circle {...toSvg(point)} r="3.5" className="fill-accent" />
      </svg>
      <span className="text-[11px] font-medium tracking-[0.14em] text-muted-foreground uppercase">{label}</span>
    </div>
  )
}

/**
 * label and value row, used for stats
 *
 * @param label row label
 * @param value row value
 */
export function StatRow({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4 py-2 text-sm">
      <span className="text-muted-foreground">{label}</span>
      <span className="text-right font-medium">{value}</span>
    </div>
  )
}
