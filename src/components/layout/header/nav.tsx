import {
  NavigationMenu,
  NavigationMenuContent,
  NavigationMenuItem,
  NavigationMenuLink,
  NavigationMenuList,
  NavigationMenuTrigger,
} from "@/components/ui/navigation-menu"
import { Gamepad2, Handshake, Scale, SlidersVertical, TestTubeDiagonal, UserShield, Wrench } from "lucide-react"
import { NerdModeToggle } from "@/components/layout/header/nerd"

export const HeaderNav = () => {
  return (
    <NavigationMenu>
      <NavigationMenuList className="gap-1">
        {/* tools */}
        <NavigationMenuItem>
          <NavigationMenuTrigger className="gap-2">
            <Wrench className="size-4" />
            Tools
          </NavigationMenuTrigger>
          <NavigationMenuContent>
            {/* nerd mode */}
            <NerdModeToggle />

            {/* tools */}
            <NavigationMenuLink href="/tools/diagnostics">
              <Gamepad2 />
              Diagnostics
            </NavigationMenuLink>
            <NavigationMenuLink href="/tools/calibration">
              <SlidersVertical />
              Calibration
            </NavigationMenuLink>
            <NavigationMenuLink href="/tools/tests">
              <TestTubeDiagonal />
              Tests
            </NavigationMenuLink>
          </NavigationMenuContent>
        </NavigationMenuItem>

        {/* legal */}
        <NavigationMenuItem>
          <NavigationMenuTrigger className="gap-2">
            <Scale className="size-4" />
            Legal
          </NavigationMenuTrigger>
          <NavigationMenuContent>
            <NavigationMenuLink href="/legal/terms">
              <Handshake />
              Terms & Conditions
            </NavigationMenuLink>
            <NavigationMenuLink href="/legal/privacy">
              <UserShield />
              Privacy Policy
            </NavigationMenuLink>
          </NavigationMenuContent>
        </NavigationMenuItem>
      </NavigationMenuList>
    </NavigationMenu>
  )
}
