import '@fontsource/noto-sans-bengali/bengali-400.css';
import '@fontsource/noto-sans-bengali/bengali-700.css';
import '@fontsource/noto-sans-bengali/latin-400.css';
import '@fontsource/noto-sans-bengali/latin-700.css';
import '@fontsource/noto-sans-devanagari/devanagari-400.css';
import '@fontsource/noto-sans-devanagari/devanagari-700.css';

/** CSS font stack for Bengali text everywhere (Noto Sans Bengali is bundled, OFL licence). */
export const BENGALI_FONT =
  '"Noto Sans Bengali", "Noto Sans Devanagari", "Hind Siliguri", "Kohinoor Bangla", system-ui, sans-serif';

/**
 * Waits for the bundled Bengali font so canvas textures (shop signs, boards) are drawn with it.
 * Never throws; if fonts are unavailable the system fallback is used.
 */
export async function loadFonts(): Promise<void> {
  try {
    await Promise.all([
      document.fonts.load('400 24px "Noto Sans Bengali"', 'কলকাতা'),
      document.fonts.load('700 24px "Noto Sans Bengali"', 'কলকাতা'),
      document.fonts.load('700 24px "Noto Sans Bengali"', 'Kolkata'),
      document.fonts.load('400 24px "Noto Sans Devanagari"', 'कोलकाता'),
    ]);
  } catch {
    /* fall back to system fonts */
  }
}
