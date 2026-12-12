import { readFileSync } from 'node:fs';
import { character } from '../assets/characters.mjs';
import { landmarks, readStage as validateStage, readScore as validateScore } from '../assets/card-score.mjs';

// Read the trusted static template once at deploy/startup. Nothing in a
// visitor request can add a card, rewrite a title or supply a model prompt.
export function rosterFrom(html) {
  const characters = Object.create(null);
  for (const [, attrs, body] of html.matchAll(/<article\b([^>]*)>([\s\S]*?)<\/article>/g)) {
    if (!/\bclass="[^"]*\bapp-card\b/.test(attrs)) continue;
    const id = attrs.match(/\bdata-key="([a-z][a-z0-9-]{0,47})"/)?.[1];
    const title = body.match(/<h2\b[^>]*class="card-title"[^>]*>([^<]+)<\/h2>/)?.[1].trim();
    if (!id || !title || landmarks.includes(id) || Object.hasOwn(characters, id)) {
      throw new Error('Invalid or duplicate gallery card: ' + id);
    }
    characters[id] = title + '。' + character(id).bio;
  }
  const ids = Object.keys(characters);
  if (!ids.length) throw new Error('Empty cast');
  return {
    ids, characters,
    readStage: input => validateStage(input, ids),
    readScore: (raw, cast, reject) => validateScore(raw, cast, ids, reject),
  };
}

export const { ids: cardIds, characters, readStage, readScore } =
  rosterFrom(readFileSync(new URL('../index.html', import.meta.url), 'utf8'));
