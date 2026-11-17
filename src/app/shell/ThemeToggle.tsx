import { MoonIcon, SunIcon } from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/design-system/components/ui/button'
import { type ColorScheme, getColorScheme, toggleColorScheme } from '@/lib/color-scheme'

/** Toggles between light and dark; the choice is stored and overrides the OS setting. */
export function ThemeToggle() {
  const [scheme, setScheme] = useState<ColorScheme>(() => getColorScheme())

  return (
    <Button
      variant="ghost"
      size="icon-sm"
      aria-label={scheme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
      onClick={() => setScheme(toggleColorScheme())}
    >
      {scheme === 'dark' ? <SunIcon aria-hidden="true" /> : <MoonIcon aria-hidden="true" />}
    </Button>
  )
}
