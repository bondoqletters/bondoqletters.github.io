/* بندق — الحساب: تسجيل دخول حقيقي عبر Supabase.
   لو الإعدادات ناقصة أو الخدمة واقعة، الموقع بيكمل عادي والتقدّم بيفضل محفوظ في المتصفح. */
(function () {
  "use strict";

  var CFG = {
    url: "https://shclriguslejoljpsagt.supabase.co",
    key: "sb_publishable_EL5WkH3E-y98m-_xf65NkQ_zjEUwP5q"
  };

  var SKEY = "bondoq:session";
  var PKEY = "bondoq:opened";
  var ready = !!(CFG.url && CFG.key && window.fetch && document.querySelector("[data-account]"));

  /* لو رجع من لينك استعادة الباسورد على صفحة تانية، نكمّل على صفحة الاستعادة */
  if (/access_token=/.test(location.hash) && /type=recovery/.test(location.hash) &&
      !/\/reset\.html$/.test(location.pathname)) {
    location.replace("/reset.html" + location.hash);
    return;
  }

  function readSession() {
    try {
      var s = JSON.parse(localStorage.getItem(SKEY) || "null");
      return s && s.access_token ? s : null;
    } catch (e) { return null; }
  }
  function saveSession(s) {
    try {
      if (s) localStorage.setItem(SKEY, JSON.stringify(s));
      else localStorage.removeItem(SKEY);
    } catch (e) {}
  }
  function localOpened() {
    try {
      var a = JSON.parse(localStorage.getItem(PKEY) || "[]");
      return Array.isArray(a) ? a : [];
    } catch (e) { return []; }
  }
  function saveLocal(a) {
    try { localStorage.setItem(PKEY, JSON.stringify(a)); } catch (e) {}
  }

  function api(path, opts) {
    opts = opts || {};
    var headers = { apikey: CFG.key, "Content-Type": "application/json" };
    if (opts.token) headers.Authorization = "Bearer " + opts.token;
    return fetch(CFG.url + path, {
      method: opts.method || "GET",
      headers: headers,
      body: opts.body ? JSON.stringify(opts.body) : undefined
    }).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (j) {
        return { ok: r.ok, status: r.status, data: j };
      });
    });
  }

  function store(resp) {
    if (!resp || !resp.access_token) return null;
    var s = {
      access_token: resp.access_token,
      refresh_token: resp.refresh_token,
      email: (resp.user && resp.user.email) || "",
      at: Date.now()
    };
    saveSession(s);
    return s;
  }

  function refresh() {
    var s = readSession();
    if (!s || !s.refresh_token) return Promise.resolve(null);
    return api("/auth/v1/token?grant_type=refresh_token", {
      method: "POST",
      body: { refresh_token: s.refresh_token }
    }).then(function (r) {
      if (r.ok) return store(r.data);
      saveSession(null);
      return null;
    }).catch(function () { return null; });
  }

  function withUser(fn) {
    var s = readSession();
    if (!s) return Promise.resolve(null);
    return api("/auth/v1/user", { token: s.access_token }).then(function (r) {
      if (r.ok) return fn(r.data, s);
      if (r.status === 401) {
        return refresh().then(function (ns) {
          if (!ns) return null;
          return api("/auth/v1/user", { token: ns.access_token }).then(function (r2) {
            return r2.ok ? fn(r2.data, ns) : null;
          });
        });
      }
      return null;
    }).catch(function () { return null; });
  }

  /* دمج تقدّم الجهاز مع تقدّم الحساب */
  function syncProgress() {
    return withUser(function (user, s) {
      var server = (user.user_metadata && user.user_metadata.opened) || [];
      var merged = [];
      localOpened().concat(server).forEach(function (x) {
        if (merged.indexOf(x) === -1) merged.push(x);
      });
      saveLocal(merged);
      return api("/auth/v1/user", {
        method: "PUT", token: s.access_token, body: { data: { opened: merged } }
      });
    });
  }

  /* ---------- واجهة الحساب ---------- */
  var btn = document.querySelector("[data-account]");
  if (!btn) return;

  var box = document.createElement("div");
  box.className = "auth-backdrop";
  box.hidden = true;
  box.innerHTML = [
    '<div class="auth-card" role="dialog" aria-modal="true" aria-labelledby="authTitle">',
    '  <button class="auth-close" type="button" aria-label="إغلاق">×</button>',
    '  <h2 id="authTitle">حسابك في بندق</h2>',
    '  <div data-signedout>',
    '    <p class="auth-sub" data-sub>سجّل دخولك عشان تقدّمك يفضل معاك على أي جهاز.</p>',
    '    <form class="auth-form" data-form novalidate>',
    '      <label>الإيميل<input type="email" name="email" dir="ltr" autocomplete="email" required></label>',
    '      <label>الباسورد<input type="password" name="password" dir="ltr" autocomplete="current-password" required minlength="6"></label>',
    '      <button class="btn btn-primary" type="submit" data-submit>تسجيل الدخول</button>',
    '    </form>',
    '    <p class="auth-msg" aria-live="polite" data-msg></p>',
    '    <div class="auth-links">',
    '      <button type="button" data-switch>معنديش حساب — أعمل واحد</button>',
    '      <button type="button" data-forgot>نسيت الباسورد</button>',
    '      <button type="button" data-skip>العب من غير حساب</button>',
    '    </div>',
    '  </div>',
    '  <div data-signedin hidden>',
    '    <p class="auth-sub">إنت داخل بحساب <b dir="ltr" data-email></b>.</p>',
    '    <p class="auth-sub">تقدّمك محفوظ على الحساب، وأي جهاز تفتح منه هتلاقيه زي ما هو.</p>',
    '    <button class="btn btn-ghost" type="button" data-signout>خروج من الحساب</button>',
    '  </div>',
    '</div>'
  ].join("\n");
  document.body.appendChild(box);

  var mode = "in";
  var msg = box.querySelector("[data-msg]");
  var form = box.querySelector("[data-form]");
  var sub = box.querySelector("[data-sub]");
  var submit = box.querySelector("[data-submit]");
  var switchBtn = box.querySelector("[data-switch]");
  var out = box.querySelector("[data-signedout]");
  var inn = box.querySelector("[data-signedin]");

  function say(text, ok) {
    if (!msg) return;
    msg.textContent = text || "";
    msg.className = "auth-msg" + (ok ? " ok" : "");
  }

  function setMode(m) {
    mode = m;
    if (m === "up") {
      sub.textContent = "اعمل حساب بإيميلك وباسورد بس. مفيش أي بيانات تانية.";
      submit.textContent = "إنشاء الحساب";
      switchBtn.textContent = "عندي حساب — أسجّل دخول";
    } else {
      sub.textContent = "سجّل دخولك عشان تقدّمك يفضل معاك على أي جهاز.";
      submit.textContent = "تسجيل الدخول";
      switchBtn.textContent = "معنديش حساب — أعمل واحد";
    }
    say("");
  }

  function paint() {
    var s = readSession();
    out.hidden = !!s;
    inn.hidden = !s;
    if (s) box.querySelector("[data-email]").textContent = s.email || "";
  }

  function open() {
    box.hidden = false;
    paint();
    say("");
    var f = box.querySelector('input[name="email"]');
    if (f) setTimeout(function () { f.focus(); }, 60);
  }
  function close() { box.hidden = true; }

  /* لو الإعدادات ناقصة أو المتصفح مش داعم: نخفي زر الحساب والموقع يكمل عادي */
  if (!ready) { if (btn) btn.hidden = true; return; }

  btn.addEventListener("click", open);
  box.querySelector(".auth-close").addEventListener("click", close);
  box.querySelector("[data-skip]").addEventListener("click", close);
  box.addEventListener("click", function (e) { if (e.target === box) close(); });
  switchBtn.addEventListener("click", function () { setMode(mode === "up" ? "in" : "up"); });

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    var email = form.elements.email.value.trim();
    var password = form.elements.password.value;
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
      say("اكتب إيميل صح، زي eslam@gmail.com.");
      return;
    }
    if (password.length < 6) {
      say("الباسورد لازم ٦ حروف على الأقل.");
      return;
    }
    submit.disabled = true;
    say("لحظة…");
    var req = mode === "up"
      ? api("/auth/v1/signup", { method: "POST", body: { email: email, password: password } })
      : api("/auth/v1/token?grant_type=password", { method: "POST", body: { email: email, password: password } });

    req.then(function (r) {
      submit.disabled = false;
      if (r.ok && r.data && r.data.access_token) {
        store(r.data);
        paint();
        syncProgress();
        var okMsg = mode === "up" ? "اتعمل الحساب، وتقدّمك اتحفظ عليه." : "أهلاً بيك تاني.";
        setMode("in");
        say(okMsg, true);
        return;
      }
      if (r.ok && r.data && r.data.user && !r.data.access_token) {
        setMode("in");
        say("بعتنالك لينك تأكيد على إيميلك. افتحه وبعدين سجّل الدخول.");
        return;
      }
      var code = (r.data && (r.data.error_code || r.data.error || r.data.msg)) || "";
      code = String(code).toLowerCase();
      if (code.indexOf("email_address_invalid") > -1 || code.indexOf("validation_failed") > -1) say("الإيميل ده مش صح. اكتب إيميل حقيقي.");
      else if (code.indexOf("email_exists") > -1 || code.indexOf("already") > -1) say("الإيميل ده معمول بيه حساب قبل كده. جرّب تسجيل الدخول.");
      else if (code.indexOf("email_not_confirmed") > -1) say("لسه محتاج تأكّد إيميلك من اللينك اللي بعتناه، وبعدين سجّل الدخول.");
      else if (code.indexOf("password") > -1) say("الباسورد قصير أو ضعيف. خليه ٦ حروف على الأقل.");
      else if (code.indexOf("invalid") > -1 || code.indexOf("credentials") > -1) say("الإيميل أو الباسورد مش مظبوطين. جرّب تاني.");
      else if (r.status === 429) say("محاولات كتير ورا بعض. استنى شوية وجرّب تاني.");
      else say("مقدرناش نكمّل دلوقتي. جرّب تاني بعد شوية.");
    }).catch(function () {
      submit.disabled = false;
      say("النت مش متاح دلوقتي. تقدّمك لسه محفوظ على الجهاز، وجرّب تاني بعدين.");
    });
  });

  box.querySelector("[data-forgot]").addEventListener("click", function () {
    var email = (form.elements.email.value || "").trim();
    if (!email) { say("اكتب إيميلك الأول، وبعدين دوس نسيت الباسورد."); return; }
    api("/auth/v1/recover", { method: "POST", body: { email: email, redirect_to: location.origin + "/reset.html" } }).then(function (r) {
      say(r.ok ? "بعتنالك لينك على الإيميل تختار منه باسورد جديد." : "مقدرناش نبعت اللينك دلوقتي. جرّب بعد شوية.", r.ok);
    }).catch(function () { say("النت مش متاح دلوقتي. جرّب بعد شوية."); });
  });

  box.querySelector("[data-signout]").addEventListener("click", function () {
    var s = readSession();
    if (s) api("/auth/v1/logout", { method: "POST", token: s.access_token }).catch(function () {});
    saveSession(null);
    paint();
    say("خرجت. تقدّمك لسه محفوظ على الجهاز ده.", true);
  });

  /* أول ما الصفحة تفتح: لو فيه حساب، دمج التقدّم */
  if (ready && readSession()) {
    syncProgress();
    paint();
  }

  /* تحديث آخر للتقدّم قبل ما يقفل الصفحة */
  window.addEventListener("pagehide", function () { if (readSession()) syncProgress(); });
})();
