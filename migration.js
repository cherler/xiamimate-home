// Compatibility for bookmarks on the former server. Never redirect API calls,
// never carry old account tokens or real stock IDs into public demo data.
export function migrationTarget(pathname, search = '', hash = '') {
  const root = 'https://cherler.github.io/';
  const path = pathname.replace(/\/{2,}/g, '/');
  if (/\/(api|v1|ai)(\/|$)/.test(path)) return null;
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
}
