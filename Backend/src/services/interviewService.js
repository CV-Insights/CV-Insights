const MAX_FEEDBACK_LENGTH = 3000;

function providerConfig() {
  const provider = (process.env.AI_PROVIDER || (process.env.GEMINI_API_KEY ? "gemini" : "grok")).toLowerCase();
  if (provider === "gemini" && process.env.AI_PROVIDER === "gemini" && process.env.GEMINI_API_KEY) {
    return {
      name: "Gemini",
      url: `https://generativelanguage.googleapis.com/v1beta/models/${process.env.GEMINI_MODEL || "gemini-3.5-flash-lite"}:generateContent?key=${encodeURIComponent(process.env.GEMINI_API_KEY)}`,
      headers: { "Content-Type": "application/json" },
      body: (prompt) => ({ contents: [{ parts: [{ text: prompt }] }], generationConfig: { temperature: 0.4, maxOutputTokens: 500 } }),
      extract: (data) => data.candidates?.[0]?.content?.parts?.map((part) => part.text || "").join(""),
    };
  }
  if (provider === "grok" && process.env.XAI_API_KEY) {
    return {
      name: "Grok",
      url: process.env.XAI_API_URL || "https://api.x.ai/v1/chat/completions",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${process.env.XAI_API_KEY}` },
      body: (prompt) => ({ model: process.env.XAI_MODEL || "grok-3-mini", messages: [{ role: "system", content: "You are a concise, constructive interview coach. Return valid JSON only." }, { role: "user", content: prompt }], temperature: 0.4, max_tokens: 500, response_format: { type: "json_object" } }),
      extract: (data) => data.choices?.[0]?.message?.content,
    };
  }
  const error = new Error("AI interview feedback is not configured. Add a Gemini or xAI API key to Backend/.env.");
  error.status = 503;
  throw error;
}


async function getProviderError(response, providerName) {
  let detail = "";
  try {
    const payload = await response.json();
    detail = typeof payload.error?.message === "string" ? payload.error.message.slice(0, 300) : "";
  } catch {
    // The provider did not return a JSON error body.
  }
  const error = new Error(`${providerName} API error (${response.status})${detail ? `: ${detail}` : ". Check the key, model, and quota."}`);
  error.status = response.status === 429 ? 429 : 502;
  return error;
}

async function evaluateAnswer({ question, answer, role }) {
  const provider = providerConfig();
  const prompt = `Evaluate this interview answer for ${role}. Be specific and supportive. Return JSON with keys: score (integer 0-100), strengths (array of 1-3 short strings), improvements (array of 1-3 short strings), feedback (one concise paragraph). Do not invent facts.\nQuestion: ${question}\nCandidate answer: ${answer}`;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 30000);
  let response;
  try {
    response = await fetch(provider.url, { method: "POST", headers: provider.headers, body: JSON.stringify(provider.body(prompt)), signal: controller.signal });
  } catch (error) {
    const wrapped = new Error(error.name === "AbortError" ? "The AI provider took too long to respond. Try again." : "Could not reach the AI provider. Check the backend network connection.");
    wrapped.status = 502;
    throw wrapped;
  } finally {
    clearTimeout(timeout);
  }
  if (!response.ok) {
    throw await getProviderError(response, provider.name);
  }
  const data = await response.json();
  const text = provider.extract(data);
  if (!text) {
    const error = new Error(`${provider.name} returned an empty response. Try again.`);
    error.status = 502;
    throw error;
  }
  let parsed;
  try {
    parsed = JSON.parse(text.replace(/^```(?:json)?\s*|\s*```$/g, ""));
  } catch {
    const error = new Error(`${provider.name} returned feedback in an unexpected format. Try again.`);
    error.status = 502;
    throw error;
  }
  const strings = (value) => Array.isArray(value) ? value.filter((item) => typeof item === "string").slice(0, 3).map((item) => item.slice(0, 300)) : [];
  return {
    provider: provider.name,
    score: Math.max(0, Math.min(100, Math.round(Number(parsed.score) || 0))),
    strengths: strings(parsed.strengths),
    improvements: strings(parsed.improvements),
    feedback: typeof parsed.feedback === "string" ? parsed.feedback.slice(0, MAX_FEEDBACK_LENGTH) : "Review your answer and try adding a specific example and outcome.",
  };
}

async function generateQuestions({ role, difficulty = "medium", round = "mixed", count = 10 }) {
  const provider = providerConfig();
  const roundDescription = { technical: "technical knowledge and practical problem solving", hr: "HR and behavioral topics such as teamwork, motivation, conflict, and career goals", "system-design": "system design, architecture, scalability, and trade-offs", managerial: "leadership, prioritization, delegation, and stakeholder management", mixed: "a balanced mix of technical, behavioral, and role-specific topics" }[round] || "a balanced mix of interview topics";
  const prompt = `Create exactly ${count} distinct, realistic interview questions for a candidate applying for ${role}. This is a ${difficulty}-difficulty ${round} interview round focused on ${roundDescription}. Adjust the depth and complexity to the difficulty. Return JSON only as {"questions":["..."]}. Questions must be concise, answerable, and should not include answers.`;
  const requestBody = provider.body(prompt);
  if (provider.name === "Gemini") requestBody.generationConfig.maxOutputTokens = 1200;
  else requestBody.max_tokens = 1200;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 30000);
  let response;
  try {
    response = await fetch(provider.url, { method: "POST", headers: provider.headers, body: JSON.stringify(requestBody), signal: controller.signal });
  } catch (error) {
    const wrapped = new Error(error.name === "AbortError" ? "The AI provider took too long to respond. Try again." : "Could not reach the AI provider. Check the backend network connection.");
    wrapped.status = 502;
    throw wrapped;
  } finally {
    clearTimeout(timeout);
  }
  if (!response.ok) {
    throw await getProviderError(response, provider.name);
  }
  const data = await response.json();
  const text = provider.extract(data);
  if (!text) {
    const error = new Error(`${provider.name} returned an empty response. Try again.`);
    error.status = 502;
    throw error;
  }
  let parsed;
  try {
    parsed = JSON.parse(text.replace(/^```(?:json)?\s*|\s*```$/g, ""));
  } catch {
    const error = new Error(`${provider.name} returned questions in an unexpected format. Try again.`);
    error.status = 502;
    throw error;
  }
  const questions = Array.isArray(parsed.questions) ? parsed.questions.filter((item) => typeof item === "string" && item.trim()).slice(0, count).map((item) => item.trim().slice(0, 500)) : [];
  if (questions.length !== count) {
    const error = new Error(`${provider.name} did not return enough interview questions. Try again.`);
    error.status = 502;
    throw error;
  }
  return { provider: provider.name, questions };
}

async function askAssistant({ message, role = "the user's target role" }) {
  const provider = providerConfig();
  const prompt = `You are CV Insights, a practical and encouraging AI career assistant. Help with resumes, job searches, interviews, skills, and career planning. Give specific next steps, ask one useful follow-up question when needed, and never invent details about the user. Keep the response under 250 words. Format the response in clean Markdown: use a short heading when useful, bullet points for recommendations, numbered steps for a plan, and bold only for key phrases. Do not use tables. The user's target role may be ${role}.\nUser message: ${message}`;
  const requestBody = provider.body(prompt);
  if (provider.name === "Gemini") requestBody.generationConfig.maxOutputTokens = 700;
  else {
    requestBody.max_tokens = 700;
    delete requestBody.response_format;
    requestBody.messages[0].content = "You are a practical, encouraging AI career assistant. Return plain text only.";
  }
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 30000);
  let response;
  try {
    response = await fetch(provider.url, { method: "POST", headers: provider.headers, body: JSON.stringify(requestBody), signal: controller.signal });
  } catch (error) {
    const wrapped = new Error(error.name === "AbortError" ? "The AI provider took too long to respond. Try again." : "Could not reach the AI provider. Check the backend network connection.");
    wrapped.status = 502;
    throw wrapped;
  } finally {
    clearTimeout(timeout);
  }
  if (!response.ok) throw await getProviderError(response, provider.name);
  const text = provider.extract(await response.json());
  if (!text) {
    const error = new Error(`${provider.name} returned an empty response. Try again.`);
    error.status = 502;
    throw error;
  }
  return { provider: provider.name, message: text.trim().slice(0, 4000) };
}

module.exports = { evaluateAnswer, generateQuestions, askAssistant };
