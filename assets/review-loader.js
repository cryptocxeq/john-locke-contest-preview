(() => {
  'use strict';
  const query = new URLSearchParams(location.search);
  let remembered = false;
  try {
    remembered = sessionStorage.getItem('john-locke-copy-workbench-open') === '1';
  } catch { }
  if (!remembered && !['review', 'markup', 'edit'].some(mode => query.get(mode) === '1')) return;

  const loader = document.currentScript;
  for (const asset of JSON.parse(loader.dataset.assets)) {
    const url = new URL(asset, loader.src);
    if (url.pathname.endsWith('.css')) {
      const style = document.createElement('link');
      style.rel = 'stylesheet';
      style.href = url.href;
      document.head.append(style);
    } else {
      const script = document.createElement('script');
      script.async = false;
      script.src = url.href;
      document.head.append(script);
    }
  }
})();
