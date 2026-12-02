/**
 * Ranked character-name search for Add Character.
 *
 * Rule stack (higher wins; non-matches are dropped):
 * 1. Every query word must appear in the name (AND).
 * 2. Exact full-name match.
 * 3. Name starts with the full query.
 * 4. Query words match leading name tokens (given-name bias).
 * 5. Exact token matches beat substring-in-token.
 * 6. Fewer leftover name words beat longer compounds
 *    ("Frodo Baggins" > "Lotho Sackville-Baggins" for "baggins").
 * 7. Alphabetical tie-break.
 */

function normalize(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[-_/]+/g, ' ')
    .replace(/[^a-z0-9 ]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function tokens(s: string): string[] {
  return normalize(s).split(' ').filter(Boolean);
}

export function scoreCharacterName(name: string, query: string): number {
  const q = normalize(query);
  if (!q) {
    return -1;
  }
  const n = normalize(name);
  const qTokens = tokens(q);
  const nTokens = tokens(n);
  if (!qTokens.length || !nTokens.length) {
    return -1;
  }

  // 1. AND — every query word must appear somewhere in the name.
  for (const qt of qTokens) {
    if (!nTokens.some(nt => nt === qt || nt.startsWith(qt) || nt.includes(qt))) {
      return -1;
    }
  }

  let score = 0;

  // 2. Exact full name
  if (n === q) {
    score += 10_000;
  }

  // 3. Prefix of full name string
  if (n.startsWith(q)) {
    score += 3_000;
  }

  // 4–5. Per-query-token quality, with leading-token bias
  for (let qi = 0; qi < qTokens.length; qi++) {
    const qt = qTokens[qi];
    let best = 0;
    let bestIdx = -1;
    for (let ni = 0; ni < nTokens.length; ni++) {
      const nt = nTokens[ni];
      let local = 0;
      if (nt === qt) {
        local = 400;
      } else if (nt.startsWith(qt)) {
        local = 250;
      } else if (nt.includes(qt)) {
        local = 80;
      }
      if (local > best) {
        best = local;
        bestIdx = ni;
      }
    }
    if (bestIdx === 0) {
      best += 120; // given-name / leading token
    } else if (bestIdx === nTokens.length - 1) {
      best += 40; // surname-ish
    }
    // Prefer query token i aligning near name token i
    if (bestIdx === qi) {
      best += 60;
    }
    score += best;
  }

  // 6. Prefer tighter names (fewer unmatched extra words)
  const extra = Math.max(0, nTokens.length - qTokens.length);
  score -= extra * 70;
  // Slight preference for shorter display names overall
  score -= Math.min(n.length, 80);

  return score;
}

/** Names matching `query`, best first (empty query → []). */
export function searchCharacterNames(
  names: string[],
  query: string,
  limit = 8,
): string[] {
  const q = query.trim();
  if (!q) {
    return [];
  }
  return names
    .map(name => ({name, score: scoreCharacterName(name, q)}))
    .filter(r => r.score >= 0)
    .sort((a, b) => b.score - a.score || a.name.localeCompare(b.name))
    .slice(0, limit)
    .map(r => r.name);
}
