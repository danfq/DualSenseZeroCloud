import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Ds5LiveView } from "@/components/lab/ds5"
import { NerdCard } from "@/components/lab/nerd-card"
import { requestDualSenseConnection, useDualSense } from "@/lib/store/dualsense"
import { useNerdMode } from "@/lib/store/nerd-mode"
import { cn } from "@/lib/utils"
import { Gamepad2, Hourglass } from "lucide-react"
import { AnimatePresence, motion } from "motion/react"

/**
 * lab view for testing a dualsense controller
 *
 * ssr renders the `detecting` phase with the status area reserved but hidden,
 * so the first client render matches and only fades in once the phase settles
 */
export function Ds5Lab() {
  const { status } = useDualSense()
  const nerdMode = useNerdMode()

  const detecting = status.phase === "detecting"
  const connected = status.phase === "connected"

  // nerd layout only kicks in once there is live data to show
  const expanded = nerdMode && connected

  return (
    <div
      className={cn(
        "grid min-h-0 w-full flex-1 grid-cols-[minmax(0,1fr)_0rem] grid-rows-[minmax(0,1fr)] gap-x-0 transition-[grid-template-columns,column-gap] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none",
        expanded && "lg:grid-cols-[minmax(0,1fr)_26rem] lg:gap-x-8"
      )}>
      {/* controller column, status and hint travel with it as the nerd column opens */}
      <div className="flex min-h-0 min-w-0 flex-col items-center gap-3">
        {/* status */}
        <div
          aria-hidden={detecting}
          className={cn("flex h-5 shrink-0 items-center justify-center transition-opacity duration-300", detecting ? "opacity-0" : "opacity-100")}>
          <Badge variant={connected ? "default" : "secondary"}>
            {connected ? <Gamepad2 data-icon="inline-start" /> : <Hourglass data-icon="inline-start" />}
            {connected ? "Controller connected" : "Waiting for controller"}
          </Badge>
        </div>

        {/* controller */}
        <Ds5LiveView className="min-h-0 flex-1" />

        {/* hint */}
        <div
          aria-hidden={detecting}
          className={cn(
            "flex h-12 shrink-0 flex-col items-center justify-start gap-1 text-center text-xs text-muted-foreground transition-opacity duration-300",
            detecting ? "opacity-0" : "opacity-100"
          )}>
          {connected ? (
            <>
              <p>Live input is active. Move sticks or press buttons to test.</p>
              {status.source === "gamepad" && status.hidSupported ? (
                <Button variant="link" size="xs" className="text-xs" onClick={() => void requestDualSenseConnection().catch(() => {})}>
                  Enable touchpad, battery, and light bar
                </Button>
              ) : null}
            </>
          ) : (
            <p>
              Press any button on your controller to connect. Your controller is only detected <span className="font-semibold">after</span> an initial
              interaction.
            </p>
          )}
        </div>
      </div>

      {/* nerd card, full height of the lab, fixed width so its content never reflows while the column animates */}
      <div className="hidden min-h-0 min-w-0 justify-end overflow-hidden lg:flex">
        <AnimatePresence>
          {expanded ? (
            <motion.div
              key="nerd-card"
              className="flex h-full w-104 shrink-0 items-center [container-type:size]"
              initial={{ opacity: 0, x: 32 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 32 }}
              transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}>
              <NerdCard />
            </motion.div>
          ) : null}
        </AnimatePresence>
      </div>
    </div>
  )
}
