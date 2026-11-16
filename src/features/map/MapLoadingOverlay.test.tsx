import { act, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  LOADING_OVERLAY_SHOW_DELAY_MS,
  LOADING_OVERLAY_SLOW_AFTER_MS,
  type LoadingMessage,
  MapLoadingOverlay,
} from '@/features/map/MapLoadingOverlay'

const loadingMessage: LoadingMessage = {
  title: 'Loading satellite imagery',
  detail: 'Sentinel-2 · 27 Oct 2026 · 10 m',
}
const slowLoadingMessage: LoadingMessage = {
  title: 'Still loading',
  detail: 'Full-resolution tiles are large and can be slow on some connections.',
}

function renderOverlay(isLoading: boolean) {
  return render(
    <MapLoadingOverlay
      isLoading={isLoading}
      loadingMessage={loadingMessage}
      slowLoadingMessage={slowLoadingMessage}
    />,
  )
}

describe('MapLoadingOverlay', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('waits before announcing, so instant loads do not flash', () => {
    renderOverlay(true)

    expect(screen.getByRole('status')).toHaveTextContent('')
    act(() => vi.advanceTimersByTime(LOADING_OVERLAY_SHOW_DELAY_MS))
    expect(screen.getByRole('status')).toHaveTextContent(loadingMessage.title)
    expect(screen.getByRole('status')).toHaveTextContent(loadingMessage.detail)
  })

  it('switches to the slow message after a long wait', () => {
    renderOverlay(true)

    act(() => vi.advanceTimersByTime(LOADING_OVERLAY_SLOW_AFTER_MS))
    expect(screen.getByRole('status')).toHaveTextContent(slowLoadingMessage.title)
    expect(screen.getByRole('status')).toHaveTextContent(slowLoadingMessage.detail)
  })

  it('clears the status once loading ends', () => {
    const { rerender } = renderOverlay(true)
    act(() => vi.advanceTimersByTime(LOADING_OVERLAY_SHOW_DELAY_MS))

    rerender(
      <MapLoadingOverlay
        isLoading={false}
        loadingMessage={loadingMessage}
        slowLoadingMessage={slowLoadingMessage}
      />,
    )
    expect(screen.getByRole('status')).toHaveTextContent('')
  })
})
