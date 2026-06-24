// ───────────────────────────────────────────────────────────────
//  CONFIGURATION
// ───────────────────────────────────────────────────────────────

// Change these to your actual backend URLs
// const PR_ENDPOINT = "https://important-uncouth-blazer.ngrok-free.dev/pr";
// const CHAT_ENDPOINT = "https://important-uncouth-blazer.ngrok-free.dev/chat";
// If you prefer to use relative paths (e.g., '/api/pr'), adjust accordingly.

// ───────────────────────────────────────────────────────────────
//  STATE
// ───────────────────────────────────────────────────────────────

const state = {
    history: [],               // { id, title, url, timestamp, reviewData? }
    selectedHistoryId: null,
    reviewData: null,          // parsed from /pr response (issues, suggestions, files, additions, deletions)
    chatMessages: [],          // for the chat panel
    isReviewComplete: false,
    isLoading: false,
    currentTab: 'issues',
    nextId: 1,
    currentPrUrl: null,        // store the PR URL for chat context
};

// ───────────────────────────────────────────────────────────────
//  DOM REFS
// ───────────────────────────────────────────────────────────────

const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => document.querySelectorAll(sel);

const historyList = $('#historyList');
const btnNew = $('#btnNewHistory');
const btnClear = $('#btnClearHistory');
const urlInput = $('#urlInput');
const btnSubmit = $('#btnSubmitUrl');
const submitCard = $('#submitCard');
const loadingCard = $('#loadingCard');
const reviewResults = $('#reviewResults');
const reportContainer = document.getElementById("reportContainer");
const loaderSteps = $('#loaderSteps');
const agentStatus = $('#agentStatus');
const agentIntro = $('#agentIntro');
const chatMessages = $('#chatMessages');
const chatInput = $('#chatInput');
const btnSendChat = $('#btnSendChat');
const statusDot = $('#statusDot');
const statusText = $('#statusText');
const examplesSection = $('#examplesSection');
const noteBottom = $('#noteBottom');
const chips = $$('.chip');

// ───────────────────────────────────────────────────────────────
//  HELPERS
// ───────────────────────────────────────────────────────────────

function formatDate(ts) {
    const d = new Date(ts);
    return d.toLocaleDateString('en-US', { month: 'numeric', day: 'numeric', year: 'numeric' }) +
        ' ' + d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
}

function generateId() { return state.nextId++; }

function randomItem(arr) { return arr[Math.floor(Math.random() * arr.length)]; }

// Escape HTML to prevent XSS
function escapeHtml(text) {
    if (!text) return '';
    const d = document.createElement('div');
    d.textContent = text;
    return d.innerHTML;
}

// ───────────────────────────────────────────────────────────────
//  RENDER REVIEW REPORT (from backend issues)
// ───────────────────────────────────────────────────────────────

function renderReviewReport(issues) {
    if (!Array.isArray(issues) || issues.length === 0) {
        return `<div class="report-card"><h2>Review Report</h2><p>✅ No issues found – the code looks clean!</p></div>`;
    }

    // Group issues by tool
    const grouped = {};
    for (const issue of issues) {
        const tool = issue.tool || 'other';
        if (!grouped[tool]) grouped[tool] = [];
        grouped[tool].push(issue);
    }

    let html = `<div class="report-card"><h2>Review Report</h2>`;

    // Summary stats
    const total = issues.length;
    html += `<div class="report-summary"><div><strong>Issues:</strong> ${total}</div></div>`;

    // Render each tool group
    for (const [tool, items] of Object.entries(grouped)) {
        html += `<details class="tool-group" open>
                    <summary>🔧 ${escapeHtml(tool)} (${items.length})</summary>`;
        for (const issue of items) {
            const file = issue.file || 'unknown file';
            const line = issue.line ? `:${issue.line}` : '';
            const severity = issue.severity || 'unknown';
            let badge = `<span class="severity ${severity}">${severity}</span>`;
            const title = issue.body || 'No description';
            // Build a snippet if available
            const snippet = issue.snippet || '';

            html += `<div class="issue-card">
                        <div class="top-row">
                            <span class="title">${escapeHtml(title)}</span>
                            ${badge}
                        </div>
                        <div class="file">${escapeHtml(file)}${line}</div>
                        ${snippet ? `<div class="code-snip">${escapeHtml(snippet)}</div>` : ''}
                    </div>`;
        }
        html += `</details>`;
    }

    html += `</div>`;
    return html;
}

// ───────────────────────────────────────────────────────────────
//  CONVERT BACKEND ISSUES TO STATE.REVIEWDATA
// ───────────────────────────────────────────────────────────────

function parseIssuesToReviewData(issues) {
    // Extract unique files
    const files = [...new Set(issues.map(i => i.file).filter(Boolean))];
    // Generate suggestions from issues (optional – we can create generic suggestions)
    const suggestions = issues
        .filter(i => i.severity && i.severity.toLowerCase() === 'suggestion')
        .map(i => i.body)
        .filter(Boolean);
    // If no suggestions, create some from issues
    if (suggestions.length === 0) {
        suggestions.push('Consider addressing the issues listed above.');
    }

    // Map issues to the format expected by the UI
    const mappedIssues = issues.map(i => ({
        title: i.body || 'Issue',
        severity: i.severity || 'unknown',
        file: i.file || 'unknown',
        desc: i.body || '',
        snippet: i.snippet || '',
        tool: i.tool || 'other',
    }));

    // Count additions/deletions – not provided by backend, so we set to 0
    return {
        issues: mappedIssues,
        suggestions: suggestions,
        files: files,
        additions: 0,
        deletions: 0,
        summary: `Found ${mappedIssues.length} issue(s).`,
    };
}

// ───────────────────────────────────────────────────────────────
//  HISTORY
// ───────────────────────────────────────────────────────────────

function addHistoryItem(title, url, reviewData = null) {
    const item = {
        id: generateId(),
        title: title || 'PR #' + (state.history.length + 1),
        url: url || '',
        timestamp: Date.now(),
        reviewData: reviewData, // store the review data to avoid refetching
    };
    state.history.unshift(item);
    renderHistory();
    return item;
}

function renderHistory() {
    if (state.history.length === 0) {
        historyList.innerHTML = `
            <div style="padding: 24px 0; text-align: center; color: var(--text-muted); font-size: 14px;">
                No reviews yet.<br />Paste a PR URL to get started.
            </div>
        `;
        return;
    }
    historyList.innerHTML = state.history.map(item => `
        <div class="history-card ${state.selectedHistoryId === item.id ? 'selected' : ''}"
             data-id="${item.id}">
            <div class="history-card-title">
                <span>${escapeHtml(item.title)}</span>
                <span class="pr-badge">PR</span>
            </div>
            <div class="history-card-meta">
                <span>${formatDate(item.timestamp)}</span>
                <span class="repo">${item.url ? new URL(item.url).hostname : ''}</span>
            </div>
        </div>
    `).join('');

    // click to select
    historyList.querySelectorAll('.history-card').forEach(el => {
        el.addEventListener('click', () => {
            const id = parseInt(el.dataset.id);
            state.selectedHistoryId = id;
            renderHistory();
            loadReviewById(id);
        });
    });
}

function loadReviewById(id) {
    const item = state.history.find(h => h.id === id);
    if (!item) return;
    // If we have stored reviewData, use it; otherwise, we could re-fetch, but we'll just show a message.
    if (item.reviewData) {
        displayReview(item.reviewData);
        state.isReviewComplete = true;
        enableChat();
    } else {
        // If no data stored, we could re-fetch using the URL – but that may be expensive.
        // For simplicity, we'll show a message and allow the user to re-submit.
        addChatMessage('agent', 'No cached review data. Please re-submit the PR URL to generate a fresh review.');
        // Optionally, we could call submitURL(item.url) again, but that would trigger a new analysis.
        // For now, we just inform the user.
    }
}

// ───────────────────────────────────────────────────────────────
//  DISPLAY REVIEW (UI update)
// ───────────────────────────────────────────────────────────────

function displayReview(data) {
    state.reviewData = data;

    // Render the report using the pre-built HTML from renderReviewReport
    // We need to generate the HTML from the issues list (stored in data.issues)
    // The renderReviewReport expects the raw issues array; we have data.issues (mapped).
    // We can reconstruct the raw issues from the mapped ones (or we can store raw issues in state).
    // For simplicity, we store the raw issues in state.reviewData.rawIssues.
    // Let's store raw issues when we parse.
    // We'll adjust the parse function to keep raw issues.
    // For now, we'll just use the mapped issues to build a report.

    // We'll create a report that matches the UI expectation: issues, suggestions, files, etc.
    // We'll use a simple template.
    const reportHTML = `
        <div class="report-card">
            <h2>Review Report</h2>
            <div class="report-summary">
                <div><strong>Issues:</strong> ${data.issues.length}</div>
                <div><strong>Suggestions:</strong> ${data.suggestions.length}</div>
                <div><strong>Files:</strong> ${data.files.length}</div>
                <div><strong>Additions:</strong> +${data.additions}</div>
                <div><strong>Deletions:</strong> -${data.deletions}</div>
            </div>
            <h3>Issues Found</h3>
            ${data.issues.map(issue => `
                <div class="issue-card">
                    <div class="top-row">
                        <span class="title">${escapeHtml(issue.title)}</span>
                        <span class="severity ${issue.severity}">${escapeHtml(issue.severity)}</span>
                    </div>
                    <div class="file">${escapeHtml(issue.file)}</div>
                    <div class="desc">${escapeHtml(issue.desc)}</div>
                    ${issue.snippet ? `<div class="code-snip">${escapeHtml(issue.snippet)}</div>` : ''}
                </div>
            `).join('')}
            <h3>Suggestions</h3>
            <ul>
                ${data.suggestions.map(s => `<li>${escapeHtml(s)}</li>`).join('')}
            </ul>
        </div>
    `;
    reportContainer.innerHTML = reportHTML;

    // Update agent status
    agentStatus.textContent = 'Ready';
    agentStatus.classList.remove('inactive');

    // Hide intro
    agentIntro.style.display = 'none';

    // Show results, hide submit card and loading
    reviewResults.classList.add('visible');
    submitCard.style.display = 'none';
    loadingCard.classList.add('hidden');
    examplesSection.style.display = 'none';
    noteBottom.style.display = 'none';

    // Enable chat
    enableChat();

    // Add agent message
    addChatMessage(
        "agent",
        `✅ Review complete.\n\nFound:\n• ${data.issues.length} issues\n• ${data.suggestions.length} suggestions\n• ${data.files.length} changed files\n\nYou can now ask me questions about this repository.`
    );

    // Update footer
    statusDot.className = 'dot';
    statusText.textContent = 'Ready to chat';
}

// ───────────────────────────────────────────────────────────────
//  CHAT
// ───────────────────────────────────────────────────────────────

function enableChat() {
    chatInput.disabled = false;
    btnSendChat.disabled = false;
    statusDot.className = 'dot';
    statusText.textContent = 'Ready to chat';
    chatInput.placeholder = 'Ask about this review…';
}

function addChatMessage(role, text) {
    const div = document.createElement('div');
    div.className = `chat-message ${role}`;
    const time = new Date().toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
    div.innerHTML = `
        <div>${escapeHtml(text).replace(/\n/g, '<br />')}</div>
        <div class="msg-meta">${role === 'user' ? 'You' : 'Agent'} · ${time}</div>
    `;
    chatMessages.appendChild(div);
    chatMessages.scrollTop = chatMessages.scrollHeight;
    state.chatMessages.push({ role, text, timestamp: Date.now() });
}

async function handleChatSend() {
    const text = chatInput.value.trim();
    if (!text || !state.isReviewComplete) return;
    addChatMessage('user', text);
    chatInput.value = '';

    // Show typing indicator
    const typingDiv = document.createElement('div');
    typingDiv.className = 'chat-message agent';
    typingDiv.id = 'typingIndicator';
    typingDiv.innerHTML = `<div>Agent is thinking…</div>`;
    chatMessages.appendChild(typingDiv);
    chatMessages.scrollTop = chatMessages.scrollHeight;

    try {
        // Send question to backend
        const response = await axios.post(CHAT_ENDPOINT, { question: text });
        const answer = response.data.answer || response.data.response || response.data.message || 'No response from agent.';
        // Remove typing indicator
        const typingEl = document.getElementById('typingIndicator');
        if (typingEl) typingEl.remove();
        // Add agent response
        addChatMessage('agent', answer);
    } catch (err) {
        const typingEl = document.getElementById('typingIndicator');
        if (typingEl) typingEl.remove();
        const errMsg = err.response?.data?.detail || err.message || 'Request failed.';
        addChatMessage('agent', `❌ Error: ${errMsg}`);
    }
}

// ───────────────────────────────────────────────────────────────
//  LOADING SEQUENCE (real API call)
// ───────────────────────────────────────────────────────────────

async function runLoadingSequence(url) {
    state.isLoading = true;
    submitCard.classList.add('hidden');
    loadingCard.classList.remove('hidden');
    reviewResults.classList.remove('visible');

    const steps = loaderSteps.querySelectorAll('.loader-step');
    let current = 0;

    // Simulate step progression while the API call is in flight
    const stepInterval = setInterval(() => {
        if (current < steps.length) {
            const step = steps[current];
            step.classList.add('done');
            step.classList.remove('active');
            const next = steps[current + 1];
            if (next) {
                next.classList.add('active');
            }
            current++;
        }
    }, 800); // advance every 800ms

    try {
        // Make the actual API call
        console.log("Calling: ", urlInput.value)
        const response = await window.api.post('/api/pr', { pr_url: urlInput.value });
        const issues = response.data;
                console.log("Response: ", issues);

        // Clear interval and finish all steps
        clearInterval(stepInterval);
        // Mark all steps as done
        steps.forEach(step => {
            step.classList.add('done');
            step.classList.remove('active');
        });

        // Parse issues to review data
        const reviewData = parseIssuesToReviewData(issues);
        // Store raw issues for later use if needed
        reviewData.rawIssues = issues;

        // Finish loading
        state.isLoading = false;
        loadingCard.classList.add('hidden');

        // Display review
        displayReview(reviewData);
        state.isReviewComplete = true;

        // Add to history with the review data
        const title = 'PR #' + (state.history.length + 1) + ' · ' + new URL(url).pathname.split('/').pop();
        addHistoryItem(title, url, reviewData);
        state.selectedHistoryId = state.history[0]?.id || null;
        renderHistory();

        // Hide agent intro
        agentIntro.style.display = 'none';

    } catch (err) {
        clearInterval(stepInterval);
        state.isLoading = false;
        loadingCard.classList.add('hidden');

        // Show error in the report area
        // const errorMsg = err.response?.data?.detail || err.message || 'Failed to analyze PR.';
        const errorMsg =
        err.userMessage ||
        err.response?.data?.detail ||
        err.message ||
        'Failed to analyze PR.';
        reportContainer.innerHTML = `
            <div class="report-card">
                <h2>Error</h2>
                <p style="color: var(--danger);">❌ ${escapeHtml(errorMsg)}</p>
                <p>Please check the URL and try again.</p>
            </div>
        `;
        reviewResults.classList.add('visible');
        submitCard.style.display = 'none';
        examplesSection.style.display = 'none';
        noteBottom.style.display = 'none';
        // Update status
        statusDot.className = 'dot inactive';
        statusText.textContent = 'Error';
        agentStatus.textContent = 'Error';
        agentStatus.classList.add('inactive');
        // Re-enable chat? No, keep disabled.
        chatInput.disabled = true;
        btnSendChat.disabled = true;
    }
}

// ───────────────────────────────────────────────────────────────
//  URL SUBMISSION (entry point)
// ───────────────────────────────────────────────────────────────

function submitURL(url) {
    if (!url || !url.trim()) return;
    const trimmed = url.trim();
    // Simple validation
    try {
        new URL(trimmed);
    } catch (_) {
        alert('Please enter a valid URL.');
        return;
    }

    // Reset state for new review
    state.isReviewComplete = false;
    state.reviewData = null;
    state.currentPrUrl = trimmed;
    chatMessages.innerHTML = '';
    agentIntro.style.display = 'flex';
    chatInput.disabled = true;
    btnSendChat.disabled = true;
    statusDot.className = 'dot inactive';
    statusText.textContent = 'Analyzing…';
    agentStatus.textContent = 'Analyzing';
    agentStatus.classList.add('inactive');
    reportContainer.innerHTML = ''; // clear old report

    runLoadingSequence(trimmed);
}

// ───────────────────────────────────────────────────────────────
//  EVENT BINDING
// ───────────────────────────────────────────────────────────────

// Submit PR
btnSubmit.addEventListener('click', () => submitURL(urlInput.value));
urlInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') submitURL(urlInput.value);
});

// Example chips
chips.forEach(chip => {
    chip.addEventListener('click', () => {
        const url = chip.dataset.url;
        urlInput.value = url;
        submitURL(url);
    });
});

// New history (reset UI)
btnNew.addEventListener('click', () => {
    state.isReviewComplete = false;
    state.reviewData = null;
    reviewResults.classList.remove('visible');
    submitCard.style.display = 'flex';
    loadingCard.classList.add('hidden');
    chatMessages.innerHTML = '';
    agentIntro.style.display = 'flex';
    chatInput.disabled = true;
    btnSendChat.disabled = true;
    statusDot.className = 'dot inactive';
    statusText.textContent = 'Awaiting PR';
    agentStatus.textContent = 'Waiting';
    agentStatus.classList.add('inactive');
    urlInput.value = '';
    examplesSection.style.display = 'block';
    noteBottom.style.display = 'flex';
    reportContainer.innerHTML = '';
    urlInput.focus();
    state.selectedHistoryId = null;
    renderHistory();
});

// Clear history
btnClear.addEventListener('click', () => {
    if (state.history.length === 0) return;
    if (confirm('Clear all history?')) {
        state.history = [];
        state.selectedHistoryId = null;
        renderHistory();
        // Optionally reset UI
    }
});

// Chat send
btnSendChat.addEventListener('click', handleChatSend);
chatInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
        e.preventDefault();
        handleChatSend();
    }
});

// ───────────────────────────────────────────────────────────────
//  INIT
// ───────────────────────────────────────────────────────────────

// Seed with example history items (without review data)
addHistoryItem('PR #7 · auth-refactor', 'https://github.com/owner/repo/pull/7', null);
addHistoryItem('PR #6 · api-optimization', 'https://github.com/owner/repo/pull/6', null);
state.selectedHistoryId = state.history[0]?.id || null;
renderHistory();

// Pre-fill with an example URL
urlInput.value = 'https://github.com/ameerhamzamalik19/Code_reviewer_testing/pull/1';

console.log('🚀 PR Review & Repo Chat ready with real backend!');