/**
 * The built-in PDF fonts only cover Windows-1252 ("WinAnsi") characters.
 * Names like "Ọlá Adébáyọ̀" or times with narrow spaces from Intl would make
 * pdf-lib throw, so text is folded to that set first: accents are dropped
 * (Ọ -> O), special spaces become plain spaces, and anything else unknown
 * becomes "?".
 */
const SPACES = /[\u00a0\u2000-\u200b\u202f\u205f\u3000]/g;
const REPLACEMENTS: Record<string, string> = { "₦": "NGN ", "→": "->", "–": "-", "—": "-", "‘": "'", "’": "'", "“": '"', "”": '"', "…": "..." };

export function toPdfText(text: string): string {
  return text
    .replace(SPACES, " ")
    .replace(/[₦→–—‘’“”…]/g, (c) => REPLACEMENTS[c] ?? c)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^\x20-\x7e]/g, "?");
}
