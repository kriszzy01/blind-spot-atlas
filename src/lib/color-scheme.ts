const DARK_CLASS_NAME = 'dark'

/**
 * Applies the `.dark` class (used by shadcn tokens) from the OS colour scheme
 * and keeps it in sync when the user changes it.
 */
export function syncColorSchemeWithSystem(): void {
  const darkSchemeQuery = window.matchMedia('(prefers-color-scheme: dark)')
  const applyScheme = (prefersDark: boolean) => {
    document.documentElement.classList.toggle(DARK_CLASS_NAME, prefersDark)
  }
  applyScheme(darkSchemeQuery.matches)
  darkSchemeQuery.addEventListener('change', (changeEvent) => applyScheme(changeEvent.matches))
}
