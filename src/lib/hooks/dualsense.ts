import { useDualSense } from "@/lib/store/dualsense"

/**
 * dualsense input shape consumed by the lab view
 */
export type DualSenseInputState = {
  connected: boolean
  buttons: {
    cross: boolean
    circle: boolean
    square: boolean
    triangle: boolean
    l1: boolean
    r1: boolean
    l2: boolean
    r2: boolean
    l3: boolean
    r3: boolean
    create: boolean
    options: boolean
    ps: boolean
    touchpad: boolean
    mute: boolean
    up: boolean
    down: boolean
    left: boolean
    right: boolean
  }
  lx: number
  ly: number
  rx: number
  ry: number
  l2: number
  r2: number
  touches: Array<{
    active: boolean
    x: number
    y: number
  }>
  /** light bar color, null when it can't be controlled */
  lightbar: string | null
}

/**
 * maps the dualsense store snapshot to the lab view state
 */
export function useDualSenseInput(): DualSenseInputState {
  const { status, input, lightbar } = useDualSense()

  return {
    connected: status.connected,
    buttons: {
      cross: input.buttons.cross,
      circle: input.buttons.circle,
      square: input.buttons.square,
      triangle: input.buttons.triangle,
      l1: input.buttons.l1,
      r1: input.buttons.r1,
      l2: input.buttons.l2,
      r2: input.buttons.r2,
      l3: input.buttons.l3,
      r3: input.buttons.r3,
      create: input.buttons.create,
      options: input.buttons.options,
      ps: input.buttons.ps,
      touchpad: input.buttons.touchpad,
      mute: input.buttons.mute,
      up: input.buttons.dpadUp,
      down: input.buttons.dpadDown,
      left: input.buttons.dpadLeft,
      right: input.buttons.dpadRight,
    },
    lx: input.axes.leftX,
    ly: input.axes.leftY,
    rx: input.axes.rightX,
    ry: input.axes.rightY,
    l2: input.axes.l2,
    r2: input.axes.r2,
    touches: [
      { active: input.touchpad.left.active, x: input.touchpad.left.x, y: input.touchpad.left.y },
      { active: input.touchpad.right.active, x: input.touchpad.right.x, y: input.touchpad.right.y },
    ],
    // only hid drives the light bar, the gamepad fallback leaves it untouched
    lightbar: status.connected && status.source === "hid" ? lightbar : null,
  }
}
