/*!
 * Jitsu tracking widget loader.
 *
 *   <div data-jitsu-tracking="JT-1004" data-lang="en" data-theme="auto"></div>
 *   <script async src="https://track.jitsu.example/widget.js"></script>
 *
 * Each element becomes an <iframe> that renders the widget from Jitsu's origin. The iframe is
 * what isolates styles in both directions: the host's CSS cannot reach the widget, and the
 * widget's CSS cannot leak into the host. The only styles applied to the host page are inline
 * styles on the <iframe> element itself, marked !important so host rules like
 * `iframe { border: 5px solid red !important }` cannot distort it either.
 *
 * Plain ES5, no build step and no dependencies: it runs on any host page as-is.
 */
(function () {
  'use strict';
  if (window.JitsuTracking) return; // loaded twice

  var script = document.currentScript || document.querySelector('script[src*="widget.js"]');
  if (!script || !script.src) {
    console.error('[jitsu-tracking] load widget.js with a classic <script src="..."> tag');
    return;
  }
  var ORIGIN = new URL(script.src, window.location.href).origin;
  var CODE = /^JT-\d+$/i;
  var frames = [];

  function important(el, styles) {
    for (var key in styles) el.style.setProperty(key, styles[key], 'important');
  }

  function mount(element) {
    if (!element || element.getAttribute('data-jitsu-mounted') === 'true') return;
    var code = (element.getAttribute('data-jitsu-tracking') || '').trim().toUpperCase();
    if (!CODE.test(code)) {
      console.warn('[jitsu-tracking] invalid tracking code:', code);
      return;
    }
    var lang = element.getAttribute('data-lang');
    var theme = element.getAttribute('data-theme'); // light (default) | dark | auto
    var src = ORIGIN + '/embed.html?code=' + encodeURIComponent(code);
    if (lang) src += '&lang=' + encodeURIComponent(lang);
    if (theme) src += '&theme=' + encodeURIComponent(theme);

    var iframe = document.createElement('iframe');
    iframe.src = src;
    iframe.title = element.getAttribute('data-title') || 'Package tracking ' + code;
    iframe.setAttribute('loading', 'lazy');
    iframe.setAttribute('referrerpolicy', 'strict-origin-when-cross-origin');
    important(iframe, {
      display: 'block',
      width: '100%',
      'max-width': '100%',
      'min-width': '0',
      height: '260px',
      border: '0',
      margin: '0',
      padding: '0',
      background: 'transparent',
      'box-shadow': 'none',
      transform: 'none',
      // Must match the widget document's scheme, or browsers paint an opaque backdrop.
      'color-scheme': theme === 'dark' ? 'dark' : theme === 'auto' ? 'light dark' : 'light',
      filter: 'none',
      opacity: '1',
      visibility: 'visible',
      'max-height': 'none',
      'min-height': '0',
    });

    element.textContent = '';
    element.appendChild(iframe);
    element.setAttribute('data-jitsu-mounted', 'true');
    frames.push(iframe);
  }

  // The widget reports its content height so the iframe fits it exactly.
  window.addEventListener('message', function (event) {
    if (event.origin !== ORIGIN) return;
    var data = event.data;
    if (!data || data.type !== 'jitsu-tracking:resize' || typeof data.height !== 'number') return;
    for (var i = 0; i < frames.length; i++) {
      if (frames[i].contentWindow === event.source) {
        important(frames[i], { height: Math.max(80, Math.ceil(data.height)) + 'px' });
      }
    }
  });

  function mountAll() {
    var elements = document.querySelectorAll('[data-jitsu-tracking]');
    for (var i = 0; i < elements.length; i++) mount(elements[i]);
  }

  // Public API for single-page hosts that add elements later.
  window.JitsuTracking = { mount: mount, mountAll: mountAll };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mountAll);
  else mountAll();
})();
