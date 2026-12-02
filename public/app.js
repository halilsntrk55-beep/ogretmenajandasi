const state = {
  token: localStorage.getItem("oa_token") || "",
  csrf: localStorage.getItem("oa_csrf") || "",
  user: null,
  loginCaptchaId: "",
  regCaptchaId: "",
  pendingVerifyEmail: "",
  pending2faChallengeId: "",
  isAdminPortal: window.location.pathname === "/admin-giris" || new URLSearchParams(window.location.search).get("admin") === "1",
  classes: [],
  events: [],
  editingEventId: null,
};

function escapeHtml(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function showAlert(msg, type = "success") {
  const el = document.getElementById("global-alert");
  el.textContent = msg;
  el.className = `alert alert-${type}`;
  el.classList.remove("hidden");
  setTimeout(() => el.classList.add("hidden"), 6000);
}

async function api(path, method = "GET", body = null) {
  const headers = { "Content-Type": "application/json" };
  if (state.token) headers["Authorization"] = `Bearer ${state.token}`;
  if (state.csrf && method !== "GET") headers["X-CSRF-Token"] = state.csrf;

  const res = await fetch(path, {
    method,
    headers,
    body: body ? JSON.stringify(body) : null,
  });
  const contentType = res.headers.get("content-type") || "";
  if (!contentType.toLowerCase().includes("application/json")) {
    const responseText = (await res.text()).trim();
    const detail = responseText.replace(/\s+/g, " ").slice(0, 180);
    throw new Error(
      `Sunucu JSON yerine farklı bir yanıt verdi (HTTP ${res.status}). ` +
      (detail || "API adresi bulunamadı veya sunucu çalışmıyor.")
    );
  }
  let data;
  try {
    data = await res.json();
  } catch (_) {
    throw new Error(`Sunucunun yanıtı okunamadı (HTTP ${res.status}).`);
  }
  if (!res.ok) throw new Error(data.error || "Bir hata oluştu.");
  return data;
}

async function loadCaptchas() {
  // Sade Güvenlik Protokolü gereği CAPTCHA kullanılmamaktadır.
}

function initConsentModal() {
  if (localStorage.getItem("oa_consent") === "1") return;
  const backdrop = document.getElementById("consent-backdrop");
  const check = document.getElementById("consent-check");
  const btn = document.getElementById("consent-accept-btn");
  backdrop.classList.remove("hidden");
  check.addEventListener("change", () => {
    btn.disabled = !check.checked;
  });
  btn.addEventListener("click", () => {
    localStorage.setItem("oa_consent", "1");
    backdrop.classList.add("hidden");
  });
}

async function checkAuth() {
  if (state.isAdminPortal) {
    document.getElementById("login-heading").textContent = "Gizli Yönetici Girişi";
    document.getElementById("register-box").classList.add("hidden");
  }

  if (!state.token) {
    showAuthView();
    return;
  }

  try {
    const me = await api("/api/me");
    state.user = me;
    state.csrf = me.csrf_token;
    localStorage.setItem("oa_csrf", state.csrf);
    document.getElementById("nav-logout-btn").classList.remove("hidden");
    document.getElementById("auth-view").classList.add("hidden");

    if (me.role === "admin") {
      document.getElementById("admin-view").classList.remove("hidden");
      loadAdminOverview();
    } else {
      document.getElementById("teacher-view").classList.remove("hidden");
      updateLimitBanner();
      loadClasses();
      loadEvents();
      loadNotes();
    }
  } catch (e) {
    localStorage.removeItem("oa_token");
    localStorage.removeItem("oa_csrf");
    state.token = "";
    showAuthView();
  }
}

function showAuthView() {
  document.getElementById("auth-view").classList.remove("hidden");
  document.getElementById("teacher-view").classList.add("hidden");
  document.getElementById("admin-view").classList.add("hidden");
  document.getElementById("nav-logout-btn").classList.add("hidden");
  loadCaptchas();
}

function updateLimitBanner() {
  const u = state.user;
  document.getElementById("token-status").textContent = `${u.tokens_remaining} / ${u.tokens_monthly_limit}`;
  document.getElementById("ai-status").textContent = `${u.ai_used_today} / ${u.ai_daily_limit}`;
  const usedRatio = (u.tokens_monthly_limit - u.tokens_remaining) / u.tokens_monthly_limit;
  const warn = document.getElementById("token-warning");
  if (usedRatio >= 0.8) warn.classList.remove("hidden");
  else warn.classList.add("hidden");
}

// Login
document.getElementById("login-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  try {
    const res = await api("/api/login", "POST", {
      email: document.getElementById("login-email").value,
      password: document.getElementById("login-password").value,
      admin_portal: state.isAdminPortal,
    });
    state.token = res.token;
    state.csrf = res.csrf_token;
    localStorage.setItem("oa_token", res.token);
    localStorage.setItem("oa_csrf", res.csrf_token);
    showAlert("Giriş başarılı.", "success");
    checkAuth();
  } catch (err) {
    showAlert(err.message, "error");
    loadCaptchas();
  }
});

// Register
document.getElementById("register-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  try {
    const email = document.getElementById("reg-email").value;
    const res = await api("/api/register", "POST", {
      name: document.getElementById("reg-name").value,
      email,
      password: document.getElementById("reg-password").value,
    });
    state.pendingVerifyEmail = email;
    document.getElementById("verify-form").classList.remove("hidden");
    showAlert(res.message, "success");
  } catch (err) {
    showAlert(err.message, "error");
  }
});

// Verify Email
document.getElementById("verify-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  try {
    const res = await api("/api/verify-email", "POST", {
      email: state.pendingVerifyEmail,
      code: document.getElementById("verify-code").value,
    });
    document.getElementById("verify-form").classList.add("hidden");
    showAlert(res.message, "success");
  } catch (err) {
    showAlert(err.message, "error");
  }
});

// Logout
document.getElementById("nav-logout-btn").addEventListener("click", async () => {
  try { await api("/api/logout", "POST", {}); } catch (_) {}
  localStorage.removeItem("oa_token");
  localStorage.removeItem("oa_csrf");
  state.token = "";
  showAuthView();
});

// Tabs
document.querySelectorAll(".tab-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".tab-btn").forEach((b) => {
      b.classList.remove("btn-primary");
      b.classList.add("btn-secondary");
    });
    btn.classList.remove("btn-secondary");
    btn.classList.add("btn-primary");
    document.querySelectorAll(".tab-panel").forEach((p) => p.classList.add("hidden"));
    document.getElementById(btn.dataset.tab).classList.remove("hidden");
  });
});

// Classes & Students
async function loadClasses() {
  const data = await api("/api/classes");
  state.classes = data.classes;

  const sSelect = document.getElementById("student-class");
  const eSelect = document.getElementById("event-class");
  sSelect.innerHTML = data.classes.map((c) => `<option value="${c.id}">${escapeHtml(c.name)}</option>`).join("");
  eSelect.innerHTML = `<option value="">Seçiniz</option>` + sSelect.innerHTML;

  const list = document.getElementById("classes-list");
  if (!data.classes.length) {
    list.innerHTML = "<p class='text-secondary'>Henüz sınıf oluşturulmadı.</p>";
    return;
  }

  list.innerHTML = data.classes.map((c) => {
    const studs = data.students.filter((s) => s.class_id === c.id);
    const studHtml = studs.map((s) => `
      <div style="display:flex; justify-content:space-between; align-items:center; padding:8px 0; border-bottom:1px solid #D5DBE2;">
        <span>${escapeHtml(s.name)} (${escapeHtml(s.student_number || "-")})</span>
        <div style="display:flex; gap:8px;">
          <select aria-label="Sınıf değiştir" onchange="moveStudent(${s.id}, this.value)" class="form-control" style="width:auto; min-height:36px;">
            ${data.classes.map((oc) => `<option value="${oc.id}" ${oc.id === c.id ? "selected" : ""}>${escapeHtml(oc.name)}</option>`).join("")}
          </select>
          <button class="btn btn-danger" type="button" onclick="deleteStudent(${s.id})">Sil</button>
        </div>
      </div>
    `).join("");

    return `
      <div class="card">
        <div style="display:flex; justify-content:space-between; align-items:center;">
          <h3>${escapeHtml(c.name)} ${c.grade ? `(${escapeHtml(c.grade)})` : ""}</h3>
          <button class="btn btn-danger" type="button" onclick="deleteClass(${c.id})">Sınıfı Sil</button>
        </div>
        ${studHtml || "<p class='text-secondary'>Bu sınıfta öğrenci yok.</p>"}
      </div>
    `;
  }).join("");
}

window.moveStudent = async (sid, newClassId) => {
  await api(`/api/students/${sid}`, "PUT", { class_id: Number(newClassId) });
  showAlert("Öğrenci başka sınıfa taşındı.", "success");
  loadClasses();
};

window.deleteStudent = async (sid) => {
  await api(`/api/students/${sid}`, "DELETE");
  loadClasses();
};

window.deleteClass = async (cid) => {
  await api(`/api/classes/${cid}`, "DELETE");
  loadClasses();
};

document.getElementById("class-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  await api("/api/classes", "POST", {
    name: document.getElementById("class-name").value,
    grade: document.getElementById("class-grade").value,
  });
  e.target.reset();
  loadClasses();
});

document.getElementById("student-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  await api("/api/students", "POST", {
    class_id: Number(document.getElementById("student-class").value),
    name: document.getElementById("student-name").value,
    student_number: document.getElementById("student-num").value,
  });
  e.target.reset();
  loadClasses();
});

// Events
async function loadEvents() {
  const data = await api("/api/events");
  state.events = data.events;
  const list = document.getElementById("events-list");
  if (!data.events.length) {
    list.innerHTML = "<p class='text-secondary'>Henüz etkinlik yok.</p>";
    return;
  }
  list.innerHTML = data.events.map((ev) => `
    <div class="card">
      <div style="display:flex; justify-content:space-between; align-items:center;">
        <h3>${escapeHtml(ev.title)}</h3>
        <div style="display:flex; gap:8px;">
          <button class="btn btn-secondary" type="button" onclick="editEvent(${ev.id})">Düzenle</button>
          <button class="btn btn-danger" type="button" onclick="deleteEvent(${ev.id})">Sil</button>
        </div>
      </div>
      <p class="text-secondary">${escapeHtml(ev.event_date)} ${escapeHtml(ev.event_time || "")} ${ev.class_name ? `| Sınıf: ${escapeHtml(ev.class_name)}` : ""}</p>
      <p>${escapeHtml(ev.description)}</p>
    </div>
  `).join("");
}

function clearEventEditMode() {
  state.editingEventId = null;
  document.getElementById("event-form").reset();
  document.getElementById("event-form-heading").textContent = "Yeni Etkinlik (5 Token)";
  document.getElementById("event-submit-btn").textContent = "Etkinlik Oluştur";
  document.getElementById("event-cancel-edit-btn").classList.add("hidden");
}

window.editEvent = (eid) => {
  const ev = state.events.find((item) => Number(item.id) === Number(eid));
  if (!ev) return;
  state.editingEventId = ev.id;
  document.getElementById("event-title").value = ev.title || "";
  document.getElementById("event-date").value = ev.event_date || "";
  document.getElementById("event-time").value = ev.event_time || "";
  document.getElementById("event-class").value = ev.class_id || "";
  document.getElementById("event-desc").value = ev.description || "";
  document.getElementById("event-form-heading").textContent = "Etkinliği Düzenle";
  document.getElementById("event-submit-btn").textContent = "Değişiklikleri Kaydet";
  document.getElementById("event-cancel-edit-btn").classList.remove("hidden");
  document.getElementById("event-title").focus();
};

window.deleteEvent = async (eid) => {
  await api(`/api/events/${eid}`, "DELETE");
  if (Number(state.editingEventId) === Number(eid)) clearEventEditMode();
  loadEvents();
};

document.getElementById("event-cancel-edit-btn").addEventListener("click", clearEventEditMode);

document.getElementById("event-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  try {
    const payload = {
      title: document.getElementById("event-title").value,
      event_date: document.getElementById("event-date").value,
      event_time: document.getElementById("event-time").value,
      class_id: document.getElementById("event-class").value || null,
      description: document.getElementById("event-desc").value,
    };
    const isEditing = state.editingEventId !== null;
    const res = isEditing
      ? await api(`/api/events/${state.editingEventId}`, "PUT", payload)
      : await api("/api/events", "POST", payload);
    if (!isEditing) {
      state.user.tokens_remaining = res.tokens_remaining;
      updateLimitBanner();
    }
    clearEventEditMode();
    showAlert(res.message, "success");
    loadEvents();
  } catch (err) {
    showAlert(err.message, "error");
  }
});

// Notes
async function loadNotes() {
  const data = await api("/api/notes");
  const list = document.getElementById("notes-list");
  if (!data.notes.length) {
    list.innerHTML = "<p class='text-secondary'>Henüz not eklenmedi.</p>";
    return;
  }
  list.innerHTML = data.notes.map((n) => `
    <div class="card">
      <div style="display:flex; justify-content:space-between; align-items:center;">
        <h3>${escapeHtml(n.title)}</h3>
        <button class="btn btn-danger" type="button" onclick="deleteNote(${n.id})">Sil</button>
      </div>
      <p class="text-secondary">${escapeHtml(n.note_date)}</p>
      <p>${escapeHtml(n.content)}</p>
    </div>
  `).join("");
}

window.deleteNote = async (nid) => {
  await api(`/api/notes/${nid}`, "DELETE");
  loadNotes();
};

document.getElementById("note-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  await api("/api/notes", "POST", {
    note_date: document.getElementById("note-date").value,
    title: document.getElementById("note-title").value,
    content: document.getElementById("note-content").value,
  });
  e.target.reset();
  loadNotes();
});

// AI Analyze
document.getElementById("ai-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  try {
    const res = await api("/api/ai-analyze", "POST", {
      topic: document.getElementById("ai-topic").value,
    });
    document.getElementById("ai-result").textContent = res.analysis;
    state.user.ai_used_today += 1;
    updateLimitBanner();
  } catch (err) {
    showAlert(err.message, "error");
  }
});

// Admin
async function loadAdminOverview() {
  const data = await api("/api/admin/overview");
  const tbody = document.getElementById("admin-users-tbody");
  tbody.innerHTML = data.users.map((u) => `
    <tr>
      <td>${escapeHtml(u.name)}</td>
      <td>${escapeHtml(u.email)}</td>
      <td>${escapeHtml(u.status)} (E-posta: ${u.email_verified ? "Doğrulandı" : "Bekliyor"})</td>
      <td>${u.tokens_remaining} / ${u.tokens_monthly_limit}</td>
      <td style="display:flex; gap:8px; flex-wrap:wrap;">
        ${u.status !== "approved" || !u.email_verified ? `<button class="btn btn-primary" type="button" onclick="adminUserAction(${u.id}, 'approve')">Onayla</button>` : ""}
        <button class="btn btn-secondary" type="button" onclick="adminUserAction(${u.id}, 'passive')">Pasif Yap</button>
        <button class="btn btn-secondary" type="button" onclick="adminUserAction(${u.id}, 'add_tokens', 100)">+100 Token</button>
        <button class="btn btn-danger" type="button" onclick="adminUserAction(${u.id}, 'delete')">Sil</button>
      </td>
    </tr>
  `).join("");

  document.getElementById("admin-token-logs").innerHTML = data.token_logs
    .map((l) => `<p class="text-secondary">${escapeHtml(l.email)}: ${l.amount} (${escapeHtml(l.action)})</p>`)
    .join("");
  document.getElementById("admin-audit-logs").innerHTML = data.audit_logs
    .map((l) => `<p class="text-secondary">${escapeHtml(l.created_at.slice(0, 19))} - ${escapeHtml(l.action)} (${escapeHtml(l.actor_email || "-")})</p>`)
    .join("");
}

window.adminUserAction = async (user_id, action, amount = 0) => {
  try {
    await api("/api/admin/user-action", "POST", { user_id, action, amount });
    showAlert("İşlem tamamlandı.", "success");
    loadAdminOverview();
  } catch (err) {
    showAlert(err.message, "error");
  }
};

document.getElementById("admin-backup-btn").addEventListener("click", async () => {
  const res = await api("/api/admin/backup", "POST", {});
  showAlert(res.message, "success");
  loadAdminOverview();
});

initConsentModal();
checkAuth();
