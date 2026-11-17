import { useEffect, useEffectEvent, useState } from 'react'
import { z } from 'zod'

/** Planetary Computer's anonymous SAS token response (no account or key needed). */
export const planetaryComputerTokenResponseSchema = z.object({
  /** A query string such as "st=…&se=…&sig=…", appended to blob URLs. */
  token: z.string().min(1),
  'msft:expiry': z.iso.datetime(),
})

export interface PlanetaryComputerToken {
  value: string
  expiresAt: number
}

/** Refresh this long before expiry, so tile requests never race an expiring token. */
export const TOKEN_REFRESH_MARGIN_MS = 5 * 60 * 1000
/** Never schedule refreshes closer together than this, even for a short-lived token. */
const MIN_REFRESH_DELAY_MS = 30 * 1000

/** Fetches and validates a fresh token for one collection's blob storage. */
export async function fetchPlanetaryComputerToken(
  tokenUrl: string,
  signal?: AbortSignal,
): Promise<PlanetaryComputerToken> {
  const response = await fetch(tokenUrl, signal ? { signal } : undefined)
  if (!response.ok) {
    throw new Error(`Token request failed: ${response.status} ${response.statusText}`)
  }
  const tokenResponse = planetaryComputerTokenResponseSchema.parse(await response.json())
  return { value: tokenResponse.token, expiresAt: Date.parse(tokenResponse['msft:expiry']) }
}

/** Appends the SAS token to a blob URL. */
export function signBlobUrl(blobUrl: string, token: PlanetaryComputerToken): string {
  return `${blobUrl}${blobUrl.includes('?') ? '&' : '?'}${token.value}`
}

/** Milliseconds until the token should be refreshed (never negative, never too eager). */
export function msUntilRefresh(token: PlanetaryComputerToken, now: number): number {
  return Math.max(token.expiresAt - TOKEN_REFRESH_MARGIN_MS - now, MIN_REFRESH_DELAY_MS)
}

interface TokenState {
  token: PlanetaryComputerToken | null
  hasFailed: boolean
}

/**
 * Keeps a valid token while `isNeeded` is true: fetches one, then refreshes it before it
 * expires (each token lasts about 45 minutes). Does nothing while not needed, so visitors
 * who never open Landsat never contact Planetary Computer.
 */
export function usePlanetaryComputerToken(tokenUrl: string, isNeeded: boolean): TokenState {
  const [tokenState, setTokenState] = useState<TokenState>({ token: null, hasFailed: false })
  // Read once when (re)starting; depending on the token would restart the cycle on refresh.
  const readCurrentToken = useEffectEvent(() => tokenState.token)

  useEffect(() => {
    if (!isNeeded) {
      return
    }
    const abortController = new AbortController()
    let refreshTimer: number | undefined

    const loadToken = () => {
      fetchPlanetaryComputerToken(tokenUrl, abortController.signal)
        .then((token) => {
          setTokenState({ token, hasFailed: false })
          refreshTimer = window.setTimeout(loadToken, msUntilRefresh(token, Date.now()))
        })
        .catch(() => {
          if (!abortController.signal.aborted) {
            setTokenState((previous) => ({ ...previous, hasFailed: true }))
          }
        })
    }

    // Reuse a token that is still comfortably valid (e.g. after switching away and back).
    const currentToken = readCurrentToken()
    if (currentToken && currentToken.expiresAt - TOKEN_REFRESH_MARGIN_MS > Date.now()) {
      refreshTimer = window.setTimeout(loadToken, msUntilRefresh(currentToken, Date.now()))
    } else {
      loadToken()
    }

    return () => {
      abortController.abort()
      window.clearTimeout(refreshTimer)
    }
  }, [tokenUrl, isNeeded])

  return tokenState
}
