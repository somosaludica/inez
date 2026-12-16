/*
 * Página do fã (INEZ). Portado do plugin INES, sem mudar a regra:
 * - a página nunca segura a pessoa: o clique vai direto para /api/f/ir, que registra e redireciona;
 * - o pixel do navegador só dispara depois que o servidor confirma que é gente, com o mesmo
 *   event_id que o servidor manda pela API de Conversões (o Meta descarta a cópia);
 * - origem lida da própria URL (src, utm, fbclid): nada é pedido ao artista.
 */
(function () {
  var cfgEl = document.getElementById('inez-config');
  if (!cfgEl) return;
  var C = JSON.parse(cfgEl.textContent || '{}');
  var main = document.querySelector('[data-ines-main]');
  var API = { ola: '/api/f/ola', visita: '/api/f/visita', contato: '/api/f/contato' };
  C.t = '';

  function eid(prefix) {
    return prefix + '.' + Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
  }
  function clean(v) {
    v = String(v || '').toLowerCase();
    try { v = v.normalize('NFD').replace(/[\u0300-\u036f]/g, ''); } catch (e) {}
    return v.replace(/[^a-z0-9_-]+/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '').slice(0, 64);
  }
  (function () {
    var q;
    try { q = new URLSearchParams(location.search); } catch (e) { q = new URLSearchParams(''); }
    var src = q.get('src') || '';
    if (!src && q.get('utm_source')) { src = q.get('utm_source') + (q.get('utm_campaign') ? '-' + q.get('utm_campaign') : ''); }
    if (!src && q.get('fbclid')) { src = 'meta'; }
    if (!src && q.get('ttclid')) { src = 'tiktok'; }
    if (!src && q.get('gclid')) { src = 'google'; }
    src = clean(src) || 'direto';
    var med = (q.get('utm_medium') || '').toLowerCase();
    var paid = (!!q.get('fbclid') && med !== 'organic') || !!(q.get('gclid') || q.get('ttclid')) ||
      ['cpc', 'paid', 'paid-social', 'paid_social', 'ads', 'anuncio'].indexOf(med) > -1 ||
      /^(ads|anuncio|trafego)/.test(src);
    C.ctx = { source: src, paid: paid ? 1 : 0, campaign: (q.get('utm_campaign') || '').slice(0, 100), ad: (q.get('utm_content') || '').slice(0, 100) };
    C.fbclid = (q.get('fbclid') || '').replace(/[^A-Za-z0-9_-]/g, '');
  })();

  function ctx(o) {
    o = o || {};
    o.src = C.ctx.source;
    if (C.ctx.paid) { o.pd = 1; }
    if (C.ctx.campaign) { o.cp = C.ctx.campaign; }
    if (C.ctx.ad) { o.ad = C.ctx.ad; }
    o.t = C.t;
    return o;
  }
  function form(fields) {
    var body = new FormData();
    for (var k in fields) { body.append(k, fields[k]); }
    return body;
  }
  function post(url, fields) {
    var body = form(fields);
    try {
      if (!(navigator.sendBeacon && navigator.sendBeacon(url, body))) {
        fetch(url, { method: 'POST', body: body, keepalive: true, credentials: 'same-origin' });
      }
    } catch (e) {}
  }
  function withParams(href, params) {
    var u = href.split('#')[0];
    for (var k in params) {
      u = u.replace(new RegExp('([?&])' + k + '=[^&]*&?'), '$1').replace(/[?&]$/, '');
      if (params[k] === null || params[k] === '' || params[k] === undefined) { continue; }
      u += (u.indexOf('?') === -1 ? '?' : '&') + k + '=' + encodeURIComponent(params[k]);
    }
    return u;
  }
  var hasPixel = C.pixel && typeof window.fbq === 'function';
  var verdict = null;

  document.querySelectorAll('[data-ines-go]').forEach(function (a) {
    var base = withParams(a.getAttribute('href'), { src: C.ctx.source, pd: C.ctx.paid ? 1 : null, cp: C.ctx.campaign || null, ad: C.ctx.ad || null });
    a.setAttribute('href', base);
    a.setAttribute('data-base', base);
  });

  var ready = fetch(withParams(API.ola, { fbclid: C.fbclid || null }), { credentials: 'same-origin', cache: 'no-store' })
    .then(function (r) { return r.json(); })
    .then(function (j) { if (j && j.t) { C.t = j.t; } })
    .catch(function () {});
  var waitReady = Promise.race([ready, new Promise(function (r) { setTimeout(r, 2500); })]);

  var pv = eid('pv');
  var confirmed = false;
  waitReady.then(function () {
    post(API.visita, ctx({ link: C.link, h: 0, eid: pv, ref: document.referrer || '', url: location.href }));
  });
  function human() {
    if (confirmed) { return; }
    confirmed = true;
    waitReady.then(function () {
      return fetch(API.visita, { method: 'POST', body: form(ctx({ link: C.link, h: 1, eid: pv, ref: document.referrer || '', url: location.href })), keepalive: true, credentials: 'same-origin' })
        .then(function (r) { return r.json(); })
        .then(function (j) {
          verdict = !!(j && j.ok);
          if (verdict && hasPixel) { window.fbq('track', 'PageView', {}, { eventID: pv }); }
        });
    }).catch(function () {});
  }
  ['pointerdown', 'touchstart', 'keydown', 'scroll'].forEach(function (ev) {
    window.addEventListener(ev, human, { passive: true, once: true });
  });
  var seen = 0;
  var timer = setInterval(function () {
    if (document.visibilityState === 'visible') { seen += 500; }
    if (seen >= 2500 || confirmed) { clearInterval(timer); human(); }
  }, 500);

  var clicked = false, away = false, last = null;
  // Computador: o player abre em aba nova e a tela de retorno aparece logo; no celular, mesma aba (é o que abre o app).
  var desktop = false;
  try {
    // iPad novo se apresenta como Mac: o toque denuncia.
    desktop = !/Mobi|Android|iPhone|iPad|iPod|FBAN|FBAV|Instagram|TikTok/i.test(navigator.userAgent) && !(/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
  } catch (e) {}
  if (desktop) {
    document.querySelectorAll('[data-ines-go]').forEach(function (a) {
      a.setAttribute('target', '_blank');
      a.setAttribute('rel', 'noopener');
    });
  }
  document.querySelectorAll('[data-ines-go]').forEach(function (a) {
    a.addEventListener('click', function () {
      human();
      var isFollow = a.hasAttribute('data-ines-follow');
      var name = isFollow ? 'SeguirPlaylist' : 'Ouvir';
      var id = eid(name.toLowerCase());
      var platform = a.getAttribute('data-platform') || 'playlist';
      if (hasPixel && verdict === true) {
        window.fbq('trackCustom', name, { plataforma: platform, content_name: C.titulo, content_ids: [String(C.link)] }, { eventID: id });
      }
      a.setAttribute('href', withParams(a.getAttribute('data-base'), { eid: id, t: C.t }));
      if (!isFollow) {
        last = { platform: platform, label: a.getAttribute('data-label') || '' };
        clicked = true;
        away = false;
        if (desktop && C.retorno) { setTimeout(showBack, 700); }
      }
    });
  });

  var back = document.querySelector('[data-ines-back]');
  function showBack() {
    if (!back || !clicked || !last) { return; }
    var where = back.querySelector('[data-ines-back-where]');
    if (where && last.label) { where.textContent = 'você foi ouvir no ' + last.label; }
    back.hidden = false;
    main.classList.add('is-back');
    var h = back.querySelector('.ines-title--back');
    if (h) { try { h.focus({ preventScroll: true }); } catch (e) {} }
    window.scrollTo(0, 0);
  }
  if (C.retorno && back) {
    document.addEventListener('visibilitychange', function () {
      if (!clicked) { return; }
      if (document.visibilityState === 'hidden') { away = true; }
      else if (away) { showBack(); }
    });
    window.addEventListener('pageshow', function (e) { if (e.persisted && clicked) { showBack(); } });
    var front = back.querySelector('[data-ines-front]');
    if (front) {
      front.addEventListener('click', function () {
        back.hidden = true;
        main.classList.remove('is-back');
        clicked = false;
      });
    }
  }

  document.querySelectorAll('[data-ines-mail]').forEach(function (f) {
    var msg = f.querySelector('.ines-mail__msg');
    f.addEventListener('submit', function (e) {
      e.preventDefault();
      human();
      var email = f.email.value.trim();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { msg.textContent = 'confere o e-mail?'; f.email.focus(); return; }
      if (!f.consent.checked) { msg.textContent = 'marque a caixa para receber as novidades.'; return; }
      var id = eid('lead');
      f.classList.add('is-sending');
      fetch(API.contato, { method: 'POST', body: form(ctx({ email: email, consent: '1', link: C.link, eid: id, url: location.href, website: f.website.value })), credentials: 'same-origin' })
        .then(function (r) { return r.json().then(function (j) { return { ok: r.ok && j.ok, j: j }; }); })
        .then(function (res) {
          f.classList.remove('is-sending');
          if (res.ok) {
            if (hasPixel && verdict !== false && res.j.novo) { window.fbq('track', 'Lead', { content_name: C.titulo }, { eventID: id }); }
            document.querySelectorAll('[data-ines-mail]').forEach(function (g) {
              g.classList.add('is-done');
              g.querySelector('.ines-mail__msg').textContent = 'pronto. você vai receber as novidades.';
            });
          } else {
            msg.textContent = (res.j && res.j.msg) || 'não deu certo, tenta de novo?';
          }
        })
        .catch(function () { f.classList.remove('is-sending'); msg.textContent = 'não deu certo, tenta de novo?'; });
    });
  });
})();
