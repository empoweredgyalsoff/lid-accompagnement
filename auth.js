(function () {
  'use strict';

  // ── Constantes ───────────────────────────────────────────────────────────
  var S_TOKEN = 'lid_token';
  var S_USER  = 'lid_username';

  // ── État ─────────────────────────────────────────────────────────────────
  var _token     = localStorage.getItem(S_TOKEN);
  var _username  = localStorage.getItem(S_USER);
  var _pageId    = null;
  var _onLoad    = null;
  var _saveT     = null;
  var _toastT    = null;
  var _adminOnly = false;

  function _decodeToken(t) {
    try { return JSON.parse(atob(t.split('.')[1])); } catch { return {}; }
  }
  function _isAdmin() {
    return _token ? (_decodeToken(_token).isAdmin === true) : false;
  }

  // ── API ──────────────────────────────────────────────────────────────────
  function api(path, method, body) {
    var h = { 'Content-Type': 'application/json' };
    if (_token) h['Authorization'] = 'Bearer ' + _token;
    return fetch('/api/' + path, {
      method:  method || 'GET',
      headers: h,
      body:    body != null ? JSON.stringify(body) : undefined
    }).then(function (r) {
      return r.json().then(function (d) {
        if (!r.ok) throw new Error(d.error || 'Erreur serveur');
        return d;
      });
    });
  }

  // ── CSS injecté ──────────────────────────────────────────────────────────
  var styleEl = document.createElement('style');
  styleEl.textContent = [
    '@import url("https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,300;0,400;0,500;1,300;1,400&family=Jost:wght@200;300;400;500&display=swap");',
    '#lid-ov{position:fixed;inset:0;z-index:9999;background:rgba(44,31,10,.82);backdrop-filter:blur(5px);-webkit-backdrop-filter:blur(5px);display:none;align-items:center;justify-content:center;padding:1rem;opacity:0;transition:opacity .35s;}',
    '#lid-ov.lid-on{opacity:1;}',
    '#lid-card{background:#5c4510;border-radius:3px;padding:2rem 2rem 1.75rem;width:100%;max-width:390px;box-shadow:0 24px 64px rgba(0,0,0,.5);position:relative;overflow:hidden;}',
    '#lid-card::before{content:"";position:absolute;inset:0;background:linear-gradient(135deg,rgba(201,169,110,.14) 0%,transparent 60%);pointer-events:none;}',
    '.lid-eye{font-family:"Jost",sans-serif;font-weight:200;font-size:9px;letter-spacing:.25em;text-transform:uppercase;color:#c9a96e;margin-bottom:5px;}',
    '.lid-ttl{font-family:"Cormorant Garamond",serif;font-size:22px;font-weight:300;font-style:italic;color:#faf8f4;margin-bottom:1.5rem;line-height:1.2;}',
    '.lid-v{display:none;}.lid-v.lid-va{display:block;}',
    '.lid-lbl{display:block;font-family:"Jost",sans-serif;font-size:9px;font-weight:400;letter-spacing:.2em;text-transform:uppercase;color:#c9a96e;margin-bottom:5px;margin-top:13px;}',
    '.lid-lbl:first-child{margin-top:0;}',
    '.lid-inp{width:100%;padding:10px 12px;background:rgba(250,248,244,.08);border:1px solid rgba(201,169,110,.28);border-radius:2px;font-family:"Jost",sans-serif;font-size:13px;font-weight:300;color:#faf8f4;outline:none;transition:border-color .2s;box-sizing:border-box;}',
    '.lid-inp:focus{border-color:rgba(201,169,110,.65);}',
    '.lid-inp::placeholder{color:rgba(250,248,244,.32);}',
    '.lid-btn{width:100%;margin-top:16px;padding:11px 0;background:#c9a96e;border:none;border-radius:2px;font-family:"Jost",sans-serif;font-size:10px;font-weight:400;letter-spacing:.18em;text-transform:uppercase;color:#3d2b0e;cursor:pointer;transition:background .2s;}',
    '.lid-btn:hover{background:#b8964e;}',
    '.lid-btn:disabled{opacity:.55;cursor:wait;}',
    '.lid-err{font-family:"Jost",sans-serif;font-size:11px;font-weight:300;color:#e8a090;margin-top:8px;min-height:15px;letter-spacing:.02em;}',
    '.lid-ok{font-family:"Jost",sans-serif;font-size:11px;font-weight:300;color:#c9a96e;margin-top:8px;font-style:italic;display:none;}',
    '.lid-sep{height:1px;background:rgba(201,169,110,.15);margin:14px 0;}',
    '.lid-links{display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;}',
    '.lid-lnk{font-family:"Jost",sans-serif;font-size:10px;font-weight:300;letter-spacing:.1em;color:rgba(201,169,110,.65);cursor:pointer;transition:color .2s;}',
    '.lid-lnk:hover{color:#c9a96e;}',
    '.lid-code-box{background:rgba(250,248,244,.06);border:1px solid rgba(201,169,110,.35);border-radius:2px;padding:12px;margin-top:12px;text-align:center;display:none;}',
    '.lid-code-val{font-family:"Jost",sans-serif;font-size:24px;font-weight:400;letter-spacing:.35em;color:#c9a96e;margin:5px 0;}',
    '.lid-code-hint{font-family:"Jost",sans-serif;font-size:10px;font-weight:200;color:rgba(201,169,110,.6);}',
    /* Badge utilisateur */
    '#lid-badge{position:relative;z-index:1;display:flex;align-items:center;gap:10px;margin-top:10px;}',
    '.lid-badge-u{font-family:"Jost",sans-serif;font-size:10px;font-weight:300;letter-spacing:.1em;color:rgba(201,169,110,.85);}',
    '.lid-badge-out{font-family:"Jost",sans-serif;font-size:9px;font-weight:300;letter-spacing:.12em;text-transform:uppercase;color:rgba(201,169,110,.5);cursor:pointer;border:none;background:transparent;padding:0;transition:color .2s;}',
    '.lid-badge-out:hover{color:#c9a96e;}',
    '.lid-badge-back{font-family:"Jost",sans-serif;font-size:9px;font-weight:300;letter-spacing:.12em;text-transform:uppercase;color:rgba(201,169,110,.7);text-decoration:none;transition:color .2s;margin-right:4px;}',
    '.lid-badge-back:hover{color:#c9a96e;}',
    /* Toast de sauvegarde */
    '#lid-toast{position:fixed;bottom:20px;right:20px;z-index:9998;background:#5c4510;border:1px solid rgba(201,169,110,.3);border-radius:2px;padding:8px 14px;font-family:"Jost",sans-serif;font-size:10px;font-weight:300;letter-spacing:.12em;color:#c9a96e;opacity:0;transition:opacity .3s;pointer-events:none;}',
    '#lid-toast.on{opacity:1;}'
  ].join('');
  document.head.appendChild(styleEl);

  // ── Overlay HTML ─────────────────────────────────────────────────────────
  var ov = document.createElement('div');
  ov.id = 'lid-ov';
  ov.innerHTML = '<div id="lid-card">' +
    '<div class="lid-eye">L\'Indépendance Digitale</div>' +
    '<div class="lid-ttl">Ton espace personnel</div>' +

    // --- Connexion ---
    '<div class="lid-v lid-va" id="lid-v-login">' +
      '<label class="lid-lbl">Identifiant</label>' +
      '<input class="lid-inp" id="lid-u" type="text" placeholder="Ton identifiant" autocomplete="username">' +
      '<label class="lid-lbl">Mot de passe</label>' +
      '<input class="lid-inp" id="lid-p" type="password" placeholder="••••••••" autocomplete="current-password">' +
      '<button class="lid-btn" id="lid-login-btn">Accéder →</button>' +
      '<div class="lid-err" id="lid-login-err"></div>' +
      '<div class="lid-sep"></div>' +
      '<div class="lid-links">' +
        '<span class="lid-lnk" id="lid-go-reg">Créer un compte</span>' +
        '<span class="lid-lnk" id="lid-go-forgot">Mot de passe oublié</span>' +
      '</div>' +
    '</div>' +

    // --- Inscription ---
    '<div class="lid-v" id="lid-v-register">' +
      '<label class="lid-lbl">Identifiant</label>' +
      '<input class="lid-inp" id="lid-ru" type="text" placeholder="Choisis un identifiant" autocomplete="username">' +
      '<label class="lid-lbl">Mot de passe</label>' +
      '<input class="lid-inp" id="lid-rp" type="password" placeholder="••••••••" autocomplete="new-password">' +
      '<label class="lid-lbl">Confirmer le mot de passe</label>' +
      '<input class="lid-inp" id="lid-rp2" type="password" placeholder="••••••••" autocomplete="new-password">' +
      '<button class="lid-btn" id="lid-register-btn">Créer mon compte →</button>' +
      '<div class="lid-err" id="lid-register-err"></div>' +
      '<div class="lid-sep"></div>' +
      '<div class="lid-links"><span class="lid-lnk" id="lid-go-login">← Connexion</span></div>' +
    '</div>' +

    // --- Mot de passe oublié ---
    '<div class="lid-v" id="lid-v-forgot">' +
      '<label class="lid-lbl">Ton identifiant</label>' +
      '<input class="lid-inp" id="lid-fu" type="text" placeholder="Ton identifiant">' +
      '<button class="lid-btn" id="lid-forgot-btn">Générer un code →</button>' +
      '<div class="lid-err" id="lid-forgot-err"></div>' +
      '<div class="lid-code-box" id="lid-code-box">' +
        '<div class="lid-code-hint">Ton code de réinitialisation</div>' +
        '<div class="lid-code-val" id="lid-code-val"></div>' +
        '<div class="lid-code-hint">Valable 2 h · Entre-le ci-dessous</div>' +
      '</div>' +
      '<div class="lid-sep"></div>' +
      '<div class="lid-links">' +
        '<span class="lid-lnk" id="lid-go-reset">J\'ai un code →</span>' +
        '<span class="lid-lnk" id="lid-go-login2">← Connexion</span>' +
      '</div>' +
    '</div>' +

    // --- Réinitialisation ---
    '<div class="lid-v" id="lid-v-reset">' +
      '<label class="lid-lbl">Identifiant</label>' +
      '<input class="lid-inp" id="lid-rsu" type="text" placeholder="Ton identifiant">' +
      '<label class="lid-lbl">Code de réinitialisation</label>' +
      '<input class="lid-inp" id="lid-rsc" type="text" placeholder="XXXXXXXX" style="letter-spacing:.2em;text-transform:uppercase">' +
      '<label class="lid-lbl">Nouveau mot de passe</label>' +
      '<input class="lid-inp" id="lid-rsnp" type="password" placeholder="••••••••">' +
      '<button class="lid-btn" id="lid-reset-btn">Réinitialiser →</button>' +
      '<div class="lid-err" id="lid-reset-err"></div>' +
      '<div class="lid-ok" id="lid-reset-ok">✓ Mot de passe mis à jour — tu peux te connecter</div>' +
      '<div class="lid-sep"></div>' +
      '<div class="lid-links"><span class="lid-lnk" id="lid-go-login3">← Connexion</span></div>' +
    '</div>' +

  '</div>';

  // ── Toast ────────────────────────────────────────────────────────────────
  var toast = document.createElement('div');
  toast.id = 'lid-toast';
  toast.textContent = '✓ Progression sauvegardée';

  // ── Helpers ───────────────────────────────────────────────────────────────

  function showView(name) {
    ov.querySelectorAll('.lid-v').forEach(function (el) { el.classList.remove('lid-va'); });
    var el = ov.querySelector('#lid-v-' + name);
    if (el) el.classList.add('lid-va');
    ov.querySelectorAll('.lid-err').forEach(function (e) { e.textContent = ''; });
    ov.querySelectorAll('.lid-ok').forEach(function (e) { e.style.display = 'none'; });
    ov.querySelector('#lid-code-box') && (ov.querySelector('#lid-code-box').style.display = 'none');
  }

  function showToast() {
    toast.classList.add('on');
    clearTimeout(_toastT);
    _toastT = setTimeout(function () { toast.classList.remove('on'); }, 2000);
  }

  function injectBadge(uname) {
    if (document.getElementById('lid-badge')) return;
    var header = document.querySelector('.header');
    if (!header) return;
    var p = window.location.pathname;
    var isDashboard = p === '/' || p === '/index.html' || p === '';
    var b = document.createElement('div');
    b.id = 'lid-badge';
    b.innerHTML = (!isDashboard ? '<a class="lid-badge-back" href="/">← Tableau de bord</a>' : '') +
      '<span class="lid-badge-u">● ' + uname + '</span>' +
      '<button class="lid-badge-out" onclick="LID._logout()">Déconnexion</button>';
    header.appendChild(b);
  }

  function afterAuth(token, uname) {
    _token    = token;
    _username = uname;
    localStorage.setItem(S_TOKEN, token);
    localStorage.setItem(S_USER, uname);
    if (_adminOnly && !_isAdmin()) {
      location.href = '/';
      return;
    }
    ov.style.opacity = '0';
    setTimeout(function () { ov.style.display = 'none'; }, 350);
    injectBadge(uname);
    if (_onLoad) {
      if (_pageId) {
        api('progress/' + _pageId)
          .then(function (d) { _onLoad(d); })
          .catch(function () { _onLoad(null); });
      } else {
        // Dashboard : pas de pageId, on appelle onLoad directement
        _onLoad(null);
      }
    }
  }

  // ── Mount ─────────────────────────────────────────────────────────────────

  function mount() {
    document.body.appendChild(ov);
    document.body.appendChild(toast);

    if (_token) {
      // Token présent → vérification silencieuse
      if (_adminOnly && !_isAdmin()) {
        localStorage.removeItem(S_TOKEN);
        localStorage.removeItem(S_USER);
        _token = null; _username = null;
        ov.style.display = 'flex';
        requestAnimationFrame(function () { ov.classList.add('lid-on'); });
        return;
      }
      ov.style.display = 'none';
      injectBadge(_username);
      if (_pageId) {
        api('progress/' + _pageId)
          .then(function (d) { if (_onLoad) _onLoad(d); })
          .catch(function (e) {
            var msg = e.message || '';
            if (msg === 'Session expirée' || msg === 'Non authentifié') {
              localStorage.removeItem(S_TOKEN);
              localStorage.removeItem(S_USER);
              _token = null; _username = null;
              var b = document.getElementById('lid-badge');
              if (b) b.remove();
              ov.style.display = 'flex';
              requestAnimationFrame(function () { ov.classList.add('lid-on'); });
            } else {
              if (_onLoad) _onLoad(null);
            }
          });
      } else {
        // Dashboard (pas de pageId) — déclenche onLoad directement
        if (_onLoad) _onLoad(null);
      }
    } else {
      ov.style.display = 'flex';
      requestAnimationFrame(function () { ov.classList.add('lid-on'); });
    }

    // Navigation
    ov.querySelector('#lid-go-reg').onclick    = function () { showView('register'); };
    ov.querySelector('#lid-go-forgot').onclick  = function () { showView('forgot'); };
    ov.querySelector('#lid-go-login').onclick   = function () { showView('login'); };
    ov.querySelector('#lid-go-reset').onclick   = function () { showView('reset'); };
    ov.querySelector('#lid-go-login2').onclick  = function () { showView('login'); };
    ov.querySelector('#lid-go-login3').onclick  = function () { showView('login'); };

    // Connexion
    var loginBtn = ov.querySelector('#lid-login-btn');
    loginBtn.onclick = function () {
      var u   = ov.querySelector('#lid-u').value.trim();
      var p   = ov.querySelector('#lid-p').value;
      var err = ov.querySelector('#lid-login-err');
      if (!u || !p) { err.textContent = 'Remplis tous les champs'; return; }
      loginBtn.disabled = true;
      api('login', 'POST', { username: u, password: p })
        .then(function (d) { afterAuth(d.token, d.username); })
        .catch(function (e) { err.textContent = e.message; loginBtn.disabled = false; });
    };
    ov.querySelector('#lid-p').addEventListener('keydown', function (e) {
      if (e.key === 'Enter') loginBtn.click();
    });

    // Inscription
    var regBtn = ov.querySelector('#lid-register-btn');
    regBtn.onclick = function () {
      var u   = ov.querySelector('#lid-ru').value.trim();
      var p   = ov.querySelector('#lid-rp').value;
      var p2  = ov.querySelector('#lid-rp2').value;
      var err = ov.querySelector('#lid-register-err');
      if (!u || !p || !p2) { err.textContent = 'Remplis tous les champs'; return; }
      if (p !== p2) { err.textContent = 'Les mots de passe ne correspondent pas'; return; }
      if (p.length < 6) { err.textContent = 'Minimum 6 caractères'; return; }
      regBtn.disabled = true;
      api('register', 'POST', { username: u, password: p })
        .then(function (d) { afterAuth(d.token, d.username); })
        .catch(function (e) { err.textContent = e.message; regBtn.disabled = false; });
    };
    ov.querySelector('#lid-rp2').addEventListener('keydown', function (e) {
      if (e.key === 'Enter') regBtn.click();
    });

    // Mot de passe oublié
    var forgotBtn = ov.querySelector('#lid-forgot-btn');
    forgotBtn.onclick = function () {
      var u   = ov.querySelector('#lid-fu').value.trim();
      var err = ov.querySelector('#lid-forgot-err');
      if (!u) { err.textContent = 'Entre ton identifiant'; return; }
      forgotBtn.disabled = true;
      api('forgot-password', 'POST', { username: u })
        .then(function (d) {
          var box = ov.querySelector('#lid-code-box');
          box.style.display = 'block';
          ov.querySelector('#lid-code-val').textContent = d.resetToken;
          err.textContent = '';
          forgotBtn.disabled = false;
        })
        .catch(function (e) { err.textContent = e.message; forgotBtn.disabled = false; });
    };

    // Réinitialisation
    var resetBtn = ov.querySelector('#lid-reset-btn');
    resetBtn.onclick = function () {
      var u   = ov.querySelector('#lid-rsu').value.trim();
      var c   = ov.querySelector('#lid-rsc').value.trim().toUpperCase();
      var p   = ov.querySelector('#lid-rsnp').value;
      var err = ov.querySelector('#lid-reset-err');
      var ok  = ov.querySelector('#lid-reset-ok');
      if (!u || !c || !p) { err.textContent = 'Remplis tous les champs'; return; }
      if (p.length < 6)   { err.textContent = 'Minimum 6 caractères'; return; }
      resetBtn.disabled = true;
      api('reset-password', 'POST', { username: u, resetToken: c, newPassword: p })
        .then(function () {
          err.textContent = '';
          ok.style.display = 'block';
          resetBtn.disabled = false;
          setTimeout(function () { showView('login'); }, 2200);
        })
        .catch(function (e) { err.textContent = e.message; resetBtn.disabled = false; });
    };
  }

  // Exécute mount après les scripts inline (setTimeout 0 laisse les scripts
  // synchrones se terminer d'abord, notamment l'appel à LID.init())
  setTimeout(mount, 0);

  // ── API publique ──────────────────────────────────────────────────────────

  window.LID = {
    // Initialise la page : définit l'ID et le callback de restauration
    init: function (pageId, opts) {
      _pageId = pageId;
      if (opts && opts.onLoad) _onLoad = opts.onLoad;
      if (opts && opts.adminOnly) _adminOnly = true;
    },

    // Vérifie si l'utilisateur connecté est admin
    _isAdmin: function () { return _isAdmin(); },

    // Sauvegarde la progression (avec debounce 700ms)
    save: function (data) {
      if (!_token || !_pageId) return;
      clearTimeout(_saveT);
      _saveT = setTimeout(function () {
        api('progress/' + _pageId, 'POST', data)
          .then(showToast)
          .catch(function () {});
      }, 700);
    },

    // Navigation interne (utilisée par les liens dans la modal)
    _view: showView,

    // Déconnexion
    _logout: function () {
      localStorage.removeItem(S_TOKEN);
      localStorage.removeItem(S_USER);
      location.reload();
    }
  };
})();
