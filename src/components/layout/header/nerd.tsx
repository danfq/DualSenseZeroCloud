import { NavigationMenuLink } from "@/components/ui/navigation-menu"
import { Switch } from "@/components/ui/switch"
import styles from "./nerd.module.css"
import { cn } from "@/lib/utils"
import { setNerdMode, useNerdMode } from "@/lib/store/nerd-mode"
import { Glasses } from "lucide-react"

export const NerdModeToggle = () => {
  // switch state, read synchronously so it never mounts in the wrong position
  const enabled = useNerdMode()

  // switch
  return (
    <NavigationMenuLink className={cn(enabled ? styles.animatedRing : "", "gap-3")} onClick={() => setNerdMode(!enabled)}>
      <Glasses />
      Nerd Mode
      <Switch checked={enabled} onCheckedChange={(state) => setNerdMode(state)} />
    </NavigationMenuLink>
  )
}
