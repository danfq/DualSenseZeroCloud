import { useEffect, useState } from "react"

/**
 * normalized gamepad
 */
type Gamepad = {
  index: number
  id: string
  buttons: readonly GamepadButton[]
  axes: readonly number[]
}

/**
 * gamepad hook for simple controller testing
 *
 * can be used in any browser, baseline since march 2017
 *
 * @see https://developer.mozilla.org/en-US/docs/Web/API/Gamepad_API
 */
export const useGamepads = () => {
  // detected gamepads
  const [gamepads, setGamepads] = useState<Gamepad[]>([])

  useEffect(() => {
    const normalizeGamepad = (gamepad: globalThis.Gamepad): Gamepad => ({
      id: gamepad.id,
      index: gamepad.index,
      buttons: gamepad.buttons,
      axes: gamepad.axes,
    })

    const handleConnected = (event: GamepadEvent) => {
      const gamepad = normalizeGamepad(event.gamepad)

      setGamepads((current) => {
        const existingIndex = current.findIndex((item) => item.index === gamepad.index)

        if (existingIndex === -1) return [...current, gamepad]

        return current.map((item, index) => (index === existingIndex ? gamepad : item))
      })
    }

    const handleDisconnected = (event: GamepadEvent) => {
      setGamepads((current) => current.filter((item) => item.index !== event.gamepad.index))
    }

    setGamepads(
      Array.from(navigator.getGamepads())
        .filter((gamepad) => gamepad !== null)
        .map(normalizeGamepad)
    )

    window.addEventListener("gamepadconnected", handleConnected)
    window.addEventListener("gamepaddisconnected", handleDisconnected)

    return () => {
      window.removeEventListener("gamepadconnected", handleConnected)
      window.removeEventListener("gamepaddisconnected", handleDisconnected)
    }
  }, [])

  // return methods & data
  return { gamepads }
}
