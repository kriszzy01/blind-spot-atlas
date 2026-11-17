/** The fields pairing needs, from either sensor. */
export interface PairCandidate {
  sceneId: string
  acquiredAt: string
  /** Cloud cover for the whole scene or tile, 0–100. */
  cloudPercent: number
}

const MILLISECONDS_PER_DAY = 24 * 60 * 60 * 1000

/**
 * Items closer together than this are the same satellite pass, listed twice (overlapping
 * WRS rows, or a reprocessed copy).
 */
const SAME_PASS_WINDOW_MINUTES = 30

/** `to` minus `from`, in days (negative when `to` is earlier). */
export function gapInDays(fromIso: string, toIso: string): number {
  return (Date.parse(toIso) - Date.parse(fromIso)) / MILLISECONDS_PER_DAY
}

/** Keeps one item per satellite pass: the one with the least cloud. Newest first. */
export function keepOnePerPass<Candidate extends PairCandidate>(
  candidates: readonly Candidate[],
): Candidate[] {
  const byClearestFirst = [...candidates].sort(
    (first, second) => first.cloudPercent - second.cloudPercent,
  )
  const keptPasses: Candidate[] = []
  for (const candidate of byClearestFirst) {
    const isSamePassAsKept = keptPasses.some(
      (kept) =>
        Math.abs(gapInDays(kept.acquiredAt, candidate.acquiredAt)) * 24 * 60 <
        SAME_PASS_WINDOW_MINUTES,
    )
    if (!isSamePassAsKept) {
      keptPasses.push(candidate)
    }
  }
  return keptPasses.sort((first, second) => second.acquiredAt.localeCompare(first.acquiredAt))
}

export interface ScenePair<Sentinel2Candidate, LandsatCandidate> {
  sentinel2: Sentinel2Candidate
  landsat: LandsatCandidate
  /** Landsat time minus Sentinel-2 time, in days. */
  gapDays: number
}

/**
 * The clearest Sentinel-2 + Landsat pair taken at most `maxGapDays` apart: lowest cloud in
 * the cloudier of the two, then the smaller gap, then the more recent.
 */
export function findClearestPair<
  Sentinel2Candidate extends PairCandidate,
  LandsatCandidate extends PairCandidate,
>(
  sentinel2Candidates: readonly Sentinel2Candidate[],
  landsatCandidates: readonly LandsatCandidate[],
  maxGapDays: number,
): ScenePair<Sentinel2Candidate, LandsatCandidate> | null {
  let bestPair: ScenePair<Sentinel2Candidate, LandsatCandidate> | null = null
  const worstCloud = (pair: ScenePair<Sentinel2Candidate, LandsatCandidate>) =>
    Math.max(pair.sentinel2.cloudPercent, pair.landsat.cloudPercent)

  for (const sentinel2 of sentinel2Candidates) {
    for (const landsat of landsatCandidates) {
      const gapDays = gapInDays(sentinel2.acquiredAt, landsat.acquiredAt)
      if (Math.abs(gapDays) > maxGapDays) {
        continue
      }
      const pair = { sentinel2, landsat, gapDays }
      const isBetter =
        bestPair === null ||
        worstCloud(pair) < worstCloud(bestPair) ||
        (worstCloud(pair) === worstCloud(bestPair) &&
          (Math.abs(gapDays) < Math.abs(bestPair.gapDays) ||
            (Math.abs(gapDays) === Math.abs(bestPair.gapDays) &&
              sentinel2.acquiredAt > bestPair.sentinel2.acquiredAt)))
      if (isBetter) {
        bestPair = pair
      }
    }
  }
  return bestPair
}

/** The Landsat scene closest in time (ties: less cloud), if any is within `maxGapDays`. */
export function findNearestPartner<LandsatCandidate extends PairCandidate>(
  sentinel2Scene: PairCandidate,
  landsatCandidates: readonly LandsatCandidate[],
  maxGapDays: number,
): { landsat: LandsatCandidate; gapDays: number } | null {
  let nearest: { landsat: LandsatCandidate; gapDays: number } | null = null
  for (const landsat of landsatCandidates) {
    const gapDays = gapInDays(sentinel2Scene.acquiredAt, landsat.acquiredAt)
    if (Math.abs(gapDays) > maxGapDays) {
      continue
    }
    const isCloser =
      nearest === null ||
      Math.abs(gapDays) < Math.abs(nearest.gapDays) ||
      (Math.abs(gapDays) === Math.abs(nearest.gapDays) &&
        landsat.cloudPercent < nearest.landsat.cloudPercent)
    if (isCloser) {
      nearest = { landsat, gapDays }
    }
  }
  return nearest
}
