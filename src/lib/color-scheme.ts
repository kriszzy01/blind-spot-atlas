import { oklchToHex } from '@/lib/oklch'

const DARK_CLASS_NAME = 'dark'
const STORAGE_KEY = 'color-scheme'

/** Dispatched on window whenever the applied colour scheme changes (manual or system). */
export const COLOR_SCHEME_CHANGE_EVENT = 'atlas:color-scheme-change'

export type ColorScheme = 'light' | 'dark'

function systemColorScheme(): ColorScheme {
  if (typeof window.matchMedia !== 'function') {
    return 'light'
  }
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
}

/** The user's stored choice, or null when they follow the OS. */
export function getStoredColorScheme(): ColorScheme | null {
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY)
    return stored === 'light' || stored === 'dark' ? stored : null
  } catch {
    return null
  }
}

/** Stored choice when set, otherwise the OS scheme. */
export function getColorScheme(): ColorScheme {
  return getStoredColorScheme() ?? systemColorScheme()
}

/** Matches the browser bar (phones) to the page background of the applied theme. */
function updateThemeColorMeta(): void {
  const themeColorMeta = document.querySelector('meta[name="theme-color"]')
  const background = getComputedStyle(document.documentElement)
    .getPropertyValue('--background')
    .trim()
  const backgroundHex = oklchToHex(background)
  if (themeColorMeta && backgroundHex) {
    themeColorMeta.setAttribute('content', backgroundHex)
  }
}

/** Applies the scheme to the document and notifies listeners (e.g. the map chrome). */
export function applyColorScheme(scheme: ColorScheme): void {
  document.documentElement.classList.toggle(DARK_CLASS_NAME, scheme === 'dark')
  updateThemeColorMeta()
  window.dispatchEvent(new CustomEvent(COLOR_SCHEME_CHANGE_EVENT))
}

/** Flips the current scheme, persists the choice and applies it. Returns the new scheme. */
export function toggleColorScheme(): ColorScheme {
  const nextScheme = getColorScheme() === 'dark' ? 'light' : 'dark'
  try {
    window.localStorage.setItem(STORAGE_KEY, nextScheme)
  } catch {
    // Private windows can refuse storage; the toggle still works for this session.
  }
  applyColorScheme(nextScheme)
  return nextScheme
}

/**
 * Applies the initial scheme (stored choice, else OS) and keeps following the OS
 * until the user makes a manual choice with the theme toggle.
 */
export function syncColorSchemeWithSystem(): void {
  applyColorScheme(getColorScheme())
  if (typeof window.matchMedia !== 'function') {
    return
  }
  window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => {
    if (getStoredColorScheme() === null) {
      applyColorScheme(systemColorScheme())
    }
  })
}
