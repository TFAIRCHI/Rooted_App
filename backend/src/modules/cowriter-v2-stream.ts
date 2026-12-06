// Never forward tool JSON or unclassified output. Wait for a complete sentence
// before displaying it so a later chunk cannot turn a fragment into an action claim.
const actionLanguage = /\b(?:sav\w*|publish\w*|schedul\w*|approv\w*|notif\w*|sent|send\w*|deliver\w*|commit\w*|delet\w*|remov\w*|creat\w*|chang\w*|updat\w*|edit\w*|mov\w*|assign\w*|appl\w*|complet\w*|execut\w*|submi\w*|cancel\w*|ready|done|queued|live|went|posted|finished|took|care|handled|told|emailed|texted|already|now)\b/i;

export function advisoryPreview(emit: (text: string) => void | Promise<void>) {
  let raw = '';
  let shown = 0;
  let stopped = false;
  return async (fragment: string) => {
    if (stopped) return;
    raw += fragment;
    if (raw.length > 24_000) { stopped = true; return; }
    const prefix = /^\s*\{\s*"kind"\s*:\s*"(respond|clarify)"\s*,\s*"text"\s*:\s*"/.exec(raw);
    if (!prefix) return;
    // Exclude control characters while allowing complete JSON escape sequences.
    // eslint-disable-next-line no-control-regex
    const value = /^(?:[^"\\\x00-\x1f]|\\(?:["\\/bfnrt]|u[\da-fA-F]{4}))*/.exec(raw.slice(prefix[0].length))?.[0] ?? '';
    const text = JSON.parse('"' + value + '"') as string;
    const sentences = text.matchAll(/[^.!?\n]+(?:[.!?](?=\s)|\n+)/g);
    for (const sentence of sentences) {
      const end = sentence.index + sentence[0].length;
      if (end <= shown) continue;
      const section = text.slice(shown, end);
      if (actionLanguage.test(section)) { stopped = true; return; }
      shown = end;
      if (section.trim()) await emit(text.slice(0, shown));
    }
  };
}
