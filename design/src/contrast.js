// Contrast formula from the Web Content Accessibility Guidelines (WCAG).

/** Turns one colour channel (0 to 255) into the amount of light it gives off (0 to 1). */
function toLight(channel) {
  const v = channel / 255;
  return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
}

/** How bright a colour looks, from 0 (black) to 1 (white). Expects '#RRGGBB'. */
function luminance(hex) {
  const [red, green, blue] = [1, 3, 5].map((start) =>
    toLight(parseInt(hex.slice(start, start + 2), 16)),
  );
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

/** Contrast between two colours, from 1 (identical) to 21 (black on white). */
export function contrastRatio(hexA, hexB) {
  const a = luminance(hexA);
  const b = luminance(hexB);
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}
