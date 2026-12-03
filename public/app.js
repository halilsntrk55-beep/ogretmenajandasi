const state = {
  token: localStorage.getItem("oa_token") || "",
  csrf: localStorage.getItem("oa_csrf") || "",
  user: null,
  loginCaptchaId: "",
  regCaptchaId: "",
  pending2faChallengeId: "",
  isAdminPortal: window.location.pathname === "/admin-giris" || new URLSearchParams(window.location.search).get("admin") === "1",
  classes: [],
  events: [],
  editingEventId: null,
  usefulLinks: [],
  editingUsefulLinkId: null,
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
  const question = document.getElementById("login-captcha-question");
  if (!question) return;
  state.loginCaptchaId = "";
  document.getElementById("login-captcha-answer").value = "";
  document.getElementById("login-human-check").checked = false;
  question.textContent = "Doğrulama sorusu yükleniyor…";
  try {
    const challenge = await api("/api/captcha");
    state.loginCaptchaId = challenge.captcha_id;
    question.textContent = `İnsan olduğunuzu doğrulayın: ${challenge.question}`;
  } catch (_) {
    question.textContent = "Doğrulama sorusu yüklenemedi. Sayfayı yenileyin.";
  }
}

function initConsentModal() {
  if (localStorage.getItem("oa_consent") === "2") return;
  const backdrop = document.getElementById("consent-backdrop");
  const check = document.getElementById("consent-check");
  const btn = document.getElementById("consent-accept-btn");
  backdrop.classList.remove("hidden");
  check.addEventListener("change", () => {
    btn.disabled = !check.checked;
  });
  btn.addEventListener("click", () => {
    localStorage.setItem("oa_consent", "2");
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
      loadUsefulLinks();
      loadLeaderboard();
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
  const usedRatio = (u.tokens_monthly_limit - u.tokens_remaining) / u.tokens_monthly_limit;
  const warn = document.getElementById("token-warning");
  if (usedRatio >= 0.8) warn.classList.remove("hidden");
  else warn.classList.add("hidden");
}

async function loadLeaderboard() {
  const data = await api("/api/leaderboard");
  const monthDate = new Date(`${data.month}-01T12:00:00`);
  document.getElementById("leaderboard-month").textContent = monthDate.toLocaleDateString("tr-TR", { month: "long", year: "numeric" });
  document.getElementById("leaderboard-own-points").textContent = data.own_points;
  const list = document.getElementById("teacher-leaderboard");
  if (!data.teachers.length) {
    list.innerHTML = "<li class='text-secondary'>Henüz öğretmen sıralaması yok.</li>";
    return;
  }
  list.innerHTML = data.teachers.map((teacher) => `
    <li class="${Number(teacher.id) === Number(state.user.id) ? "is-current-teacher" : ""}">
      <span class="leaderboard-rank">${teacher.rank}.</span>
      <span class="leaderboard-name">${escapeHtml(teacher.name)}</span>
      <strong>${teacher.points} puan</strong>
    </li>
  `).join("");
}

// Login
document.getElementById("login-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  try {
    const res = await api("/api/login", "POST", {
      email: document.getElementById("login-email").value,
      password: document.getElementById("login-password").value,
      admin_portal: state.isAdminPortal,
      human_confirmed: document.getElementById("login-human-check").checked,
      captcha_id: state.loginCaptchaId,
      captcha_answer: document.getElementById("login-captcha-answer").value,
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
    const res = await api("/api/register", "POST", {
      name: document.getElementById("reg-name").value,
      email: document.getElementById("reg-email").value,
      password: document.getElementById("reg-password").value,
    });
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
      <div style="display:flex; justify-content:space-between; align-items:center; padding:8px 0; border-bottom:1px solid var(--color-divider);">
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
const publicEvents2027 = [
  { title: "Yılbaşı", date: "2027-01-01" },
  { title: "Miraç Kandili", date: "2027-01-04" },
  { title: "TÜBİTAK 2204-A son başvuru", date: "2027-01-04", url: "https://tubitak.gov.tr/tr/yarismalar/2204-lise-ogrencileri-arastirma-projeleri-yarismasi" },
  { title: "Berat Kandili", date: "2027-01-22" },
  { title: "MEB 1. dönem karne günü", date: "2027-01-22", url: "https://www.meb.gov.tr/2026-2027-egitim-ogretim-yili-takvimi-aciklandi/haber/41057/tr" },
  { title: "MEB yarıyıl tatili başlangıcı", date: "2027-01-25", url: "https://www.meb.gov.tr/2026-2027-egitim-ogretim-yili-takvimi-aciklandi/haber/41057/tr" },
  { title: "MEB yarıyıl tatili bitişi", date: "2027-02-05", url: "https://www.meb.gov.tr/2026-2027-egitim-ogretim-yili-takvimi-aciklandi/haber/41057/tr" },
  { title: "Ramazan Başlangıcı", date: "2027-02-08" },
  { title: "MEB 2. dönem başlangıcı", date: "2027-02-08", url: "https://www.meb.gov.tr/2026-2027-egitim-ogretim-yili-takvimi-aciklandi/haber/41057/tr" },
  { title: "TÜBİTAK 2204-B son başvuru", date: "2027-02-10", url: "https://tubitak.gov.tr/tr/yarismalar/2204-b-ortaokul-ogrencileri-arastirma-projeleri-yarismasi" },
  { title: "Kadir Gecesi", date: "2027-03-05" },
  { title: "MEB 2. dönem ara tatili başlangıcı", date: "2027-03-08", url: "https://www.meb.gov.tr/2026-2027-egitim-ogretim-yili-takvimi-aciklandi/haber/41057/tr" },
  { title: "Ramazan Bayramı Arifesi", date: "2027-03-08", time: "13:00" },
  { title: "Ramazan Bayramı (1. gün)", date: "2027-03-09" },
  { title: "Ramazan Bayramı (2. gün)", date: "2027-03-10" },
  { title: "Ramazan Bayramı (3. gün)", date: "2027-03-11" },
  { title: "MEB 2. dönem ara tatili bitişi", date: "2027-03-12", url: "https://www.meb.gov.tr/2026-2027-egitim-ogretim-yili-takvimi-aciklandi/haber/41057/tr" },
  { title: "Ulusal Egemenlik ve Çocuk Bayramı", date: "2027-04-23" },
  { title: "Emek ve Dayanışma Günü", date: "2027-05-01" },
  { title: "Kurban Bayramı Arifesi", date: "2027-05-15", time: "13:00" },
  { title: "Kurban Bayramı (1. gün)", date: "2027-05-16" },
  { title: "Kurban Bayramı (2. gün)", date: "2027-05-17" },
  { title: "Kurban Bayramı (3. gün)", date: "2027-05-18" },
  { title: "Kurban Bayramı (4. gün)", date: "2027-05-19" },
  { title: "Atatürk’ü Anma, Gençlik ve Spor Bayramı", date: "2027-05-19" },
  { title: "Hicri Yılbaşı", date: "2027-06-06" },
  { title: "Aşure Günü", date: "2027-06-15" },
  { title: "MEB eğitim-öğretim yılı sonu", date: "2027-06-25", url: "https://www.meb.gov.tr/2026-2027-egitim-ogretim-yili-takvimi-aciklandi/haber/41057/tr" },
  { title: "Demokrasi ve Millî Birlik Günü", date: "2027-07-15" },
  { title: "Mevlid Kandili", date: "2027-08-13" },
  { title: "Zafer Bayramı", date: "2027-08-30" },
  { title: "Cumhuriyet Bayramı Arifesi", date: "2027-10-28", time: "13:00" },
  { title: "Cumhuriyet Bayramı", date: "2027-10-29" },
  { title: "Üç Ayların Başlangıcı", date: "2027-11-29" },
  { title: "Regaib Kandili", date: "2027-12-02" },
  { title: "Miraç Kandili", date: "2027-12-24" },
];

function eventTimestamp(date, time = "") {
  return new Date(`${date}T${time || "00:00"}:00+03:00`).getTime();
}

function renderUpcomingEventTicker() {
  const track = document.getElementById("event-countdown-track");
  if (!track) return;

  const entries = [
    ...publicEvents2027.map((event) => ({ ...event, type: "public" })),
    ...state.events.map((event) => ({
      title: event.title,
      date: event.event_date,
      time: event.event_time || "",
      type: "teacher",
    })),
  ]
    .map((event) => ({ ...event, timestamp: eventTimestamp(event.date, event.time) }))
    .filter((event) => Number.isFinite(event.timestamp) && event.timestamp > Date.now())
    .sort((a, b) => a.timestamp - b.timestamp);

  if (!entries.length) {
    track.classList.add("is-empty");
    track.innerHTML = '<div class="event-countdown-item">Yaklaşan etkinlik bulunmuyor.</div>';
    return;
  }

  track.classList.remove("is-empty");
  const items = entries.map((event) => {
    const eventDate = new Date(event.timestamp).toLocaleDateString("tr-TR", {
      timeZone: "Europe/Istanbul",
      day: "numeric",
      month: "short",
      year: "numeric",
    });
    const label = event.type === "teacher" ? `Etkinlik: ${event.title}` : event.title;
    const title = event.url
      ? `<a href="${escapeHtml(event.url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(label)}</a>`
      : escapeHtml(label);
    return `<div class="event-countdown-item">
      <span class="event-countdown-name">${title}</span>
      <span class="event-countdown-date">${eventDate}</span>
      <span class="event-countdown-time" data-event-target="${event.timestamp}"></span>
    </div>`;
  }).join("");
  track.innerHTML = items + items;
  updateEventCountdowns();
}

function updateEventCountdowns() {
  const now = Date.now();
  let hasExpiredEntry = false;
  document.querySelectorAll(".event-countdown-time").forEach((element) => {
    const remaining = Number(element.dataset.eventTarget) - now;
    if (remaining <= 0) {
      element.textContent = "Başladı";
      hasExpiredEntry = true;
      return;
    }
    let seconds = Math.floor(remaining / 1000);
    const days = Math.floor(seconds / 86400);
    seconds %= 86400;
    const hours = Math.floor(seconds / 3600);
    seconds %= 3600;
    const minutes = Math.floor(seconds / 60);
    seconds %= 60;
    element.textContent = `${days} gün ${hours} sa ${minutes} dk ${seconds} sn kaldı`;
  });
  if (hasExpiredEntry) renderUpcomingEventTicker();
}

async function loadEvents() {
  const data = await api("/api/events");
  state.events = data.events;
  renderUpcomingEventTicker();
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
  document.getElementById("event-form-heading").textContent = "Yeni Etkinlik";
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
    clearEventEditMode();
    showAlert(res.message, "success");
    loadEvents();
    if (!isEditing) loadLeaderboard();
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

// Useful links
async function loadUsefulLinks() {
  const data = await api("/api/links");
  state.usefulLinks = data.links;
  const list = document.getElementById("useful-links-list");
  list.innerHTML = state.usefulLinks.map((link) => `
    <article class="card useful-link-item">
      <a href="${escapeHtml(link.url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(link.title)}</a>
      <span class="text-secondary">${escapeHtml(link.url)}</span>
      ${link.is_default ? "" : '<span class="text-secondary">Eklediğiniz bağlantı</span>'}
      <button class="btn btn-secondary" type="button" onclick="editUsefulLink(${link.id})">Düzenle</button>
      <button class="btn btn-danger" type="button" onclick="deleteUsefulLink(${link.id})">Sil</button>
    </article>
  `).join("");
}

window.editUsefulLink = (linkId) => {
  const link = state.usefulLinks.find((item) => Number(item.id) === Number(linkId));
  if (!link) return;
  state.editingUsefulLinkId = link.id;
  document.getElementById("useful-link-title").value = link.title;
  document.getElementById("useful-link-url").value = link.url;
  document.getElementById("useful-link-form-heading").textContent = "Faydalı Linki Düzenle";
  document.getElementById("useful-link-submit-btn").textContent = "Değişiklikleri Kaydet";
  document.getElementById("useful-link-cancel-edit-btn").classList.remove("hidden");
  document.getElementById("useful-link-title").focus();
};

window.cancelUsefulLinkEdit = () => {
  state.editingUsefulLinkId = null;
  document.getElementById("useful-link-form").reset();
  document.getElementById("useful-link-form-heading").textContent = "Yeni Faydalı Link";
  document.getElementById("useful-link-submit-btn").textContent = "Link Ekle";
  document.getElementById("useful-link-cancel-edit-btn").classList.add("hidden");
};

window.deleteUsefulLink = async (linkId) => {
  try {
    await api(`/api/links/${linkId}`, "DELETE");
    if (Number(state.editingUsefulLinkId) === Number(linkId)) window.cancelUsefulLinkEdit();
    showAlert("Bağlantı silindi.", "success");
    await loadUsefulLinks();
  } catch (err) {
    showAlert(err.message, "error");
  }
};

document.getElementById("useful-link-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  try {
    const editing = state.editingUsefulLinkId !== null;
    const path = editing ? `/api/links/${state.editingUsefulLinkId}` : "/api/links";
    await api(path, editing ? "PUT" : "POST", {
      title: document.getElementById("useful-link-title").value,
      url: document.getElementById("useful-link-url").value,
    });
    window.cancelUsefulLinkEdit();
    showAlert(editing ? "Bağlantı güncellendi." : "Bağlantı eklendi.", "success");
    await loadUsefulLinks();
  } catch (err) {
    showAlert(err.message, "error");
  }
});

// AI Analyze
document.getElementById("ai-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const button = document.getElementById("ai-submit-btn");
  const result = document.getElementById("ai-result");
  button.disabled = true;
  button.textContent = "Analiz hazırlanıyor…";
  result.classList.remove("ai-result-error");
  result.textContent = "Öneri hazırlanıyor…";
  try {
    const res = await api("/api/ai-analyze", "POST", {
      topic: document.getElementById("ai-topic").value,
    });
    result.textContent = res.analysis;
    state.user.tokens_remaining = res.tokens_remaining;
    updateLimitBanner();
    showAlert(`Analiz tamamlandı. ${res.token_cost} token kullanıldı.`, "success");
  } catch (err) {
    result.classList.add("ai-result-error");
    result.textContent = err.message;
  } finally {
    button.disabled = false;
    button.textContent = "Analiz Oluştur";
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
      <td>${escapeHtml(u.status)}</td>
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
setInterval(updateEventCountdowns, 1000);
checkAuth();
