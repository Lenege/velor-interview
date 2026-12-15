import { store } from "../_lib/store.js";
import { json, readBody, isAdmin, validId, validSid, slugify, str } from "../_lib/util.js";
import { transcriptText, presentationPrompt, planPrompt, systemPrompt, START_LINE } from "../_lib/prompts.js";
import { callClaude, callClaudeJSON, checkKey } from "../_lib/claude.js";
import { splitProgress } from "./chat.js";
import { clientFacts, ensureClient, extractFacts, makeHandoff, mergeFacts, publicFacts } from "../_lib/kb.js";

const answersOf = (sess) => (sess.messages || []).filter((m) => m.role === "user").length;

function sessionStatus(sess) {
  if (sess.status === "done") return sess.handoff ? (/^\s*PROOF:\s*MISSING/i.test(sess.handoff) ? "proof" : "script") : "done";
  return answersOf(sess) ? "progress" : "waiting";
}

// One pipeline stage per interview. Order: no answers -> answering -> interview completed -> script ready -> video done.
// The stage follows the answers and the linked script's status; brief.stage overrides it when set by hand.
const STAGES = ["waiting", "progress", "answered", "script", "video"];
function autoStage(b, c) {
  const sc = b.script && b.script.status;
  if (sc === "recorded" || sc === "published") return "video";
  if (sc === "ready") return "script";
  return c.done ? "answered" : c.progress ? "progress" : "waiting";
}

async function briefSummary(db, id, b) {
  const keys = await db.list(`session:${id}:`);
  let answers = 0, progress = 0, done = 0, script = 0, proof = 0, pct = 0, last = b.updatedAt || b.createdAt || "";
  for (const k of keys) {
    const s = await db.getJSON(k); if (!s) continue;
    const n = answersOf(s); answers += n;
    const st = sessionStatus(s);
    if (st === "progress") progress++; if (st === "done" || st === "script" || st === "proof") done++; if (st === "script") script++; if (st === "proof") proof++;
    pct = Math.max(pct, s.status === "done" ? 100 : n ? Math.min(99, Number(s.progress) || 0) : 0);
    if (String(s.updatedAt || "") > String(last)) last = s.updatedAt;
  }
  const status = script ? "script" : proof ? "proof" : done ? "done" : progress ? "progress" : "waiting";
  const stageAuto = autoStage(b, { done, progress });
  const manual = STAGES.includes(b.stage);
  return {
    id, title: b.title, lang: b.lang, active: b.active !== false, removed: !!b.removed,
    speaker: b.speaker || "", client: b.client || "", clientId: b.clientId || "",
    summary: (b.presentation && b.presentation.concept && b.presentation.concept.summary) || b.intro || "",
    hasPresentation: !!b.presentation, sections: Array.isArray(b.outline) ? b.outline.length : 0, script: b.script || null, createdAt: b.createdAt, updatedAt: last,
    sessions: keys.length, answers, status,
    stage: manual ? b.stage : stageAuto, stageAuto, stageManual: manual, progress: pct, handoff: script > 0, proof: proof > 0,
  };
}

async function youtubeInfo(url) {
  try {
    const r = await fetch("https://www.youtube.com/oembed?format=json&url=" + encodeURIComponent(url));
    if (!r.ok) return {};
    const j = await r.json();
    return { title: j.title || "", channel: j.author_name || "", thumb: j.thumbnail_url || "" };
  } catch { return {}; }
}

function cleanPresentation(p) {
  if (!p || typeof p !== "object") return null;
  const t = (v, n = 4000) => (typeof v === "string" ? v.trim().slice(0, n) : "");
  const o = (v) => (v && typeof v === "object" ? v : {});
  const c = o(p.concept), v = o(p.vision), h = o(p.hook), m = o(p.midroll), e = o(p.endcta), n = o(p.next);
  return {
    concept: { title: t(c.title, 200), summary: t(c.summary), audience: t(c.audience) },
    vision: { text: t(v.text), feel: t(v.feel) },
    hook: { note: t(h.note), draft: t(h.draft) },
    midroll: { enabled: m.enabled !== false && !!(t(m.approach) || t(m.note)), note: t(m.note), approach: t(m.approach), confirm: t(m.confirm) },
    endcta: { note: t(e.note), options: (Array.isArray(e.options) ? e.options : []).slice(0, 4).map((x) => ({ label: t(o(x).label, 200), text: t(o(x).text) })).filter((x) => x.label || x.text) },
    next: { need: t(n.need), covers: (Array.isArray(n.covers) ? n.covers : []).map((x) => t(x, 400)).filter(Boolean).slice(0, 10) },
  };
}

// Section outline: [{ title, points[], questions[] }]. Filled by "Fill everything" or edited by hand.
function cleanOutline(x) {
  const list = (v, n, max) => (Array.isArray(v) ? v : []).map((t) => str(typeof t === "string" ? t : "", max)).filter(Boolean).slice(0, n);
  const out = (Array.isArray(x) ? x : []).map((sec) => {
    const o = sec && typeof sec === "object" ? sec : {};
    return { title: str(o.title, 140), points: list(o.points, 12, 400), questions: list(o.questions, 10, 500) };
  }).filter((sec) => sec.title && (sec.points.length || sec.questions.length)).slice(0, 14);
  return out.length ? out : null;
}
function cleanPlan(x, prev) {
  if (!x || typeof x !== "object") return null;
  const text = str(x.text, 12000);
  if (!text) return null;
  return {
    text, format: x.format === "word" ? "word" : "skeleton",
    summary: typeof x.summary === "string" ? str(x.summary, 2000) : (prev && prev.text === text && prev.summary) || "",
    updatedAt: new Date().toISOString(),
  };
}

const SCRIPT_FORMATS = ["skeleton", "word"];
const SCRIPT_STATUS = ["draft", "review", "ready", "recorded", "published"];
function cleanScript(x, prev) {
  if (!x || typeof x !== "object") return null;
  const url = str(x.url, 500);
  if (!url) return null;
  const out = {
    url,
    title: str(x.title, 200),
    format: SCRIPT_FORMATS.includes(x.format) ? x.format : "skeleton",
    status: SCRIPT_STATUS.includes(x.status) ? x.status : "draft",
    note: str(x.note, 2000),
  };
  const same = prev && ["url", "title", "format", "status", "note"].every((k) => prev[k] === out[k]);
  out.updatedAt = same && prev.updatedAt ? prev.updatedAt : new Date().toISOString();
  return out;
}

async function applyBriefFields(db, b, body) {
  if (typeof body.title === "string") b.title = str(body.title, 140);
  if (typeof body.context === "string") b.context = str(body.context, 30000);
  if (typeof body.intro === "string") b.intro = str(body.intro, 1000);
  if (typeof body.speaker === "string") b.speaker = str(body.speaker, 80);
  if (typeof body.writtenBy === "string") b.writtenBy = str(body.writtenBy, 80);
  if (body.lang === "en" || body.lang === "ru") b.lang = body.lang;
  if (typeof body.active === "boolean") b.active = body.active;
  if (typeof body.client === "string") {
    const name = str(body.client, 80);
    if (name) { const cid = slugify(name, "c"); b.client = name; b.clientId = cid; await ensureClient(db, cid, name); }
    else { b.client = ""; b.clientId = ""; }
  }
  if (body.reference && typeof body.reference === "object") {
    const url = str(body.reference.url, 500);
    if (!url) b.reference = null;
    else {
      const prev = b.reference || {};
      const info = url !== prev.url || !prev.title ? await youtubeInfo(url) : prev;
      b.reference = { url, note: str(body.reference.note, 2000), title: str(body.reference.title, 200) || info.title || "", channel: info.channel || prev.channel || "", thumb: info.thumb || prev.thumb || "" };
    }
  }
  if (body.script !== undefined) b.script = cleanScript(body.script, b.script);
  if (body.stage !== undefined) { if (STAGES.includes(body.stage)) b.stage = body.stage; else delete b.stage; }
  if (body.plan !== undefined) b.plan = cleanPlan(body.plan, b.plan);
  if (body.outline !== undefined) b.outline = cleanOutline(body.outline);
  if (!b.context && b.plan) b.context = b.plan.text; // a short plan is enough to create an interview
  if (body.presentation !== undefined) b.presentation = body.presentation ? cleanPresentation(body.presentation) : null;
  b.updatedAt = new Date().toISOString();
  return b;
}

export async function onRequest({ request, env }) {
  if (!env.ADMIN_PASSWORD) return json(500, { error: "admin_password_not_set" });
  if (!isAdmin(request, env)) return json(401, { error: "unauthorized" });
  const db = store(env);
  try {
    if (request.method === "GET") {
      const p = new URL(request.url).searchParams; const op = p.get("op");
      if (op === "ping") return json(200, { ok: true, ai: await checkKey(env) });
      if (op === "usage") {
        const month = new Date().toISOString().slice(0, 7);
        return json(200, { month, ...((await db.getJSON("usage:" + month)) || { input: 0, output: 0, calls: 0 }) });
      }
      if (op === "briefs") {
        const keys = await db.list("brief:"); const out = [];
        for (const k of keys) { const b = await db.getJSON(k); if (b) out.push(await briefSummary(db, k.slice(6), b)); }
        out.sort((x, y) => String(y.createdAt).localeCompare(String(x.createdAt)));
        return json(200, { briefs: out });
      }
      if (op === "brief") {
        const id = p.get("id") || ""; if (!validId(id)) return json(400, { error: "bad_id" });
        const b = await db.getJSON("brief:" + id); if (!b) return json(404, { error: "not_found" });
        return json(200, { brief: { id, ...b }, summary: await briefSummary(db, id, b) });
      }
      if (op === "sessions") {
        const b = p.get("b") || ""; if (!validId(b)) return json(400, { error: "bad_id" });
        const keys = await db.list(`session:${b}:`); const out = [];
        for (const k of keys) { const s = await db.getJSON(k); if (s) out.push({ sid: k.split(":")[2], ...s, answers: answersOf(s), state: sessionStatus(s), transcript: transcriptText(s.messages || []) }); }
        out.sort((x, y) => String(y.updatedAt).localeCompare(String(x.updatedAt)));
        return json(200, { sessions: out });
      }
      if (op === "clients") {
        const keys = await db.list("client:"); const briefs = [];
        for (const k of await db.list("brief:")) { const b = await db.getJSON(k); if (b && !b.removed) briefs.push(b); }
        const out = [];
        for (const k of keys) {
          const c = await db.getJSON(k); if (!c || c.removed) continue; const id = k.slice(7);
          out.push({ id, name: c.name, facts: (c.facts || []).length, interviews: briefs.filter((b) => b.clientId === id).length, updatedAt: c.updatedAt || c.createdAt });
        }
        out.sort((x, y) => String(x.name).localeCompare(String(y.name)));
        return json(200, { clients: out });
      }
      if (op === "client") {
        const id = p.get("id") || ""; if (!validId(id)) return json(400, { error: "bad_id" });
        const c = await db.getJSON("client:" + id); if (!c) return json(404, { error: "not_found" });
        const interviews = [];
        for (const k of await db.list("brief:")) { const b = await db.getJSON(k); if (b && b.clientId === id && !b.removed) interviews.push({ id: k.slice(6), title: b.title }); }
        return json(200, { client: { id, ...c, interviews } });
      }
      return json(400, { error: "bad_op" });
    }

    if (request.method === "POST") {
      const body = await readBody(request);
      if (body.op === "create") {
        if (!str(body.title, 140) || !(str(body.context, 30000) || (body.plan && str(body.plan.text, 12000)))) return json(400, { error: "missing_fields" });
        let id = slugify(body.id || body.title);
        if (await db.getJSON("brief:" + id)) id = id.slice(0, 33) + "-" + Math.random().toString(36).slice(2, 6);
        const b = await applyBriefFields(db, { lang: "ru", active: true, createdAt: new Date().toISOString(), writtenBy: "Velor Media" }, body);
        await db.setJSON("brief:" + id, b);
        return json(200, { id });
      }
      if (body.op === "update") {
        const id = String(body.id || ""); if (!validId(id)) return json(400, { error: "bad_id" });
        const b = await db.getJSON("brief:" + id); if (!b) return json(404, { error: "not_found" });
        await applyBriefFields(db, b, body);
        await db.setJSON("brief:" + id, b);
        return json(200, { ok: true, brief: { id, ...b } });
      }
      if (body.op === "remove" || body.op === "restore") {
        const id = String(body.id || ""); const b = await db.getJSON("brief:" + id); if (!b) return json(404, { error: "not_found" });
        b.removed = body.op === "remove"; if (b.removed) b.active = false; b.updatedAt = new Date().toISOString();
        await db.setJSON("brief:" + id, b);
        if (!b.removed && b.clientId) { const c = await db.getJSON("client:" + b.clientId); if (c && c.removed) { delete c.removed; await db.setJSON("client:" + b.clientId, c); } }
        return json(200, { ok: true });
      }
      if (body.op === "present") {
        // Draft a pre-interview presentation from the brief (not saved until the studio saves it).
        const id = String(body.id || ""); const b = await db.getJSON("brief:" + id); if (!b) return json(404, { error: "not_found" });
        const facts = await clientFacts(db, b);
        const draft = await callClaudeJSON(env, {
          system: "You write concise pre-interview presentations for YouTube experts. Output JSON only.",
          messages: [{ role: "user", content: presentationPrompt(b, facts) }], maxTokens: 3500,
        });
        return json(200, { presentation: cleanPresentation(draft) });
      }
      if (body.op === "autofill") {
        // "Fill everything": the short video plan becomes the section outline, the interview questions and the presentation.
        // With dry:true nothing is saved and the result is only returned.
        const id = String(body.id || ""); if (!validId(id)) return json(400, { error: "bad_id" });
        const b = await db.getJSON("brief:" + id); if (!b) return json(404, { error: "not_found" });
        const plan = cleanPlan({ text: body.text, format: body.format });
        if (!plan) return json(400, { error: "missing_text" });
        const facts = await clientFacts(db, b);
        const draft = await callClaudeJSON(env, {
          system: "You turn a short video description into an interview plan. Output JSON only.",
          messages: [{ role: "user", content: planPrompt(b, plan.text, facts, plan.format) }], maxTokens: 7000,
        });
        const outline = cleanOutline(draft && draft.sections);
        if (!outline) return json(502, { error: "empty_outline" });
        const presentation = cleanPresentation(draft.presentation);
        if (presentation && !presentation.next.covers.length) presentation.next.covers = outline.map((x) => x.title).slice(0, 10);
        plan.summary = str(draft.summary, 2000);
        if (body.dry) return json(200, { plan, outline, presentation });
        b.plan = plan; b.outline = outline;
        if (presentation && body.presentation !== false) b.presentation = presentation;
        if (!b.context) b.context = plan.text;
        b.updatedAt = new Date().toISOString();
        await db.setJSON("brief:" + id, b);
        return json(200, { ok: true, brief: { id, ...b } });
      }
      if (body.op === "ask") {
        // Preview what the interviewer would say next. No session is created and nothing is saved.
        const id = String(body.id || ""); if (!validId(id)) return json(400, { error: "bad_id" });
        const b = await db.getJSON("brief:" + id); if (!b) return json(404, { error: "not_found" });
        const tmp = { ...b };
        if (body.plan !== undefined) tmp.plan = cleanPlan(body.plan);
        if (body.outline !== undefined) tmp.outline = cleanOutline(body.outline);
        if (body.presentation !== undefined) tmp.presentation = body.presentation ? cleanPresentation(body.presentation) : null;
        const msgs = (Array.isArray(body.messages) ? body.messages : []).slice(0, 60)
          .map((m) => ({ role: m && m.role === "assistant" ? "assistant" : "user", content: str(m && m.content, 8000) })).filter((m) => m.content);
        const reply = await callClaude(env, {
          system: systemPrompt(tmp, await clientFacts(db, b)),
          messages: [{ role: "user", content: START_LINE }, ...msgs], maxTokens: 700,
        });
        return json(200, splitProgress(reply));
      }
      if (body.op === "handoff") {
        const sess = await makeHandoff(env, db, String(body.b || ""), String(body.s || ""));
        if (!sess) return json(404, { error: "not_found" });
        if (sess.handoffError) return json(500, { error: sess.handoffError });
        return json(200, { handoff: sess.handoff });
      }
      if (body.op === "facts") {
        const b = String(body.b || ""), s = String(body.s || "");
        if (!validId(b) || !validSid(s)) return json(400, { error: "bad_params" });
        const r = await extractFacts(env, db, b, s);
        if (r.skipped === "no_client") return json(400, { error: "no_client" });
        return json(200, r);
      }
      if (body.op === "client-public") {
        // Pull facts from a public page (website, portfolio) into the client's knowledge base.
        const id = String(body.id || ""); if (!validId(id)) return json(400, { error: "bad_id" });
        const url = str(body.url, 500);
        if (!/^https?:\/\/[^\s/]+\.[^\s]+/i.test(url)) return json(400, { error: "bad_url" });
        const r = await publicFacts(env, db, id, url);
        return json(200, { ok: true, added: r.added, client: { id, ...r.client } });
      }
      if (body.op === "client-remove") {
        // Soft removal: the client and its interviews leave the dashboard, nothing is deleted. Restoring an interview brings the client back.
        const id = String(body.id || ""); if (!validId(id)) return json(400, { error: "bad_id" });
        const c = await db.getJSON("client:" + id); if (!c) return json(404, { error: "not_found" });
        const now = new Date().toISOString(); let interviews = 0;
        for (const k of await db.list("brief:")) {
          const b = await db.getJSON(k); if (!b || b.clientId !== id || b.removed) continue;
          b.removed = true; b.active = false; b.updatedAt = now; await db.setJSON(k, b); interviews++;
        }
        c.removed = true; c.updatedAt = now; await db.setJSON("client:" + id, c);
        return json(200, { ok: true, interviews });
      }
      if (body.op === "client-save") {
        const id = String(body.id || ""); if (!validId(id)) return json(400, { error: "bad_id" });
        const c = (await db.getJSON("client:" + id)) || { createdAt: new Date().toISOString() };
        if (typeof body.name === "string" && body.name.trim()) c.name = str(body.name, 80);
        if (Array.isArray(body.facts)) {
          c.facts = body.facts.map((f) => ({ topic: str(f.topic, 120), answer: str(f.answer, 2000), source: f.source || { manual: true }, at: f.at || new Date().toISOString() })).filter((f) => f.topic && f.answer).slice(0, 200);
        }
        if (Array.isArray(body.add)) c.facts = mergeFacts(c.facts || [], body.add, { manual: true });
        c.updatedAt = new Date().toISOString();
        await db.setJSON("client:" + id, c);
        return json(200, { ok: true, client: { id, ...c } });
      }
      return json(400, { error: "bad_op" });
    }
    return json(405, { error: "method" });
  } catch (e) { return json(500, { error: String(e.message || e) }); }
}
