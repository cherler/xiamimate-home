// Shared by the ECS director and the browser. A score contains data, never executable motion.
export const cardIds = ['guard', 'games', 'chaoshengli', 'crossborder', 'putian-voice', 'astrolabe', 'atlas', 'cslab', 'model-lab'];
export const landmarks = ['logo', 'coffee', 'filters', 'blog', 'github', 'about', 'footer'];
const moods = ['bold', 'shy', 'curious', 'playful'];

function destination(lead, kind, to) {
  if (kind === 'explore') return landmarks.includes(to);
  return ['visit', 'hide', 'chase', 'swap'].includes(kind) && cardIds.includes(to) && lead !== to;
}

// The client sends only the last few exchanges and a coarse rest level per actor.
function readRecess(value, cast) {
  if (!Array.isArray(value?.energy) || value.energy.length !== cast.length
    || value.energy.some(n => !Number.isInteger(n) || n < 0 || n > 4)
    || !Array.isArray(value.recent) || value.recent.length > 3) return null;
  const recent = [];
  for (const event of value.recent) {
    if (!event || !['done', 'caught'].includes(event.result)) return null;
    const { lead, kind, to, result } = event;
    if (kind === 'greet') {
      if (value.guests !== true || !landmarks.includes(lead) || !cardIds.includes(to)) return null;
    } else if (!cardIds.includes(lead) || !destination(lead, kind, to)) return null;
    recent.push({ lead, kind, to, result });
  }
  return { energy: [...value.energy], recent, ...(value.guests === true ? { guests: true } : {}) };
}

export function readStage(input) {
  if (!input || !['row', 'column'].includes(input.axis) || !Array.isArray(input.cast)
    || input.cast.length < 1 || input.cast.length > 3 || !Array.isArray(input.recent) || input.recent.length > 5) return null;
  const { cast } = input;
  if (cast.some((id, i) => !cardIds.includes(id) || (i && cardIds.indexOf(id) <= cardIds.indexOf(cast[i - 1])))) return null;
  const recent = [];
  for (const row of input.recent) {
    if (!row || !cardIds.includes(row.lead) || typeof row.plan !== 'string' || !/^[a-f0-9]{12}$/.test(row.plan)) return null;
    recent.push({ lead: row.lead, plan: row.plan });
  }
  const stage = { cast: [...cast], axis: input.axis, recent };
  if (input.recess !== undefined) {
    stage.recess = readRecess(input.recess, cast);
    if (!stage.recess) return null;
  }
  return stage;
}

function numberWithin(value, low, high) {
  return Number.isFinite(value) ? Math.min(high, Math.max(low, value)) : null;
}

export function readScore(raw, cast, reject = () => null) {
  if (!Array.isArray(raw?.scenes) || raw.scenes.length !== cast.length) return reject('count');
  const scenes = [], seen = new Set();
  for (const scene of raw.scenes) {
    if (!scene || !cast.includes(scene.lead) || seen.has(scene.lead)) return reject('lead');
    const { lead, partner, intent } = scene;
    if (typeof intent !== 'string' || !/^[\p{Script=Han}]{1,12}$/u.test(intent)) return reject('intent');
    if (partner !== null && (!cast.includes(partner) || Math.abs(cast.indexOf(lead) - cast.indexOf(partner)) !== 1)) return reject('neighbor');
    const ms = numberWithin(scene.ms, 1500, 3400), rest = numberWithin(scene.rest, 6, 16);
    if (ms === null || rest === null || !Array.isArray(scene.beats) || scene.beats.length < 2 || scene.beats.length > 8) return reject('timing');
    const beats = [];
    const fractional = scene.beats.every(b => Array.isArray(b) && b[0] >= 0 && b[0] <= 1);
    for (const beat of scene.beats) {
      if (!Array.isArray(beat) || beat.length !== 7 || !beat.every(Number.isFinite)) return reject('beat');
      const [time, ...values] = beat, at = fractional ? time * 100 : time;
      if (at === 0 || at === 100) continue; // The renderer supplies its own neutral endpoints.
      if (at <= (beats.at(-1)?.[0] ?? 0) || at > 100) return reject('order');
      beats.push([at, ...values.map((n, i) => !partner && i >= 3 ? 0 : numberWithin(n, -3, 3))]);
    }
    if (!beats.some(b => b.slice(1).some(n => n !== 0))) return reject('still');
    const line = typeof scene.line === 'string' && /^[\p{Script=Han}A-Za-z0-9，。！？、…～ ]{1,10}$/u.test(scene.line.trim())
      ? scene.line.trim() : '';
    seen.add(lead);
    const clean = { lead, partner, intent, line, ms, rest, beats };
    const play = scene.play;
    if (play && destination(lead, play.kind, play.to) && moods.includes(play.mood)) {
      clean.play = { kind: play.kind, to: play.to, mood: play.mood };
    }
    // Reverse invitations are independent of a card's own play. The addressee
    // is always the scene lead. Never take links, labels or selectors from AI.
    const guest = scene.guest;
    if (guest && landmarks.includes(guest.from) && moods.includes(guest.mood)) {
      clean.guest = { from: guest.from, mood: guest.mood };
    }
    scenes.push(clean);
  }
  return scenes;
}
