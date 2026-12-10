/**
 * Whether two strings are the same expression as far as the reader is
 * concerned: case, curly quotes, punctuation, hyphens, and stray spacing are
 * ignored, but the words themselves are not. “The whole nine yards.” and
 * "the whole nine yards" match; “the whole ten yards” does not.
 *
 * Used to decide whether a lookup actually changed the reader's wording, so the
 * card never announces a correction that corrects nothing.
 */
export function samePhrase(left: string, right: string): boolean {
  return foldPhrase(left) === foldPhrase(right)
}

function foldPhrase(value: string): string {
  return value
    .toLowerCase()
    .replace(/[’‘]/g, "'")
    .replace(/[^a-z0-9']+/g, ' ')
    .replace(/[' ]+/g, ' ')
    .trim()
}
