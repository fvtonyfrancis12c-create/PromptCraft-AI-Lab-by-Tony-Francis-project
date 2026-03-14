// ==== Gemini API Configuration ====

const GEMINI_API_KEY = "YOUR_GEMINI_API_KEY_HERE"; // <-- Replace with your key
const GEMINI_MODEL = "gemini-1.5-flash-latest";
const GEMINI_ENDPOINT = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent`;

/**
 * Call Google Gemini generateContent endpoint with a simple text prompt.
 * Returns the plain text response.
 */
async function callGemini(prompt, extraConfig = {}) {
  if (!GEMINI_API_KEY || GEMINI_API_KEY === "YOUR_GEMINI_API_KEY_HERE") {
    throw new Error(
      "Gemini API key is missing. Please set GEMINI_API_KEY in script.js."
    );
  }

  const body = {
    contents: [
      {
        parts: [{ text: prompt }]
      }
    ],
    ...extraConfig
  };

  const response = await fetch(`${GEMINI_ENDPOINT}?key=${encodeURIComponent(GEMINI_API_KEY)}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body)
  });

  if (!response.ok) {
    const errText = await response.text().catch(() => "");
    throw new Error(`Gemini API error: ${response.status} ${errText}`);
  }

  const data = await response.json();
  const text =
    data?.candidates?.[0]?.content?.parts?.map((p) => p.text).join("") || "";
  if (!text) {
    throw new Error("Gemini returned an empty response.");
  }
  return text.trim();
}

// ==== Typing Animation ====

/**
 * Types text into an element with a smooth animation.
 * Returns a promise that resolves when typing finishes.
 */
function typeText(element, text, speed = 18) {
  element.innerHTML = "";
  let i = 0;

  return new Promise((resolve) => {
    function step() {
      if (i < text.length) {
        const char = text[i];
        element.innerHTML += char === "\n" ? "<br>" : char;
        i += 1;
        setTimeout(step, speed);
      } else {
        resolve();
      }
    }
    step();
  });
}

function setOutputLoading(element) {
  element.innerHTML =
    '<span class="placeholder">Talking to Gemini, please wait...</span>';
}

// ==== Theme handling ====

const THEME_KEY = "promptcraft-theme";

function applyTheme(theme) {
  const body = document.body;
  body.setAttribute("data-theme", theme);
  localStorage.setItem(THEME_KEY, theme);
}

function initTheme() {
  const saved = localStorage.getItem(THEME_KEY);
  if (saved === "light" || saved === "dark") {
    applyTheme(saved);
  } else {
    const prefersDark = window.matchMedia?.("(prefers-color-scheme: dark)")
      .matches;
    applyTheme(prefersDark ? "dark" : "light");
  }
}

// ==== Smooth scrolling ====

function scrollToTarget(selector) {
  const target = document.querySelector(selector);
  if (!target) return;
  const y = target.getBoundingClientRect().top + window.scrollY - 80;
  window.scrollTo({ top: y, behavior: "smooth" });
}

// ==== Prompt Library (localStorage) ====

const LIBRARY_KEY = "promptcraft-library";

function loadLibrary() {
  try {
    const raw = localStorage.getItem(LIBRARY_KEY);
    if (!raw) return [];
    return JSON.parse(raw);
  } catch {
    return [];
  }
}

function saveLibraryItems(items) {
  localStorage.setItem(LIBRARY_KEY, JSON.stringify(items));
}

function renderLibrary(items, filter = "") {
  const container = document.getElementById("libraryItems");
  container.innerHTML = "";

  const normalizedFilter = filter.toLowerCase().trim();

  const filtered = items.filter((item) => {
    if (!normalizedFilter) return true;
    const combined =
      `${item.title || ""} ${item.tags || ""} ${item.prompt || ""}`.toLowerCase();
    return combined.includes(normalizedFilter);
  });

  if (!filtered.length) {
    container.innerHTML =
      '<p class="placeholder">No prompts found. Save one on the left.</p>';
    return;
  }

  filtered.forEach((item, index) => {
    const el = document.createElement("div");
    el.className = "library-item";
    el.innerHTML = `
      <div class="library-item-title">${item.title || "Untitled prompt"}</div>
      <div class="library-item-tags">${item.tags || "No tags"}</div>
      <div class="library-item-snippet">${(item.prompt || "")
        .slice(0, 120)
        .replace(/\s+/g, " ")}${item.prompt.length > 120 ? "…" : ""}</div>
    `;
    el.addEventListener("click", () => {
      // Load into main textarea for editing / use
      const textarea = document.getElementById("libraryPrompt");
      textarea.value = item.prompt || "";
    });
    container.appendChild(el);
  });
}

// ==== Chat state ====

const chatHistory = []; // { role: "user" | "model", text }

/**
 * Build a Gemini prompt for the chat that includes conversation history.
 */
function buildChatPrompt(userMessage) {
  const intro =
    "You are an AI assistant specialized in prompt engineering. " +
    "You help users design, improve, and analyze prompts for various AI models. " +
    "Keep answers concise, practical, and focused on prompt quality.";

  let historyText = chatHistory
    .map((msg) => `${msg.role.toUpperCase()}: ${msg.text}`)
    .join("\n");

  if (historyText) {
    historyText += "\n\n";
  }

  return `${intro}\n\nConversation so far:\n${historyText}USER: ${userMessage}\nASSISTANT:`;
}

// ==== Event wiring ====

document.addEventListener("DOMContentLoaded", () => {
  initTheme();

  // Year in footer
  const yearEl = document.getElementById("year");
  if (yearEl) {
    yearEl.textContent = new Date().getFullYear();
  }

  // Theme toggle
  const themeToggle = document.getElementById("themeToggle");
  if (themeToggle) {
    themeToggle.addEventListener("click", () => {
      const current = document.body.getAttribute("data-theme") || "dark";
      applyTheme(current === "dark" ? "light" : "dark");
    });
  }

  // Hero buttons scroll
  document.querySelectorAll("[data-scroll-target]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const target = btn.getAttribute("data-scroll-target");
      if (target) scrollToTarget(target);
    });
  });

  // Navbar links smooth scroll
  document.querySelectorAll(".nav-links a").forEach((link) => {
    link.addEventListener("click", (e) => {
      const href = link.getAttribute("href");
      if (href && href.startsWith("#")) {
        e.preventDefault();
        scrollToTarget(href);
      }
    });
  });

  // Copy buttons
  document.querySelectorAll("[data-copy-target]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const targetSelector = btn.getAttribute("data-copy-target");
      if (!targetSelector) return;
      const target = document.querySelector(targetSelector);
      if (!target) return;
      const text = target.innerText || target.textContent || "";
      if (!text.trim()) return;
      try {
        await navigator.clipboard.writeText(text.trim());
        const prevText = btn.textContent;
        btn.textContent = "Copied";
        setTimeout(() => {
          btn.textContent = prevText;
        }, 1200);
      } catch {
        // Ignore
      }
    });
  });

  // Prompt Generator
  const generateBtn = document.getElementById("generatePromptBtn");
  generateBtn?.addEventListener("click", async () => {
    const useCase = document.getElementById("generatorUseCase").value.trim();
    const tone = document.getElementById("generatorTone").value;
    const length = document.getElementById("generatorLength").value;
    const outputEl = document.getElementById("generatorOutput");

    if (!useCase) {
      outputEl.innerHTML =
        '<span class="placeholder">Please describe your use case first.</span>';
      return;
    }

    const prompt = `
You are an expert AI prompt engineer.

Task: Generate a high-quality prompt for a large language model based on the information below.

Use case:
${useCase}

Tone: ${tone}
Length: ${length}

Constraints:
- Be explicit about the model's role.
- Include clear input structure and output expectations.
- Add any relevant constraints (formatting, length, style, safety).
- Do NOT include explanations, only output the final prompt to be pasted into an AI model.
`.trim();

    setOutputLoading(outputEl);
    try {
      const text = await callGemini(prompt);
      await typeText(outputEl, text);
    } catch (err) {
      outputEl.innerHTML = `<span class="placeholder">Error: ${
        err.message || err
      }</span>`;
    }
  });

  // Prompt Improver
  const improveBtn = document.getElementById("improvePromptBtn");
  improveBtn?.addEventListener("click", async () => {
    const input = document.getElementById("improverInput").value.trim();
    const goal = document.getElementById("improverGoal").value;
    const outputEl = document.getElementById("improverOutput");

    if (!input) {
      outputEl.innerHTML =
        '<span class="placeholder">Paste a prompt to improve.</span>';
      return;
    }

    const prompt = `
You are an AI prompt engineer.

Task: Rewrite and improve the following prompt.

Original prompt:
${input}

Primary improvement goal: ${goal}

Instructions:
- Return ONLY the improved prompt, without commentary.
- Make the prompt more explicit, robust, and safe.
- Clarify the role of the model, the inputs, and the expected outputs.
`.trim();

    setOutputLoading(outputEl);
    try {
      const text = await callGemini(prompt);
      await typeText(outputEl, text);
    } catch (err) {
      outputEl.innerHTML = `<span class="placeholder">Error: ${
        err.message || err
      }</span>`;
    }
  });

  // Prompt Analyzer
  const analyzeBtn = document.getElementById("analyzePromptBtn");
  analyzeBtn?.addEventListener("click", async () => {
    const input = document.getElementById("analyzerInput").value.trim();
    const outputEl = document.getElementById("analyzerOutput");

    if (!input) {
      outputEl.innerHTML =
        '<span class="placeholder">Paste a prompt to analyze.</span>';
      return;
    }

    const prompt = `
You are an expert prompt analyst.

Analyze the following prompt and provide:

1) Summary of what the prompt is trying to achieve.
2) Strengths of this prompt.
3) Weak points (ambiguities, risks, missing constraints, bias).
4) Suggestions to improve it.
5) An improved version of the prompt.

Prompt to analyze:
${input}
`.trim();

    setOutputLoading(outputEl);
    try {
      const text = await callGemini(prompt);
      await typeText(outputEl, text);
    } catch (err) {
      outputEl.innerHTML = `<span class="placeholder">Error: ${
        err.message || err
      }</span>`;
    }
  });

  // Image Prompt Builder
  const imageBtn = document.getElementById("buildImagePromptBtn");
  imageBtn?.addEventListener("click", async () => {
    const scene = document.getElementById("imageScene").value.trim();
    const style = document.getElementById("imageStyle").value;
    const mood = document.getElementById("imageMood").value;
    const outputEl = document.getElementById("imageBuilderOutput");

    if (!scene) {
      outputEl.innerHTML =
        '<span class="placeholder">Describe the scene or subject first.</span>';
      return;
    }

    const prompt = `
You are helping design prompts for an image generation model.

Task: Create a single, detailed image generation prompt based on the inputs below.

Scene / subject:
${scene}

Preferred style: ${style}
Mood / atmosphere: ${mood}

Guidelines:
- Mention camera / framing details where relevant.
- Include lighting, color palette and level of detail.
- Avoid first-person explanations. Output ONLY the final prompt for the image model.
`.trim();

    setOutputLoading(outputEl);
    try {
      const text = await callGemini(prompt);
      await typeText(outputEl, text);
    } catch (err) {
      outputEl.innerHTML = `<span class="placeholder">Error: ${
        err.message || err
      }</span>`;
    }
  });

  // Prompt Library
  const libraryItems = loadLibrary();
  renderLibrary(libraryItems);

  const savePromptBtn = document.getElementById("savePromptBtn");
  savePromptBtn?.addEventListener("click", () => {
    const title = document.getElementById("libraryTitle").value.trim();
    const tags = document.getElementById("libraryTags").value.trim();
    const prompt = document.getElementById("libraryPrompt").value.trim();

    if (!prompt) {
      alert("Please provide a prompt to save.");
      return;
    }

    libraryItems.unshift({
      id: Date.now(),
      title: title || "Untitled prompt",
      tags,
      prompt
    });

    saveLibraryItems(libraryItems);
    renderLibrary(libraryItems, document.getElementById("librarySearch").value);

    document.getElementById("libraryTitle").value = "";
    document.getElementById("libraryTags").value = "";
    // Keep the prompt text; often user wants to keep it on screen
  });

  const searchInput = document.getElementById("librarySearch");
  searchInput?.addEventListener("input", () => {
    renderLibrary(libraryItems, searchInput.value);
  });

  // Chatbot
  const chatWindow = document.getElementById("chatWindow");
  const chatForm = document.getElementById("chatForm");
  const chatInput = document.getElementById("chatInput");

  function appendChatMessage(role, text, typing = false) {
    const wrapper = document.createElement("div");
    wrapper.className =
      "chat-message " +
      (role === "user" ? "chat-message-user" : "chat-message-ai");
    const avatar = document.createElement("div");
    avatar.className = "chat-avatar";
    avatar.textContent = role === "user" ? "You" : "AI";
    const bubble = document.createElement("div");
    bubble.className = "chat-bubble";

    wrapper.appendChild(avatar);
    wrapper.appendChild(bubble);
    chatWindow.appendChild(wrapper);
    chatWindow.scrollTop = chatWindow.scrollHeight;

    if (typing) {
      return { bubble, wrapper };
    } else {
      bubble.textContent = text;
      return { bubble, wrapper };
    }
  }

  chatForm?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const message = chatInput.value.trim();
    if (!message) return;

    appendChatMessage("user", message);
    chatHistory.push({ role: "user", text: message });

    chatInput.value = "";
    chatInput.focus();

    const { bubble } = appendChatMessage("model", "", true);
    bubble.innerHTML =
      '<span class="placeholder">Gemini is thinking about your prompt...</span>';

    try {
      const prompt = buildChatPrompt(message);
      const reply = await callGemini(prompt);

      bubble.innerHTML = "";
      await typeText(bubble, reply, 20);
      chatHistory.push({ role: "model", text: reply });
      chatWindow.scrollTop = chatWindow.scrollHeight;
    } catch (err) {
      bubble.innerHTML = `<span class="placeholder">Error: ${
        err.message || err
      }</span>`;
    }
  });

  // Hero typing animation initial text (simple loop)
  const heroTextEl = document.getElementById("heroTypingText");
  if (heroTextEl) {
    const heroMessages = [
      "Design, iterate and optimize prompts in one unified lab.",
      "Generate, improve and analyze prompts with Google Gemini.",
      "Build reliable prompt systems for real‑world AI applications."
    ];
    let idx = 0;

    (async function loop() {
      while (true) {
        await typeText(heroTextEl, heroMessages[idx], 25);
        await new Promise((r) => setTimeout(r, 2000));
        idx = (idx + 1) % heroMessages.length;
      }
    })();
  }
});

