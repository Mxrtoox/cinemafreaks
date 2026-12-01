const ARTICLES = new Set(["the", "a", "an"]);

function hash(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function words(title: string): string[] {
  const all = title.trim().split(/\s+/).filter(Boolean);
  // "The Godfather" reads better as "G" than as "TG".
  return all.length > 1 && ARTICLES.has(all[0].toLowerCase()) ? all.slice(1) : all;
}

/** Up to two initials for a generated poster: "The Dark Knight" -> "DK". */
export function posterInitials(title: string): string {
  const initials = words(title)
    .map((word) => Array.from(word.replace(/^[^\p{L}\p{N}]+/u, ""))[0] ?? "")
    .filter(Boolean)
    .slice(0, 2)
    .join("")
    .toUpperCase();
  return initials || "?";
}

/** A dark two-tone gradient that is always the same for the same title. */
export function posterGradient(title: string): string {
  const h = hash(title.trim().toLowerCase());
  const hue = h % 360;
  const shift = 30 + ((h >>> 9) % 50);
  const angle = 135 + ((h >>> 16) % 60);
  return `linear-gradient(${angle}deg, hsl(${hue} 58% 34%) 0%, hsl(${(hue + shift) % 360} 62% 14%) 100%)`;
}

/** The title as it is alphabetised on a shelf: without a leading article. */
export function sortableTitle(title: string): string {
  return words(title).join(" ");
}
