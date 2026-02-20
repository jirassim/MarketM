const STORAGE_KEY = 'poly22_last_reset_date'

/** Returns 'YYYY-MM-DD' for current local date */
function todayStr(): string {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

/**
 * Check if it's a new day since last play.
 * Updates localStorage and returns true if a daily reset occurred.
 */
export function checkDailyReset(): boolean {
  try {
    const today = todayStr()
    const last = localStorage.getItem(STORAGE_KEY)
    if (last === today) return false
    localStorage.setItem(STORAGE_KEY, today)
    return true
  } catch {
    return false
  }
}

/** Get the stored last-reset date string (for display) */
export function getLastResetDate(): string | null {
  try {
    return localStorage.getItem(STORAGE_KEY)
  } catch {
    return null
  }
}
