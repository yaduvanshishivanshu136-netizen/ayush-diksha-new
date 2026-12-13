
const $ = s => document.querySelector(s);

async function api(url, options = {}) {
  const r = await fetch(url, {
    credentials: "same-origin",
    ...options
  });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.error || "Request failed");
  return d;
}

function msg(id, text) {
  const el = $("#" + id);
  if (el) el.textContent = text;
}

async function boot() {
  try {
    const status = await api("/api/status");

    if (status.admin) {
      $("#dashboard")?.classList.remove("hidden");
      if ($("#admin-login")) $("#admin-login").style.display = "none";
      await refresh();
    } else {
      if ($("#admin-login")) $("#admin-login").style.display = "block";
      $("#dashboard")?.classList.add("hidden");
    }
  } catch (err) {
    if ($("#admin-login")) $("#admin-login").style.display = "block";
    msg("login-status", err.message);
  }
}

// Login
const loginForm = $("#admin-login-form");

if (loginForm) {
  loginForm.addEventListener("submit", async e => {
    e.preventDefault();

    const form = e.currentTarget;
    const fd = new FormData(form);

    try {
      await api("/api/admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          username: fd.get("username"),
          password: fd.get("password")
        })
      });

      form.reset();
      await boot();
    } catch (err) {
      msg("login-status", err.message);
    }
  });
}

// Tabs
document.querySelectorAll(".tab").forEach(b => {
  b.addEventListener("click", () => {
    document.querySelectorAll(".tab").forEach(x =>
      x.classList.toggle("active", x === b)
    );

    document.querySelectorAll(".tab-page").forEach(x =>
      x.classList.add("hidden")
    );

    const page = $("#tab-" + b.dataset.tab);
    page?.classList.remove("hidden");
  });
});

// Refresh dashboard
async function refresh() {
  const d = await api("/api/admin/data");
  const f = $("#settings-form");

  if (f) {
    for (const [k, v] of Object.entries(d.settings || {})) {
      if (f.elements[k] && typeof v === "string") {
        f.elements[k].value = v;
      }
    }
  }

  renderMemories(d.memories || []);
  renderFeedback(d.feedback || []);
}

// Save settings
const settingsForm = $("#settings-form");

if (settingsForm) {
  settingsForm.addEventListener("submit", async e => {
    e.preventDefault();

    const fd = new FormData(e.currentTarget);
    const payload = {};

    for (const [k, v] of fd.entries()) payload[k] = v;

    try {
      await api("/api/admin/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });

      msg("settings-status", "Saved successfully 💗");
    } catch (err) {
      msg("settings-status", err.message);
    }
  });
}

// Uploads
document.querySelectorAll(".upload-form").forEach(form => {
  form.addEventListener("submit", async e => {
    e.preventDefault();

    const kind = form.dataset.kind;
    const fd = new FormData(form);
    const file = fd.get("file");
    const statusId = kind + "-status";

    if (!file || !file.name) {
      msg(statusId, "Please select a file first.");
      return;
    }

    msg(statusId, "Uploading…");

    try {
      if (
        location.hostname !== "localhost" &&
        location.hostname !== "127.0.0.1"
      ) {
        const { upload } = await import(
          "https://esm.sh/@vercel/blob@2.0.0/client"
        );

        await upload(file.name, file, {
          access: "public",
          handleUploadUrl: "/api/admin/blob-upload",
          clientPayload: JSON.stringify({
            kind,
            title: fd.get("title"),
            caption: fd.get("caption"),
            mimeType: file.type,
            originalName: file.name
          })
        });
      } else {
        fd.append("kind", kind);
        await api("/api/admin/upload", {
          method: "POST",
          body: fd
        });
      }

      msg(statusId, "Uploaded successfully!");
      form.reset();
      await refresh();
    } catch (err) {
      msg(statusId, err.message);
    }
  });
});

// Memories
function renderMemories(items) {
  const root = $("#admin-memories");
  if (!root) return;

  if (!items.length) {
    root.innerHTML = '<div class="empty">No memories uploaded yet.</div>';
    return;
  }

  root.innerHTML = items.map(m => `
    <div class="admin-row">
      <div>
        <strong>${esc(m.title)}</strong>
        <small>${esc(m.type)} · ${new Date(m.createdAt).toLocaleString()}</small>
      </div>
      <button class="delete" data-delete="${esc(m.id)}">Delete</button>
    </div>
  `).join("");

  root.querySelectorAll("[data-delete]").forEach(b => {
    b.addEventListener("click", async () => {
      if (!confirm("Delete this memory?")) return;

      try {
        await api("/api/admin/memories/" + encodeURIComponent(b.dataset.delete), {
          method: "DELETE"
        });
        await refresh();
      } catch (e) {
        alert(e.message);
      }
    });
  });
}

// Feedback
function renderFeedback(items) {
  const root = $("#admin-feedback");
  if (!root) return;

  if (!items.length) {
    root.innerHTML = '<div class="empty">No feedback yet. Her notes will appear here.</div>';
    return;
  }

  root.innerHTML = [...items].reverse().map(f => `
    <div class="feedback-row">
      <div>
        <strong>${"♡".repeat(Math.max(0, Math.min(5, Number(f.rating) || 0)))}${"·".repeat(5 - Math.max(0, Math.min(5, Number(f.rating) || 0)))}</strong>
        <small>
          Favourite: ${esc(f.favourite || "Not specified")}<br>
          ${esc(f.message || "No message")}<br>
          ${new Date(f.createdAt).toLocaleString()}
        </small>
      </div>
      <button class="delete" data-feedback="${esc(f.id)}">Delete</button>
    </div>
  `).join("");

  root.querySelectorAll("[data-feedback]").forEach(b => {
    b.addEventListener("click", async () => {
      if (!confirm("Delete this feedback?")) return;

      try {
        await api("/api/admin/feedback/" + encodeURIComponent(b.dataset.feedback), {
          method: "DELETE"
        });
        await refresh();
      } catch (e) {
        alert(e.message);
      }
    });
  });
}

// HTML escaping
function esc(s) {
  return String(s ?? "").replace(/[&<>"']/g, c => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  }[c]));
}

boot();
