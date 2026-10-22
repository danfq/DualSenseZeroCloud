import { NavigationMenuLink } from "@/components/ui/navigation-menu"
import { Switch } from "@/components/ui/switch"
import styles from "./nerd.module.css"
import { cn } from "@/lib/utils"
import { Glasses } from "lucide-react"
import { useEffect, useState } from "react"

export const NerdModeToggle = () => {
  // switch state
  const [enabled, setEnabled] = useState(false)

  useEffect(() => {
    setEnabled(localStorage.getItem("nerd-mode") === "true")
  }, [])

  // handle state change
  const handleSwitch = async (state: boolean) => {
    localStorage.setItem("nerd-mode", state.toString())
    setEnabled(state)
  }

  // switch
  return (
    <NavigationMenuLink className={cn(enabled ? styles.animatedRing : "", "gap-3")} onClick={() => handleSwitch(!enabled)}>
      <Glasses />
      Nerd Mode
      <Switch checked={enabled} onCheckedChange={(state) => handleSwitch(state)} />
    </NavigationMenuLink>
  )
}
