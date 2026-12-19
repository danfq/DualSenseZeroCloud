import { useSyncExternalStore } from "react"

const STORAGE_KEY = "nerd-mode"
const CHANGE_EVENT = "dsz:nerd-mode-change"

/**
 * reads nerd mode from storage
 *
 * @returns {boolean} enabled
 */
function getSnapshot() {
  try {
    return localStorage.getItem(STORAGE_KEY) === "true"
  } catch {
    return false
  }
}

/**
 * nerd mode value used for ssr and hydration
 *
 * @returns {boolean} enabled
 */
function getServerSnapshot() {
  return false
}

/**
 * subscribe to nerd mode changes, including other tabs
 *
 * @param onChange change callback
 */
function subscribe(onChange: () => void) {
  const onStorage = (event: StorageEvent) => {
    if (event.key === STORAGE_KEY) onChange()
  }

  window.addEventListener("storage", onStorage)
  window.addEventListener(CHANGE_EVENT, onChange)

  return () => {
    window.removeEventListener("storage", onStorage)
    window.removeEventListener(CHANGE_EVENT, onChange)
  }
}

/**
 * persists nerd mode
 *
 * @param enabled next value
 */
export function setNerdMode(enabled: boolean) {
  try {
    localStorage.setItem(STORAGE_KEY, enabled.toString())
  } catch {
    // storage unavailable
  }

  window.dispatchEvent(new Event(CHANGE_EVENT))
}

/**
 * react hook for nerd mode
 *
 * @returns {boolean} enabled
 */
export function useNerdMode() {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot)
}
