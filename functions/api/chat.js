import { store } from "../_lib/store.js";
import { json, readBody, validId, validSid } from "../_lib/util.js";
import { systemPrompt, START_LINE } from "../_lib/prompts.js";
import { callClaude } from "../_lib/claude.js";
import { clientFacts } from "../_lib/kb.js";
// Long dictated brain dumps are normal (10+ minutes of speech is 10-15k characters), so never cut an answer short.
const MAX_MESSAGES = 160, MAX_TEXT = 60000;
export async function onRequestPost({ request, env }) {
  const body = await readBody(request);
  const b = String(body.b || ""), s = String(body.s || "");
  if (!validId(b) || !validSid(s)) return json(400, { error: "bad_params" });
  const db = store(env);
  try {
    const brief = await db.getJSON("brief:" + b);
    if (!brief || brief.removed) return json(404, { error: "not_found" });
    if (brief.active === false) return json(403, { error: "closed" });
    const key = `session:${b}:${s}`;
    const sess = (await db.getJSON(key)) || { messages: [], status: "active", startedAt: new Date().toISOString() };
    if (sess.status === "done") return json(409, { error: "done" });
    if (!sess.name) {
      if (brief.speaker) sess.name = brief.speaker;
      else if (typeof body.name === "string" && body.name.trim()) sess.name = body.name.trim().slice(0, 80);
    }
    const text = typeof body.text === "string" ? body.text.trim().slice(0, MAX_TEXT) : "";
    if (text) sess.messages.push({ role: "user", content: text, at: new Date().toISOString() });
    if (sess.messages.length >= MAX_MESSAGES) return json(429, { error: "too_long" });
    sess.updatedAt = new Date().toISOString();
    await db.setJSON(key, sess); // save the answer before calling the model
    const facts = await clientFacts(db, brief);
    const ask = () => callClaude(env, {
      system: systemPrompt(brief, facts),
      messages: [{ role: "user", content: START_LINE }, ...sess.messages.map((m) => ({ role: m.role, content: m.content }))],
      maxTokens: 700,
    });
    let { text: clean, progress } = splitProgress(await ask());
    if (!clean) ({ text: clean, progress } = splitProgress(await ask())); // an empty turn leaves the participant with nothing to answer: try once more
    if (!clean) return json(502, { error: "empty_reply" });
    const answers = sess.messages.filter((m) => m.role === "user").length;
    const est = progress != null ? progress : Math.min(80, answers * 4);
    sess.progress = Math.min(99, Math.max(sess.progress || 0, est));
    sess.messages.push({ role: "assistant", content: clean, at: new Date().toISOString() });
    sess.updatedAt = new Date().toISOString();
    await db.setJSON(key, sess);
    return json(200, { reply: clean, messages: sess.messages, progress: sess.progress });
  } catch (e) { return json(500, { error: String(e.message || e) }); }
}

// The model ends each reply with <<P:NN>> (share of the agenda covered). Strip it before anyone sees it.
export function splitProgress(reply) {
  let progress = null;
  const text = String(reply || "").replace(/<<\s*P\s*:\s*(\d{1,3})\s*>>/gi, (_, n) => { progress = Math.max(0, Math.min(100, parseInt(n, 10))); return ""; }).trim();
  return { text, progress };
}
