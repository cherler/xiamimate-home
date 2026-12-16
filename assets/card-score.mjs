// Shared by the ECS director and the browser. A score contains data, never executable motion.
export const landmarks = ['logo', 'coffee', 'filters', 'blog', 'github', 'about', 'footer'];
const moods = ['bold', 'shy', 'curious', 'playful'];
export const gestures = ['dash', 'shield', 'peek', 'listen', 'balance', 'echo'];
const motives = ['practice', 'entice', 'notice', 'care', 'race'];

// The item and its owner are resolved on the page, never supplied by a model.
function isProp(kind, partner) {
  return kind === 'show' || (!!partner && (kind === 'borrow' || kind === 'tease'));
}

function destination(lead, kind, to, cardIds) {
  if (kind === 'explore') return landmarks.includes(to);
  return ['visit', 'hide', 'chase', 'swap'].includes(kind) && cardIds.includes(to) && lead !== to;
}

// One invitation, at most one named substitute or extra pass. A refusal
// without a substitute leaves the plane with its original owner.
export function readStory(lead, proposal, ids, seated = true) {
  if (!proposal || !ids.includes(lead)) return null;
  const { to, reply, end, join } = proposal;
  const beside = (a, b) => ids.includes(b) && a !== b
    && (!seated || Math.abs(ids.indexOf(a) - ids.indexOf(b)) === 1);
  if (!beside(lead, to) || !['accept', 'decline', 'relent'].includes(reply)
    || !['keep', 'return', 'pass'].includes(end)) return null;
  const refused = reply === 'decline';
  if ((refused && end !== 'keep') || (end === 'pass' && join == null)) return null;
  if (join != null && ((!refused && end !== 'pass') || join === lead || join === to
    || !beside(refused ? lead : to, join))) return null;
  return { to, reply, end, ...(join && { join }) };
}

export function paperOwner(lead, { to, reply, end, join }) {
  if (reply === 'decline') return join ?? lead;
  return end === 'pass' ? join : end === 'return' ? lead : to;
}

const solitary = ['rest','practice','explore'];
const social = ['curiosity','company','play','care','mischief'];

// A wish names a need and an optional companion. It cannot choose the
// companion's response, a route, a timeline or text to render.
export function readWishes(raw, cast, reject = () => null) {
  if (!Array.isArray(raw?.wishes) || raw.wishes.length > Math.min(2,cast.length)) return reject('wishes');
  const result = [];
  for (const {lead, partner, want} of raw.wishes.map(w=>w ?? {})) {
    if (!cast.includes(lead) || result.some(w=>w.lead===lead)) return reject('lead');
    if (partner===null ? !solitary.includes(want)
      : !social.includes(want) || !cast.includes(partner) || lead===partner) return reject('wish');
    result.push({lead,partner,want});
  }
  return result;
}

function readOutcome(event, ids) {
  if (!event) return null;
  const { lead, to, kind, result, reason, actual } = event;
  if (kind==='bond') {
    if (!['helped','borrowed','mistaken','guarded','withdrew','thanked'].includes(result)
      || lead===to || (!ids.includes(lead) && !(lead==='coffee' && result==='helped'))
      || (!ids.includes(to) && !(to==='coffee' && result==='thanked'))) return null;
    return {kind,lead,to,result};
  }
  if (kind==='wish') {
    const {want}=event;
    if (!readWishes({wishes:[{lead,partner:to,want}]},ids)
      || !['done','waiting','abandoned','interrupted','unanswered','quiet'].includes(result)
      || (result==='unanswered' && !to) || (result==='done' && want==='rest')) return null;
    return {kind,lead,to,want,result};
  }
  if (kind === 'paper') {
    // The previous row may have moved or left the viewport.
    const story = readStory(lead, event, ids, false);
    if (!story || reason !== undefined || actual !== undefined) return null;
    const { owner } = event;
    const held = story.reply === 'decline' ? lead : to;
    const planned = paperOwner(lead, story);
    if (result === 'interrupted' ? owner !== undefined
      : result === 'done' ? owner !== planned
      : result !== 'adapted' || owner !== held || owner === planned) return null;
    return { lead, kind, ...story, result, ...(owner && { owner }) };
  }
  const scene = kind === 'scene';
  if (kind === 'greet') {
    if (!landmarks.includes(lead) || !ids.includes(to)) return null;
  } else if (!ids.includes(lead) || (scene ? to !== null && (!ids.includes(to) || lead === to)
    : !destination(lead, kind, to, ids))) return null;
  const clean = { lead, kind, to, result };
  if (event.prop !== undefined) {
    if (!scene || !isProp(event.prop, to) || !['done', 'interrupted', 'adapted'].includes(result)
      || reason === 'distance') return null;
    clean.prop = event.prop;
  }
  if (result === 'redirected') {
    if (!['visit', 'explore', 'greet'].includes(kind) || !ids.includes(actual) || actual === lead || actual === to) return null;
    clean.actual = actual;
  } else if (actual !== undefined) return null;
  if (result === 'adapted') {
    if (scene ? !to || !['axis', 'distance'].includes(reason)
      : !reason || { visit: 'wave', chase: 'dash', hide: 'peek' }[kind] !== reason) return null;
    clean.reason = reason;
  } else if (scene && result === 'skipped') {
    if (!['expired', 'unavailable'].includes(reason) && !(to && reason === 'unanswered')) return null;
    clean.reason = reason;
  } else if (reason !== undefined || (!['done', 'interrupted'].includes(result)
    && (scene || !['redirected', 'deferred', 'caught'].includes(result)))) return null;
  return clean;
}

// Choices are ordered like the trusted cast. Never copy arbitrary object keys
// or visitor-supplied movement descriptions into a prompt.
function readExecution(data, cast, ids) {
  if (!data || !['compact', 'wide'].includes(data.mode) || !Array.isArray(data.options)
    || data.options.length !== cast.length || !Array.isArray(data.visitors) || data.visitors.length > landmarks.length
    || !data.visitors.every(id => landmarks.includes(id)) || !Array.isArray(data.outcomes) || data.outcomes.length > 4) return null;
  const options = [];
  for (const [i, row] of data.options.entries()) {
    if (!Array.isArray(row) || row.length > 5 || !row.every(pair => Array.isArray(pair) && pair.length === 2
      && destination(cast[i], pair[0], pair[1], ids))) return null;
    options.push(row.map(([kind, to]) => [kind, to]));
  }
  const outcomes = data.outcomes.map(e => readOutcome(e, ids));
  if (outcomes.includes(null)) return null;
  const { paper } = data;
  if (paper !== undefined && (!Array.isArray(paper) || paper.length < 2 || paper.length > cast.length
    || new Set(paper).size !== paper.length || !paper.every(id => cast.includes(id)))) return null;
  return { mode: data.mode, options, visitors: [...data.visitors], outcomes,
    ...(data.wishes === true && {wishes:true}),
    ...(paper && { paper: [...paper] }), ...(data.props === true && { props: true }),
    ...(data.relaxed === true && { relaxed: true, ...(data.motives === true && { motives:true }) }) };
}

function readRecess(value, cast, cardIds) {
  if (!Array.isArray(value?.energy) || value.energy.length !== cast.length
    || value.energy.some(n => !Number.isInteger(n) || n < 0 || n > 4)
    || !Array.isArray(value.recent) || value.recent.length > 3) return null;
  const recent = [];
  for (const event of value.recent) {
    if (!event || !['done', 'caught'].includes(event.result)) return null;
    const { lead, kind, to, result } = event;
    if (kind === 'greet') {
      if (value.guests !== true || !landmarks.includes(lead) || !cardIds.includes(to)) return null;
    } else if (!cardIds.includes(lead) || !destination(lead, kind, to, cardIds)) return null;
    recent.push({ lead, kind, to, result });
  }
  const clean = { energy: [...value.energy], recent, ...(value.guests === true ? { guests: true } : {}) };
  if (value.execution !== undefined) {
    clean.execution = readExecution(value.execution, cast, cardIds);
    if (!clean.guests || !clean.execution) return null;
  }
  return clean;
}

export function readStage(input, cardIds) {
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
    stage.recess = readRecess(input.recess, cast, cardIds);
    if (!stage.recess) return null;
  }
  return stage;
}

function numberWithin(value, low, high) {
  return Number.isFinite(value) ? Math.min(high, Math.max(low, value)) : null;
}

export function readScore(raw, cast, cardIds, reject = () => null, paper = [], relaxed = false) {
  const count = raw?.scenes?.length;
  if (!Array.isArray(raw?.scenes) || (relaxed ? count < 1 || count > Math.min(2,cast.length) : count !== cast.length)) {
    return reject('count');
  }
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
    if (relaxed && motives.includes(scene.motive) && (partner || ['practice','race'].includes(scene.motive))) {
      clean.motive = scene.motive;
    }
    if (gestures.includes(scene.gesture)) clean.gesture = scene.gesture;
    if (isProp(scene.prop, partner)) clean.prop = scene.prop;
    const story = readStory(lead, scene.story, paper, true);
    if (story) clean.story = story;
    const play = scene.play;
    if (play && destination(lead, play.kind, play.to, cardIds) && moods.includes(play.mood)) {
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
