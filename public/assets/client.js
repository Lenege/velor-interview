/* Client side: pre-interview presentation (slides) and the interview chat. */
(function () {
  "use strict";
  var el = V.el, icon = V.icon, api = V.api;
  var T = {
    ru: {
      ai: "Interviewer", you: "Your answer", start: "Начать интервью", send: "Отправить", finish: "Завершить интервью",
      coverage: "Что уже обсудили?", copy: "Скопировать ответы", copied: "Ответы скопированы", brief: "Бриф",
      placeholder: "Напишите или надиктуйте ответ…", saved: "Ответы сохраняются автоматически. Ctrl/⌘ + Enter — отправить. Удобнее надиктовать: микрофон, встроенная диктовка или Wispr Flow.",
      done: "Спасибо! Интервью завершено, ответы уже у команды Velor. Страницу можно закрыть.",
      err: "Не получилось получить ответ. Попробуйте ещё раз через минуту.", retry: "Повторить",
      micStart: "Диктовать", micStop: "Остановить диктовку",
      confirmFinish: "Завершить интервью? Продолжить потом будет нельзя.", yes: "Да, завершить", no: "Продолжить", finishing: "Сохраняю…",
      missing: "Интервью по этой ссылке не найдено. Проверьте ссылку или попросите новую.", closed: "Это интервью закрыто.",
      startIntro: "Это подготовительное интервью для сценария вашего видео. Я задаю по одному короткому вопросу и выбираю следующий по вашему ответу. Отвечайте как удобно, неровные формулировки нормальны. Обычно это 15–20 минут.",
      resume: "Можно закрыть страницу и вернуться позже по той же ссылке в этом браузере.",
      kicker: "Бриф перед интервью", for: "Для", client: "Клиент", by: "Подготовил",
      coverLead: function (n) { return "Короткое чтение перед интервью. " + n + ": что это за видео, видение, первый драфт хука" + "{mid}" + ", финальный CTA и что нам нужно от вас. Последний раздел запускает интервью на 15–20 минут."; },
      sections: { concept: "Концепция видео", vision: "Видение", hook: "Хук · первый драфт", midroll: "CTA в середине · опционально", endcta: "Финальный CTA", next: "Что дальше" },
      planNote: "Секции видео и главные мысли в каждой. В интервью идём по ним по порядку.",
      titles: { plan: "План видео", vision: "Видение", hook: "Хук", midroll: "CTA в середине", endcta: "Финальный CTA", next: "Что дальше" },
      audience: "Для кого", reference: "Референс", whyRef: "Почему этот референс", feel: "Ощущение",
      draftHook: "Драфт хука", approach: "Подход", option: "Вариант", good: "Что уже ясно", need: "Что нужно от вас", covers: "Интервью охватит",
      tipK: "Совет", tip: "Надиктовывайте, а не печатайте: так быстрее и живее. В поле ответа есть кнопка микрофона. Ещё вариант — встроенная диктовка (дважды Fn на Mac, Win + H на Windows) или Wispr Flow.",
      startNote: "15–20 минут · ответы сохраняются автоматически",
      preview: "Предпросмотр: в этом режиме интервью не запускается.", progress: "Интервью пройдено", progressK: "Прогресс", planK: "План интервью", answersN: function (n) { var m10 = n % 10, m100 = n % 100; return n + (m10 === 1 && m100 !== 11 ? " ответ" : m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14) ? " ответа" : " ответов"); }, cont: "Продолжить интервью", viewAnswers: "Посмотреть ответы", progressDone: "Интервью завершено", prev: "Назад", next: "Дальше", nSec: function () { return "Внутри"; }
    },
    en: {
      ai: "Interviewer", you: "Your answer", start: "Start interview", send: "Send", finish: "End interview",
      coverage: "What have we covered?", copy: "Copy my answers", copied: "Answers copied", brief: "Brief",
      placeholder: "Type or dictate your answer…", saved: "Answers save automatically. Ctrl/⌘ + Enter to send. Easier to dictate: the mic button, built-in dictation or Wispr Flow.",
      done: "Thank you! The interview is complete and your answers are with the Velor team. You can close this page.",
      err: "Couldn't get a reply. Please try again in a minute.", retry: "Retry",
      micStart: "Dictate", micStop: "Stop dictation",
      confirmFinish: "End the interview? You won't be able to continue later.", yes: "Yes, end it", no: "Keep going", finishing: "Saving…",
      missing: "No interview was found at this link. Check the link or ask for a new one.", closed: "This interview is closed.",
      startIntro: "This is a preparation interview for your video's script. I ask one short question at a time and choose the next one from your answer. Answer however is easiest; rough wording is fine. It usually takes 15–20 minutes.",
      resume: "You can close this page and come back later via the same link in this browser.",
      kicker: "Research brief", for: "For", client: "Client", by: "Written by",
      coverLead: function (n) { return "A short read before your interview. " + n + ": what the video is, the vision for it, a first draft of the hook" + "{mid}" + ", the end-CTA, and what we still need from you. The final section kicks you into a 15–20 minute interview."; },
      sections: { concept: "Video concept", vision: "Vision", hook: "The hook · first draft", midroll: "Mid-roll CTA · optional", endcta: "The end-CTA", next: "What's next" },
      planNote: "The sections of the video and the main points in each one. The interview goes through them in order.",
      titles: { plan: "Video plan", vision: "Vision", hook: "The hook", midroll: "The mid-roll", endcta: "The end-CTA", next: "What's next" },
      audience: "For", reference: "Reference", whyRef: "Why this reference", feel: "Feel",
      draftHook: "Hook draft", approach: "Approach", option: "Option", good: "What we're good on", need: "What we need you for", covers: "The interview covers",
      tipK: "Pro tip", tip: "Dictate, don't type: it's faster and sounds more like you. There's a mic button in the answer box, or use built-in dictation (Fn twice on Mac, Win + H on Windows) or Wispr Flow.",
      startNote: "15–20 minutes · answers save automatically",
      preview: "Preview: the interview does not start in this mode.", progress: "Interview progress", progressK: "Progress", planK: "Interview plan", answersN: function (n) { return n + (n === 1 ? " answer" : " answers"); }, cont: "Continue interview", viewAnswers: "View my answers", progressDone: "Interview complete", prev: "Back", next: "Next", nSec: function () { return "Inside"; }
    }
  };

  var app = document.getElementById("app");
  var path = location.pathname.replace(/\/+$/, "");
  var m = path.match(/^\/(?:i\/)?([a-z0-9-]{2,64})$/);
  var hashId = (location.hash || "").replace(/^#/, "");
  var briefId = m ? m[1] : (/^[a-z0-9-]{2,64}$/.test(hashId) ? hashId : "");
  var preview = /[?&]preview=1/.test(location.search);
  var L = T.ru, brief = null, sid = "", session = { messages: [], status: "new" }, busy = false;
  var slides = [], slideIdx = 0, deckJump = null;

  function header(opts) {
    opts = opts || {};
    var acts = el("div", { class: "acts" });
    if (opts.briefBtn) acts.append(el("button", { class: "btn sm pill", type: "button", onclick: showDeck }, L.brief));
    acts.append(V.themeToggle());
    if (opts.finishBtn) acts.append(el("button", { class: "btn sm pill", type: "button", id: "finishBtn", onclick: confirmFinish }, L.finish));
    return el("header", { class: "top" }, V.logo("Interview"), el("div", { class: "title", text: brief ? brief.title : "" }), acts);
  }
  function page(content, opts) { app.classList.remove("has-rail"); app.replaceChildren(header(opts), content); window.scrollTo(0, 0); }
  function message(text) { page(el("main", { class: "chat" }, el("div", { class: "panel" }, el("p", { text: text })))); }

  async function init() {
    if (!briefId) {
      app.replaceChildren(header(), el("main", { class: "chat" }, el("div", { class: "panel" }, el("h1", { text: "Velor Interview" }),
        el("p", { class: "muted", text: "Откройте персональную ссылку на интервью, которую прислала команда Velor. / Open the personal interview link the Velor team sent you." }))));
      return;
    }
    try { brief = await api("/api/brief?id=" + encodeURIComponent(briefId)); }
    catch (e) { app.replaceChildren(header(), el("main", { class: "chat" }, el("div", { class: "panel" }, el("p", { text: T.ru.missing + " / " + T.en.missing })))); return; }
    L = T[brief.lang === "en" ? "en" : "ru"];
    document.documentElement.lang = brief.lang === "en" ? "en" : "ru";
    document.title = brief.title + " · Velor";
    if (!brief.active && !preview) { message(L.closed); return; }
    buildSlides();
    if (preview) { showDeck(); return; }
    sid = V.lsGet("velor-sid-" + briefId); if (!sid) { sid = V.rid(); V.lsSet("velor-sid-" + briefId, sid); }
    try { session = await api("/api/session?b=" + briefId + "&s=" + sid); } catch (e) { session = { messages: [], status: "new" }; }
    // The presentation always opens first; the last slide starts or continues the interview.
    if (slides.length) { V.lsSet("velor-slide-" + briefId, 0); showDeck(); }
    else if (session.status === "done" || (session.messages || []).length) showChat();
    else showStart();
  }

  /* ---------- slides ---------- */
  function buildSlides() {
    slides = [];
    var p = brief.presentation; if (!p) return;
    var hasMid = p.midroll && p.midroll.enabled;
    var sec = L.sections, tt = L.titles;
    var stk = function (e) { return el("div", { class: "stk", "aria-hidden": "true", text: e }); };
    var lab = function (e, t) { return el("div", { class: "lab" }, el("span", { class: "e", "aria-hidden": "true", text: e }), t); };
    var fcard = function (e, t, body) { return el("div", { class: "fcard" }, el("div", { class: "fh" }, el("span", { class: "e", "aria-hidden": "true", text: e }), t), sents(body).map(function (x) { return el("p", { text: x }); })); };
    var toc = [], add = function (e, label, fn) { toc.push({ e: e, label: label, i: slides.length }); slides.push(fn); };
    var lead = L.coverLead(L.nSec(hasMid ? 6 : 5)).replace("{mid}", hasMid ? (brief.lang === "en" ? ", an optional mid-roll CTA" : ", CTA в середине видео") : "");
    var metaItems = [[L.for, brief.speaker], [L.client, brief.client], [L.by, brief.writtenBy]].filter(function (x) { return x[1]; });
    slides.push(function () {
      return [stk("\uD83D\uDC4B"), el("div", { class: "eyebrow", text: L.kicker }), el("h1", { text: brief.title }),
        metaItems.length ? el("div", { class: "metac" }, metaItems.map(function (x) { return el("span", null, el("span", { class: "k", text: x[0] }), el("span", { class: "v", text: x[1] })); })) : null,
        el("p", { class: "lead", text: brief.intro || lead }),
        el("div", { class: "toc" }, toc.map(function (x, n) {
          return el("button", { type: "button", onclick: function () { if (deckJump) deckJump(x.i); } },
            el("span", { class: "e", "aria-hidden": "true", text: x.e }), el("span", { class: "n", text: pad(n + 1) }), el("span", { class: "t", text: x.label }));
        }))];
    });
    if (p.concept && (p.concept.summary || p.concept.title)) add("\uD83C\uDFAC", tt.concept || sec.concept, function () {
      var r = brief.reference;
      return [stk("\uD83C\uDFAC"), el("div", { class: "eyebrow", text: sec.concept }), el("h2", { text: p.concept.title || brief.title }),
        rich(p.concept.summary),
        p.concept.audience ? el("div", { class: "fgrid" }, fcard("\uD83D\uDC65", L.audience, p.concept.audience)) : null,
        r && r.url ? [lab("\uD83D\uDCCE", L.reference),
          el("div", { class: "ref" },
            el("a", { class: "thumb", href: r.url, target: "_blank", rel: "noopener" }, el("img", { src: ytThumb(r), alt: r.title || "Reference video", loading: "lazy" })),
            el("div", null, el("p", { class: "rt", text: r.title || r.url }), r.channel ? el("div", { class: "rc", text: r.channel }) : null,
              r.note ? [el("div", { class: "rk", text: L.whyRef }), el("p", { class: "rn", text: r.note })] : null))] : null];
    });
    if (p.vision && p.vision.text) add("\uD83D\uDD2D", tt.vision, function () {
      return [stk("\uD83D\uDD2D"), el("h2", { text: tt.vision }), rich(p.vision.text),
        p.vision.feel ? el("div", { class: "fgrid" }, fcard("\uD83C\uDFA8", L.feel, p.vision.feel)) : null];
    });
    if (brief.outline && brief.outline.length) add("\uD83E\uDDED", tt.plan, function () {
      return [stk("\uD83E\uDDED"), el("h2", { text: tt.plan }), el("p", { class: "note", text: L.planNote }),
        el("ol", { class: "plan" }, brief.outline.map(function (x) {
          return el("li", null, el("div", null, el("div", { class: "pt", text: x.title }),
            (x.points || []).length ? el("ul", { class: "pts" }, x.points.map(function (t) { return el("li", { text: t }); })) : null));
        }))];
    });
    if (p.hook && (p.hook.draft || p.hook.note)) add("\uD83E\uDE9D", tt.hook, function () {
      return [stk("\uD83E\uDE9D"), el("h2", { text: tt.hook }),
        p.hook.note ? el("p", { class: "note", text: p.hook.note }) : null,
        p.hook.draft ? el("div", { class: "box gold" }, el("div", { class: "k", text: L.draftHook }), spoken(p.hook.draft)) : null];
    });
    if (hasMid) add("\uD83D\uDCE3", tt.midroll, function () {
      return [stk("\uD83D\uDCE3"), el("h2", { text: tt.midroll }), para(p.midroll.note),
        p.midroll.approach ? el("div", { class: "box" }, el("div", { class: "k", text: L.approach }), el("p", { style: "margin:0", text: p.midroll.approach })) : null,
        p.midroll.confirm ? el("p", { class: "note", text: p.midroll.confirm }) : null];
    });
    if (p.endcta && ((p.endcta.options || []).length || p.endcta.note)) add("\uD83D\uDC49", tt.endcta, function () {
      return [stk("\uD83D\uDC49"), el("h2", { text: tt.endcta }),
        p.endcta.note ? el("p", { class: "note", text: p.endcta.note }) : null,
        (p.endcta.options || []).map(function (o, i) {
          return el("div", { class: "box" + (i === 0 ? " gold" : "") }, el("div", { class: "k", text: o.label || (L.option + " " + "ABCD"[i]) }), spoken(o.text));
        })];
    });
    add("\uD83D\uDE80", tt.next, function () {
      var nx = p.next || {};
      return [stk("\uD83D\uDE80"), el("h2", { text: tt.next }),
        nx.good || nx.need ? el("div", { class: "fgrid" }, nx.good ? fcard("\u2705", L.good, nx.good) : null, nx.need ? fcard("\uD83E\uDDE9", L.need, nx.need) : null) : null,
        (nx.covers || []).length ? [lab("\uD83D\uDDC2\uFE0F", L.covers),
          el("ol", { class: "covers" }, nx.covers.map(function (c) { return el("li", { text: c }); }))] : null,
        el("div", { class: "tip" }, el("div", { class: "e", "aria-hidden": "true", text: "\uD83D\uDCA1" }), el("div", null, el("div", { class: "k", text: L.tipK }), el("p", { text: L.tip }))),
        el("div", { class: "startbar" },
          el("button", { class: "btn gold", type: "button", onclick: startFromDeck }, session.status === "done" ? L.viewAnswers : (session.messages || []).length ? L.cont : L.start, icon("arrow")),
          el("span", { class: "muted", text: preview ? L.preview : L.startNote }))];
    });
  }
  function para(t) { return t ? String(t).split(/\n{2,}/).map(function (x) { return el("p", { text: x }); }) : null; }
  function sents(t) {
    var out = [];
    String(t || "").split(/\n+/).forEach(function (par) {
      par.replace(/([.!?\u2026])\s+(?=[A-Z\u0410-\u042F\u0401\[\u00AB"\u201C(])/g, "$1\u0001").split("\u0001").forEach(function (x) { x = x.trim(); if (x) out.push(x); });
    });
    return out;
  }
  function rich(t) {
    var a = sents(t); if (!a.length) return null;
    return [el("p", { class: "big", text: a[0] }), a.length > 1 ? el("ul", { class: "pts" }, a.slice(1).map(function (x) { return el("li", { text: x }); })) : null];
  }
  function spoken(t) { return el("div", { class: "spoken" }, String(t || "").split(/\n+/).filter(Boolean).map(function (x) { return el("p", { text: x }); })); }
  function ytThumb(r) {
    var mm = String(r.url).match(/(?:youtu\.be\/|v=|\/shorts\/|\/embed\/|\/live\/)([A-Za-z0-9_-]{11})/);
    return mm ? "https://i.ytimg.com/vi/" + mm[1] + "/hqdefault.jpg" : (r.thumb || "/favicon.png");
  }
  function showDeck() {
    if (!slides.length) return;
    slideIdx = Math.min(V.lsGet("velor-slide-" + briefId) || 0, slides.length - 1);
    var stage = el("div", { class: "slide" });
    var count = el("div", { class: "count" });
    var prev = el("button", { class: "pg", type: "button", "aria-label": L.prev, onclick: function () { go(-1); } }, icon("left"));
    var next = el("button", { class: "pg", type: "button", "aria-label": L.next, onclick: function () { go(1); } }, icon("right"));
    var pager = el("div", { class: "pager" }, prev, count, next);
    var deck = el("main", { class: "deck" }, stage);
    function draw() {
      stage.replaceChildren.apply(stage, [].concat(slides[slideIdx]()).flat(3).filter(Boolean));
      stage.style.animation = "none"; void stage.offsetWidth; stage.style.animation = "";
      count.replaceChildren(el("b", { text: pad(slideIdx + 1) }), " / " + pad(slides.length));
      prev.disabled = slideIdx === 0; next.disabled = slideIdx === slides.length - 1;
      next.classList.toggle("pulse", slideIdx === 0);
      V.lsSet("velor-slide-" + briefId, slideIdx); window.scrollTo({ top: 0 });
    }
    function go(d) { var i = slideIdx + d; if (i < 0 || i >= slides.length) return; slideIdx = i; draw(); }
    deckJump = function (i) { if (i >= 0 && i < slides.length) { slideIdx = i; draw(); } };
    document.onkeydown = function (e) {
      if (!document.body.contains(deck) || /INPUT|TEXTAREA/.test((e.target || {}).tagName || "")) return;
      if (e.key === "ArrowRight") go(1); if (e.key === "ArrowLeft") go(-1);
    };
    page(el("div", null, deck, pager));
    draw();
  }
  function pad(n) { return (n < 10 ? "0" : "") + n; }
  function startFromDeck() {
    if (preview) { V.toast(L.preview); return; }
    document.onkeydown = null;
    if (session.status === "done" || (session.messages || []).length) { showChat(); return; }
    showChat(); askNext({});
  }
  function showStart() {
    var btn = el("button", { class: "btn gold", type: "button", onclick: function () { btn.disabled = true; showChat(); askNext({}); } }, L.start, icon("arrow"));
    page(el("main", { class: "chat" }, el("div", { class: "panel" },
      el("div", { class: "eyebrow", text: brief.speaker || "Velor Media" }), el("h1", { text: brief.title }),
      el("p", { class: "muted", text: brief.intro || L.startIntro }),
      el("div", { class: "startbar", style: "border:none;margin-top:10px;padding-top:6px" }, btn, el("span", { class: "muted", text: L.resume })))));
  }

  /* ---------- chat ---------- */
  var feed, input, sendBtn, micBtn, composer, retryEl, railEl;
  // Progress ring: one big in the left rail (wide screens), one small in the header (narrow screens).
  function ringEl(cls) {
    var w = el("span", { class: "ring " + cls, role: "progressbar", "aria-label": L.progress, "aria-valuemin": "0", "aria-valuemax": "100" });
    w.innerHTML = '<svg viewBox="0 0 36 36" aria-hidden="true"><circle class="tr" cx="18" cy="18" r="15.5"/><circle class="fg" cx="18" cy="18" r="15.5" pathLength="100"/></svg><b></b>';
    return w;
  }
  function setProgress(v) {
    v = Math.max(0, Math.min(100, Math.round(v || 0)));
    document.querySelectorAll(".ring").forEach(function (r) {
      r.querySelector(".fg").style.strokeDasharray = v + " 100"; r.querySelector("b").textContent = v + "%";
      r.setAttribute("aria-valuenow", String(v)); r.classList.toggle("full", v >= 100);
    });
    var sub = document.getElementById("railSub");
    if (sub) { var n = (session.messages || []).filter(function (m) { return m.role === "user"; }).length; sub.textContent = v >= 100 ? L.progressDone : L.answersN(n); }
  }
  function buildRail() {
    var topics = brief.outline && brief.outline.length ? brief.outline.map(function (x) { return x.title; })
      : (brief.presentation && brief.presentation.next && brief.presentation.next.covers) || [];
    return el("aside", { class: "rail" },
      el("div", { class: "rhead" }, ringEl("lg"), el("div", null, el("div", { class: "rk", text: L.progressK }), el("div", { class: "rs", id: "railSub" }))),
      topics.length ? el("div", { class: "rplan" }, el("div", { class: "rk", text: L.planK }),
        el("ol", null, topics.map(function (t) { return el("li", { text: t }); }))) : null);
  }
  function showChat() {
    document.onkeydown = null;
    feed = el("div", { "aria-live": "polite" });
    var main = el("main", { class: "chat" }, feed);
    var done = session.status === "done";
    page(main, { briefBtn: slides.length > 0, finishBtn: !done });
    railEl = buildRail(); app.append(railEl); app.classList.add("has-rail");
    app.querySelector(".top .acts").prepend(ringEl("sm"));
    setProgress(done ? 100 : session.progress || 0);
    (session.messages || []).forEach(function (mm) { addTurn(mm.role, mm.content); });
    if (done) { renderDone(); return; }
    buildComposer();
    var ms = session.messages || [];
    if (ms.length && ms[ms.length - 1].role === "user") showRetry();
    setTimeout(function () { window.scrollTo(0, document.body.scrollHeight); }, 30);
  }
  function addTurn(role, text) {
    var t = el("div", { class: "turn " + (role === "assistant" ? "ai" : "me") },
      el("div", { class: "who", text: role === "assistant" ? L.ai : L.you }), el("div", { class: "txt", text: text }));
    feed.append(t); return t;
  }
  function buildComposer() {
    input = el("textarea", { placeholder: L.placeholder, rows: "1", "aria-label": L.placeholder });
    var autosize = function () { input.style.height = "auto"; input.style.height = Math.min(input.scrollHeight, 240) + "px"; };
    input.addEventListener("input", function () { autosize(); V.lsSet("velor-draft-" + briefId, input.value); syncSend(); });
    input.addEventListener("keydown", function (e) { if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) { e.preventDefault(); submit(); } });
    var draft = V.lsGet("velor-draft-" + briefId); if (typeof draft === "string") input.value = draft;
    sendBtn = el("button", { class: "round send", type: "button", "aria-label": L.send, onclick: submit }, icon("send"));
    var SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    micBtn = SR ? el("button", { class: "round mic", type: "button", "aria-label": L.micStart, title: L.micStart, onclick: toggleMic }, icon("mic")) : null;
    composer = el("div", { class: "composer" },
      el("div", { class: "in-wrap" }, input, micBtn, sendBtn),
      el("div", { class: "under" }, el("span", { text: L.saved }),
        el("span", { class: "l" },
          el("button", { class: "btn link", type: "button", onclick: function () { input.value = L.coverage; submit(); } }, L.coverage),
          el("button", { class: "btn link", type: "button", onclick: function () { V.copyText(V.transcriptText(session.messages, L), L.copied); } }, L.copy))));
    app.append(composer); autosize(); syncSend();
    setTimeout(function () { input.focus(); }, 50);
  }
  function syncSend() { if (sendBtn) sendBtn.disabled = busy || !(input && input.value.trim()); }
  var rec = null, listening = false;
  function toggleMic() {
    var SR = window.SpeechRecognition || window.webkitSpeechRecognition; if (!SR) return;
    if (listening && rec) { rec.stop(); return; }
    rec = new SR(); rec.lang = brief.lang === "en" ? "en-US" : "ru-RU"; rec.continuous = true; rec.interimResults = true;
    var finalText = input.value ? input.value.replace(/\s*$/, " ") : "";
    rec.onresult = function (ev) {
      var interim = "";
      for (var i = ev.resultIndex; i < ev.results.length; i++) { var r = ev.results[i]; if (r.isFinal) finalText += r[0].transcript + " "; else interim += r[0].transcript; }
      input.value = finalText + interim; input.dispatchEvent(new Event("input"));
    };
    rec.onstart = function () { listening = true; micBtn.classList.add("on"); micBtn.title = L.micStop; };
    rec.onend = function () { listening = false; micBtn.classList.remove("on"); micBtn.title = L.micStart; };
    rec.onerror = function () {};
    try { rec.start(); } catch (e) {}
  }
  async function submit() {
    if (busy || !input) return; var text = (input.value || "").trim(); if (!text) return;
    if (listening && rec) { try { rec.stop(); } catch (e) {} }
    addTurn("user", text); input.value = ""; input.dispatchEvent(new Event("input")); V.lsSet("velor-draft-" + briefId, "");
    session.messages = (session.messages || []).concat([{ role: "user", content: text }]);
    await askNext({ text: text });
  }
  function showRetry() {
    if (retryEl) retryEl.remove();
    retryEl = el("div", { class: "retry" }, el("span", { text: L.err }),
      el("button", { class: "btn sm", type: "button", onclick: function () { retryEl.remove(); retryEl = null; askNext({}); } }, L.retry));
    feed.after(retryEl);
  }
  async function askNext(payload) {
    busy = true; syncSend();
    var tip = el("div", { class: "turn ai" }, el("div", { class: "who", text: L.ai }), el("div", { class: "txt" }, el("span", { class: "cursor" })));
    feed.append(tip); tip.scrollIntoView({ behavior: "smooth", block: "end" });
    var ok = false;
    try {
      var r = await api("/api/chat", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(Object.assign({ b: briefId, s: sid }, payload)) });
      tip.querySelector(".txt").textContent = r.reply; session.messages = r.messages; ok = true; if (r.progress != null) { session.progress = r.progress; setProgress(r.progress); }
      tip.scrollIntoView({ behavior: "smooth", block: "start" });
    } catch (e) { tip.remove(); showRetry(); }
    busy = false; syncSend(); if (input) input.focus();
    return ok;
  }
  function confirmFinish() {
    if (busy || !composer) return;
    var old = document.getElementById("confirmBar"); if (old) { old.remove(); return; }
    var bar = el("div", { class: "panel", id: "confirmBar" }, el("p", { style: "margin-top:0", text: L.confirmFinish }),
      el("div", { style: "display:flex;gap:10px;flex-wrap:wrap" },
        el("button", { class: "btn gold", type: "button", onclick: async function (ev) { ev.currentTarget.disabled = true; ev.currentTarget.textContent = L.finishing; await finish(); } }, L.yes),
        el("button", { class: "btn", type: "button", onclick: function () { bar.remove(); } }, L.no)));
    feed.after(bar); bar.scrollIntoView({ behavior: "smooth", block: "center" });
  }
  async function finish() {
    busy = true;
    try { await api("/api/finish", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ b: briefId, s: sid }) }); } catch (e) {}
    session.status = "done"; busy = false; showChat();
  }
  function renderDone() {
    feed.after(el("div", { class: "panel" }, el("div", { class: "eyebrow", text: brief.lang === "en" ? "Done" : "Готово" }),
      el("p", { style: "font-size:19px", text: L.done }),
      el("button", { class: "btn", type: "button", onclick: function () { V.copyText(V.transcriptText(session.messages, L), L.copied); } }, icon("copy"), L.copy)));
  }

  init();
})();
