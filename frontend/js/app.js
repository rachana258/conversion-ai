/**
 * ConversaAI — Full-Stack AI Chatbot Frontend
 * Vanilla JavaScript with Flask Backend Integration
 *
 * Architecture: app.js → fetch("/api/chat") → Flask → NLP → Gemini → JSON → Render
 */

document.addEventListener("DOMContentLoaded", () => {
  // ===========================================================================
  const state = {
    activeConversationId: null,
    conversations: {},       // { id: { title, messages: [{role, content, timestamp}] } }
    theme: "dark",
    selectedModel: "gemini-2.5-flash",
    contextPanelOpen: true,
    sidebarOpen: true,
    isProcessing: false,
    toastTimer: null,
  };

  // Load persisted data from LocalStorage
  loadFromLocalStorage();

  // ===========================================================================
  // 2. DOM References
  // ===========================================================================

  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => document.querySelectorAll(sel);

  const dom = {
    appLayout: $("#appLayout"),
    sidebar: $("#sidebar"),
    chatMain: $("#chatMain"),
    contextPanel: $("#contextPanel"),

    // Sidebar
    btnNewConversation: $("#btnNewConversation"),
    searchInput: $("#searchInput"),
    todayList: $("#todayList"),
    olderList: $("#olderList"),
    todayGroup: $("#todayGroup"),
    olderGroup: $("#olderGroup"),

    // Header
    btnToggleSidebar: $("#btnToggleSidebar"),
    btnNewChat: $("#btnNewChat"),
    btnClearChat: $("#btnClearChat"),
    btnThemeToggle: $("#btnThemeToggle"),
    btnToggleContext: $("#btnToggleContext"),
    btnHeaderSettings: $("#btnHeaderSettings"),
    headerConnection: $("#headerConnection"),

    // Welcome & Chat
    welcomeScreen: $("#welcomeScreen"),
    chatMessages: $("#chatMessages"),

    // Thinking
    thinkingIndicator: $("#thinkingIndicator"),

    // Composer
    messageInput: $("#messageInput"),
    btnSend: $("#btnSend"),
    btnAttach: $("#btnAttach"),
    btnMic: $("#btnMic"),
    charCounter: $("#charCounter"),

    // Context Panel
    btnCloseContext: $("#btnCloseContext"),
    contextIntent: $("#contextIntent"),
    contextTopics: $("#contextTopics"),
    statMessages: $("#statMessages"),
    statUserMessages: $("#statUserMessages"),
    statAiMessages: $("#statAiMessages"),
    contextModelName: $("#contextModelName"),
    modelStatusDot: $("#modelStatusDot"),
    modelStatusLabel: $("#modelStatusLabel"),
    pipelineStages: $("#pipelineStages"),

    // Status
    statusDot: $("#statusDot"),
    statusLabel: $("#statusLabel"),

    // Toast
    toast: $("#toast"),
    toastMessage: $("#toastMessage"),

    // Mobile overlay
    sidebarOverlay: $("#sidebarOverlay"),

    // Settings Modal
    settingsModal: $("#settingsModal"),
    btnCloseSettings: $("#btnCloseSettings"),
    btnSaveSettings: $("#btnSaveSettings"),
    settingModelSelect: $("#settingModelSelect"),
    btnClearAllData: $("#btnClearAllData"),
    btnRefreshHealth: $("#btnRefreshHealth"),
    settingStatusDot: $("#settingStatusDot"),
    settingStatusText: $("#settingStatusText"),
  };

  // ===========================================================================
  // 3. Initialization
  // ===========================================================================

  function init() {
    applyTheme(state.theme);
    renderSidebarConversations();
    setupEventListeners();
    checkBackendHealth();

    // Restore context panel state
    if (!state.contextPanelOpen) {
      dom.contextPanel.classList.add("collapsed");
    }

    // If there was an active conversation, restore it
    if (state.activeConversationId && state.conversations[state.activeConversationId]) {
      showChatView(state.activeConversationId);
    } else {
      showWelcomeScreen();
    }

    // Auto-resize textarea
    autoResize(dom.messageInput);
  }

  // ===========================================================================
  // 4. Event Listeners
  // ===========================================================================

  function setupEventListeners() {
    // --- Sidebar ---
    dom.btnNewConversation.addEventListener("click", () => startNewConversation());
    dom.btnNewChat.addEventListener("click", () => startNewConversation());
    dom.searchInput.addEventListener("input", handleSearch);

    // --- Header ---
    dom.btnToggleSidebar.addEventListener("click", toggleSidebar);
    dom.btnClearChat.addEventListener("click", clearCurrentChat);
    dom.btnThemeToggle.addEventListener("click", toggleTheme);
    dom.btnToggleContext.addEventListener("click", toggleContextPanel);

    // --- Context Panel ---
    dom.btnCloseContext.addEventListener("click", toggleContextPanel);

    // --- Composer ---
    dom.messageInput.addEventListener("input", () => {
      autoResize(dom.messageInput);
      updateCharCounter();
      updateSendButton();
    });

    dom.messageInput.addEventListener("keydown", (e) => {
      if (e.key === "Enter" && !e.shiftKey) {
        e.preventDefault();
        handleSendMessage();
      }
    });

    dom.btnSend.addEventListener("click", handleSendMessage);

    // --- Suggestion Cards ---
    $$(".suggestion-card").forEach((card) => {
      card.addEventListener("click", () => {
        const prompt = card.getAttribute("data-prompt");
        if (prompt) {
          dom.messageInput.value = prompt;
          autoResize(dom.messageInput);
          updateSendButton();
          handleSendMessage();
        }
      });
    });

    // --- Settings Modal ---
    const openSettings = () => openSettingsModal();
    $("#btnSettings")?.addEventListener("click", openSettings);
    dom.btnHeaderSettings?.addEventListener("click", openSettings);

    dom.btnCloseSettings?.addEventListener("click", () => {
      closeSettingsModal();
    });

    dom.btnSaveSettings?.addEventListener("click", () => {
      saveSettings();
    });

    dom.settingsModal?.addEventListener("click", (e) => {
      if (e.target === dom.settingsModal) {
        closeSettingsModal();
      }
    });

    dom.btnClearAllData?.addEventListener("click", () => {
      if (confirm("Are you sure you want to delete all conversations? This action cannot be undone.")) {
        clearAllConversationsData();
      }
    });

    dom.btnRefreshHealth?.addEventListener("click", () => {
      checkBackendHealth();
      showToast("Health status refreshed");
    });

    // --- Keyboard Shortcuts ---
    document.addEventListener("keydown", (e) => {
      if (e.altKey && e.key.toLowerCase() === "n") {
        e.preventDefault();
        startNewConversation();
      }
      if (e.key === "Escape") {
        closeAllMenus();
        closeSettingsModal();
      }
    });

    // --- Close menus on outside click ---
    document.addEventListener("click", (e) => {
      if (!e.target.closest(".conv-context-menu") && !e.target.closest(".conv-menu-btn")) {
        closeAllMenus();
      }
    });

    // --- Mobile overlay ---
    dom.sidebarOverlay.addEventListener("click", () => {
      state.sidebarOpen = false;
      dom.sidebar.classList.add("collapsed");
      dom.sidebarOverlay.classList.remove("show");
    });
  }

  function openSettingsModal() {
    const modal = dom.settingsModal || document.getElementById("settingsModal");
    if (!modal) return;
    if (dom.settingModelSelect) {
      dom.settingModelSelect.value = state.selectedModel || "gemini-2.5-flash";
    }
    modal.classList.add("show");
    modal.style.display = "flex";
    checkBackendHealth();
  }

  function closeSettingsModal() {
    const modal = dom.settingsModal || document.getElementById("settingsModal");
    if (!modal) return;
    modal.classList.remove("show");
    modal.style.display = "none";
  }

  function saveSettings() {
    if (dom.settingModelSelect) {
      state.selectedModel = dom.settingModelSelect.value;
      saveToLocalStorage();
      showToast(`Model set to ${state.selectedModel}`);
    }
    closeSettingsModal();
  }

  async function clearAllConversationsData() {
    state.conversations = {};
    state.activeConversationId = null;
    saveToLocalStorage();
    renderSidebarConversations();
    showWelcomeScreen();
    showToast("All conversations deleted");

    try {
      await fetch("/api/conversations", { method: "DELETE" });
    } catch (e) {
      console.warn("Failed to clear conversations on backend:", e);
    }
  }

  // ===========================================================================
  // 5. Views
  // ===========================================================================

  function showWelcomeScreen() {
    state.activeConversationId = null;
    dom.welcomeScreen.style.display = "flex";
    dom.chatMessages.style.display = "none";
    dom.thinkingIndicator.style.display = "none";
    clearActiveSidebarItem();
    dom.messageInput.value = "";
    autoResize(dom.messageInput);
    updateSendButton();
    updateCharCounter();
    resetContextPanel();
    dom.messageInput.focus();
  }

  function showChatView(conversationId) {
    state.activeConversationId = conversationId;
    dom.welcomeScreen.style.display = "none";
    dom.chatMessages.style.display = "flex";
    dom.thinkingIndicator.style.display = "none";

    highlightSidebarItem(conversationId);
    renderMessages(conversationId);
    dom.messageInput.value = "";
    autoResize(dom.messageInput);
    updateSendButton();
    updateCharCounter();
    dom.messageInput.focus();
    saveToLocalStorage();
  }

  // ===========================================================================
  // 6. Conversation Management
  // ===========================================================================

  function startNewConversation() {
    showWelcomeScreen();
    dom.messageInput.focus();
  }

  function createConversation(firstMessage) {
    const id = "conv_" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    const title = truncate(firstMessage, 40);
    state.conversations[id] = {
      title: title,
      messages: [],
      createdAt: new Date().toISOString(),
    };
    addSidebarItem(id, title);
    saveToLocalStorage();
    return id;
  }

  function clearCurrentChat() {
    if (!state.activeConversationId) {
      showToast("No active conversation to clear");
      return;
    }
    const conv = state.conversations[state.activeConversationId];
    if (conv) {
      conv.messages = [];
      renderMessages(state.activeConversationId);
      resetContextPanel();
      showToast("Conversation cleared");
      saveToLocalStorage();
    }
  }

  async function deleteConversation(id) {
    delete state.conversations[id];
    if (state.activeConversationId === id) {
      showWelcomeScreen();
    }
    renderSidebarConversations();
    saveToLocalStorage();
    showToast("Conversation deleted");

    try {
      await fetch(`/api/conversations/${id}`, {
        method: "DELETE",
      });
    } catch (e) {
      console.warn("Failed to delete conversation on server:", e);
    }
  }

  async function renameConversation(id) {
    const conv = state.conversations[id];
    if (!conv) return;
    const newTitle = prompt("Rename conversation:", conv.title);
    if (newTitle && newTitle.trim()) {
      const trimmedTitle = newTitle.trim();
      conv.title = trimmedTitle;
      renderSidebarConversations();
      if (state.activeConversationId === id) {
        highlightSidebarItem(id);
      }
      saveToLocalStorage();
      showToast("Conversation renamed");

      try {
        await fetch(`/api/conversations/${id}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ title: trimmedTitle }),
        });
      } catch (e) {
        console.warn("Failed to rename conversation on server:", e);
      }
    }
  }

  // ===========================================================================
  // 7. Message Handling — Core Pipeline
  // ===========================================================================

  async function handleSendMessage() {
    const text = dom.messageInput.value.trim();
    if (!text || state.isProcessing) return;

    state.isProcessing = true;

    // Create conversation if needed
    if (!state.activeConversationId) {
      const id = createConversation(text);
      state.activeConversationId = id;
      dom.welcomeScreen.style.display = "none";
      dom.chatMessages.style.display = "flex";
      dom.chatMessages.innerHTML = "";
      highlightSidebarItem(id);
    }

    const conv = state.conversations[state.activeConversationId];

    // Add user message
    const userMsg = { role: "user", content: text, timestamp: new Date().toISOString() };
    conv.messages.push(userMsg);
    appendMessageToDOM(userMsg);

    // Clear input
    dom.messageInput.value = "";
    autoResize(dom.messageInput);
    updateSendButton();
    updateCharCounter();

    // Show thinking indicator
    dom.thinkingIndicator.style.display = "flex";
    dom.btnSend.disabled = true;
    scrollToBottom();

    // Animate pipeline
    animatePipeline();

    try {
      // Get conversation history (excluding the current user message which is appended above)
      const history = (conv.messages || []).slice(0, -1).map((m) => ({
        role: m.role,
        content: m.content,
      }));

      // Call Flask backend
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: text,
          conversation_id: state.activeConversationId,
          history: history,
          model: state.selectedModel,
        }),
      });

      dom.thinkingIndicator.style.display = "none";

      if (response.ok) {
        const data = await response.json();
        const aiContent = data.response || "I couldn't generate a response.";

        // Add AI message
        const aiMsg = { role: "assistant", content: aiContent, timestamp: new Date().toISOString() };
        conv.messages.push(aiMsg);
        appendMessageToDOM(aiMsg, true);

        // Update context panel with NLP data
        updateContextPanel({
          intent: data.intent,
          topics: data.topics,
          stats: data.stats,
          conversationId: data.conversation_id,
        });

        // Update conversation ID if server assigned one
        if (data.conversation_id && data.conversation_id !== state.activeConversationId) {
          const oldId = state.activeConversationId;
          state.conversations[data.conversation_id] = state.conversations[oldId];
          delete state.conversations[oldId];
          state.activeConversationId = data.conversation_id;
          renderSidebarConversations();
          highlightSidebarItem(data.conversation_id);
        }
      } else {
        const errData = await response.json().catch(() => ({}));
        const errMsg = errData.error || `Server returned ${response.status}`;
        const fallback = `⚠️ **Error**\n\n${errMsg}\n\n> Please verify the Flask server is running with a valid \`GEMINI_API_KEY\`.`;
        const aiMsg = { role: "assistant", content: fallback, timestamp: new Date().toISOString() };
        conv.messages.push(aiMsg);
        appendMessageToDOM(aiMsg);
      }
    } catch (networkError) {
      dom.thinkingIndicator.style.display = "none";
      console.warn("Backend fetch failed:", networkError);

      const offlineMsg = generateOfflineResponse(text);
      const aiMsg = { role: "assistant", content: offlineMsg, timestamp: new Date().toISOString() };
      conv.messages.push(aiMsg);
      appendMessageToDOM(aiMsg, true);
      showToast("Offline mode — Flask server not reachable");
    }

    completePipeline();
    state.isProcessing = false;
    dom.btnSend.disabled = false;
    updateSendButton();
    saveToLocalStorage();
    scrollToBottom();
  }

  // ===========================================================================
  // 8. Message Rendering
  // ===========================================================================

  function renderMessages(conversationId) {
    dom.chatMessages.innerHTML = "";
    const conv = state.conversations[conversationId];
    if (!conv) return;

    conv.messages.forEach((msg) => {
      appendMessageToDOM(msg, false);
    });
    scrollToBottom();
  }

  function appendMessageToDOM(msg, shouldStream = false) {
    const row = document.createElement("div");
    row.className = `message-row ${msg.role}`;

    const avatarContent = msg.role === "user" ? "U" : "✦";
    const authorName = msg.role === "user" ? "You" : "ConversaAI";
    const timeStr = formatTime(msg.timestamp);

    if (msg.role === "user") {
      row.innerHTML = `
        <div class="message-avatar">${avatarContent}</div>
        <div class="message-body">
          <div class="message-meta">
            <span class="message-author">${authorName}</span>
            <span class="message-time">${timeStr}</span>
          </div>
          <div class="message-bubble">${escapeHTML(msg.content)}</div>
        </div>
      `;
      dom.chatMessages.appendChild(row);
    } else {
      row.innerHTML = `
        <div class="message-avatar">${avatarContent}</div>
        <div class="message-body">
          <div class="message-meta">
            <span class="message-author">${authorName}</span>
            <span class="message-time">${timeStr}</span>
          </div>
          <div class="message-bubble"><div class="bubble-content"></div></div>
          <div class="message-actions">
            <button class="msg-action-btn btn-copy-response" title="Copy response">
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>
              Copy
            </button>
            <button class="msg-action-btn btn-regenerate" title="Regenerate response">
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="23 4 23 10 17 10"/><polyline points="1 20 1 14 7 14"/><path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15"/></svg>
              Regenerate
            </button>
            <button class="msg-action-btn btn-like" title="Helpful">👍</button>
            <button class="msg-action-btn btn-dislike" title="Not helpful">👎</button>
          </div>
        </div>
      `;
      dom.chatMessages.appendChild(row);

      const bubbleContent = row.querySelector(".bubble-content");

      if (shouldStream) {
        streamText(bubbleContent, msg.content, () => {
          attachMessageActions(row, msg.content);
        });
      } else {
        bubbleContent.innerHTML = renderMarkdown(msg.content);
        attachCodeCopyButtons(row);
        attachMessageActions(row, msg.content);
      }
    }

    scrollToBottom();
    return row;
  }

  function streamText(element, fullText, onComplete) {
    let index = 0;
    const chunkSize = 4;

    element.innerHTML = '<span class="stream-text"></span><span class="streaming-cursor"></span>';
    const textSpan = element.querySelector(".stream-text");

    const interval = setInterval(() => {
      index += chunkSize;
      if (index >= fullText.length) {
        index = fullText.length;
        clearInterval(interval);
        element.innerHTML = renderMarkdown(fullText);
        attachCodeCopyButtons(element.closest(".message-row"));
        scrollToBottom();
        if (onComplete) onComplete();
      } else {
        textSpan.innerHTML = renderMarkdown(fullText.substring(0, index));
        scrollToBottom();
      }
    }, 12);
  }

  function attachMessageActions(row, content) {
    // Copy
    row.querySelector(".btn-copy-response")?.addEventListener("click", function () {
      navigator.clipboard.writeText(content).then(() => {
        this.innerHTML = `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="20 6 9 17 4 12"/></svg> Copied!`;
        showToast("Response copied to clipboard");
        setTimeout(() => {
          this.innerHTML = `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg> Copy`;
        }, 2000);
      });
    });

    // Regenerate
    row.querySelector(".btn-regenerate")?.addEventListener("click", () => {
      if (state.activeConversationId && state.conversations[state.activeConversationId]) {
        const msgs = state.conversations[state.activeConversationId].messages;
        const lastUser = [...msgs].reverse().find((m) => m.role === "user");
        if (lastUser) {
          // Remove the last AI message
          const lastIdx = msgs.length - 1;
          if (msgs[lastIdx]?.role === "assistant") {
            msgs.pop();
          }
          // Remove from DOM
          row.remove();
          // Resend
          dom.messageInput.value = lastUser.content;
          handleSendMessage();
        }
      }
    });

    // Like/Dislike
    row.querySelector(".btn-like")?.addEventListener("click", function () {
      this.classList.toggle("active");
      row.querySelector(".btn-dislike")?.classList.remove("active");
      showToast(this.classList.contains("active") ? "Thanks for the feedback!" : "Feedback removed");
    });

    row.querySelector(".btn-dislike")?.addEventListener("click", function () {
      this.classList.toggle("active");
      row.querySelector(".btn-like")?.classList.remove("active");
      showToast(this.classList.contains("active") ? "We'll try to improve" : "Feedback removed");
    });
  }

  // ===========================================================================
  // 9. Markdown Parser
  // ===========================================================================

  function renderMarkdown(text) {
    if (!text) return "";

    const codeBlocks = [];
    const inlineCodes = [];

    // Step 1: Extract and placeholder code blocks
    let html = text.replace(/```([a-zA-Z0-9_+-]*)\n([\s\S]*?)```/g, (match, lang, code) => {
      const displayLang = lang.trim() || "code";
      const highlighted = highlightSyntax(escapeHTML(code.replace(/\r\n/g, "\n").trim()), displayLang);
      const placeholder = `__CODE_BLOCK_${codeBlocks.length}__`;
      codeBlocks.push(
        `<div class="code-block">
          <div class="code-block-header">
            <span class="code-block-lang">${displayLang}</span>
            <button class="code-copy-btn" title="Copy code">
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>
              Copy
            </button>
          </div>
          <pre><code>${highlighted}</code></pre>
        </div>`
      );
      return placeholder;
    });

    // Step 2: Extract and placeholder inline code
    html = html.replace(/`([^`\n]+)`/g, (match, code) => {
      const placeholder = `__INLINE_CODE_${inlineCodes.length}__`;
      inlineCodes.push(`<code>${escapeHTML(code)}</code>`);
      return placeholder;
    });

    // Step 3: Markdown tables
    html = html.replace(/^\|(.+)\|\s*\n\|[-| :]+\|\s*\n((?:\|.+\|\s*\n?)*)/gm, (match, headerRow, bodyRows) => {
      const headers = headerRow.split("|").map((h) => h.trim()).filter(Boolean);
      const rows = bodyRows.trim().split("\n").map((row) =>
        row.split("|").map((c) => c.trim()).filter(Boolean)
      );
      let table = '<table><thead><tr>';
      headers.forEach((h) => { table += `<th>${h}</th>`; });
      table += '</tr></thead><tbody>';
      rows.forEach((row) => {
        table += '<tr>';
        row.forEach((c) => { table += `<td>${c}</td>`; });
        table += '</tr>';
      });
      table += '</tbody></table>';
      return table;
    });

    // Step 4: Headings
    html = html.replace(/^### (.*$)/gim, "<h3>$1</h3>");
    html = html.replace(/^## (.*$)/gim, "<h2>$1</h2>");
    html = html.replace(/^# (.*$)/gim, "<h1>$1</h1>");

    // Step 5: Blockquotes
    html = html.replace(/^>\s*(.+)$/gm, "<blockquote>$1</blockquote>");

    // Step 6: Bold & Italic
    html = html.replace(/\*\*\*([^*]+)\*\*\*/g, "<strong><em>$1</em></strong>");
    html = html.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
    html = html.replace(/\*([^*]+)\*/g, "<em>$1</em>");

    // Step 7: Ordered & Unordered lists
    html = html.replace(/(?:^|\n)(\d+)\.\s+([^\n]+)/g, '<li class="ol-item" value="$1">$2</li>');
    html = html.replace(/(?:^|\n)[-*]\s+([^\n]+)/g, "<li>$1</li>");

    // Wrap consecutive <li> in <ul>/<ol>
    html = html.replace(/((?:<li class="ol-item"[^>]*>[\s\S]*?<\/li>\s*)+)/g, "<ol>$1</ol>");
    html = html.replace(/((?:<li>[\s\S]*?<\/li>\s*)+)/g, "<ul>$1</ul>");

    // Clean up nested lists
    html = html.replace(/<\/ul>\s*<ul>/g, "");
    html = html.replace(/<\/ol>\s*<ol>/g, "");

    // Step 8: Horizontal rules & Links
    html = html.replace(/^---$/gm, "<hr>");
    html = html.replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>');

    // Step 9: Paragraphs
    html = html.split(/\n\n+/).map((block) => {
      block = block.trim();
      if (!block) return "";
      if (/^<(?:div|h[1-6]|ul|ol|blockquote|table|hr|pre|p)/.test(block) || block.startsWith("__CODE_BLOCK_")) {
        return block;
      }
      return `<p>${block.replace(/\n/g, "<br>")}</p>`;
    }).join("\n");

    // Step 10: Restore code block & inline code placeholders
    codeBlocks.forEach((block, idx) => {
      html = html.replace(`__CODE_BLOCK_${idx}__`, block);
    });
    inlineCodes.forEach((code, idx) => {
      html = html.replace(`__INLINE_CODE_${idx}__`, code);
    });

    return html;
  }

  function highlightSyntax(code, lang) {
    const l = lang.toLowerCase();
    let highlighted = code;

    // Comments
    if (["python", "py", "ruby", "bash", "sh", "yaml", "yml"].includes(l)) {
      highlighted = highlighted.replace(/(#[^\n]*)/g, '<span class="cm">$1</span>');
    } else if (["javascript", "js", "typescript", "ts", "java", "c", "cpp", "go", "rust", "css"].includes(l)) {
      highlighted = highlighted.replace(/(\/\/[^\n]*)/g, '<span class="cm">$1</span>');
      highlighted = highlighted.replace(/(\/\*[\s\S]*?\*\/)/g, '<span class="cm">$1</span>');
    } else if (["html", "xml"].includes(l)) {
      highlighted = highlighted.replace(/(&lt;!--[\s\S]*?--&gt;)/g, '<span class="cm">$1</span>');
    } else if (["sql"].includes(l)) {
      highlighted = highlighted.replace(/(--[^\n]*)/g, '<span class="cm">$1</span>');
    }

    // Strings (double and single quoted)
    highlighted = highlighted.replace(
      /(?<!=)((&quot;|&#039;|"|')(?:(?!\2).)*?\2)/g,
      '<span class="str">$1</span>'
    );

    // Keywords per language
    const keywordSets = {
      python: "def|class|import|from|return|if|elif|else|for|while|try|except|finally|with|as|yield|lambda|raise|pass|break|continue|and|or|not|in|is|True|False|None|async|await|self",
      javascript: "function|const|let|var|return|if|else|for|while|do|switch|case|break|continue|try|catch|finally|throw|new|this|class|extends|import|export|default|async|await|typeof|instanceof|null|undefined|true|false|of|in",
      java: "public|private|protected|static|final|class|interface|extends|implements|import|return|if|else|for|while|try|catch|throw|new|this|void|int|String|boolean|null|true|false",
      sql: "SELECT|FROM|WHERE|INSERT|INTO|UPDATE|SET|DELETE|CREATE|TABLE|ALTER|DROP|JOIN|INNER|LEFT|RIGHT|OUTER|ON|GROUP|BY|ORDER|HAVING|LIMIT|OFFSET|AS|AND|OR|NOT|NULL|IS|IN|EXISTS|BETWEEN|LIKE|DISTINCT|COUNT|SUM|AVG|MAX|MIN|UNION|VALUES|INDEX|PRIMARY|KEY|FOREIGN|REFERENCES|CASCADE",
      css: "display|flex|grid|position|background|color|margin|padding|border|font|width|height|top|left|right|bottom|transform|transition|animation|opacity|overflow|z-index|align|justify|gap|content",
      html: "html|head|body|div|span|p|a|img|input|button|form|table|tr|td|th|ul|ol|li|h1|h2|h3|h4|h5|h6|meta|link|script|style|section|header|footer|main|nav|aside|article",
      bash: "echo|if|then|else|fi|for|do|done|while|case|esac|function|return|exit|export|source|cd|ls|mkdir|rm|cp|mv|cat|grep|awk|sed|chmod|chown|sudo|apt|pip|npm|git",
    };

    const aliases = { py: "python", js: "javascript", ts: "javascript", sh: "bash", yml: "yaml", tsx: "javascript", jsx: "javascript" };
    const langKey = aliases[l] || l;
    const kw = keywordSets[langKey];

    if (kw) {
      const kwRegex = new RegExp(`\\b(${kw})\\b`, "g");
      highlighted = highlighted.replace(kwRegex, '<span class="kw">$1</span>');
    }

    // Numbers
    highlighted = highlighted.replace(/\b(\d+\.?\d*)\b/g, '<span class="num">$1</span>');

    // Decorators (Python)
    if (["python", "py"].includes(l)) {
      highlighted = highlighted.replace(/(@\w+)/g, '<span class="dec">$1</span>');
    }

    // Function calls
    highlighted = highlighted.replace(/\b([a-zA-Z_]\w*)\s*\(/g, '<span class="fn">$1</span>(');

    return highlighted;
  }

  function attachCodeCopyButtons(container) {
    if (!container) return;
    container.querySelectorAll(".code-copy-btn").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        const codeBlock = btn.closest(".code-block");
        const codeText = codeBlock?.querySelector("code")?.innerText || "";
        navigator.clipboard.writeText(codeText).then(() => {
          const original = btn.innerHTML;
          btn.innerHTML = `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="20 6 9 17 4 12"/></svg> Copied!`;
          showToast("Code copied to clipboard");
          setTimeout(() => { btn.innerHTML = original; }, 2000);
        });
      });
    });
  }

  // ===========================================================================
  // 10. Context Panel
  // ===========================================================================

  function updateContextPanel(data) {
    if (!data) return;

    // Intent
    if (data.intent) {
      dom.contextIntent.textContent = data.intent;
      dom.contextIntent.className = "context-value intent-badge";
    }

    // Topics
    if (data.topics && data.topics.length > 0) {
      dom.contextTopics.innerHTML = data.topics
        .map((t) => `<span class="topic-tag">${escapeHTML(t)}</span>`)
        .join("");
    } else {
      dom.contextTopics.innerHTML = '<span class="topic-tag empty">No topics detected</span>';
    }

    // Stats
    if (data.stats) {
      dom.statMessages.textContent = data.stats.messages || 0;
      dom.statUserMessages.textContent = data.stats.user_messages || 0;
      dom.statAiMessages.textContent = data.stats.ai_messages || 0;
    }
  }

  function resetContextPanel() {
    dom.contextIntent.textContent = "—";
    dom.contextTopics.innerHTML = '<span class="topic-tag empty">No topics detected</span>';
    dom.statMessages.textContent = "0";
    dom.statUserMessages.textContent = "0";
    dom.statAiMessages.textContent = "0";
    resetPipelineStages();
  }

  // Pipeline Animation
  function animatePipeline() {
    const stages = dom.pipelineStages.querySelectorAll(".pipeline-stage");
    const connectors = dom.pipelineStages.querySelectorAll(".pipeline-connector");

    // Reset
    stages.forEach((s) => { s.classList.remove("active", "completed"); });
    connectors.forEach((c) => { c.classList.remove("completed"); });

    const stageNames = ["input", "normalize", "intent", "topics", "context", "gemini", "response"];
    let i = 0;

    const advanceStage = () => {
      if (i > 0) {
        // Complete previous stage
        const prevStage = dom.pipelineStages.querySelector(`[data-stage="${stageNames[i - 1]}"]`);
        prevStage?.classList.remove("active");
        prevStage?.classList.add("completed");

        // Complete connector
        if (i - 1 < connectors.length) {
          connectors[i - 1]?.classList.add("completed");
        }
      }

      if (i < stageNames.length) {
        const currentStage = dom.pipelineStages.querySelector(`[data-stage="${stageNames[i]}"]`);
        currentStage?.classList.add("active");
        i++;

        // Don't auto-advance the last stage (response) — it completes when we get the response
        if (i < stageNames.length) {
          setTimeout(advanceStage, 350);
        }
      }
    };

    advanceStage();
  }

  function completePipeline() {
    const stages = dom.pipelineStages.querySelectorAll(".pipeline-stage");
    const connectors = dom.pipelineStages.querySelectorAll(".pipeline-connector");
    stages.forEach((s) => { s.classList.remove("active"); s.classList.add("completed"); });
    connectors.forEach((c) => { c.classList.add("completed"); });
  }

  function resetPipelineStages() {
    const stages = dom.pipelineStages.querySelectorAll(".pipeline-stage");
    const connectors = dom.pipelineStages.querySelectorAll(".pipeline-connector");
    stages.forEach((s) => { s.classList.remove("active", "completed"); });
    connectors.forEach((c) => { c.classList.remove("completed"); });
  }

  function toggleContextPanel() {
    state.contextPanelOpen = !state.contextPanelOpen;
    dom.contextPanel.classList.toggle("collapsed", !state.contextPanelOpen);
    saveToLocalStorage();
  }

  // ===========================================================================
  // 11. Sidebar Management
  // ===========================================================================

  function renderSidebarConversations() {
    dom.todayList.innerHTML = "";
    dom.olderList.innerHTML = "";

    const today = new Date().toDateString();
    let hasTodayItems = false;
    let hasOlderItems = false;

    // Sort by most recent
    const sorted = Object.entries(state.conversations).sort((a, b) => {
      const ta = a[1].createdAt || "";
      const tb = b[1].createdAt || "";
      return tb.localeCompare(ta);
    });

    sorted.forEach(([id, conv]) => {
      const isToday = conv.createdAt && new Date(conv.createdAt).toDateString() === today;
      const list = isToday ? dom.todayList : dom.olderList;

      if (isToday) hasTodayItems = true;
      else hasOlderItems = true;

      const li = createSidebarItem(id, conv.title);
      list.appendChild(li);
    });

    dom.todayGroup.style.display = hasTodayItems ? "block" : "none";
    dom.olderGroup.style.display = hasOlderItems ? "block" : "none";
  }

  function createSidebarItem(id, title) {
    const li = document.createElement("li");
    li.innerHTML = `
      <div class="conversation-item${state.activeConversationId === id ? " active" : ""}" data-id="${id}">
        <svg class="conv-icon" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>
        <span class="conv-title">${escapeHTML(title)}</span>
        <button class="conv-menu-btn" title="Options" aria-label="Conversation options">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="5" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="12" cy="19" r="1"/></svg>
        </button>
        <div class="conv-context-menu">
          <button class="rename-btn">Rename</button>
          <button class="delete-btn danger">Delete</button>
        </div>
      </div>
    `;

    const item = li.querySelector(".conversation-item");
    const menuBtn = li.querySelector(".conv-menu-btn");
    const contextMenu = li.querySelector(".conv-context-menu");

    // Click to open conversation
    item.addEventListener("click", (e) => {
      if (e.target.closest(".conv-menu-btn") || e.target.closest(".conv-context-menu")) return;
      showChatView(id);
      // Close sidebar on mobile
      if (window.innerWidth <= 768) {
        state.sidebarOpen = false;
        dom.sidebar.classList.add("collapsed");
        dom.sidebarOverlay.classList.remove("show");
      }
    });

    // Three-dot menu
    menuBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      closeAllMenus();
      contextMenu.classList.add("show");
    });

    li.querySelector(".rename-btn").addEventListener("click", (e) => {
      e.stopPropagation();
      contextMenu.classList.remove("show");
      renameConversation(id);
    });

    li.querySelector(".delete-btn").addEventListener("click", (e) => {
      e.stopPropagation();
      contextMenu.classList.remove("show");
      deleteConversation(id);
    });

    return li;
  }

  function addSidebarItem(id, title) {
    const li = createSidebarItem(id, title);
    dom.todayList.insertBefore(li, dom.todayList.firstChild);
    dom.todayGroup.style.display = "block";
  }

  function highlightSidebarItem(id) {
    $$(".conversation-item").forEach((item) => {
      item.classList.toggle("active", item.getAttribute("data-id") === id);
    });
  }

  function clearActiveSidebarItem() {
    $$(".conversation-item").forEach((item) => item.classList.remove("active"));
  }

  function handleSearch(e) {
    const query = e.target.value.toLowerCase().trim();
    $$(".conversation-item").forEach((item) => {
      const title = item.querySelector(".conv-title")?.textContent.toLowerCase() || "";
      item.parentElement.style.display = title.includes(query) ? "" : "none";
    });
  }

  function closeAllMenus() {
    $$(".conv-context-menu").forEach((m) => m.classList.remove("show"));
  }

  function toggleSidebar() {
    state.sidebarOpen = !state.sidebarOpen;
    dom.sidebar.classList.toggle("collapsed", !state.sidebarOpen);

    // Mobile overlay
    if (window.innerWidth <= 768) {
      dom.sidebarOverlay.classList.toggle("show", state.sidebarOpen);
    }
  }

  // ===========================================================================
  // 12. Theme System
  // ===========================================================================

  function toggleTheme() {
    state.theme = "dark";
    applyTheme("dark");
    saveToLocalStorage();
    showToast("Dark Obsidian theme active");
  }

  function applyTheme(theme) {
    document.documentElement.setAttribute("data-theme", "dark");

    const moonIcon = dom.btnThemeToggle?.querySelector(".icon-moon");
    const sunIcon = dom.btnThemeToggle?.querySelector(".icon-sun");

    if (moonIcon && sunIcon) {
      moonIcon.style.display = "";
      sunIcon.style.display = "none";
    }
  }

  // ===========================================================================
  // 13. Backend Health Check
  // ===========================================================================

  async function checkBackendHealth() {
    try {
      const res = await fetch("/api/health");
      if (res.ok) {
        const data = await res.json();
        const connected = data.gemini === "connected";

        dom.statusDot.className = `status-dot ${connected ? "online" : "offline"}`;
        dom.statusLabel.textContent = connected ? "AI Online" : "API Key Missing";

        dom.modelStatusDot.className = `status-dot ${connected ? "online" : "offline"}`;
        dom.modelStatusLabel.textContent = connected ? "Connected" : "Disconnected";
        dom.contextModelName.textContent = data.model || state.selectedModel || "Gemini";

        const headerConn = dom.headerConnection;
        headerConn.querySelector(".status-dot").className = `status-dot ${connected ? "online" : "offline"}`;
        headerConn.querySelector("span:last-child").textContent = connected ? "Gemini Connected" : "Disconnected";

        if (dom.settingStatusDot && dom.settingStatusText) {
          dom.settingStatusDot.className = `status-dot ${connected ? "online" : "offline"}`;
          dom.settingStatusText.textContent = connected ? `Connected (${data.model || state.selectedModel})` : "Disconnected (API key missing)";
        }
      }
    } catch (e) {
      dom.statusDot.className = "status-dot offline";
      dom.statusLabel.textContent = "Server Offline";
      dom.modelStatusDot.className = "status-dot offline";
      dom.modelStatusLabel.textContent = "Disconnected";

      const headerConn = dom.headerConnection;
      headerConn.querySelector(".status-dot").className = "status-dot offline";
      headerConn.querySelector("span:last-child").textContent = "Offline";

      if (dom.settingStatusDot && dom.settingStatusText) {
        dom.settingStatusDot.className = "status-dot offline";
        dom.settingStatusText.textContent = "Server Offline";
      }
    }
  }

  // ===========================================================================
  // 14. Offline Fallback
  // ===========================================================================

  function generateOfflineResponse(prompt) {
    return `⚠️ **Offline Mode**

The Flask backend server is not reachable. To get full AI responses:

1. Navigate to the \`conversa-ai\` directory
2. Run \`pip install -r requirements.txt\`
3. Add your \`GEMINI_API_KEY\` to the \`.env\` file
4. Run \`python run.py\`

Your message: *"${truncate(prompt, 80)}"*

> The server will be available at \`http://localhost:5000\``;
  }

  // ===========================================================================
  // 15. LocalStorage Persistence
  // ===========================================================================

  function saveToLocalStorage() {
    try {
      const data = {
        conversations: state.conversations,
        activeConversationId: state.activeConversationId,
        theme: state.theme,
        selectedModel: state.selectedModel,
        contextPanelOpen: state.contextPanelOpen,
      };
      localStorage.setItem("conversaai_data", JSON.stringify(data));
    } catch (e) {
      console.warn("Failed to save to LocalStorage:", e);
    }
  }

  function loadFromLocalStorage() {
    try {
      const raw = localStorage.getItem("conversaai_data");
      if (raw) {
        const data = JSON.parse(raw);
        state.conversations = data.conversations || {};
        state.activeConversationId = data.activeConversationId || null;
        state.theme = data.theme || "dark";
        state.selectedModel = data.selectedModel || "gemini-2.5-flash";
        state.contextPanelOpen = data.contextPanelOpen !== undefined ? data.contextPanelOpen : true;
      }
    } catch (e) {
      console.warn("Failed to load from LocalStorage:", e);
    }
  }

  // ===========================================================================
  // 16. Utility Functions
  // ===========================================================================

  function escapeHTML(str) {
    if (!str) return "";
    const div = document.createElement("div");
    div.textContent = str;
    return div.innerHTML;
  }

  function truncate(text, maxLen) {
    if (!text) return "";
    text = text.trim();
    return text.length <= maxLen ? text : text.substring(0, maxLen - 3) + "...";
  }

  function formatTime(timestamp) {
    if (!timestamp) return "";
    try {
      const date = new Date(timestamp);
      return date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    } catch {
      return "";
    }
  }

  function autoResize(textarea) {
    if (!textarea) return;
    textarea.style.height = "auto";
    const maxHeight = parseInt(getComputedStyle(document.documentElement).getPropertyValue("--composer-max-height")) || 160;
    textarea.style.height = Math.min(textarea.scrollHeight, maxHeight) + "px";
  }

  function updateCharCounter() {
    const len = dom.messageInput.value.length;
    dom.charCounter.textContent = `${len} / 10000`;
  }

  function updateSendButton() {
    const hasText = dom.messageInput.value.trim().length > 0;
    dom.btnSend.disabled = !hasText || state.isProcessing;
  }

  function scrollToBottom() {
    requestAnimationFrame(() => {
      dom.chatMessages.scrollTop = dom.chatMessages.scrollHeight;
    });
  }

  function showToast(message) {
    if (state.toastTimer) clearTimeout(state.toastTimer);
    dom.toastMessage.textContent = message;
    dom.toast.classList.add("show");
    state.toastTimer = setTimeout(() => {
      dom.toast.classList.remove("show");
    }, 2500);
  }

  // ===========================================================================
  // Initialize
  // ===========================================================================
  init();
});
