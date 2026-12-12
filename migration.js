// A cached guard landing page may outlive the only published build.
const oldGuardPlayer = /^\/guard\/play\/([a-f0-9]{12})(?:\/index\.html|\/)?$/;

export function guardReplacement(pathname, version) {
  const previous = pathname.match(oldGuardPlayer);
  if (!previous || !/^[a-f0-9]{12}$/.test(version) || version === previous[1]) return null;
  return '/guard/play/' + version + '/';
}

// Compatibility for bookmarks on the former server. Never redirect API calls,
// never carry old account tokens or real stock IDs into public demo data.
export function migrationTarget(pathname, search = '', hash = '') {
  const root = 'https://cherler.github.io/';
  const path = pathname.replace(/\/{2,}/g, '/');
  if (/\/(api|v1|ai)(\/|$)/.test(path)) return null;
  if (oldGuardPlayer.test(path)) return '/guard/';
  if (/^\/model-lab(?:\/|$)/.test(path)) return root + 'xiamimate-model-lab/' + hash;
  if (/^\/stocks(?:\/|$)/.test(path)) return root + 'xiamimate-stock-lab/';
  if (/^\/cslab(?:\/|$)/.test(path)) {
    const sub = path.match(/^\/cslab\/(cards|explainer-live|explainer)(?:\/|$)/)?.[1];
    const params = new URLSearchParams(search);
    const exp = params.get('exp');
    return root + 'xiamimate-cs-lab/' + (sub ? sub + '/' : '') + (exp ? '?exp=' + encodeURIComponent(exp) : '');
  }
  if (/^\/atlas(?:\/|$)/.test(path)) return root + 'xiamimate-ai-atlas/' + path.replace(/^\/atlas\/?/, '') + hash;
  if (/^\/extension(?:\/|$)/.test(path)) return root + 'xiamimate-crossborder' + path;
  if (/^\/crossborder\/?$/.test(path)) return root + 'xiamimate-crossborder/';
  if (/^\/crossborder(?:\/|$)/.test(path)) return root + 'xiamimate-crossborder' + path + hash;
  if (/^\/portal\/(product|products|guide)\/?$/.test(path)) return root + 'xiamimate-crossborder/';
  return null;
}

if (typeof document !== 'undefined') {
  const configured = document.body.dataset.legacyPath;
  const target = migrationTarget(configured || location.pathname, location.search, location.hash);
  const entry = document.querySelector('[data-migration-entry]');
  if (target && entry) { entry.href = target; entry.hidden = false; }
  if (target === '/guard/' && !configured) {
    if (window.parent === window) {
      location.replace('/guard/?from=bookmark');
    } else {
      // Keep old embeds connected to their parent for save, audio and ready messages.
      fetch('/guard/art-release.json', {cache:'no-store'}).then(r => r.ok ? r.json() : null)
        .then(info => {
          const current = guardReplacement(location.pathname, info?.build);
          if (current) location.replace(current);
        }).catch(() => { /* The link above remains available offline. */ });
    }
  }
}
