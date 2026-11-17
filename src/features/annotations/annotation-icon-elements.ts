import type { LucideIcon } from 'lucide-react'
import { createElement } from 'react'
import { flushSync } from 'react-dom'
import { createRoot } from 'react-dom/client'

const iconElementsCache = new Map<LucideIcon, readonly Element[]>()

/**
 * A lucide icon's SVG elements (paths and circles on a 24-unit grid), for drawing onto a
 * canvas. Rendered once per icon with React, which the app already loads, so the map
 * markers use the same icons as the panel without a second icon source. Call it outside
 * React rendering (e.g. from a MapLibre event), since it renders synchronously.
 */
export function readIconElements(Icon: LucideIcon): readonly Element[] {
  const cachedElements = iconElementsCache.get(Icon)
  if (cachedElements) return cachedElements
  const container = document.createElement('div')
  const root = createRoot(container)
  flushSync(() => root.render(createElement(Icon)))
  const iconElements = Array.from(container.querySelector('svg')?.children ?? [])
  root.unmount()
  iconElementsCache.set(Icon, iconElements)
  return iconElements
}
