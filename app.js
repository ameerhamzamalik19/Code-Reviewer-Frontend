const ENDPOINT_URL = "https://important-uncouth-blazer.ngrok-free.dev/pr";

const prForm = document.getElementById("prForm");
const prUrlInput = document.getElementById("prUrl");
const chatPanel = document.getElementById("chatPanel");
const statusText = document.getElementById("statusText");

// Helper: escape HTML to prevent injection
function escapeHtml(text) {
  if (!text) return "";
  const div = document.createElement("div");
  div.textContent = text;
  return div.innerHTML;
}

// Severity colour mapping
function getSeverityBadge(severity) {
  if (!severity) return '<span class="badge badge-default">info</span>';
  const s = severity.toLowerCase();
  if (s === "error") return '<span class="badge badge-error">❌ error</span>';
  if (s === "unknown") return '<span class="badge badge-unknown">⚠️ unknown</span>';
  return `<span class="badge badge-default">${escapeHtml(severity)}</span>`;
}

// Render a single issue as HTML
function renderIssue(issue) {
  const file = issue.file || "unknown file";
  const line = issue.line ? `:${issue.line}` : "";
  const tool = issue.tool || "tool";
  const body = issue.body || "";
  const severity = issue.severity || "";

  return `
    <div class="issue-item">
      <div class="issue-header">
        <span class="tool-badge">${escapeHtml(tool)}</span>
        <span class="file-location">${escapeHtml(file)}${line}</span>
        ${getSeverityBadge(severity)}
      </div>
      <div class="issue-body">${escapeHtml(body)}</div>
    </div>
  `;
}

// Main render function: groups issues by tool, then lists them
function renderReviewReport(issues) {
  if (!Array.isArray(issues) || issues.length === 0) {
    return "<strong>Agent:</strong><br>✅ No issues found – the code looks clean!";
  }

  // Check if it's a single fatal error (like example 1)
  if (issues.length === 1 && issues[0].severity === "error" && issues[0].tool === "system") {
    return `<strong>Agent:</strong><br><div class="error-message">❌ ${escapeHtml(issues[0].body)}</div>`;
  }

  // Group by tool name
  const grouped = {};
  for (const issue of issues) {
    const tool = issue.tool || "other";
    if (!grouped[tool]) grouped[tool] = [];
    grouped[tool].push(issue);
  }

  let html = "<strong>Agent:</strong><br><div class='review-report'>";
  for (const [tool, toolIssues] of Object.entries(grouped)) {
    html += `<details class="tool-group" open>
              <summary>🔧 ${escapeHtml(tool)} (${toolIssues.length})</summary>`;
    for (const issue of toolIssues) {
      html += renderIssue(issue);
    }
    html += `</details>`;
  }
  html += "</div>";
  return html;
}

function createMessageBubble(text, role = "system") {
  const wrapper = document.createElement("div");
  wrapper.className = `message ${role}`;
  const content = document.createElement("div");
  content.className = "message-content";
  content.innerHTML = text; // safe because we escape everything
  wrapper.appendChild(content);
  return wrapper;
}

function setStatus(message) {
  statusText.textContent = message;
}

function addChatMessage(text, role = "system") {
  const bubble = createMessageBubble(text, role);
  chatPanel.appendChild(bubble);
  chatPanel.scrollTop = chatPanel.scrollHeight;
}

async function analyzePullRequest(prUrl) {
  setStatus("Sending request to review agent...");

  try {
    const response = await fetch(ENDPOINT_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ pr_url: prUrl }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`Agent returned ${response.status}: ${errorText}`);
    }

    // Parse the JSON array of issues
    const issues = await response.json();
    console.log("Agent response (issues):", issues);
    return issues;
  } catch (error) {
    console.error(error);
    throw new Error(
      "Unable to reach the review agent or invalid response. Please check the endpoint and try again."
    );
  }
}

prForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const prUrl = prUrlInput.value.trim();
  if (!prUrl) {
    setStatus("Enter a valid GitHub PR URL.");
    return;
  }

  addChatMessage(`<strong>You:</strong><br>${escapeHtml(prUrl)}`, "user");
  prUrlInput.value = "";

  let issues;
  try {
    issues = await analyzePullRequest(prUrl);
  } catch (error) {
    addChatMessage(
      `<strong>Agent:</strong><br>❌ ${escapeHtml(error.message)}`,
      "system"
    );
    setStatus("Request failed.");
    return;
  }

  const formattedReport = renderReviewReport(issues);
  addChatMessage(formattedReport, "system");
  setStatus("Agent response received.");
});

setStatus("Ready – submit a GitHub PR URL to start the review.");