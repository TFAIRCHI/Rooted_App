type Excerpt = { location: string; text: string };
const words = (value: string) => value.toLowerCase().match(/[\p{L}\p{N}]{3,}/gu) ?? [];

// Authority is already resolved before ranking. Keep the exact locations on each excerpt.
export function relevantExcerpts(task: string, excerpts: Excerpt[], limit = 2) {
  const query = new Set(words(task));
  const explicit = [...task.matchAll(/\b(page|slide)\s+(\d{1,3})\b/gi)].map(match => match[1]!.toLowerCase() + ' ' + Number(match[2]));
  return excerpts.map((excerpt, index) => {
    const terms = new Set(words(excerpt.text));
    return { excerpt, index, score: [...query].filter(term => terms.has(term)).length
      + (explicit.includes(excerpt.location.toLowerCase()) ? 100 : 0) };
  }).sort((a, b) => b.score - a.score || a.index - b.index)
    .slice(0, limit).sort((a, b) => a.index - b.index)
    .map(({ excerpt }) => ({ ...excerpt, text: excerpt.text.slice(0, 1000) }));
}
