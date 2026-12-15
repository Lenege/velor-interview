/* Velor Interview Studio: interviews, pre-interview presentations, responses and the client knowledge base. */
(function () {
  "use strict";
  var el = V.el, icon = V.icon;
  var app = document.getElementById("app");
  var key = V.lsGet("velor-admin") || "";
  var state = { briefs: [], clients: [], ai: null, usage: null, showRemoved: false, q: "", group: V.lsGet("velor-group") === "client" ? "client" : "stage", stage: "" };
  var SFORMAT = { skeleton: "Skeleton", word: "Word-for-word" };
  var SSTATUS = { draft: ["Draft", ""], review: ["In review", "gold"], ready: ["Ready to record", "green"], recorded: ["Recorded", "green"], published: ["Published", "green"] };
  function scriptChip(sc) { if (!sc || !sc.url) return null; var s2 = SSTATUS[sc.status] || SSTATUS.draft; return el("span", { class: "chip " + s2[1], text: "Script · " + (SFORMAT[sc.format] || "Skeleton") + " · " + s2[0] }); }
  var STATUS = { waiting: ["Waiting for answers", ""], progress: ["In progress", "gold"], done: ["Completed", "green"], script: ["Handoff ready", "green"], proof: ["Proof needed", "red"] };
  // The pipeline: every interview sits at exactly one stage.
  var STAGE_ORDER = ["waiting", "progress", "answered", "script", "video"];
  var STAGE = { waiting: ["No answers yet", "s0", "Link sent, the speaker has not started."], progress: ["Answering", "s1", "The speaker is in the middle of the interview."],
    answered: ["Interview completed", "s2", "All answers are in. The script is next."], script: ["Script ready", "s3", "The script is ready to record."], video: ["Video done", "s4", "Recorded or published."] };
  function stageOf(b) { return STAGE[b.stage] ? b.stage : "waiting"; }
  function stageChip(b) { var k = stageOf(b); return el("span", { class: "chip stg " + STAGE[k][1] }, el("i"), STAGE[k][0]); }
  function stageCounts(list) { var c = {}; STAGE_ORDER.forEach(function (k) { c[k] = 0; }); list.forEach(function (b) { c[stageOf(b)]++; }); return c; }

  function api(path, opts) {
    opts = opts || {}; opts.headers = Object.assign({ "Content-Type": "application/json", "x-admin-key": key }, opts.headers || {});
    return V.api(path, opts).catch(function (e) { if (e.status === 401) { V.lsSet("velor-admin", ""); key = ""; login(); } throw e; });
  }
  var post = function (body) { return api("/api/admin", { method: "POST", body: JSON.stringify(body) }); };
  var origin = location.origin;

  /* ---------- login ---------- */
  function login(err) {
    var pw = el("input", { class: "in", type: "password", id: "pw", autocomplete: "current-password" });
    var msg = el("p", { class: "hint", text: err || "" });
    var go = async function () {
      key = pw.value; try { await V.api("/api/admin?op=ping", { headers: { "x-admin-key": key } }); V.lsSet("velor-admin", key); route(); }
      catch (e) { msg.textContent = e.status === 401 ? "Wrong password." : "Could not sign in: " + e.message; }
    };
    pw.addEventListener("keydown", function (e) { if (e.key === "Enter") go(); });
    app.replaceChildren(el("div", { class: "login" },
      el("img", { src: "/assets/velor-logo.png", alt: "Velor" }), el("div", { class: "eyebrow", style: "margin:10px 0 40px;letter-spacing:.3em", text: "Interview Studio" }),
      el("label", { class: "f", for: "pw" }, "Password"), pw, el("div", { style: "margin-top:16px" }, el("button", { class: "btn gold", type: "button", onclick: go }, "Sign in")), msg));
    setTimeout(function () { pw.focus(); }, 30);
  }

  /* ---------- shell ---------- */
  function shell(crumbs, content, navOn) {
    var nav = el("nav", { class: "nav" },
      el("a", { href: "#/", class: navOn === "i" ? "on" : "" }, icon("chat"), "Interviews", el("span", { class: "n", text: String(state.briefs.filter(function (b) { return !b.removed; }).length || "") })),
      el("a", { href: "#/clients", class: navOn === "c" ? "on" : "" }, icon("users"), "Clients", el("span", { class: "n", text: String(state.clients.length || "") })),
      el("a", { href: "#/new", class: navOn === "n" ? "on" : "" }, icon("plus"), "New interview"));
    var side = el("aside", { class: "side" },
      el("a", { class: "logo", href: "#/", style: "text-decoration:none" }, el("img", { src: "/assets/velor-logo.png", alt: "Velor" }), el("span", { class: "eyebrow", text: "Interview Studio" })),
      el("div", { class: "grp", text: "WORKSPACE" }), nav,
      el("div", { class: "foot" }, el("div", { class: "avatar", text: "VM" }), el("div", { style: "flex:1" }, el("div", { text: "Velor Media" }),
        el("button", { class: "btn link", type: "button", style: "padding:0", onclick: function () { V.lsSet("velor-admin", ""); key = ""; login(); } }, "Sign out"))));
    var ai = el("span", { class: "ai-dot " + (state.ai === true ? "ok" : state.ai === false ? "bad" : "") }, el("i"), state.ai === false ? "AI key error" : state.ai === true ? "AI connected" : "Checking AI…");
    var head = el("div", { class: "mhead" },
      el("div", { class: "crumbs" }, crumbs.map(function (c, i) {
        return [i ? icon("right") : null, c[1] ? el("a", { href: c[1], text: c[0] }) : el("span", { class: i === crumbs.length - 1 ? "cur" : "", text: c[0] })];
      })),
      el("div", { style: "display:flex;align-items:center;gap:22px" }, V.themeToggle(), ai));
    app.replaceChildren(el("div", { class: "studio" }, side, el("div", { class: "main" }, head, el("div", { class: "wrap" }, content))));
    window.scrollTo(0, 0);
  }

  async function loadAll() {
    var r = await Promise.all([api("/api/admin?op=briefs"), api("/api/admin?op=clients")]);
    state.briefs = r[0].briefs; state.clients = r[1].clients;
  }
  function pingAI() {
    if (state.ai !== null) return;
    api("/api/admin?op=ping").then(function (r) { state.ai = !!r.ai; var d = document.querySelector(".ai-dot"); if (d) { d.className = "ai-dot " + (r.ai ? "ok" : "bad"); d.lastChild.textContent = r.ai ? "AI connected" : "AI key error"; } }).catch(function () {});
  }

  /* ---------- router ---------- */
  async function route() {
    if (!key) { login(); return; }
    var h = (location.hash || "#/").slice(1);
    try {
      if (h === "/" || h === "") return await home();
      if (h === "/new") return await editForm(null);
      if (h === "/clients") return await clientsView();
      var m;
      if ((m = h.match(/^\/i\/([a-z0-9-]+)\/edit$/))) return await editForm(m[1]);
      if ((m = h.match(/^\/i\/([a-z0-9-]+)$/))) return await detail(m[1]);
      if ((m = h.match(/^\/c\/([a-z0-9-]+)$/))) return await clientView(m[1]);
      location.hash = "#/";
    } catch (e) { if (e.status !== 401) shell([["Studio"]], el("div", { class: "empty", text: "Something went wrong: " + e.message })); }
    finally { pingAI(); }
  }
  window.addEventListener("hashchange", route);

  /* ---------- home: the pipeline, grouped by stage or by client ---------- */
  async function home() {
    await loadAll();
    if (!state.usage) api("/api/admin?op=usage").then(function (u) { state.usage = u; var n = document.getElementById("usageBig"); if (n) fillUsage(); }).catch(function () {});
    var live = state.briefs.filter(function (b) { return !b.removed; });
    var counts = stageCounts(live);
    var board = el("div");
    var search = el("input", { type: "search", placeholder: "Search interviews…", value: state.q, oninput: function () { state.q = search.value; draw(); } });
    var remBtn = el("button", { class: "btn", type: "button", onclick: function () { state.showRemoved = !state.showRemoved; remBtn.textContent = state.showRemoved ? "Hide removed" : "Show removed"; draw(); } }, state.showRemoved ? "Hide removed" : "Show removed");
    var countB = el("span", { class: "count-badge" });
    var pipe = el("div", { class: "pipe", role: "group", "aria-label": "Filter by stage" });
    function drawPipe() {
      var cell = function (k, label, n, cls, hint) {
        return el("button", { class: "pcell " + cls + (state.stage === k ? " on" : ""), type: "button", title: hint || "", "aria-pressed": state.stage === k ? "true" : "false",
          onclick: function () { state.stage = state.stage === k ? "" : k; drawPipe(); draw(); } },
          el("span", { class: "pk" }, cls ? el("i") : null, label), el("span", { class: "pv", text: pad(n) }));
      };
      pipe.replaceChildren.apply(pipe, [cell("", "All interviews", live.length, "")].concat(STAGE_ORDER.map(function (k) { return cell(k, STAGE[k][0], counts[k], STAGE[k][1], STAGE[k][2]); })));
    }
    var seg = el("div", { class: "seg", role: "group", "aria-label": "Group interviews" });
    function drawSeg() {
      seg.replaceChildren.apply(seg, [["stage", "By stage"], ["client", "By client"]].map(function (g) {
        return el("button", { type: "button", class: state.group === g[0] ? "on" : "", "aria-pressed": state.group === g[0] ? "true" : "false",
          onclick: function () { state.group = g[0]; V.lsSet("velor-group", g[0]); drawSeg(); draw(); } }, g[1]);
      }));
    }
    function draw() {
      var q = state.q.trim().toLowerCase();
      var list = state.briefs.filter(function (b) {
        return (state.showRemoved || !b.removed) && (!state.stage || stageOf(b) === state.stage) && (!q || [b.title, b.client, b.speaker, b.summary].join(" ").toLowerCase().indexOf(q) >= 0);
      });
      countB.textContent = String(list.length);
      if (!state.briefs.length) { board.replaceChildren(el("div", { class: "empty" }, "No interviews yet. Create the first one.")); return; }
      if (!list.length) { board.replaceChildren(el("div", { class: "empty" }, q ? "Nothing found." : "No interviews at this stage.")); return; }
      board.replaceChildren.apply(board, state.group === "client" ? byClient(list) : byStage(list, !q && !state.stage));
    }
    var content = [
      el("div", { class: "hero" },
        el("div", null, el("div", { class: "eyebrow", text: "From idea to expertise" }),
          el("h1", null, "A great script", el("span", { text: "starts with a conversation." })),
          el("p", { text: "Every video in one place: where the interview is, where the script is, what is done." })),
        el("div", { class: "acts" }, el("a", { class: "btn gold", href: "#/new" }, icon("plus"), "Create interview"))),
      pipe,
      el("div", { class: "listhead" }, el("h2", null, "Interviews", countB), seg, el("div", { class: "sp" }), remBtn,
        el("label", { class: "search" }, icon("search"), search),
        el("button", { class: "btn", type: "button", "aria-label": "Refresh", onclick: function () { route(); } }, icon("refresh"))),
      board,
      el("div", { class: "usage" },
        el("div", null, el("div", { class: "eyebrow", text: "Claude API · this month (UTC)" }), el("div", { class: "big", id: "usageBig", text: "…" }), el("div", { class: "sub", id: "usageSub", text: "Tokens used by interviews, presentations and handoffs." })),
        el("a", { class: "btn", href: "https://platform.claude.com/", target: "_blank", rel: "noopener" }, "Open Claude Console", icon("out")))];
    shell([["Studio", "#/"], ["Interviews"]], content, "i");
    drawPipe(); drawSeg(); draw(); if (state.usage) fillUsage();
  }
  function fillUsage() {
    var u = state.usage, n = document.getElementById("usageBig"); if (!n || !u) return;
    n.textContent = fmtNum(u.input + u.output) + " tokens";
    document.getElementById("usageSub").textContent = fmtNum(u.input) + " in · " + fmtNum(u.output) + " out · " + u.calls + " requests in " + u.month;
  }
  function byUpdated(x, y) { return String(y.updatedAt || y.createdAt || "").localeCompare(String(x.updatedAt || x.createdAt || "")); }
  function byStage(list, showEmpty) {
    return STAGE_ORDER.map(function (k) {
      var rows = list.filter(function (b) { return stageOf(b) === k; }).sort(byUpdated);
      if (!rows.length && !showEmpty) return null;
      return el("section", { class: "grp-t" },
        el("div", { class: "gh" }, el("span", { class: "chip stg " + STAGE[k][1] }, el("i"), STAGE[k][0]), el("span", { class: "count-badge", text: String(rows.length) }), el("span", { class: "gd", text: STAGE[k][2] })),
        rows.length ? table(rows, "client") : el("div", { class: "gempty", text: "Nothing at this stage." }));
    });
  }
  function byClient(list) {
    var groups = {}, order = [];
    list.forEach(function (b) {
      var k = b.clientId || (b.client ? "name:" + b.client : "");
      if (!groups[k]) { groups[k] = { id: b.clientId || "", name: b.client || "No client", rows: [] }; order.push(k); }
      groups[k].rows.push(b);
    });
    order.sort(function (x, y) { return !x ? 1 : !y ? -1 : groups[x].name.localeCompare(groups[y].name); });
    return order.map(function (k) {
      var g = groups[k], c = stageCounts(g.rows);
      g.rows.sort(function (x, y) { return STAGE_ORDER.indexOf(stageOf(x)) - STAGE_ORDER.indexOf(stageOf(y)) || byUpdated(x, y); });
      return el("section", { class: "grp-t" },
        el("div", { class: "gh" }, g.id ? el("a", { class: "gname", href: "#/c/" + g.id, text: g.name }) : el("span", { class: "gname", text: g.name }),
          el("span", { class: "count-badge", text: String(g.rows.length) }), stageBar(c), g.id ? el("a", { class: "btn link glink", href: "#/c/" + g.id }, "Open client", icon("right")) : null),
        table(g.rows, "stage"));
    });
  }
  // Small "2 answering · 1 script ready" line for a group of interviews.
  function stageBar(c) {
    return el("span", { class: "sbar" }, STAGE_ORDER.filter(function (k) { return c[k]; }).map(function (k) {
      return el("span", { class: "sb " + STAGE[k][1] }, el("i"), c[k] + " " + STAGE[k][0].toLowerCase());
    }));
  }
  // The interviews table. `second` picks the column next to the title: "client" (grouped by stage) or "stage" (grouped by client).
  function table(rows, second) {
    var go = function (b) { return function (e) { if (e.target.closest("a")) return; location.hash = "#/i/" + b.id; }; };
    return el("div", { class: "tbl-w" }, el("table", { class: "tbl" },
      el("thead", null, el("tr", null, el("th", { text: "Video" }), el("th", { text: second === "stage" ? "Stage" : "Client" }), el("th", { text: "Answers" }), el("th", { text: "Script" }), el("th", { class: "r", text: "Updated" }))),
      el("tbody", null, rows.map(function (b) {
        var st = stageOf(b);
        var flags = [b.removed ? el("span", { class: "chip red", text: "Removed" }) : !b.active ? el("span", { class: "chip", text: "Closed" }) : null,
          b.proof ? el("span", { class: "chip red", text: "Proof needed" }) : null,
          b.stageManual ? el("span", { class: "chip", title: "The stage was set by hand on the interview page.", text: "Stage set by hand" }) : null];
        var ans = !b.answers ? el("span", { class: "dim", text: "—" })
          : el("span", null, plural(b.answers, "answer"), st === "progress" && b.progress ? el("span", { class: "dim", text: " · " + b.progress + "%" }) : null);
        var sc = b.script && b.script.url
          ? el("a", { class: "sclink", href: b.script.url, target: "_blank", rel: "noopener", title: "Open the script" }, (SFORMAT[b.script.format] || "Skeleton") + " · " + (SSTATUS[b.script.status] || SSTATUS.draft)[0], icon("out"))
          : b.handoff ? el("span", { class: "dim", text: "Handoff ready" }) : el("span", { class: "dim", text: "—" });
        return el("tr", { class: b.removed ? "removed" : "", onclick: go(b) },
          el("td", { class: "tv" }, el("a", { href: "#/i/" + b.id, text: b.title }), el("div", { class: "sub" }, [b.speaker ? el("span", { text: b.speaker }) : null].concat(flags))),
          el("td", null, second === "stage" ? stageChip(b) : (b.clientId ? el("a", { class: "cl", href: "#/c/" + b.clientId, text: b.client }) : el("span", { class: b.client ? "" : "dim", text: b.client || "No client" }))),
          el("td", null, ans), el("td", null, sc),
          el("td", { class: "r dim", text: V.fmtDate(b.updatedAt || b.createdAt, "en") }));
      }))));
  }

  /* ---------- create / edit ---------- */
  async function editForm(id) {
    if (!state.clients.length) await loadAll();
    var b = id ? (await api("/api/admin?op=brief&id=" + id)).brief : { lang: "ru", writtenBy: "Velor Media" };
    var f = {};
    var inp = function (name, val, ph) { f[name] = el("input", { class: "in", id: "f_" + name, value: val || "", placeholder: ph || "" }); return f[name]; };
    var area = function (name, val, ph, rows) { f[name] = el("textarea", { class: "in", id: "f_" + name, rows: String(rows || 4), placeholder: ph || "" }); f[name].value = val || ""; return f[name]; };
    var lab = function (forName, t) { return el("label", { class: "f", for: "f_" + forName, text: t }); };
    var dl = el("datalist", { id: "clientList" }, state.clients.map(function (c) { return el("option", { value: c.name }); }));
    f.lang = el("select", { class: "in", id: "f_lang" }, el("option", { value: "ru", text: "Русский" }), el("option", { value: "en", text: "English" })); f.lang.value = b.lang || "ru";
    var ref = b.reference || {};
    var sc = b.script || {};
    f.scFormat = el("select", { class: "in", id: "f_scFormat" }, Object.keys(SFORMAT).map(function (k) { return el("option", { value: k, text: SFORMAT[k] }); })); f.scFormat.value = sc.format || "skeleton";
    f.scStatus = el("select", { class: "in", id: "f_scStatus" }, Object.keys(SSTATUS).map(function (k) { return el("option", { value: k, text: SSTATUS[k][0] }); })); f.scStatus.value = sc.status || "draft";
    var msg = el("span", { class: "hint" });
    f.planFmt = formatSelect(sc.format);
    var doSave = async function (fillAfter) {
      var body = { title: f.title.value, speaker: f.speaker.value, client: f.client.value, writtenBy: f.writtenBy.value, lang: f.lang.value,
        context: f.context.value, intro: f.intro.value, reference: { url: f.refUrl.value, note: f.refNote.value, title: f.refTitle.value },
        script: { url: f.scUrl.value, title: f.scTitle.value, format: f.scFormat.value, status: f.scStatus.value, note: f.scNote.value } };
      var planText = f.plan ? f.plan.value.trim() : "";
      if (planText) body.plan = { text: planText, format: f.planFmt.value };
      if (!body.title.trim() || !(body.context.trim() || planText)) { msg.textContent = id ? "Video title and the brief are required." : "Add a video title and describe the video in the plan."; return; }
      if (fillAfter && !planText) { msg.textContent = "Describe the video in the plan first."; return; }
      save.disabled = true; if (saveFill) saveFill.disabled = true; msg.textContent = "Saving…";
      try {
        if (id) { await post(Object.assign({ op: "update", id: id }, body)); location.hash = "#/i/" + id; }
        else {
          if (f.slug.value.trim()) body.id = f.slug.value.trim();
          var r = await post(Object.assign({ op: "create" }, body));
          if (fillAfter) {
            msg.textContent = "Created. Filling sections, questions and presentation… (about a minute)";
            try { await post({ op: "autofill", id: r.id, text: planText, format: f.planFmt.value }); }
            catch (e2) { V.toast("Created, but could not fill: " + e2.message); }
          }
          location.hash = "#/i/" + r.id;
        }
      } catch (e) { msg.textContent = "Could not save: " + e.message; save.disabled = false; if (saveFill) saveFill.disabled = false; }
    };
    var save = el("button", { class: id ? "btn gold" : "btn", type: "button", onclick: function () { doSave(false); } }, id ? "Save changes" : "Create without filling");
    var saveFill = id ? null : el("button", { class: "btn gold", type: "button", onclick: function () { doSave(true); } }, icon("spark"), "Create and fill everything");
    var planBox = id ? null : (function () {
      var a = area("plan", "", PLAN_PH, 8);
      return el("div", { class: "sect plan-sect" }, el("div", { class: "h" }, el("h2", { text: "Video plan" }), dictate(a, function () { return f.lang.value; })),
        el("p", { class: "muted", style: "margin-top:0", text: "Describe the video in a few sentences. \"Create and fill everything\" turns it into the section outline, the interviewer's questions and the pre-interview presentation." }),
        a, el("div", { class: "prow" }, f.planFmt));
    })();
    var content = [
      el("div", { class: "dhead" }, el("div", null, el("div", { class: "eyebrow", text: id ? "Edit interview" : "New interview" }), el("h1", { text: id ? b.title : "Create interview" }),
        el("p", { class: "muted", style: "margin:0", text: id ? "The speaker's name goes here, so the client is never asked for it." : "Give it a title, say who speaks, describe the video. The rest is filled for you." }))),
      el("div", { class: "sect" }, el("div", { class: "h" }, el("h2", { text: "Who and what" })),
        el("div", { class: "grid2" },
          el("div", null, lab("title", "Video title"), inp("title", b.title, "e.g. How we got 40 clients from one YouTube video")),
          el("div", null, lab("speaker", "Speaker (the person interviewed)"), inp("speaker", b.speaker, "e.g. Даниэль")),
          el("div", null, lab("client", "Client / company"), (function () { var i = inp("client", b.client, "e.g. Velor Media"); i.setAttribute("list", "clientList"); return i; })(), dl,
            el("div", { class: "hint", text: "Answers from all interviews of the same client go to one knowledge base." })),
          el("div", null, lab("writtenBy", "Written by"), inp("writtenBy", b.writtenBy, "Velor Media")),
          el("div", null, lab("lang", "Interview language"), f.lang),
          id ? el("div") : el("div", null, lab("slug", "Link (optional)"), inp("slug", "", "daniel-video-2"), el("div", { class: "hint", text: origin + "/<link>" })))),
      planBox,
      el("div", { class: "sect" }, el("div", { class: "h" }, el("h2", { text: "Reference video" })),
        el("div", { class: "grid2" },
          el("div", null, lab("refUrl", "YouTube link"), inp("refUrl", ref.url, "https://www.youtube.com/watch?v=…")),
          el("div", null, lab("refTitle", "Title (filled automatically if empty)"), inp("refTitle", ref.title, ""))),
        lab("refNote", "Why this reference"), area("refNote", ref.note, "What we take from it: structure, pacing, the way the hook works…", 3)),
      el("div", { class: "sect" }, el("div", { class: "h" }, el("h2", { text: "Script" })),
        el("div", { class: "grid2" },
          el("div", null, lab("scUrl", "Google Doc link"), inp("scUrl", sc.url, "https://docs.google.com/document/d/…")),
          el("div", null, lab("scTitle", "Doc name (optional)"), inp("scTitle", sc.title, "e.g. Каркас V2")),
          el("div", null, lab("scFormat", "Format"), f.scFormat),
          el("div", null, lab("scStatus", "Status"), f.scStatus)),
        lab("scNote", "Note (what is still missing, next step)"), area("scNote", sc.note, "e.g. Waiting for the speaker's numbers for Section 5.", 2),
        el("div", { class: "hint", text: "Leave the link empty to remove the script from this interview." })),
      el("div", { class: "sect" }, el("div", { class: "h" }, el("h2", { text: id ? "Brief for the interviewer" : "Extra notes for the interviewer (optional)" })),
        lab("context", "Idea, notes, research, what we already know (private, the client never sees it)"),
        area("context", b.context, "Topic and promise of the video, audience, offer, what must be covered, what to avoid…", 12),
        lab("intro", "Short intro on the cover slide (optional)"), area("intro", b.intro, "Leave empty to use the default intro.", 2)),
      el("div", { style: "display:flex;gap:12px;align-items:center;flex-wrap:wrap" }, saveFill, save, el("a", { class: "btn", href: id ? "#/i/" + id : "#/" }, "Cancel"), msg)];
    shell([["Studio", "#/"], ["Interviews", "#/"], [id ? "Edit" : "New interview"]], content, id ? "i" : "n");
  }

  /* ---------- interview detail ---------- */
  async function detail(id) {
    var r = await api("/api/admin?op=brief&id=" + id); var b = r.brief, sm = r.summary;
    if (!state.briefs.length) await loadAll();
    var link = origin + "/" + id;
    var st = STATUS[sm.status] || STATUS.waiting;
    var toggle = el("button", { class: "btn sm", type: "button", onclick: async function () { await post({ op: "update", id: id, active: !(b.active !== false) }); route(); } }, b.active !== false ? "Close interview" : "Open interview");
    var rem = el("button", { class: "btn sm danger", type: "button", onclick: async function () {
      if (!b.removed && !confirm("Remove this interview? The link stops working. You can restore it later.")) return;
      await post({ op: b.removed ? "restore" : "remove", id: id }); route(); } }, b.removed ? "Restore" : "Remove");
    var stageSel = el("select", { class: "in stage-sel", "aria-label": "Stage" },
      [el("option", { value: "", text: "Stage: automatic" })].concat(STAGE_ORDER.map(function (k) { return el("option", { value: k, text: "Set: " + STAGE[k][0] }); })));
    stageSel.value = sm.stageManual ? sm.stage : "";
    stageSel.title = "Automatic follows the answers and the script status (now: " + STAGE[STAGE[sm.stageAuto] ? sm.stageAuto : "waiting"][0] + "). Pick a stage to set it by hand.";
    stageSel.onchange = async function () {
      try { await post({ op: "update", id: id, stage: stageSel.value }); V.toast(stageSel.value ? "Stage set by hand" : "Stage is automatic again"); route(); }
      catch (e) { V.toast("Could not update: " + e.message); }
    };
    var presBox = el("div");
    var sessBox = el("div", null, el("p", { class: "muted", text: "Loading responses…" }));
    var content = [
      el("div", { class: "dhead" },
        el("div", { style: "min-width:0;flex:1" },
          el("div", { class: "eyebrow", text: [b.client, b.speaker].filter(Boolean).join(" · ") || "Interview" }),
          el("h1", { text: b.title }),
          el("div", { style: "display:flex;gap:8px;flex-wrap:wrap;align-items:center" }, stageChip(sm), stageSel, sm.status === "proof" || sm.status === "script" ? el("span", { class: "chip " + st[1], text: st[0] }) : null,
            b.active === false ? el("span", { class: "chip red", text: "Closed" }) : null, b.removed ? el("span", { class: "chip red", text: "Removed" }) : null,
            el("span", { class: "chip", text: plural(sm.answers, "answer") + " · " + plural(sm.sessions, "session") }), b.outline && b.outline.length ? el("span", { class: "chip gold", text: plural(b.outline.length, "section") }) : null, el("span", { class: "chip", text: b.lang === "en" ? "English" : "Русский" })),
          el("div", { class: "linkbox" }, el("code", { text: link }),
            el("button", { class: "btn sm", type: "button", onclick: function () { V.copyText(link, "Link copied"); } }, icon("copy"), "Copy"),
            el("a", { class: "btn sm", href: "/" + id + "?preview=1", target: "_blank", rel: "noopener" }, "Preview", icon("out")))),
        el("div", { class: "acts" }, el("a", { class: "btn sm", href: "#/i/" + id + "/edit" }, "Edit details"), toggle, rem)),
      planSect(b),
      scriptSect(b),
      el("div", { class: "sect" }, el("div", { class: "h" }, el("h2", { text: "Pre-interview presentation" })),
        el("p", { class: "muted", style: "margin-top:0", text: "The client reads these slides before the interview starts: the concept, the reference, a first hook draft, CTAs and what we need from them. The interviewer uses them as the agenda." }), presBox),
      el("div", { class: "sect" }, el("div", { class: "h" }, el("h2", { text: "Responses" }),
        b.clientId ? el("a", { class: "btn sm", href: "#/c/" + b.clientId }, icon("users"), "Client: " + b.client) : el("span", { class: "hint", text: "Add a client in Edit details to build a knowledge base." })), sessBox)];
    shell([["Studio", "#/"], ["Interviews", "#/"], [b.title]], content, "i");
    drawPresentation(presBox, b);
    loadSessions(sessBox, b);
  }

  function scriptSect(b) {
    var sc = b.script;
    var body;
    if (!sc || !sc.url) {
      body = el("div", { class: "empty", style: "padding:28px" }, el("p", { style: "margin-top:0", text: "No script linked yet." }),
        el("a", { class: "btn sm", href: "#/i/" + b.id + "/edit" }, icon("plus"), "Link a Google Doc"));
    } else {
      var sel = el("select", { class: "in", style: "width:auto;min-width:180px", "aria-label": "Script status" }, Object.keys(SSTATUS).map(function (k) { return el("option", { value: k, text: SSTATUS[k][0] }); }));
      sel.value = sc.status || "draft";
      sel.onchange = async function () {
        try { await post({ op: "update", id: b.id, script: Object.assign({}, sc, { status: sel.value }) }); V.toast("Script status updated"); route(); }
        catch (e) { V.toast("Could not update: " + e.message); }
      };
      body = el("div", null,
        el("div", { style: "display:flex;gap:10px;flex-wrap:wrap;align-items:center" },
          el("a", { class: "btn gold sm", href: sc.url, target: "_blank", rel: "noopener" }, "Open script", icon("out")),
          el("span", { class: "chip", text: SFORMAT[sc.format] || "Skeleton" }), sel,
          el("a", { class: "btn sm", href: "#/i/" + b.id + "/edit" }, "Change link")),
        sc.title ? el("p", { class: "muted", style: "margin:14px 0 0", text: sc.title }) : null,
        sc.note ? el("p", { class: "hint", style: "margin:8px 0 0", text: sc.note }) : null,
        el("p", { class: "hint", style: "margin:8px 0 0", text: "Updated " + V.fmtDate(sc.updatedAt, "en") }));
    }
    return el("div", { class: "sect" }, el("div", { class: "h" }, el("h2", { text: "Script" })), body);
  }

  /* ---------- video plan: a short description fills the sections, the questions and the presentation ---------- */
  var PFORMAT = { skeleton: "Talking points by section", word: "Word-for-word script" };
  var PLAN_PH = "Say it the way you would explain it to a teammate: what the video is about, how it goes, the sections and the main points it has to cover, and what to ask the speaker.";
  function formatSelect(val) {
    var s2 = el("select", { class: "in", style: "width:auto;min-width:230px", "aria-label": "Script format" }, Object.keys(PFORMAT).map(function (k) { return el("option", { value: k, text: PFORMAT[k] }); }));
    s2.value = PFORMAT[val] ? val : "skeleton"; return s2;
  }
  // Mic button that dictates into a textarea (Chrome, Edge, Safari). Returns null where the browser has no speech recognition.
  function dictate(area, getLang) {
    var SR = window.SpeechRecognition || window.webkitSpeechRecognition; if (!SR) return null;
    var rec = null, on = false;
    var btn = el("button", { class: "btn sm micb", type: "button", onclick: function () {
      if (on && rec) { rec.stop(); return; }
      rec = new SR(); rec.lang = getLang() === "en" ? "en-US" : "ru-RU"; rec.continuous = true; rec.interimResults = true;
      var done = area.value ? area.value.replace(/\s*$/, " ") : "";
      rec.onresult = function (ev) {
        var interim = "";
        for (var i = ev.resultIndex; i < ev.results.length; i++) { var r = ev.results[i]; if (r.isFinal) done += r[0].transcript + " "; else interim += r[0].transcript; }
        area.value = done + interim; area.dispatchEvent(new Event("input"));
      };
      rec.onstart = function () { on = true; btn.classList.add("on"); lbl.textContent = "Stop"; };
      rec.onend = function () { on = false; btn.classList.remove("on"); lbl.textContent = "Dictate"; };
      rec.onerror = function () {};
      try { rec.start(); } catch (e) {}
    } }, icon("mic"));
    var lbl = el("span", { text: "Dictate" }); btn.append(lbl);
    return btn;
  }
  function outlineToText(o) {
    return (o || []).map(function (x) {
      return ["# " + x.title].concat((x.points || []).map(function (t) { return "- " + t; }), (x.questions || []).map(function (t) { return "? " + t; })).join("\n");
    }).join("\n\n");
  }
  function textToOutline(t) {
    var out = [], cur = null;
    String(t || "").split("\n").forEach(function (line) {
      line = line.trim(); if (!line) return;
      if (line.charAt(0) === "#") { cur = { title: line.replace(/^#+\s*/, ""), points: [], questions: [] }; out.push(cur); return; }
      if (!cur) { cur = { title: line, points: [], questions: [] }; out.push(cur); return; }
      if (line.charAt(0) === "?") cur.questions.push(line.replace(/^\?+\s*/, ""));
      else cur.points.push(line.replace(/^[-•*]+\s*/, ""));
    });
    return out;
  }
  function planSect(b) {
    var plan = b.plan || {}, draftKey = "velor-plan-" + b.id;
    var ta = el("textarea", { class: "in", rows: "7", id: "planText", placeholder: PLAN_PH });
    ta.value = V.lsGet(draftKey) || plan.text || "";
    ta.oninput = function () { V.lsSet(draftKey, ta.value); };
    var fmt = formatSelect(plan.format || (b.script && b.script.format));
    var msg = el("span", { class: "hint", style: "margin:0" });
    var fill = el("button", { class: "btn gold sm", type: "button", onclick: async function () {
      var text = ta.value.trim();
      if (!text) { msg.textContent = "Describe the video first."; ta.focus(); return; }
      if ((b.outline || b.presentation) && !confirm("Replace the current sections and the presentation with a new AI draft?")) return;
      fill.disabled = true; fillLbl.textContent = "Filling… (about a minute)"; msg.textContent = "";
      try { await post({ op: "autofill", id: b.id, text: text, format: fmt.value }); V.lsSet(draftKey, ""); V.toast("Filled: sections, questions, presentation"); route(); }
      catch (e) { msg.textContent = "Could not fill: " + e.message; fill.disabled = false; fillLbl.textContent = "Fill everything"; }
    } }, icon("spark"));
    var fillLbl = el("span", { text: b.outline ? "Refill everything" : "Fill everything" }); fill.append(fillLbl);
    var saveText = el("button", { class: "btn sm", type: "button", onclick: async function () {
      try { await post({ op: "update", id: b.id, plan: { text: ta.value, format: fmt.value } }); V.lsSet(draftKey, ""); V.toast("Plan text saved"); }
      catch (e) { V.toast("Could not save: " + e.message); }
    } }, "Save text only");
    var mic = dictate(ta, function () { return b.lang; });
    var view = el("div");
    function drawOutline() {
      var o = b.outline;
      if (!o || !o.length) { view.replaceChildren(); return; }
      var prev = el("div");
      var ask = el("button", { class: "btn sm", type: "button", onclick: async function () {
        ask.disabled = true; ask.textContent = "Asking…";
        try { var r = await post({ op: "ask", id: b.id }); prev.replaceChildren(el("div", { class: "qprev" }, el("div", { class: "ok", text: "The interviewer would open with" }), el("p", { text: r.text }))); }
        catch (e) { V.toast("Could not preview: " + e.message); }
        ask.disabled = false; ask.textContent = "Preview first question";
      } }, "Preview first question");
      view.replaceChildren(
        el("div", { class: "ohead" }, el("h3", { text: plural(o.length, "section") + " · " + plural(o.reduce(function (n, x) { return n + (x.points || []).length; }, 0), "point") + " · " + plural(o.reduce(function (n, x) { return n + (x.questions || []).length; }, 0), "question") }),
          el("button", { class: "btn sm", type: "button", onclick: editOutline }, "Edit sections"), ask,
          el("button", { class: "btn sm danger", type: "button", onclick: async function () { if (!confirm("Clear the sections? The interviewer goes back to the general order.")) return; await post({ op: "update", id: b.id, outline: null }); route(); } }, "Clear")),
        prev,
        el("div", { class: "oline" }, o.map(function (x, i) {
          return el("div", { class: "osec" }, el("div", { class: "on", text: pad(i + 1) }),
            el("div", { class: "ob" }, el("h4", { text: x.title }),
              (x.points || []).length ? el("ul", { class: "opts" }, x.points.map(function (t) { return el("li", { text: t }); })) : null,
              (x.questions || []).length ? el("div", { class: "oq" }, el("div", { class: "ok", text: "Ask" }), el("ul", null, x.questions.map(function (t) { return el("li", { text: t }); }))) : null));
        })));
    }
    function editOutline() {
      var t2 = el("textarea", { class: "in mono", rows: "22" }); t2.value = outlineToText(b.outline);
      var m2 = el("span", { class: "hint", style: "margin:0" });
      view.replaceChildren(
        el("p", { class: "hint", text: "# Section title   ·   - point the speaker must touch   ·   ? question for the interview" }), t2,
        el("div", { style: "display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin-top:12px" },
          el("button", { class: "btn gold sm", type: "button", onclick: async function () {
            var o2 = textToOutline(t2.value);
            if (!o2.length) { m2.textContent = "Add at least one section that starts with #."; return; }
            try { var r = await post({ op: "update", id: b.id, outline: o2 }); b.outline = r.brief.outline; V.toast("Sections saved"); drawOutline(); }
            catch (e) { m2.textContent = "Could not save: " + e.message; }
          } }, "Save sections"),
          el("button", { class: "btn sm", type: "button", onclick: drawOutline }, "Cancel"), m2));
    }
    drawOutline();
    return el("div", { class: "sect plan-sect" }, el("div", { class: "h" }, el("h2", { text: "Video plan" }), mic),
      el("p", { class: "muted", style: "margin-top:0", text: "Describe the video in a few sentences. One button turns it into the section outline, the interviewer's questions and the pre-interview presentation." }),
      ta,
      el("div", { class: "prow" }, fmt, fill, saveText, msg),
      view);
  }

  function emptyPres() { return { concept: {}, vision: {}, hook: {}, midroll: { enabled: false }, endcta: { options: [{}, {}] }, next: { covers: [] } }; }
  function drawPresentation(box, b) {
    var p = b.presentation;
    var gen = el("button", { class: "btn gold sm", type: "button", onclick: async function () {
      if (p && !confirm("Replace the current presentation with a new AI draft? (Nothing is saved until you press Save.)")) return;
      gen.disabled = true; gen.textContent = "Drafting… (about 30 s)";
      try { var r = await post({ op: "present", id: b.id }); editor(box, b, r.presentation, true); }
      catch (e) { V.toast("Could not draft: " + e.message); gen.disabled = false; gen.textContent = "Draft with AI"; }
    } }, icon("spark"), p ? "Redraft with AI" : "Draft with AI");
    if (!p) {
      box.replaceChildren(el("div", { class: "empty", style: "padding:34px" },
        el("p", { style: "margin-top:0", text: "No presentation yet. Without it the client goes straight to the chat." }),
        el("div", { style: "display:flex;gap:10px;justify-content:center;flex-wrap:wrap" }, gen,
          el("button", { class: "btn sm", type: "button", onclick: function () { editor(box, b, emptyPres(), true); } }, "Write manually"))));
      return;
    }
    var c = p.concept || {};
    box.replaceChildren(
      el("div", { style: "display:flex;gap:10px;flex-wrap:wrap;margin-bottom:16px" },
        el("button", { class: "btn sm", type: "button", onclick: function () { editor(box, b, JSON.parse(JSON.stringify(p)), false); } }, "Edit slides"), gen,
        el("a", { class: "btn sm", href: "/" + b.id + "?preview=1", target: "_blank", rel: "noopener" }, "Open as client", icon("out")),
        el("button", { class: "btn sm danger", type: "button", onclick: async function () { if (!confirm("Delete the presentation?")) return; await post({ op: "update", id: b.id, presentation: null }); route(); } }, "Delete")),
      el("div", { class: "eyebrow", style: "color:var(--faint)", text: "Concept" }), el("h3", { style: "font-size:22px;margin:8px 0", text: c.title || b.title }),
      el("p", { class: "muted", style: "margin:0", text: c.summary || "" }),
      el("p", { class: "hint", text: [p.hook && p.hook.draft ? "Hook draft" : null, p.midroll && p.midroll.enabled ? "Mid-roll CTA" : null, (p.endcta && p.endcta.options || []).length ? (p.endcta.options.length + " end-CTA options") : null, (p.next && p.next.covers || []).length ? (p.next.covers.length + " interview topics") : null].filter(Boolean).join(" · ") }));
  }

  function editor(box, b, p, isNew) {
    p = Object.assign(emptyPres(), p || {});
    var fields = [];
    var bind = function (obj, prop, label, rows, ph) {
      var n = rows ? el("textarea", { class: "in", rows: String(rows), placeholder: ph || "" }) : el("input", { class: "in", placeholder: ph || "" });
      n.value = obj[prop] || ""; fields.push(function () { obj[prop] = n.value; });
      return [el("label", { class: "f", text: label }), n];
    };
    var covers = el("textarea", { class: "in", rows: "6" }); covers.value = (p.next.covers || []).join("\n");
    fields.push(function () { p.next.covers = covers.value.split("\n").map(function (s) { return s.replace(/^[-•\s]+/, "").trim(); }).filter(Boolean); });
    var midOn = el("input", { type: "checkbox" }); midOn.checked = !!p.midroll.enabled; fields.push(function () { p.midroll.enabled = midOn.checked; });
    var optsBox = el("div");
    function drawOpts() {
      optsBox.replaceChildren.apply(optsBox, p.endcta.options.map(function (o, i) {
        return el("div", { class: "opt" }, bind(o, "label", "Option " + "ABCD"[i] + " label", 0, "Option A, companion deep-dive on …"), bind(o, "text", "Spoken draft", 4),
          el("button", { class: "btn link", type: "button", onclick: function () { collect(); p.endcta.options.splice(i, 1); fields.length = 0; editor(box, b, p, isNew); } }, "Remove option"));
      }));
    }
    var msg = el("span", { class: "hint" });
    function collect() { fields.forEach(function (fn) { fn(); }); }
    var saveBtn = el("button", { class: "btn gold", type: "button", onclick: async function () {
      collect(); saveBtn.disabled = true; msg.textContent = "Saving…";
      try { await post({ op: "update", id: b.id, presentation: p }); V.toast("Presentation saved"); route(); }
      catch (e) { msg.textContent = "Could not save: " + e.message; saveBtn.disabled = false; }
    } }, "Save presentation");
    box.replaceChildren(el("div", { class: "pres-ed" },
      isNew ? el("p", { class: "chip gold", style: "margin:0 0 6px", text: "Draft: review and edit, then save. The client sees it only after saving." }) : null,
      el("h3", { text: "01 — Video concept" }), bind(p.concept, "title", "Working title"), bind(p.concept, "summary", "What the video is", 4), bind(p.concept, "audience", "Who it is for", 3),
      el("h3", { text: "02 — Vision" }), bind(p.vision, "text", "Vision", 4), bind(p.vision, "feel", "Feel (tone and visuals)", 2),
      el("h3", { text: "03 — Hook" }), bind(p.hook, "note", "Logic of the opening / what to confirm", 3), bind(p.hook, "draft", "Hook draft (spoken)", 5),
      el("h3", { text: "04 — Mid-roll CTA" }), el("label", { class: "f", style: "display:flex;gap:10px;align-items:center;color:var(--text)" }, midOn, "Show the mid-roll slide"),
      bind(p.midroll, "note", "Why and what", 3), bind(p.midroll, "approach", "Approach", 3), bind(p.midroll, "confirm", "What to confirm in the interview", 2),
      el("h3", { text: "05 — End-CTA" }), bind(p.endcta, "note", "Note", 2), optsBox,
      el("button", { class: "btn sm", type: "button", style: "margin-top:12px", onclick: function () { collect(); p.endcta.options.push({ label: "", text: "" }); fields.length = 0; editor(box, b, p, isNew); } }, icon("plus"), "Add option"),
      el("h3", { text: "06 — What's next" }), bind(p.next, "need", "What we need from the speaker", 3),
      el("label", { class: "f", text: "The interview covers (one per line)" }), covers,
      el("div", { style: "display:flex;gap:12px;align-items:center;margin-top:24px;flex-wrap:wrap" }, saveBtn,
        el("button", { class: "btn", type: "button", onclick: function () { route(); } }, "Cancel"), msg)));
    drawOpts();
  }

  async function loadSessions(box, b) {
    var r = await api("/api/admin?op=sessions&b=" + b.id);
    if (!r.sessions.length) { box.replaceChildren(el("p", { class: "muted", text: "No one has started this interview yet. Send the link above." })); return; }
    box.replaceChildren.apply(box, r.sessions.map(function (s) {
      var st = STATUS[s.state] || STATUS.waiting;
      var body = el("div", { class: "hidden" });
      var handoff = el("pre", { class: s.handoff ? "" : "hidden", text: s.handoff || "" });
      var hBtn = el("button", { class: "btn sm gold", type: "button", onclick: async function () {
        hBtn.disabled = true; hBtn.textContent = "Generating… (up to a minute)";
        try { var x = await post({ op: "handoff", b: b.id, s: s.sid }); handoff.textContent = x.handoff; handoff.classList.remove("hidden"); hBtn.textContent = "Regenerate script handoff"; }
        catch (e) { hBtn.textContent = "Failed, try again"; V.toast(e.message); }
        hBtn.disabled = false;
      } }, s.handoff ? "Regenerate script handoff" : "Generate script handoff");
      var fBtn = el("button", { class: "btn sm", type: "button", onclick: async function () {
        if (!b.clientId) { V.toast("Add a client in Edit details first."); return; }
        fBtn.disabled = true; fBtn.textContent = "Saving facts…";
        try { var x = await post({ op: "facts", b: b.id, s: s.sid }); fBtn.textContent = x.added + " facts saved to knowledge base"; }
        catch (e) { fBtn.textContent = "Failed, try again"; fBtn.disabled = false; }
      } }, s.factsAt ? "Update knowledge base (" + (s.factsCount || 0) + " facts)" : "Save answers to knowledge base");
      body.append(el("div", { style: "display:flex;gap:10px;flex-wrap:wrap;margin-top:14px" }, hBtn, fBtn,
        el("button", { class: "btn sm", type: "button", onclick: function () { V.copyText(s.transcript, "Transcript copied"); } }, icon("copy"), "Copy transcript"),
        el("button", { class: "btn sm", type: "button", onclick: function () { V.copyText(handoff.textContent, "Handoff copied"); } }, icon("copy"), "Copy handoff")),
        s.handoffError ? el("p", { class: "hint", style: "color:var(--red)", text: "Last handoff attempt failed: " + s.handoffError }) : null,
        handoff, el("pre", { text: s.transcript || "(empty)" }));
      return el("div", { class: "sess" },
        el("div", { class: "sh", onclick: function () { body.classList.toggle("hidden"); } },
          el("b", { text: s.name || "Anonymous" }), el("span", { class: "chip " + st[1], text: st[0] }), el("span", { class: "muted", text: plural(s.answers, "answer") + " · " + (s.status === "done" ? 100 : (s.progress || 0)) + "%" }),
          el("span", { class: "sp" }), el("span", { class: "muted", text: V.fmtDate(s.updatedAt, "en") }), icon("right")), body);
    }));
  }

  /* ---------- clients: each client's pipeline and knowledge base ---------- */
  function clientBriefs(id) { return state.briefs.filter(function (b) { return b.clientId === id && !b.removed; }); }
  async function clientsView() {
    await loadAll();
    var grid = el("div", { class: "cards" }, state.clients.length ? state.clients.map(function (c) {
      var rows = clientBriefs(c.id), cnt = stageCounts(rows);
      return el("a", { class: "icard ccard", href: "#/c/" + c.id, style: "min-height:0" },
        el("div", { class: "cl", text: "Client" }), el("h3", { text: c.name, style: "margin-top:10px" }),
        rows.length ? el("div", { class: "cstages" }, STAGE_ORDER.map(function (k) { return el("div", { class: "cs " + STAGE[k][1] + (cnt[k] ? "" : " zero") }, el("b", { text: String(cnt[k]) }), el("span", { text: STAGE[k][0] })); }))
          : el("p", { text: "No interviews yet." }),
        el("div", { class: "ft" }, icon("chat"), el("span", { text: plural(rows.length, "interview") }), el("span", { text: "·" }), el("span", { text: plural(c.facts || 0, "saved answer") }), el("span", { class: "sp" }), icon("out")));
    }) : el("div", { class: "empty", style: "grid-column:1/-1", text: "Clients appear here when you add a client to an interview." }));
    shell([["Studio", "#/"], ["Clients"]], [
      el("div", { class: "dhead" }, el("div", null, el("div", { class: "eyebrow", text: "Clients" }), el("h1", { text: "Each client's videos and what they already told us" }),
        el("p", { class: "muted", style: "margin:0;max-width:760px", text: "Open a client to see every video by stage and the answers saved from finished interviews. The interviewer never asks a saved answer twice." }))),
      grid], "c");
  }
  async function clientView(id) {
    var c = (await api("/api/admin?op=client&id=" + id)).client;
    await loadAll();
    var rows = clientBriefs(id).sort(function (x, y) { return STAGE_ORDER.indexOf(stageOf(x)) - STAGE_ORDER.indexOf(stageOf(y)) || byUpdated(x, y); });
    var cnt = stageCounts(rows);
    var facts = (c.facts || []).map(function (f) { return Object.assign({}, f); });
    var list = el("div");
    var msg = el("span", { class: "hint" });
    function draw() {
      list.replaceChildren.apply(list, facts.length ? facts.map(function (f, i) {
        var t = el("input", { class: "in", value: f.topic }); t.oninput = function () { f.topic = t.value; };
        var a = el("textarea", { class: "in", rows: "2" }); a.value = f.answer; a.oninput = function () { f.answer = a.value; };
        var src = f.source && f.source.title ? "From: " + f.source.title : f.source && f.source.manual ? "Added manually" : "";
        return el("div", { class: "fact" }, el("div", null, t, el("div", { class: "src", text: [src, V.fmtDate(f.at, "en")].filter(Boolean).join(" · ") })), a,
          el("button", { class: "btn sm danger", type: "button", onclick: function () { facts.splice(i, 1); draw(); } }, "Delete"));
      }) : [el("p", { class: "muted", text: "No saved answers yet. They appear after a finished interview, or add them by hand." })]);
    }
    draw();
    var urlIn = el("input", { class: "in", placeholder: "https://their-website.com", value: (c.links && c.links[0]) || "" });
    var pubMsg = el("span", { class: "hint" });
    var pubBtn = el("button", { class: "btn sm", type: "button", onclick: async function () {
      var url = urlIn.value.trim(); if (!url) { pubMsg.textContent = "Paste a link first."; return; }
      pubBtn.disabled = true; pubMsg.textContent = "Reading the page… (about 20 s)";
      try {
        var r = await post({ op: "client-public", id: id, url: url });
        facts = (r.client.facts || []).map(function (f) { return Object.assign({}, f); }); draw();
        pubMsg.textContent = r.added + " public facts saved. Interviews will not ask about them.";
      } catch (e) { pubMsg.textContent = "Could not read the page: " + e.message; }
      pubBtn.disabled = false;
    } }, "Pull public facts");
    var saveBtn = el("button", { class: "btn gold", type: "button", onclick: async function () {
      saveBtn.disabled = true; msg.textContent = "Saving…";
      try { await post({ op: "client-save", id: id, facts: facts }); msg.textContent = "Saved."; V.toast("Knowledge base saved"); }
      catch (e) { msg.textContent = "Could not save: " + e.message; }
      saveBtn.disabled = false;
    } }, "Save changes");
    shell([["Studio", "#/"], ["Clients", "#/clients"], [c.name]], [
      el("div", { class: "dhead" }, el("div", null, el("div", { class: "eyebrow", text: "Client" }), el("h1", { text: c.name }),
        el("div", { style: "display:flex;gap:8px;flex-wrap:wrap" }, el("span", { class: "chip", text: plural(rows.length, "interview") }), el("span", { class: "chip", text: plural(facts.length, "saved answer") }))),
        el("div", { class: "acts" }, el("a", { class: "btn sm gold", href: "#/new" }, icon("plus"), "New interview"))),
      el("div", { class: "pipe static" }, STAGE_ORDER.map(function (k) { return el("div", { class: "pcell " + STAGE[k][1] + (cnt[k] ? "" : " zero"), title: STAGE[k][2] }, el("span", { class: "pk" }, el("i"), STAGE[k][0]), el("span", { class: "pv", text: pad(cnt[k]) })); })),
      el("div", { class: "sect tsect" }, el("div", { class: "h" }, el("h2", { text: "Videos" })),
        rows.length ? table(rows, "stage") : el("p", { class: "muted", text: "No interviews for this client yet." })),
      el("div", { class: "sect" }, el("div", { class: "h" }, el("h2", { text: "Public sources" })),
        el("p", { class: "muted", style: "margin-top:0", text: "Their website or portfolio. We read it and save clients, channels and results as facts, so interviews never ask for what is already public." }),
        el("div", { style: "display:flex;gap:8px;align-items:center;flex-wrap:wrap" }, urlIn, pubBtn, pubMsg)),
      el("div", { class: "sect" }, el("div", { class: "h" }, el("h2", { text: "Saved answers" }),
        el("button", { class: "btn sm", type: "button", onclick: function () { facts.unshift({ topic: "", answer: "", source: { manual: true }, at: new Date().toISOString() }); draw(); } }, icon("plus"), "Add answer")),
        el("p", { class: "muted", style: "margin-top:0", text: "Topic on the left, the client's answer on the right. Edit anything that is outdated." }), list,
        el("div", { style: "display:flex;gap:12px;align-items:center;margin-top:20px" }, saveBtn, msg))], "c");
  }

  function plural(n, w) { return n + " " + w + (n === 1 ? "" : "s"); }
  function pad(n) { return (n < 10 ? "0" : "") + n; }
  function fmtNum(n) { n = n || 0; return n >= 1e6 ? (n / 1e6).toFixed(2) + "M" : n >= 1e3 ? (n / 1e3).toFixed(1) + "k" : String(n); }

  route();
})();
