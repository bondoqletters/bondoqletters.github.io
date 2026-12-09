/* بندق — محرّك الاختبارات التفاعلي
   يقرأ window.QUIZ ويبني اختبار من أسئلة الضغط فقط (من غير كتابة).
   أنواع الأسئلة:
     pick-word   : يظهر حرف، والطفل يختار الكلمة الصح من ٣ صور
     pick-letter : تظهر كلمة وصورتها، والطفل يختار الحرف
     pick-en     : يظهر Aa، والطفل يختار الكلمة الإنجليزية الصح
     count       : تظهر صورة فيها عدد، والطفل يختار الرقم
*/
(function () {
  var data = window.QUIZ;
  var app = document.getElementById("quizApp");
  if (!data || !app) return;

  var root = app;
  var idx = 0, score = 0, misses = [], wrongThis = false, t0 = Date.now();
  var TOTAL = data.questions.length;

  function el(tag, cls, html) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (html != null) e.innerHTML = html;
    return e;
  }

  function arNum(n) {
    return String(n).replace(/[0-9]/g, function (d) { return "٠١٢٣٤٥٦٧٨٩"[+d]; });
  }

  function sayAttr(q) {
    if (!q.say) return "";
    var a = ' data-say="' + q.say + '" data-lang="' + (q.lang || "ar-EG") +
      '" role="button" tabindex="0" title="دوس تسمع النطق"';
    if (q.audio) a += ' data-audio="' + q.audio + '"';
    return a;
  }

  function prompt(q) {
    if (q.kind === "pick-word") {
      return '<div class="qz-prompt"><span class="qz-glyph"' + sayAttr(q) + '>' + q.glyph + "</span>" +
        '<p class="qz-ask">' + q.ask + "</p></div>";
    }
    if (q.kind === "pick-letter") {
      return '<div class="qz-prompt"><img class="qz-pic" src="' + q.img + '" alt="" width="120" height="120">' +
        '<p class="qz-ask">' + q.ask + "</p></div>";
    }
    if (q.kind === "pick-en") {
      return '<div class="qz-prompt"><span class="qz-glyph qz-latin"' + sayAttr(q) + '>' + q.upper + " " + q.lower + "</span>" +
        '<p class="qz-ask">' + q.ask + "</p></div>";
    }
    return '<div class="qz-prompt"><div class="qz-dots">' + q.dots + "</div>" +
      '<p class="qz-ask">' + q.ask + "</p></div>";
  }

  var SPEAKER_SVG = '<svg viewBox="0 0 24 24" width="17" height="17" aria-hidden="true" focusable="false">' +
    '<path d="M4 9.5v5h3.2L12 18.5v-13L7.2 9.5H4z" fill="currentColor"/>' +
    '<path d="M15.6 9a4.6 4.6 0 0 1 0 6" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/>' +
    '<path d="M18.2 6.6a8 8 0 0 1 0 10.8" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/></svg>';

  function esc(s) {
    return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }

  function sayAttrs(opt) {
    if (!opt || !opt.say) return "";
    var a = ' data-say="' + esc(opt.say) + '" data-lang="' + esc(opt.lang || "ar-EG") + '"';
    if (opt.audio) a += ' data-audio="' + esc(opt.audio) + '"';
    return a;
  }

  function speakerBtn(opt) {
    if (!opt || !opt.say) return "";
    return '<span class="qz-say" role="button" tabindex="0" aria-label="اسمع ' + esc(opt.say) + '"' +
      sayAttrs(opt) + ">" + SPEAKER_SVG + "</span>";
  }

  function optionNode(opt, q) {
    var b = el("button", "qz-opt");
    b.type = "button";
    if (opt.say) b.setAttribute("data-say", opt.say);
    if (opt.say) {
      b.setAttribute("data-lang", opt.lang || "ar-EG");
      if (opt.audio) b.setAttribute("data-audio", opt.audio);
    }
    if (opt.img) {
      b.innerHTML = '<img src="' + opt.img + '" alt="" width="64" height="64">' +
        (opt.label ? "<span>" + opt.label + "</span>" : "");
    } else if (opt.glyph) {
      var gcls = /^[A-Za-z0-9]+$/.test(opt.glyph) ? "qz-big qz-latin" : "qz-big";
      b.innerHTML = '<span class="' + gcls + '">' + opt.glyph + "</span>";
    } else if (opt.value != null) {
      b.innerHTML = '<span class="qz-big qz-latin">' + opt.value + "</span>";
    } else {
      b.textContent = opt.label || "";
    }
    if (opt.say) b.insertAdjacentHTML("beforeend", speakerBtn(opt));
    b.addEventListener("click", function (e) {
      /* دوسة على زرار الصوت = يسمع بس من غير ما يجاوب */
      if (e.target.closest && e.target.closest(".qz-say")) return;
      if (b.getAttribute("data-locked") === "1") return;
      answer(b, opt, q);
    });
    return b;
  }

  var answered = false;

  function answer(node, opt, q) {
    if (answered) return;
    if (opt.ok) {
      answered = true;
      node.classList.add("ok");
      if (!wrongThis) score++;
      setTimeout(next, 620);
    } else {
      wrongThis = true;
      node.classList.add("no");
      node.setAttribute("data-locked", "1");
      if (misses.indexOf(q.key) === -1) misses.push(q.key);
      setTimeout(function () { node.classList.remove("no"); }, 420);
    }
  }

  function next() {
    answered = false;
    wrongThis = false;
    idx++;
    if (idx >= TOTAL) return finish();
    render();
  }

  function render() {
    var q = data.questions[idx];
    root.innerHTML = "";
    var bar = el("div", "qz-bar");
    bar.innerHTML = '<span class="qz-step">سؤال ' + arNum(idx + 1) + " من " + arNum(TOTAL) + "</span>" +
      '<span class="qz-score">' + arNum(score) + " صح</span>";
    var prog = el("div", "qz-prog");
    var fill = el("i");
    fill.style.width = Math.round((idx / TOTAL) * 100) + "%";
    prog.appendChild(fill);

    var card = el("div", "qz-card");
    card.innerHTML = prompt(q);
    var opts = el("div", "qz-opts" + (q.kind === "count" ? " nums" : ""));
    q.opts.forEach(function (o) { opts.appendChild(optionNode(o, q)); });
    card.appendChild(opts);

    root.appendChild(bar);
    root.appendChild(prog);
    root.appendChild(card);
  }

  function finish() {
    var secs = Math.round((Date.now() - t0) / 1000);
    var pct = Math.round((score / TOTAL) * 100);
    var msg;
    if (pct === 100) { msg = "ممتاز! كل الإجابات صح من أول مرة."; }
    else if (pct >= 70) { msg = "شغل حلو خالص! فاضل شوية صغيرة."; }
    else if (pct >= 40) { msg = "كويس! جرّب تاني وهتلاقي نفسك أحسن."; }
    else { msg = "متزعلش، جرّب تاني بالراحة. المحاولة الثانية أسهل."; }

    root.innerHTML = "";
    var card = el("div", "qz-done-card");
    card.innerHTML =
      '<div class="qz-stars">' + "★".repeat(Math.max(1, Math.round(pct / 20))) + "</div>" +
      '<h2>' + arNum(score) + " من " + arNum(TOTAL) + "</h2>" +
      "<p>" + msg + "</p>" +
      '<p class="qz-parent">للأهل: الطفل جاوب ' + arNum(score) + " من " + arNum(TOTAL) +
      " صح من أول مرة، والوقت " + arNum(secs) + " ثانية." +
      (misses.length ? " محتاج مراجعة: " + misses.join("، ") + "." : "") + "</p>" +
      '<div class="qz-actions"><button class="btn btn-primary" type="button" id="qzAgain">جرّب تاني</button>' +
      '<a class="btn btn-ghost" href="index.html#letters">كل الحروف</a></div>';
    root.appendChild(card);
    document.getElementById("qzAgain").addEventListener("click", function () {
      idx = 0; score = 0; misses = []; wrongThis = false; t0 = Date.now(); answered = false; render();
    });
    // احفظ إن الطفل خلّص اختبار (للنجوم في الرئيسية)
    try {
      var k = "bondoq:quiz-done:" + (data.mode || "ar");
      localStorage.setItem(k, String(Date.now()));
    } catch (e) {}
  }

  render();
})();
