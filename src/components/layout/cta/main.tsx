import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogFooter, DialogTitle, DialogTrigger, DialogClose } from "@/components/ui/dialog"
import { NavigationButton } from "@/components/ui/navigation-button"
import { useGamepads } from "@/lib/hooks/controller/gamepad"
import { ExternalLink, Gamepad2, Hourglass } from "lucide-react"

export const MainCta = () => {
  // gamepads
  const { gamepads } = useGamepads()

  // cta
  return (
    <>
      <div className="flex flex-col items-center gap-6">
        <NavigationButton leadingIcon={!gamepads.length ? Hourglass : Gamepad2} disabled={!gamepads.length}>
          {!gamepads.length && "Connect your controller..."}
          {gamepads.length > 0 && `${gamepads.length} connected`}
        </NavigationButton>

        <div className={gamepads.length ? "invisible" : ""}>
          <p className="text-xs text-muted-foreground">
            Your controller will only be detected <span className="font-semibold">after</span> an initial interaction
          </p>

          {/* interaction info */}
          <Dialog>
            <DialogTrigger>
              <Button variant="link" className="text-xs">
                Why?
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogTitle className="flex flex-row items-center gap-1">
                <Gamepad2 size={20} />
                Controller Detection
              </DialogTitle>
              <p>
                For your controller to be detected, you need to interact with it at least once. Tap a button, flick a thumbstick, anything
                at all.
              </p>
              <p>
                Browsers <span className="font-semibold">intentionally</span> hide game controllers from websites until you interact with
                them. This prevents sites from silently detecting connected controllers in the background and fingerprinting users based on
                that information.
              </p>
              <p>If you have multiple controllers connected, interact with each one you want DSZCloud to detect.</p>

              <DialogFooter>
                <Button
                  variant="secondary"
                  trailingIcon={ExternalLink}
                  href="https://developer.mozilla.org/en-US/docs/Web/API/Gamepad_API"
                  hrefTarget="_blank">
                  Learn more about Controller detection
                </Button>
                <DialogClose>
                  <Button>Understood</Button>
                </DialogClose>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </div>
      </div>
    </>
  )
}
