const OKLCH_PATTERN =
  /^oklch\(\s*([\d.]+%?)\s+([\d.]+%?)\s+(-?[\d.]+%?)(?:\s*\/\s*([\d.]+%?))?\s*\)$/

/** Clamps to 0–1 and converts a linear sRGB channel to its gamma-encoded value. */
function gammaEncode(linearChannel: number): number {
  const clamped = Math.min(1, Math.max(0, linearChannel))
  return clamped <= 0.0031308 ? 12.92 * clamped : 1.055 * clamped ** (1 / 2.4) - 0.055
}

function toByte(encodedChannel: number): number {
  return Math.round(Math.min(1, Math.max(0, encodedChannel)) * 255)
}

function parseToken(token: string): number {
  if (token.endsWith('%')) {
    return Number.parseFloat(token) / 100
  }
  return Number.parseFloat(token)
}

/**
 * Converts an oklch() CSS colour (the design tokens' format) to a MapLibre-compatible
 * hex string, e.g. 'oklch(0.2 0 0 / 0.35)' → '#33333359'. Returns null when the input
 * cannot be parsed; callers fall back to a neutral colour.
 */
export function oklchToHex(color: string): string | null {
  const match = OKLCH_PATTERN.exec(color.trim())
  if (!match) {
    return null
  }
  const lightnessToken = match[1]
  const chromaToken = match[2]
  const hueToken = match[3]
  const alphaToken = match[4]
  if (lightnessToken === undefined || chromaToken === undefined || hueToken === undefined) {
    return null
  }
  const lightness = parseToken(lightnessToken)
  const chroma = parseToken(chromaToken)
  const hueDegrees = parseToken(hueToken)
  if (!Number.isFinite(lightness) || !Number.isFinite(chroma) || !Number.isFinite(hueDegrees)) {
    return null
  }

  const hueRadians = (hueDegrees * Math.PI) / 180
  const a = chroma * Math.cos(hueRadians)
  const b = chroma * Math.sin(hueRadians)

  // OKLCH → OKLab → linear sRGB (the standard conversion matrices).
  const lCubed = (lightness + 0.3963377774 * a + 0.2158037573 * b) ** 3
  const mCubed = (lightness - 0.1055613458 * a - 0.0638541728 * b) ** 3
  const sCubed = (lightness - 0.0894841775 * a - 1.291485548 * b) ** 3

  const red = gammaEncode(4.0767416621 * lCubed - 3.3077115913 * mCubed + 0.2309699292 * sCubed)
  const green = gammaEncode(-1.2684380046 * lCubed + 2.6097574011 * mCubed - 0.3413193965 * sCubed)
  const blue = gammaEncode(-0.0041960863 * lCubed - 0.7034186147 * mCubed + 1.707614701 * sCubed)

  const channels = [toByte(red), toByte(green), toByte(blue)]
    .map((channel) => channel.toString(16).padStart(2, '0'))
    .join('')

  if (alphaToken === undefined) {
    return `#${channels}`
  }
  const alpha = parseToken(alphaToken)
  if (!Number.isFinite(alpha) || alpha >= 1) {
    return `#${channels}`
  }
  const alphaByte = toByte(alpha)
  return `#${channels}${alphaByte.toString(16).padStart(2, '0')}`
}
