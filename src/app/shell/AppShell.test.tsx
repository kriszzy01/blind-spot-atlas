import { screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { APP_NAME } from '@/app/config'
import { renderRoute } from '@/test/render-route'

describe('App shell', () => {
  it('shows the project name and primary navigation', async () => {
    renderRoute('/')

    expect(await screen.findByText(APP_NAME)).toBeInTheDocument()
    const primaryNavigation = screen.getByRole('navigation', { name: 'Primary' })
    expect(primaryNavigation).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'About' })).toHaveAttribute('href', '/about')
  })

  it('keeps the Map nav item active when the URL has map search params', async () => {
    renderRoute('/?lng=13.4&lat=52.475&zoom=14')

    expect(await screen.findByRole('link', { name: 'Map' })).toHaveAttribute(
      'data-status',
      'active',
    )
  })

  it('renders the map area and side panel on the map route', async () => {
    renderRoute('/')

    expect(await screen.findByRole('region', { name: 'Map' })).toBeInTheDocument()
    expect(screen.getByRole('complementary', { name: 'Layers' })).toBeInTheDocument()
  })

  it.each([
    ['/about', 'About and methodology'],
    ['/review', 'Review queue'],
  ])('renders the %s route', async (path, heading) => {
    renderRoute(path)

    expect(await screen.findByRole('heading', { level: 1, name: heading })).toBeInTheDocument()
  })
})
