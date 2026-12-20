/**
 * flags webhid support on <html> before first paint, rendered inline by the main layout
 */
export const WEBHID_SCRIPT = `document.documentElement.dataset.webhid = "hid" in navigator ? "supported" : "unsupported"`
