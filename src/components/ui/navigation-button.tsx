import type { ComponentProps } from "react"
import { ArrowLeft, ArrowRight } from "lucide-react"
import { Button } from "./button"
import { cn } from "@/lib/utils"

type NavigationButtonProps = ComponentProps<typeof Button> & {
  iconVariant?: "after" | "before"
}

function NavigationButton({ className, iconVariant = "after", leadingIcon, trailingIcon, ...props }: NavigationButtonProps) {
  const navigationIcon =
    iconVariant === "before" ? (
      <ArrowLeft className="transition-transform duration-380 ease-out group-hover:-translate-x-1" />
    ) : (
      <ArrowRight className="transition-transform duration-380 ease-out group-hover:translate-x-1" />
    )

  return (
    <Button
      className={cn("group", className)}
      leadingIcon={leadingIcon !== undefined ? leadingIcon : iconVariant === "before" ? navigationIcon : undefined}
      trailingIcon={trailingIcon !== undefined ? trailingIcon : iconVariant === "after" ? navigationIcon : undefined}
      {...props}
    />
  )
}

export { NavigationButton }
