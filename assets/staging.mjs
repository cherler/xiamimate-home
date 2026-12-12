// Use the current silhouettes, not the original grid indices. A tilted card
// may lose a few pixels of alignment or leave extra space on its far side.
export function neighborGap(a, b, axis, gap) {
  const row = axis === 'row';
  const overlap = row ? Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top)
    : Math.min(a.right, b.right) - Math.max(a.left, b.left);
  const span = row ? Math.max(a.height, b.height) : Math.max(a.width, b.width);
  if (overlap < .68 * span) return null;
  const distance = row ? Math.max(a.left, b.left) - Math.min(a.right, b.right)
    : Math.max(a.top, b.top) - Math.min(a.bottom, b.bottom);
  const stride = row ? Math.min(a.width, b.width) : Math.min(a.height, b.height);
  if (distance < -.08 * stride || distance > gap + stride * .2) return null;
  return Math.max(0, Math.min(distance, gap));
}

export function sceneResult(entry, result, reason) {
  return { lead: entry.scene.lead, kind: 'scene', to: entry.scene.partner, result, ...(reason && { reason }) };
}

export function tripResult(plan, result, actual) {
  const { lead, kind, target } = plan;
  const event = { lead: lead.id, kind, to: target.id, result };
  if (result === 'adapted') event.reason = plan.short;
  if (result === 'done' && actual && actual.target.id !== target.id) {
    event.result = 'redirected';
    event.actual = actual.target.id;
  }
  return event;
}

// A patrol and its follow-ups can fill four slots before a new request.
// A response acknowledges only what was sent, never an intervening result.
export function createOutcomes() {
  const recent = [];
  let paper = null;
  return {
    add(event) {
      recent.push(event);
      if (recent.length > 4) recent.shift();
      if (event.kind === 'paper') paper = event;
    },
    snapshot() {
      return paper && !recent.includes(paper) ? [paper, ...recent.slice(-3)] : recent.slice();
    },
    confirm(sent) {
      if (sent.includes(paper)) paper = null;
    },
  };
}

// Each accepted scene leaves the queue exactly once. The stage owns it from
// then on, including when a pointer or a page transition interrupts it.
export function createQueue(report) {
  const items = [];
  function add(entries, now) {
    for (const entry of entries) {
      items.push({ ...entry, expires: now + 60000 });
    }
  }
  function clear() {
    for (const entry of items.splice(0)) report(sceneResult(entry, 'interrupted'));
  }
  function take(actors, gap, now, avoiding = () => false) {
    let wait = Infinity;
    for (let i = 0; i < items.length;) {
      const entry = items[i], { scene, axis } = entry;
      const lead = actors.find(a => a.id === scene.lead);
      const partner = scene.partner && actors.find(a => a.id === scene.partner);
      const missing = !lead || (scene.partner && (!partner || avoiding(scene.lead, scene.partner, now)));
      const waited = now - (entry.blockedAt ?? now);
      if (now >= entry.expires || (missing && waited >= 12000)) {
        items.splice(i, 1);
        report(sceneResult(entry, 'skipped', now >= entry.expires ? 'expired' : 'unavailable'));
        continue;
      }
      if (!missing) {
        let actual = axis;
        let room = partner ? neighborGap(lead.rect, partner.rect, axis, gap) : gap;
        if (room === null) {
          actual = axis === 'row' ? 'column' : 'row';
          room = neighborGap(lead.rect, partner.rect, actual, gap);
        }
        if (room !== null || waited >= 1800) {
          items.splice(i, 1);
          const adjustment = room === null ? 'distance' : actual !== axis ? 'axis' : null;
          return { entry, lead, partner, adjustment, axis: room === null ? axis : actual, gap: room ?? 0 };
        }
      }
      entry.blockedAt ??= now;
      wait = Math.min(wait, 1800, entry.expires - now, entry.blockedAt + 12000 - now);
      i++;
    }
    return { wait };
  }
  return { items, add, take, clear };
}
