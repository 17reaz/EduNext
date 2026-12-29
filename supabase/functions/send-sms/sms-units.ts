const GSM7_BASIC = new Set(Array.from("@£$¥èéùìòÇ\nØø\rÅåΔ_ΦΓΛΩΠΨΣΘΞÆæßÉ !\"#¤%&'()*+,-./0123456789:;<=>?¡ABCDEFGHIJKLMNOPQRSTUVWXYZÄÖÑÜ§¿abcdefghijklmnopqrstuvwxyzäöñüà"));
const GSM7_EXTENSION = new Set(Array.from("\f^{}\\[~]|€"));

/**
 * Calculate message segments using SMS encoding units:
 * GSM-7 basic characters use one septet, extension characters use two,
 * and messages requiring UCS-2 use UTF-16 code units (surrogate pairs count twice).
 */
export function getSmsUnits(message: string): number {
  let gsmSeptets = 0;
  let isGsm7 = true;

  for (const character of message) {
    if (GSM7_BASIC.has(character)) {
      gsmSeptets += 1;
    } else if (GSM7_EXTENSION.has(character)) {
      gsmSeptets += 2;
    } else {
      isGsm7 = false;
      break;
    }
  }

  if (isGsm7) {
    return gsmSeptets <= 160 ? 1 : Math.ceil(gsmSeptets / 153);
  }

  // SMS UCS-2 payload limits are measured in 16-bit code units.
  const codeUnits = message.length;
  return codeUnits <= 70 ? 1 : Math.ceil(codeUnits / 67);
}
