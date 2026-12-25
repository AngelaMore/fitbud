// Splits what Josh says into lines of a subtitle.
export function lines(text, most) {
  const out = [''];
  for (const w of text.split(/\s+/).filter(Boolean)) { const last = out.at(-1); if (last && last.length + w.length + 1 > most) out.push(w); else out[out.length - 1] = last ? `${last} ${w}` : w; }
  return out;
}
