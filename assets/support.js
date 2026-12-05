/* HTML/CSS open and switch the panel even if this optional enhancement is delayed. */
(() => {
  const overlay = document.getElementById('support');
  const entries = [...document.querySelectorAll('[data-support-open]')];
  if (!overlay || !entries.length) return;
  const shell = document.querySelector('.app-shell');
  const closeLink = overlay.querySelector('.support-close');
  let opener = entries[0];

  function open(entry = opener) {
    opener = entry;
    overlay.classList.add('is-open');
    document.documentElement.classList.add('support-is-open');
    if (shell) shell.inert = true;
    closeLink.focus({ preventScroll: true });
  }

  function close(restoreFocus = true) {
    overlay.classList.remove('is-open');
    if (location.hash === '#support') {
      // Fragment navigation also clears CSS :target after an early, script-free open.
      location.replace('#site-footer');
    }
    document.documentElement.classList.remove('support-is-open');
    if (shell) shell.inert = false;
    if (restoreFocus) opener.focus({ preventScroll: true });
  }

  for (const entry of entries) {
    entry.addEventListener('click', (event) => {
      if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      open(entry);
    });
  }
  for (const link of overlay.querySelectorAll('[data-support-close]')) {
    link.addEventListener('click', (event) => {
      event.preventDefault();
      close();
    });
  }
  document.addEventListener('keydown', (event) => {
    if (!overlay.classList.contains('is-open')) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      close();
    } else if (event.key === 'Tab') {
      const first = closeLink;
      const last = overlay.querySelector('input:checked');
      if (!overlay.contains(document.activeElement) || document.activeElement === overlay) {
        event.preventDefault();
        (event.shiftKey ? last : first).focus();
      } else if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }
  });
  window.addEventListener('hashchange', () => {
    if (location.hash === '#support') open();
    else close(false);
  });
  if (location.hash === '#support') open();
})();
