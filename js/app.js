        {/* // ═══════════════════════════════════════════════════════════════════
        //  CONFIG
        // ═══════════════════════════════════════════════════════════════════
        

        // ═══════════════════════════════════════════════════════════════════
        //  DOM refs
        // ═══════════════════════════════════════════════════════════════════
        

        // ═══════════════════════════════════════════════════════════════════
        //  STATE
        // ═══════════════════════════════════════════════════════════════════ */}

        // const PR_ENDPOINT = "https://important-uncouth-blazer.ngrok-free.dev/pr";
        // const CHAT_ENDPOINT = "https://important-uncouth-blazer.ngrok-free.dev/chat";
        const STORAGE_KEY = 'chatHistory_v2';
        // const PR_ENDPOINT = "http://127.0.0.1:8000/pr";
        // const CHAT_ENDPOINT = "http://127.0.0.1:8000/chat";

        const prForm = document.getElementById('prForm');
        const prUrlInput = document.getElementById('prUrl');
        const centerChatPanel = document.getElementById('centerChatPanel');
        const rightChatPanel = document.getElementById('rightChatPanel');
        const historyList = document.getElementById('historyList');
        const statusText = document.getElementById('statusText');
        const newChatBtn = document.getElementById('newChatBtn');
        const repoForm = document.getElementById('repoForm');
        const repoInput = document.getElementById('repoInput');
        const sendPrBtn = document.getElementById('sendPrBtn');
        const sendRepoBtn = document.getElementById('sendRepoBtn');
        

        let conversations = []; // all { id, title, type, messages, timestamp, prUrl? }
        let activeCenterId = null; // id of conversation shown in center
        let activeRightId = null; // id of conversation shown in right

        // ═══════════════════════════════════════════════════════════════════
        //  HELPERS
        // ═══════════════════════════════════════════════════════════════════
        function escapeHtml(text) {
            if (!text) return '';
            const d = document.createElement('div');
            d.textContent = text;
            return d.innerHTML;
        }

        function generateId() {
            return 'conv_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6);
        }

        function formatTime(ts) {
            const d = new Date(ts);
            return d.toLocaleDateString() + ' ' + d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
        }

        function getFirstWords(text, n = 4) {
            const clean = text.replace(/https?:\/\/[^\s]+/g, '').trim();
            const words = clean.split(/\s+/).filter(w => w.length > 0);
            return words.slice(0, n).join(' ') || 'Chat';
        }

        function makeTitle(type, userMsg, prUrl) {
            if (type === 'pr') {
                const match = prUrl ? prUrl.match(/github\.com\/[^\/]+\/[^\/]+\/pull\/(\d+)/) : null;
                if (match) return 'PR #' + match[1];
                return 'PR Review';
            }
            // repo
            const snippet = getFirstWords(userMsg, 5);
            return snippet.length > 30 ? snippet.slice(0, 30) + '…' : snippet;
        }

        // ═══════════════════════════════════════════════════════════════════
        //  STORAGE
        // ═══════════════════════════════════════════════════════════════════
        function loadConversations() {
            try {
                const raw = localStorage.getItem(STORAGE_KEY);
                if (raw) {
                    const parsed = JSON.parse(raw);
                    if (Array.isArray(parsed)) {
                        conversations = parsed;
                        return;
                    }
                }
            } catch (_) { /* ignore */ }
            conversations = [];
        }

        function saveConversations() {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(conversations));
        }

        // ═══════════════════════════════════════════════════════════════════
        //  RENDER: History Sidebar
        // ═══════════════════════════════════════════════════════════════════
        function renderHistory() {
            if (conversations.length === 0) {
                historyList.innerHTML =
                    `<div class="empty-history">No conversations yet.<br>Start a PR review or repo chat.</div>`;
                return;
            }
            // sort by newest first
            const sorted = [...conversations].sort((a, b) => b.timestamp - a.timestamp);
            let html = '';
            for (const conv of sorted) {
                const activeClass = (conv.id === activeCenterId || conv.id === activeRightId) ? 'active' : '';
                const typeLabel = conv.type === 'pr' ? 'PR' : 'Repo';
                const typeClass = conv.type === 'pr' ? 'pr' : 'repo';
                const title = conv.title || (conv.type === 'pr' ? 'PR Review' : 'Repo Chat');
                html += `
                    <div class="history-item ${activeClass}" data-id="${conv.id}">
                        <div class="h-title">${escapeHtml(title)}</div>
                        <div class="h-meta">
                            <span>${formatTime(conv.timestamp)}</span>
                            <span class="h-type ${typeClass}">${typeLabel}</span>
                            <span class="h-del" data-id="${conv.id}" title="Delete"><i class="fas fa-trash-can"></i></span>
                        </div>
                    </div>
                `;
            }
            historyList.innerHTML = html;

            // Click → load conversation
            historyList.querySelectorAll('.history-item').forEach(el => {
                el.addEventListener('click', (e) => {
                    // ignore if click on delete button
                    if (e.target.closest('.h-del')) return;
                    const id = el.dataset.id;
                    loadConversation(id);
                });
            });

            // Delete
            historyList.querySelectorAll('.h-del').forEach(btn => {
                btn.addEventListener('click', (e) => {
                    e.stopPropagation();
                    const id = btn.dataset.id;
                    deleteConversation(id);
                });
            });
        }

        // ═══════════════════════════════════════════════════════════════════
        //  CONVERSATION CRUD
        // ═══════════════════════════════════════════════════════════════════
        function createConversation(type, userMsg, prUrl = '') {
            const id = generateId();
            const title = makeTitle(type, userMsg, prUrl);
            const conv = {
                id,
                title,
                type,
                messages: [],
                timestamp: Date.now(),
                prUrl: prUrl || '',
            };
            conversations.push(conv);
            saveConversations();
            return conv;
        }

        function deleteConversation(id) {
            conversations = conversations.filter(c => c.id !== id);
            if (activeCenterId === id) activeCenterId = null;
            if (activeRightId === id) activeRightId = null;
            saveConversations();
            renderHistory();
            // clear panels if needed
            if (!activeCenterId) {
                centerChatPanel.innerHTML = '';
            }
            if (!activeRightId) {
                rightChatPanel.innerHTML = '';
            }
            updateStatus('Conversation deleted');
        }

        function getConversation(id) {
            return conversations.find(c => c.id === id);
        }

        function loadConversation(id) {
            const conv = getConversation(id);
            if (!conv) return;
            if (conv.type === 'pr') {
                activeCenterId = id;
                activeRightId = null; // deselect right
                renderCenterMessages(conv);
            } else {
                activeRightId = id;
                activeCenterId = null; // deselect center
                renderRightMessages(conv);
            }
            renderHistory();
            updateStatus('Loaded: ' + conv.title);
        }

        function addMessageToConversation(id, role, content) {
            const conv = getConversation(id);
            if (!conv) return;
            conv.messages.push({ role, content });
            conv.timestamp = Date.now();
            // update title if first user message and title is generic
            if (role === 'user' && conv.messages.length === 1) {
                const newTitle = makeTitle(conv.type, content, conv.prUrl);
                conv.title = newTitle;
            }
            saveConversations();
            renderHistory();
            return conv;
        }

        // ═══════════════════════════════════════════════════════════════════
        //  RENDER messages in panels
        // ═══════════════════════════════════════════════════════════════════
        function renderCenterMessages(conv) {
            centerChatPanel.innerHTML = '';
            if (!conv) return;
            for (const msg of conv.messages) {
                const bubble = createMessageBubble(msg.content, msg.role);
                centerChatPanel.appendChild(bubble);
            }
            centerChatPanel.scrollTop = centerChatPanel.scrollHeight;
        }

        function renderRightMessages(conv) {
            rightChatPanel.innerHTML = '';
            if (!conv) return;
            for (const msg of conv.messages) {
                const bubble = createMessageBubble(msg.content, msg.role);
                rightChatPanel.appendChild(bubble);
            }
            rightChatPanel.scrollTop = rightChatPanel.scrollHeight;
        }

        function createMessageBubble(text, role) {
            const wrapper = document.createElement('div');
            wrapper.className = `message ${role}`;
            const content = document.createElement('div');
            content.className = 'message-content';
            content.innerHTML = text;
            wrapper.appendChild(content);
            return wrapper;
        }

        // ── add message to center panel (and storage) ──
        function addCenterMessage(content, role, conversationId) {
            const conv = getConversation(conversationId);
            if (!conv) return;
            addMessageToConversation(conversationId, role, content);
            const bubble = createMessageBubble(content, role);
            centerChatPanel.appendChild(bubble);
            centerChatPanel.scrollTop = centerChatPanel.scrollHeight;
            renderHistory();
        }

        function addRightMessage(content, role, conversationId) {
            const conv = getConversation(conversationId);
            if (!conv) return;
            addMessageToConversation(conversationId, role, content);
            const bubble = createMessageBubble(content, role);
            rightChatPanel.appendChild(bubble);
            rightChatPanel.scrollTop = rightChatPanel.scrollHeight;
            renderHistory();
        }

        // ═══════════════════════════════════════════════════════════════════
        //  TYPING INDICATOR
        // ═══════════════════════════════════════════════════════════════════
        function showTyping(panel) {
            const el = document.createElement('div');
            el.className = 'typing-indicator';
            el.textContent = 'Agent is thinking…';
            el.id = 'typingIndicator';
            panel.appendChild(el);
            panel.scrollTop = panel.scrollHeight;
        }

        function removeTyping(panel) {
            const el = panel.querySelector('#typingIndicator');
            if (el) el.remove();
        }

        function setStatus(msg) {
            statusText.textContent = msg;
        }

        // ═══════════════════════════════════════════════════════════════════
        //  PR REVIEW (center)
        // ═══════════════════════════════════════════════════════════════════
        function isValidPRUrl(input) {
            try {
                const url = new URL(input);
                const parts = url.pathname.split('/').filter(p => p.length > 0);
                return url.protocol === 'https:' &&
                    url.hostname === 'github.com' &&
                    parts.length >= 4 &&
                    parts[2] === 'pull' &&
                    /^\d+$/.test(parts[3]);
            } catch { return false; }
        }

        function renderReviewReport(issues) {
            if (!Array.isArray(issues) || issues.length === 0) {
                return '<strong>Agent:</strong><br>✅ No issues found – the code looks clean!';
            }
            if (issues.length === 1 && issues[0].severity === 'error' && issues[0].tool === 'system') {
                return `<strong>Agent:</strong><br><div class="error-message">❌ ${escapeHtml(issues[0].body)}</div>`;
            }
            const grouped = {};
            for (const issue of issues) {
                const tool = issue.tool || 'other';
                if (!grouped[tool]) grouped[tool] = [];
                grouped[tool].push(issue);
            }
            let html = '<strong>Agent:</strong><br><div class="review-report">';
            for (const [tool, items] of Object.entries(grouped)) {
                html += `<details class="tool-group" open>
                            <summary>🔧 ${escapeHtml(tool)} (${items.length})</summary>`;
                for (const issue of items) {
                    const file = issue.file || 'unknown file';
                    const line = issue.line ? `:${issue.line}` : '';
                    const severity = issue.severity || '';
                    let badge = '<span class="badge badge-default">info</span>';
                    if (severity.toLowerCase() === 'error') badge = '<span class="badge badge-error">❌ error</span>';
                    else if (severity.toLowerCase() === 'unknown') badge = '<span class="badge badge-unknown">⚠️ unknown</span>';
                    html += `<div class="issue-item">
                                <div class="issue-header">
                                    <span class="file-location">${escapeHtml(file)}${line}</span>
                                    ${badge}
                                </div>
                                <div class="issue-body">${escapeHtml(issue.body || '')}</div>
                            </div>`;
                }
                html += `</details>`;
            }
            html += '</div>';
            return html;
        }

        async function handlePrSubmit(e) {
            e.preventDefault();
            const prUrl = prUrlInput.value.trim();
            if (!prUrl) {
                setStatus('Enter a valid GitHub PR URL.');
                return;
            }
            if (!isValidPRUrl(prUrl)) {
                setStatus('Invalid GitHub PR URL.');
                return;
            }

            // Determine or create conversation
            let convId = activeCenterId;
            let conv = getConversation(convId);
            if (!conv || conv.type !== 'pr') {
                // create new PR conversation
                conv = createConversation('pr', prUrl, prUrl);
                convId = conv.id;
                activeCenterId = convId;
                activeRightId = null;
                renderHistory();
                centerChatPanel.innerHTML = '';
            }

            // Show user message
            const userDisplay = `<strong>You:</strong><br>${escapeHtml(prUrl)}`;
            addCenterMessage(userDisplay, 'user', convId);
            prUrlInput.value = '';
            showTyping(centerChatPanel);
            setStatus('Sending PR review request…');
            sendPrBtn.disabled = true;

            try {
                // const response = await fetch(PR_ENDPOINT, {
                //     method: 'POST',
                //     headers: { 'Content-Type': 'application/json' },
                //     body: JSON.stringify({ pr_url: prUrl }),
                // });
                const response = await window.api.post('/api/pr', { pr_url: prUrl });
                // if (!response.ok) {
                //     const errText = await response.text();
                //     throw new Error(`Agent returned ${response.status}: ${errText}`);
                // }
                // const issues = await response.json();
                const issues = response.data;
                const formatted = renderReviewReport(issues);
                removeTyping(centerChatPanel);
                addCenterMessage(formatted, 'assistant', convId);
                setStatus('PR review completed.');
            } catch (err) {
                removeTyping(centerChatPanel);
                const errMsg = `<strong>Agent:</strong><br>❌ ${escapeHtml(err.message || 'Request failed.')}`;
                addCenterMessage(errMsg, 'assistant', convId);
                setStatus('Request failed.');
            } finally {
                sendPrBtn.disabled = false;
            }
        }

        // ═══════════════════════════════════════════════════════════════════
        //  REPO CHAT (right)
        // ═══════════════════════════════════════════════════════════════════
        async function handleRepoSubmit(e) {
            e.preventDefault();
            const question = repoInput.value.trim();
            if (!question) {
                setStatus('Please ask a question.');
                return;
            }

            // Determine or create conversation
            let convId = activeRightId;
            let conv = getConversation(convId);
            if (!conv || conv.type !== 'repo') {
                conv = createConversation('repo', question);
                convId = conv.id;
                activeRightId = convId;
                activeCenterId = null;
                renderHistory();
                rightChatPanel.innerHTML = '';
            }

            // Show user message
            const userDisplay = `<strong>You:</strong><br>${escapeHtml(question)}`;
            addRightMessage(userDisplay, 'user', convId);
            repoInput.value = '';
            showTyping(rightChatPanel);
            setStatus('Sending repo question…');
            sendRepoBtn.disabled = true;

            try {
                // const response = await fetch(CHAT_ENDPOINT, {
                //     method: 'POST',
                //     headers: { 'Content-Type': 'application/json' },
                //     body: JSON.stringify({ question: question }),
                // });
                const response = await window.api.post('/api/chat', { question: question });
                if (!response.ok) {
                    const errText = await response.text();
                    throw new Error(`Agent returned ${response.status}: ${errText}`);
                }
                const data = await response.json();
                // The response might be { answer: ... } or plain text, handle both
                let answer = data.answer || data.response || data.message || JSON.stringify(data);
                if (typeof answer === 'string') {
                    answer = escapeHtml(answer);
                } else {
                    answer = escapeHtml(JSON.stringify(answer, null, 2));
                }
                removeTyping(rightChatPanel);
                const assistantMsg = `<strong>Agent:</strong><br>${answer}`;
                addRightMessage(assistantMsg, 'assistant', convId);
                setStatus('Repo chat response received.');
            } catch (err) {
                removeTyping(rightChatPanel);
                const errMsg = `<strong>Agent:</strong><br>❌ ${escapeHtml(err.message || 'Request failed.')}`;
                addRightMessage(errMsg, 'assistant', convId);
                setStatus('Request failed.');
            } finally {
                sendRepoBtn.disabled = false;
            }
        }

        // ═══════════════════════════════════════════════════════════════════
        //  NEW CHAT
        // ═══════════════════════════════════════════════════════════════════
        function startNewChat() {
            // Clear active selections; user can start fresh in either panel
            activeCenterId = null;
            activeRightId = null;
            centerChatPanel.innerHTML = '';
            rightChatPanel.innerHTML = '';
            renderHistory();
            setStatus('New chat session. Ask a PR or repo question.');
            // Add a welcome message in center
            const welcome = `<strong>Agent:</strong><br>👋 Start by pasting a GitHub PR URL or ask a repo question on the right.`;
            const bubble = createMessageBubble(welcome, 'assistant');
            centerChatPanel.appendChild(bubble);
        }

        // ═══════════════════════════════════════════════════════════════════
        //  UPDATE STATUS
        // ═══════════════════════════════════════════════════════════════════
        function updateStatus(msg) {
            statusText.textContent = msg;
        }

        // ═══════════════════════════════════════════════════════════════════
        //  INIT
        // ═══════════════════════════════════════════════════════════════════
        function init() {
            loadConversations();
            renderHistory();

            // If there are conversations, load the most recent one (or none)
            if (conversations.length > 0) {
                // load the most recent conversation (by timestamp) into center by default if it's PR, else right
                const sorted = [...conversations].sort((a, b) => b.timestamp - a.timestamp);
                const latest = sorted[0];
                if (latest.type === 'pr') {
                    activeCenterId = latest.id;
                    renderCenterMessages(latest);
                } else {
                    activeRightId = latest.id;
                    renderRightMessages(latest);
                }
                renderHistory();
                setStatus('Ready — ' + latest.title);
            } else {
                // Show welcome
                startNewChat();
            }

            // Event listeners
            prForm.addEventListener('submit', handlePrSubmit);
            repoForm.addEventListener('submit', handleRepoSubmit);
            newChatBtn.addEventListener('click', startNewChat);

            // Click outside to deselect? Not needed.
        }

        // ── Start ──
        init();

        // ── Auto‑resize textareas? not using textareas.
        console.log('🚀 PR Review & Repo Chat loaded. History stored in localStorage.');