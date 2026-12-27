/**
 * Name for a "Make a Copy" duplicate: "Name (copy)", then "Name (copy 2)", "Name (copy 3)", ...
 * whichever is not taken yet (case-insensitive). Copying a copy builds on the original name.
 */
export function copyName(name: string, existingNames: string[]): string {
  const base = name.replace(/ \(copy(?: \d+)?\)$/i, '').trim() || name.trim();
  const taken = new Set(existingNames.map((n) => n.trim().toLowerCase()));
  let candidate = `${base} (copy)`;
  for (let i = 2; taken.has(candidate.toLowerCase()); i++) candidate = `${base} (copy ${i})`;
  return candidate;
}
