import { LiaGithub } from "react-icons/lia"
import { NavigationButton } from "@/components/ui/navigation-button"

function GitHubButton() {
  return (
    <NavigationButton
      leadingIcon={LiaGithub}
      leadingIconSize={18}
      href="https://github.com/danfq/DualSenseZeroCloud"
      hrefTarget="_blank">
      GitHub
    </NavigationButton>
  )
}

export { GitHubButton }
