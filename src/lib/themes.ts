/**
 * Lightweight, offline theme tagging for customer comments — no AI call, no cost, deterministic.
 * Works across business types (restaurant, salon, clinic, retail…) by matching broad topic words.
 * Sentiment comes from the star rating attached to the comment, not from guessing at the text.
 */
export const THEMES: { key: string; label: string; words: RegExp }[] = [
  { key: "service", label: "Service & staff", words: /\b(service|staff|waiter|waitress|server|team|manager|host|behaviou?r|polite|rude|friendly|helpful|attentive|ignored|attitude)\b/i },
  { key: "quality", label: "Food / product quality", words: /\b(food|taste|tasty|delicious|fresh|flavou?r|quality|dish|menu|coffee|dessert|cold|stale|bland|portion|product|treatment|result|haircut|massage)\b/i },
  { key: "ambience", label: "Ambience", words: /\b(ambien[cs]e|atmosphere|vibe|decor|music|noise|noisy|crowded|cozy|seating|interior|lighting|view|aesthetic)\b/i },
  { key: "clean", label: "Cleanliness", words: /\b(clean|cleanliness|hygien\w*|dirty|washroom|restroom|toilet|smell|neat|messy|dust\w*)\b/i },
  { key: "price", label: "Price & value", words: /\b(price|pricing|expensive|costly|cheap|value|worth|overpriced|affordable|bill|charges?|rates?|money)\b/i },
  { key: "speed", label: "Speed & waiting", words: /\b(wait\w*|slow|late|delay\w*|quick|fast|prompt|time|queue|took (too )?long)\b/i },
  { key: "location", label: "Location & parking", words: /\b(location|parking|easy to find|accessible|area|reach)\b/i },
];

export function tagThemes(text: string) {
  return THEMES.filter((t) => t.words.test(text)).map((t) => t.key);
}

export type ThemeStat = { key: string; label: string; positive: number; negative: number };

/** items: free-text comments with the star rating attached to them. */
export function summarizeThemes(items: { text: string; rating: number }[]): ThemeStat[] {
  const stats = new Map<string, ThemeStat>(THEMES.map((t) => [t.key, { key: t.key, label: t.label, positive: 0, negative: 0 }]));
  for (const item of items) {
    if (!item.text || item.text.trim().length < 3 || item.rating === 3) continue;
    for (const key of tagThemes(item.text)) {
      const s = stats.get(key)!;
      if (item.rating >= 4) s.positive++;
      else s.negative++;
    }
  }
  return [...stats.values()].filter((s) => s.positive + s.negative > 0).sort((a, b) => b.positive + b.negative - (a.positive + a.negative));
}
