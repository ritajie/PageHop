(() => {
  const menu = document.getElementById('language-menu');
  const toggle = document.getElementById('language-toggle');
  const list = document.getElementById('language-options');
  const control = document.getElementById('language');
  const options = [...list.querySelectorAll('button')];

  function show(open) {
    list.hidden = !open;
    toggle.setAttribute('aria-expanded', String(open));
  }
  menu.addEventListener('pointerenter', event => {
    if (event.pointerType === 'mouse') show(true);
  });
  menu.addEventListener('pointerleave', () => {
    if (!list.contains(document.activeElement)) show(false);
  });
  toggle.addEventListener('click', () => show(list.hidden));
  menu.addEventListener('focusout', event => {
    if (!menu.contains(event.relatedTarget)) show(false);
  });
  document.addEventListener('click', event => {
    if (!menu.contains(event.target)) show(false);
  });
  menu.addEventListener('keydown', event => {
    if (event.key === 'Escape') {
      show(false);
      toggle.focus({ preventScroll: true });
    } else if (['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) {
      event.preventDefault();
      const index = options.indexOf(document.activeElement);
      const next = event.key === 'Home' ? 0 : event.key === 'End' ? options.length - 1
        : (index + (event.key === 'ArrowDown' ? 1 : -1) + options.length) % options.length;
      show(true);
      options[index < 0 && event.key === 'ArrowUp' ? options.length - 1 : next].focus();
    }
  });
  for (const option of options) {
    option.addEventListener('click', () => {
      // Reuse the site's existing language preference and translation flow.
      control.value = option.dataset.language;
      control.dispatchEvent(new Event('change', { bubbles: true }));
      show(false);
      toggle.focus({ preventScroll: true });
    });
  }
  window.__pageHopLocale.subscribe(lang => {
    for (const option of options) {
      option.setAttribute('aria-pressed', String(option.dataset.language === lang));
    }
  });
})();
