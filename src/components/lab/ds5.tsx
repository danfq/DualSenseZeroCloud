import "@/styles/custom/ds5-live.css"
import dualSenseControllerSvg from "@/assets/dualsense.svg?raw"
import { useDualSenseInput } from "@/lib/hooks/dualsense"
import { useId, type CSSProperties } from "react"

type Props = {
  className?: string
}

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value))
const STICK_TRAVEL_RADIUS = 28
const LEFT_STICK_CENTER = { x: 207, y: 294 }
const RIGHT_STICK_CENTER = { x: 432, y: 294 }
const stick = (value: number) => value * STICK_TRAVEL_RADIUS

/**
 * stick y is up-positive in dualsense-ts, svg y grows downwards
 *
 * @param value stick y axis, -1 to 1
 */
const stickY = (value: number) => -stick(value)

type ButtonPath = {
  id: string
  active: boolean
  d: string
  opacity?: number
}

const activeOpacity = (enabled: boolean) => (enabled ? 1 : 0)

const analogOpacity = (value: number, pressed: boolean) => (value > 0 || pressed ? 0.45 + value * 0.55 : 0)

/**
 * maps a touch axis (-1 to 1, centered) onto the touchpad bounds in the svg
 *
 * @param value touch axis
 * @param start bound start
 * @param size bound size
 */
const touchAxis = (value: number, start: number, size: number) => start + ((clamp(value, -1, 1) + 1) / 2) * size

const touchX = (value: number) => touchAxis(value, 190, 255)
const touchY = (value: number) => touchAxis(value, 105, 120)

/**
 * light bar strips hugging both sides of the touchpad, in unscaled svg units
 */
const LIGHTBAR_PATHS = ["M261,158 C253,164 249,174 249.5,190 L268,284", "M646,158 C654,164 658,175 656,193 L636,293"]

export const Ds5LiveView = ({ className = "" }: Props) => {
  const state = useDualSenseInput()
  const glowId = `ds5-lightbar-glow-${useId().replace(/:/g, "")}`
  const buttons = state.buttons
  const buttonPaths: ButtonPath[] = [
    {
      id: "mute",
      active: buttons.mute,
      d: "M454.47,468.7c-6.47,0-12.69.04-18.75.14-.92.01-2.18.28-2.96,1.48-.56.85-.83,2.14-.8,3.81.03,2.24.41,3.3,3.67,3.32,4.47.03,8.94.02,13.41.02l5.53-.03c1.83,0,3.67,0,5.5-.01,4.41-.01,8.97-.03,13.46.04,3.68.09,4.03-1.61,4.06-3.62.02-1.47-.23-2.58-.76-3.39-.67-1.03-1.83-1.6-3.26-1.62-6.64-.08-12.98-.12-19.1-.12Z",
    },
    {
      id: "down",
      active: buttons.down,
      d: "M177.4,357.17c-1.88,2.05-4.45,3.18-7.24,3.18h-22.91c-2.79,0-5.36-1.13-7.25-3.18-1.88-2.05-2.79-4.71-2.55-7.49l1.25-14.78c.43-5.04,2.71-9.71,6.42-13.16l9.04-8.39c1.21-1.12,2.74-1.68,4.27-1.68s2.98.54,4.18,1.61l9.44,8.45c3.87,3.47,6.24,8.23,6.68,13.4l1.23,14.55c.24,2.78-.67,5.44-2.56,7.49Z",
    },
    {
      id: "ps",
      active: buttons.ps,
      d: "M455.41,437.59c11.37.03,20.87-9.06,21-20.1.14-11.24-9.39-20.97-20.61-21.05-11.23-.08-21,9.57-20.99,20.72,0,11.16,9.32,20.4,20.6,20.43Z",
    },
    {
      id: "right",
      active: buttons.right,
      d: "M223.51,284.09v22.91c0,2.79-1.13,5.36-3.18,7.24-2.05,1.89-4.71,2.8-7.49,2.56l-14.55-1.23c-5.17-.44-9.93-2.81-13.39-6.68l-8.46-9.44c-2.17-2.43-2.14-6.06.07-8.45l8.4-9.04c3.44-3.71,8.11-5.99,13.15-6.42l14.78-1.25c2.78-.24,5.44.67,7.49,2.56,2.05,1.88,3.18,4.45,3.18,7.24Z",
    },
    {
      id: "left",
      active: buttons.left,
      d: "M140.97,299.45l-8.46,9.44c-3.46,3.87-8.22,6.24-13.39,6.68l-14.55,1.23c-2.78.24-5.44-.67-7.49-2.56-2.05-1.88-3.18-4.45-3.18-7.24v-22.91c0-2.79,1.13-5.36,3.18-7.24,1.84-1.69,4.17-2.6,6.63-2.6.28,0,.57.01.86.04l14.78,1.25c5.04.43,9.71,2.71,13.15,6.42l8.4,9.04c2.21,2.39,2.24,6.02.07,8.45Z",
    },
    {
      id: "up",
      active: buttons.up,
      d: "M179.96,241.41l-1.23,14.55c-.44,5.17-2.81,9.93-6.68,13.39l-9.44,8.46c-2.43,2.17-6.06,2.14-8.45-.07l-9.04-8.4c-3.71-3.44-5.99-8.11-6.42-13.15l-1.25-14.78c-.24-2.78.67-5.44,2.55-7.49,1.89-2.05,4.46-3.18,7.25-3.18h22.91c2.79,0,5.36,1.13,7.24,3.18,1.89,2.05,2.8,4.71,2.56,7.49Z",
    },
    {
      id: "triangle",
      active: buttons.triangle,
      d: "M751.45,261.08c15.08-.01,26.75-11.5,26.73-26.31-.02-14.47-12.19-26.62-26.73-26.69-14.57-.07-26.65,11.99-26.66,26.63-.01,14.84,11.65,26.37,26.66,26.36Z",
    },
    {
      id: "cross",
      active: buttons.cross,
      d: "M750.93,379.05c15.44-.06,27.38-11.64,27.24-26.43-.13-14.28-12.84-26.83-26.99-26.3-14.58.55-26.43,12.2-26.39,26.91.04,14.23,11.83,25.88,26.14,25.82Z",
    },
    {
      id: "circle",
      active: buttons.circle,
      d: "M787.29,293.47c-.03,14.49,11.88,26.68,26.15,26.75,14.74.08,26.99-11.95,26.95-26.46-.04-14.51-12.12-26.34-27.04-26.48-14.04-.14-26.03,11.91-26.06,26.18Z",
    },
    {
      id: "square",
      active: buttons.square,
      d: "M689.1,320.22c14.61.11,27.23-12.13,27.17-26.35-.06-14.09-12.36-26.44-26.54-26.66-14.42-.22-26.52,11.67-26.66,26.18-.13,14.49,11.74,26.73,26.03,26.83Z",
    },
    {
      id: "options",
      active: buttons.options,
      d: "M691.58,199.27l-4.27,17.92c-.91,3.82-4.76,6.19-8.58,5.28-3.82-.91-6.19-4.76-5.28-8.58l4.27-17.92c.78-3.27,3.71-5.48,6.93-5.48.54,0,1.1.06,1.65.19,1.85.44,3.42,1.58,4.42,3.2s1.3,3.53.86,5.38Z",
    },
    {
      id: "create",
      active: buttons.create,
      d: "M224.03,191.39c.55-.13,1.11-.19,1.65-.19,3.22,0,6.15,2.21,6.93,5.47l4.27,17.93c.44,1.85.13,3.76-.86,5.38-1,1.62-2.57,2.76-4.42,3.2-3.82.91-7.67-1.46-8.58-5.28l-4.27-17.92c-.91-3.82,1.46-7.67,5.28-8.58Z",
    },
    {
      id: "r2",
      active: buttons.r2 || state.r2 > 0.02,
      opacity: analogOpacity(state.r2, buttons.r2),
      d: "M800.14,115.88c-1.06,1.16-2.71,1.73-5.05,1.73-.01,0-.03,0-.04-.01-24.46-6.24-52.88-10.2-84.5-11.76h-.12c-4.19.08-7.09-.8-8.55-2.62-1.41-1.74-1.67-4.53-.77-8.29l.03-.15,9.87-67.57c3.29-14.17,13.23-21.12,30.28-21.12,2.57,0,5.31.16,8.22.47,13.16,1.54,22.93,6.87,29.86,16.29,2.6,3.53,4.67,7.72,6.16,12.44,7.81,24.72,11.55,46.61,15.88,71.95l.15.88c.41,3.61-.06,6.25-1.42,7.76Z",
    },
    {
      id: "l2",
      active: buttons.l2 || state.l2 > 0.02,
      opacity: analogOpacity(state.l2, buttons.l2),
      d: "M208.41,103.22c-1.47,1.82-4.36,2.7-8.55,2.62h-.12c-31.62,1.56-60.04,5.52-84.5,11.76-.01.01-.03.01-.04.01-2.34,0-4-.57-5.05-1.73-1.36-1.51-1.84-4.15-1.42-7.76l.15-.88c4.33-25.34,8.07-47.23,15.87-71.95,1.49-4.72,3.57-8.91,6.17-12.44,6.93-9.42,16.7-14.75,29.86-16.29,2.9-.31,5.64-.47,8.22-.47,17.05,0,26.98,6.95,30.28,21.12l9.87,67.57.03.15c.89,3.76.63,6.55-.77,8.29Z",
    },
    {
      id: "r1",
      active: buttons.r1,
      d: "M805.8,173.73c-45.97-8.48-86.34-15.03-123.26-19.99,2.9-8.22,9.5-13.32,20.48-15.9,26.02-3.4,53.76,2.2,87.27,17.61.98.44,1.96.95,2.94,1.51,9.2,5.27,12.41,9.42,12.57,16.77Z",
    },
    {
      id: "l1",
      active: buttons.l1,
      d: "M226.89,153.84c-42.76,6.62-84.3,13.1-123.56,19.27.76-6.19,2.09-12.15,27.86-22.29,28.7-10.58,37.26-12.24,70.44-13.64,2.49-.11,4.68,0,6.67.32,9.71,1.57,15.81,6.94,18.59,16.34Z",
    },
    {
      id: "touchpad",
      active: buttons.touchpad,
      d: "M452.27,328.53v-.02c40.22,0,80.43.07,120.65-.07,6.47-.02,13.17.01,19.36-1.58,19.32-4.99,29.59-18.18,33.51-36.6,7.44-34.93,15.37-69.99,21.95-105.09,1.8-9.6-.91-20.7-9.35-26.91-6.53-4.8-15.07-5.38-22.94-6-15.84-1.24-31.65-1.69-47.52-2.33-25.29-1.01-52.32-3.71-77.62-4-59.86-.67-117.65,1.12-177.41,5.09-10.18.68-20.91.48-30.97,2.12-12.6,2.05-25.72,12.82-22.5,31.32,2.97,17.08,7.65,34.26,11,51.28,3.72,18.85,7.61,37.68,11.08,56.58,2.33,12.67,8.64,23.23,19.04,30.56,9.97,7.03,21.64,5.61,33.14,5.62,39.53.06,79.06.02,118.6.02Z",
    },
    {
      id: "l3",
      active: buttons.l3,
      d: "M295.63,461.03c23.36,0,41.53-17.87,41.57-40.86.03-23.53-18.65-42.27-42.16-42.27-23.09,0-41.82,18.55-41.83,41.45-.01,23.9,18.09,41.69,42.42,41.69Z",
    },
    {
      id: "r3",
      active: buttons.r3,
      d: "M658.23,419.7c.55-22.76-17.76-41.19-40.35-41.72-23.43-.55-42.68,18.19-43.29,40.74-.65,23.92,18.7,41.15,39.11,42.46,25.96,1.66,44.96-18.72,44.52-41.48Z",
    },
  ]

  return (
    <div className={`ds5-live-view ${className}`.trim()}>
      <div className="ds5-controller-stage">
        {/* inlined so it ships with the ssr html instead of popping in after load */}
        <div className="ds5-controller-base" dangerouslySetInnerHTML={{ __html: dualSenseControllerSvg }} />
        <svg className="ds5-controller-overlay" viewBox="0 0 640 518" aria-hidden="true">
          <defs>
            <filter id={glowId} x="-1" y="-1" width="3" height="3">
              <feGaussianBlur stdDeviation="6" />
            </filter>
          </defs>
          <g
            className={`ds5-lightbar ${state.lightbar ? "is-active" : ""}`.trim()}
            style={state.lightbar ? ({ "--ds5-lightbar": state.lightbar } as CSSProperties) : undefined}
            transform="translate(0,0.65) scale(0.70)">
            <g className="ds5-lightbar-glow" filter={`url(#${glowId})`}>
              {LIGHTBAR_PATHS.map((d) => (
                <path key={d} d={d} />
              ))}
            </g>
            {LIGHTBAR_PATHS.map((d) => (
              <path key={d} className="ds5-lightbar-strip" d={d} />
            ))}
          </g>
          <g transform="translate(0,0.65) scale(0.70)">
            {buttonPaths.map((buttonPath) => (
              <path key={buttonPath.id} className="ds5-button-fill" d={buttonPath.d} opacity={buttonPath.opacity ?? activeOpacity(buttonPath.active)} />
            ))}
          </g>
          <circle className="ds5-stick-position is-active" cx={LEFT_STICK_CENTER.x + stick(state.lx)} cy={LEFT_STICK_CENTER.y + stickY(state.ly)} r="8" />
          <circle className="ds5-stick-position is-active" cx={RIGHT_STICK_CENTER.x + stick(state.rx)} cy={RIGHT_STICK_CENTER.y + stickY(state.ry)} r="8" />
          {state.touches.map((touch: { active: boolean; x: number; y: number }, index: number) =>
            touch.active ? <circle key={index} className="ds5-touch-position" cx={touchX(touch.x)} cy={touchY(touch.y)} r="7" /> : null
          )}
        </svg>
      </div>
    </div>
  )
}
