import { createServer } from 'node:http';
import { createHash, randomInt } from 'node:crypto';
import { readFileSync, writeFileSync, renameSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { readStage } from './roster.mjs';
import { compose, model } from './minimax.mjs';

const origins = new Set(['https://xiamimate.com', 'https://www.xiamimate.com', 'https://cherler.github.io',
  'http://127.0.0.1:8769', 'http://localhost:8769']);
const hour = 3600000, day = 24 * hour;
const dayInBeijing = now => new Date(now + 8 * hour).toISOString().slice(0, 10);
const prefix = '/api/home/cards/';

class Fault extends Error {
  constructor(status, code, retry = 0) { super(code); this.status = status; this.retry = retry; }
}

async function readBody(req) {
  const parts = [];
  let size = 0;
  for await (const chunk of req.iterator({ destroyOnReturn: false })) {
    size += chunk.length;
    if (size > 4096) throw new Fault(413, 'too_large');
    parts.push(chunk);
  }
  let input;
  try { input = JSON.parse(Buffer.concat(parts).toString()); } catch { throw new Fault(400, 'invalid_json'); }
  const stage = readStage(input);
  if (!stage) throw new Fault(400, 'invalid_stage');
  return stage;
}

// Share the same small cache across visitors. Among unseen variants prefer
// invitations that are possible now, even if another version is more recent.
function compatiblePlans(plans, stage) {
  const current = stage.recess?.execution;
  if (!current || plans.length < 2) return plans;
  if (current.wishes) {
    const fresh = plans.filter(p=>p.wishes.every(w=>!current.outcomes.some(e=>
      e.kind==='wish' && e.lead===w.lead && e.to===w.partner && e.want===w.want)));
    return fresh.length ? fresh : plans;
  }
  const scores = plans.map(plan => {
    let score = 0;
    for (const { lead, play, guest, story } of plan.scenes) {
      if (story && current.paper && !current.outcomes.some(e => e.kind === 'paper'
        && e.lead === lead && e.to === story.to && e.reply === story.reply)) score += story.join ? 4 : 2;
      if (guest && current.visitors.includes(guest.from)) score++;
      if (!play) continue;
      const options = current.options[stage.cast.indexOf(lead)];
      if (options?.some(([kind, to]) => kind === play.kind && to === play.to)) score += 2;
      if (current.outcomes.some(e => e.lead === lead && e.to === play.to && e.kind === play.kind
        && e.result !== 'done')) score -= 2;
    }
    return score;
  });
  const best = Math.max(...scores);
  return plans.filter((_,i) => scores[i] === best);
}

export function createDirector({ file, key, limit = 48, generate = compose, now = Date.now }) {
  const unlimited = limit === 'unlimited';
  if (!unlimited && (!Number.isSafeInteger(limit) || limit < 0)) throw new Error('Invalid daily limit');
  let store = { date: '', used: 0, plans: [] };
  try {
    store = JSON.parse(readFileSync(file, 'utf8'));
    if (!Number.isSafeInteger(store.used) || store.used < 0 || !Array.isArray(store.plans)) throw new Error('Invalid director state');
  } catch (error) { if (error.code !== 'ENOENT') throw error; }
  const pending = new Map();
  const visitors = new Map(), active = new Set();
  let backoffUntil = 0;
  function save() {
    writeFileSync(file + '.tmp', JSON.stringify(store), { mode: 0o600 });
    renameSync(file + '.tmp', file);
  }
  const usedToday = () => store.date === dayInBeijing(now()) ? store.used : 0;
  function reserve() {
    const date = dayInBeijing(now()), used = store.date === date ? store.used : 0;
    if (!unlimited && used >= limit) throw new Fault(429, 'daily_limit', 300);
    store.date = date;
    store.used = used + 1;
    save();
  }

  async function plan(stage, address) {
    const execution = stage.recess?.execution;
    const prefix = execution?.paper ? 'paper/' + execution.mode + '/' + execution.paper.join(',') + '/'
      : execution ? 'execution/' + execution.mode + '/'
      : stage.recess?.guests ? 'guests/' : stage.recess ? 'yard/' : '';
    const field = execution?.wishes ? 'wishes' : 'scenes';
    const version = execution?.wishes ? 'wishes/' + execution.mode + '/' :
      (execution?.motives ? 'motives/' : '') + (execution?.relaxed ? 'relaxed/' : '') +
      (execution?.props ? 'props/' : '') + prefix;
    const at = now(), stageKey = version + stage.axis + '/' + stage.cast.join(',');
    const previous = new Set(stage.recent.map(scene => scene.plan));
    const matches = store.plans.filter(p => p.stageKey === stageKey && p.model === model && at - p.created < 7 * day);
    const fresh = compatiblePlans(matches.filter(p => at - p.created < 6 * hour && !previous.has(p.id)), stage);
    const deliver = (p, delivery) => ({ id: p.id, model: p.model, created: p.created, delivery, [field]: p[field] });
    if (fresh.length) return deliver(fresh[randomInt(fresh.length)], 'cached');
    const latest = matches.at(-1);
    const cachedOr = error => {
      if (!latest) throw error;
      const unseen = matches.filter(p => !previous.has(p.id));
      return deliver(compatiblePlans(unseen.length ? unseen : matches, stage).at(-1), 'reused');
    };
    if (pending.has(stageKey)) {
      try { return deliver(await pending.get(stageKey), 'shared'); }
      catch { return cachedOr(new Fault(503, 'director_unavailable', 30)); }
    }
    if (!key) return cachedOr(new Fault(503, 'not_configured', 120));
    if (latest && at - latest.created < 60000) return deliver(latest, 'reused');
    if (!unlimited && usedToday() >= limit) return cachedOr(new Fault(429, 'daily_limit', 300));
    if (at < backoffUntil || pending.size >= 2) return cachedOr(new Fault(429, 'busy', 25));
    if (unlimited) {
      // Same-stage requests have already coalesced. Leave room for other visitors.
      if (active.has(address)) return cachedOr(new Fault(429, 'busy', 2));
      active.add(address);
    } else {
      for (const [ip, visitor] of visitors) if (visitor.until <= at) visitors.delete(ip);
      const visitor = visitors.get(address) || { until: at + 300000, used: 0 };
      if (visitor.used >= 8) return cachedOr(new Fault(429, 'local_limit', Math.ceil((visitor.until - at) / 1000)));
      visitor.used++;
      visitors.set(address, visitor);
    }

    const work = (async () => {
      const recent = stage.recent.flatMap(row => {
        const previous = store.plans.find(p => p.id === row.plan);
        return previous?.[field]?.filter(scene => scene.lead === row.lead) || [];
      });
      const context = { ...stage, recent };
      const signal = AbortSignal.timeout(23000);
      reserve();
      let scenes;
      try { scenes = await generate(context, key, { signal }); }
      catch (error) {
        if (latest || !/^upstream_(format|score_[a-z]+)$/.test(error.message) || now() - at > 16500) throw error;
        reserve(); // A cold start can repair one invalid score within the same deadline.
        scenes = await generate(context, key, { signal, repair: error.message.replace('upstream_', '') });
      }
      const id = createHash('sha256').update(JSON.stringify([stageKey, scenes])).digest('hex').slice(0, 12);
      const result = { id, stageKey, model, created: now(), [field]:scenes };
      const keep = new Set(matches.filter(p => p.id !== id).slice(-2).map(p => p.id));
      store.plans = store.plans.filter(p => now() - p.created < 7 * day
        && (p.stageKey !== stageKey || keep.has(p.id))).slice(-119);
      store.plans.push(result);
      save();
      return result;
    })();
    pending.set(stageKey, work);
    try { return deliver(await work, 'generated'); }
    catch (error) {
      if (error instanceof Fault) return cachedOr(error);
      backoffUntil = now() + 25000;
      const code = /^upstream_(?:http_\d{3}|empty|format|incomplete|score_[a-z]+)$/.test(error.message) ? error.message : 'provider_unavailable';
      console.warn('Card director:', code);
      return cachedOr(new Fault(503, 'director_unavailable', 30));
    } finally { pending.delete(stageKey); active.delete(address); }
  }

  return createServer({ requestTimeout: 10000, headersTimeout: 8000 }, async (req, res) => {
    const send = (status, obj) => { if (!res.destroyed) res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' }).end(JSON.stringify(obj)); };
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Vary', 'Origin');
    try {
      if (req.url !== prefix + 'plan' && req.url !== prefix + 'status') throw new Fault(404, 'not_found');
      const origin = req.headers.origin;
      if (origin && !origins.has(origin)) throw new Fault(403, 'origin');
      if (origin) res.setHeader('Access-Control-Allow-Origin', origin);
      if (req.url === prefix + 'status' && req.method === 'GET') {
        const used = usedToday();
        send(200, { model, configured: !!key, unlimited, usedToday: used,
          dailyLimit: unlimited ? null : limit, remaining: unlimited ? null : Math.max(0, limit - used) }); return;
      }
      if (req.url !== prefix + 'plan' || !['OPTIONS', 'POST'].includes(req.method)) throw new Fault(405, 'method');
      if (!origin) throw new Fault(403, 'origin');
      res.setHeader('Access-Control-Expose-Headers', 'Retry-After');
      if (req.method === 'OPTIONS') {
        res.writeHead(204, { 'Access-Control-Allow-Methods': 'POST', 'Access-Control-Allow-Headers': 'Content-Type', 'Access-Control-Max-Age': '600' }).end(); return;
      }
      if (req.headers['content-type']?.split(';')[0].trim() !== 'application/json') throw new Fault(415, 'content_type');
      send(200, await plan(await readBody(req), req.headers['x-real-ip'] || req.socket.remoteAddress));
    } catch (error) {
      if (error.retry) res.setHeader('Retry-After', String(error.retry));
      send(error instanceof Fault ? error.status : 503, { error: error instanceof Fault ? error.message : 'unavailable' });
    } finally { if (!req.complete) req.resume(); }
  });
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  createDirector({ file: join(process.env.STATE_DIRECTORY || '.', 'director-state.json'),
    key: process.env.MINIMAX_API_KEY, limit: process.env.CARD_DAILY_LIMIT === 'unlimited'
      ? 'unlimited' : Number(process.env.CARD_DAILY_LIMIT ?? 48) }).listen(7863, '127.0.0.1');
}
