const state = {
  token: localStorage.getItem("oa_token") || "",
  csrf: localStorage.getItem("oa_csrf") || "",
  humanToken: localStorage.getItem("oa_human_token") || "",
  passwordResetToken: new URLSearchParams(window.location.search).get("reset_password") || "",
  user: null,
  loginCaptchaId: "",
  regCaptchaId: "",
  pending2faChallengeId: "",
  isAdminPortal: window.location.pathname === "/admin-giris" || new URLSearchParams(window.location.search).get("admin") === "1",
  isModeratorPortal: window.location.pathname === "/moderator-giris",
  classes: [],
  students: [],
  selectedClassDetailId: null,
  selectedManagementClassId: "",
  editingClassId: null,
  weeklyProgramRows: [],
  attendanceReportRows: [],
  events: [],
  editingEventId: null,
  usefulLinks: [],
  profileRecords: [],
  editingUsefulLinkId: null,
  parentMeetingEditId: null,
  teacherContentFavorites: [],
  notes: [],
  calendarMonth: new Date(new Date().getFullYear(), new Date().getMonth(), 1),
  selectedCalendarDate: "",
  siteSearchTimer: null,
  siteSearchSeq: 0,
  friendRequestIds: null,
  friendRequestPoll: null,
  currentMessageTeacherId: null,
  messageUnreadCount: null,
  messagePoll: null,
  selectedTeacherGroupId: null,
  selectedTeacherSpecialty: null,
  teacherColleagueRequestSeq: 0,
  teacherColleaguePoll: null,
  apiPendingCount: 0,
  apiSlowTimer: null,
  apiSlowAlertShown: false,
  globalAlertTimer: null,
  teacherAgenda: { programs: [], projects: [], events: [], links: [], files: [] },
  teacherAgendaRevision: 0,
  teacherAgendaLoaded: false,
  teacherAgendaLoading: false,
  parentMeetings: null,
  classesLoaded: false,
  classesLoadingPromise: null,
  scheduleLoaded: false,
  parentMeetingsLoaded: false,
  eventsLoaded: false,
  usefulLinksLoaded: false,
  forumLoaded: false,
  profileRecordsLoaded: false,
  friendsLoaded: false,
  groupsLoaded: false,
  colleaguesLoaded: false,
  contactsLoaded: false,
  myAiContentsLoaded: false,
  mySuggestionsLoaded: false,
  notesLoaded: false,
  leaderboardLoaded: false,
  homeFeedLoaded: false,
  homeFeedScope: "all",
  homeFeedPosts: [],
  homePostImageData: "",
  activeChatType: "direct",
  activeChatGroupId: null,
  waFilter: "all",
  waSearchQuery: "",
  waDirectConversations: [],
  waGroups: [],
  waGroupsFetched: false,
  waSearchTimer: null,
  groupViewMode: "chat",
  waPendingAttachment: null,
  groupInlineAttachments: {},
  activeChatPoll: null,
  teacherProfileCalendarMonth: new Date(new Date().getFullYear(), new Date().getMonth(), 1),
  teacherProfileCalendarEvents: [],
};

function resetSessionState() {
  [state.moderatorSuggestionPoll, state.teacherColleaguePoll, state.friendRequestPoll, state.messagePoll, state.activeChatPoll].forEach((timerId) => {
    if (timerId) clearInterval(timerId);
  });
  state.moderatorSuggestionPoll = null;
  state.teacherColleaguePoll = null;
  state.friendRequestPoll = null;
  state.messagePoll = null;
  state.activeChatPoll = null;
  state.user = null;
  state.classes = [];
  state.students = [];
  state.weeklyProgramRows = [];
  state.events = [];
  state.usefulLinks = [];
  state.profileRecords = [];
  state.notes = [];
  state.parentMeetings = null;
  state.teacherAgenda = { programs: [], projects: [], events: [], links: [], files: [] };
  state.teacherAgendaRevision = 0;
  state.teacherAgendaLoaded = false;
  state.teacherAgendaLoading = false;
  state.classesLoaded = false;
  state.classesLoadingPromise = null;
  state.scheduleLoaded = false;
  state.parentMeetingsLoaded = false;
  state.eventsLoaded = false;
  state.usefulLinksLoaded = false;
  state.forumLoaded = false;
  state.profileRecordsLoaded = false;
  state.friendsLoaded = false;
  state.groupsLoaded = false;
  state.colleaguesLoaded = false;
  state.contactsLoaded = false;
  state.myAiContentsLoaded = false;
  state.mySuggestionsLoaded = false;
  state.notesLoaded = false;
  state.leaderboardLoaded = false;
  state.homeFeedLoaded = false;
  state.homeFeedScope = "all";
  state.homeFeedPosts = [];
  state.homePostImageData = "";
  state.activeChatType = "direct";
  state.activeChatGroupId = null;
  state.currentMessageTeacherId = null;
  state.waFilter = "all";
  state.waPendingAttachment = null;
  state.groupInlineAttachments = {};
  state.waSearchQuery = "";
  state.waDirectConversations = [];
  state.waGroups = [];
  state.waGroupsFetched = false;
  state.groupViewMode = "chat";
  state.friendRequestIds = null;
  state.messageUnreadCount = null;
}

const mebCalendarItems = [
  { start: "2026-09-01", end: "2026-09-01", title: "Öğretmen mesleki çalışmaları başlıyor" },
  { start: "2026-09-07", end: "2026-09-11", title: "Uyum eğitimi" },
  { start: "2026-09-14", end: "2026-09-14", title: "1. dönem başlıyor" },
  { start: "2026-11-16", end: "2026-11-20", title: "1. dönem ara tatili" },
  { start: "2027-01-22", end: "2027-01-22", title: "1. dönem sona eriyor" },
  { start: "2027-01-25", end: "2027-02-05", title: "Yarıyıl tatili" },
  { start: "2027-02-08", end: "2027-02-08", title: "2. dönem başlıyor" },
  { start: "2027-03-08", end: "2027-03-12", title: "2. dönem ara tatili" },
  { start: "2027-06-25", end: "2027-06-25", title: "Eğitim öğretim yılı sona eriyor" },
];

const introVideoBackdrop = document.getElementById("intro-video-backdrop");
const introVideoOpen = document.getElementById("intro-video-open");
const introVideoClose = document.getElementById("intro-video-close");
const introVideo = document.getElementById("intro-video");

function closeIntroVideo() {
  if (!introVideoBackdrop) return;
  introVideoBackdrop.classList.add("hidden");
  if (introVideo) introVideo.pause();
}

introVideoClose?.addEventListener("click", closeIntroVideo);
introVideoOpen?.addEventListener("click", () => {
  introVideoBackdrop?.classList.remove("hidden");
  if (!introVideo) return;
  introVideo.currentTime = 0;
  introVideo.play()?.catch(() => {});
});
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && introVideoBackdrop && !introVideoBackdrop.classList.contains("hidden")) {
    closeIntroVideo();
  }
});

const teacherContentItems = [
  { id: "weekly-planning", category: "Planlama", title: "Haftalık planı yıllık plana bağlama", summary: "Yıllık çerçevedeki hedefleri uygulanabilir haftalık adımlara dönüştürün.", minutes: 4, steps: ["Bu hafta ele alınacak öğrenme çıktısını ve ön koşul bilgileri belirleyin.", "Ders saatlerini yeni öğrenme, uygulama ve tekrar için paylaştırın.", "Her hafta için gözlenebilir bir öğrenme kanıtı seçin.", "Gerçekleşmeyen kazanımları ve sınıf ihtiyaçlarını bir sonraki haftaya aktarın.", "Resmî taslak planı ve okul zümre kararlarını birlikte kontrol edin."], tool: "lesson_plan", toolLabel: "Ders planı oluştur" },
  { id: "daily-lesson", category: "Planlama", title: "Kısa ve uygulanabilir günlük ders planı", summary: "Ders hedefi, etkinlik ve değerlendirme arasındaki bağı kurun.", minutes: 3, steps: ["Ders sonunda öğrencinin ne yapabileceğini tek cümleyle yazın.", "Ön bilgiyi yoklayan kısa bir başlangıç sorusu seçin.", "Model olma, rehberli uygulama ve bağımsız denemeyi sıraya koyun.", "Farklı hızlarda ilerleyen öğrenciler için ek destek ve genişletme görevi hazırlayın.", "Çıkış sorusu veya ürün kontrolüyle hedefe ulaşılıp ulaşılmadığını görün."], tool: "lesson_plan", toolLabel: "Ders planı üret" },
  { id: "bep-preparation", category: "BEP ve farklılaştırma", title: "BEP toplantısına hazırlık rehberi", summary: "Öğrencinin ihtiyacını, hedefi, desteği ve izlemeyi aynı planda netleştirin.", minutes: 5, steps: ["Toplantı öncesi ilgili öğretmen ve aile görüşlerini toplayıp gerekli kişilerle paylaşın.", "Öğrencinin güçlü yönlerini ve mevcut performansını somut gözlemlerle belirleyin.", "Ölçülebilir, ulaşılabilir ve zaman sınırlı bir hedef yazın.", "Hedefe ulaşmayı kolaylaştıracak öğretim uyarlaması ve materyali kararlaştırın.", "İlerlemenin nasıl ve ne zaman gözden geçirileceğini belirleyin.", "Öğrenci adı ve özel gereksinim bilgilerini herkese açık içeriklere girmeyin."], tool: null },
  { id: "differentiate", category: "BEP ve farklılaştırma", title: "Aynı hedef için farklılaştırılmış etkinlik", summary: "Öğrencilere farklı destek yolları sunarken ortak öğrenme hedefini koruyun.", minutes: 4, steps: ["Önce bütün sınıf için ortak hedefi ve başarı ölçütünü belirleyin.", "Ek desteğe ihtiyaç duyanlar için örnek, görsel ipucu veya adım kartı ekleyin.", "Hedefe hazır olanlara daha karmaşık bir durum veya açıklama görevi verin.", "Öğrencilerin öğrendiklerini yazı, sözlü anlatım ya da ürünle gösterebilmesine izin verin.", "Uygulama sonunda hangi desteğin işe yaradığını not edin."], tool: null },
  { id: "quiz-writing", category: "Ölçme-değerlendirme", title: "Kısa sınav ve mini quiz yazma", summary: "Soruları işlenen hedefe bağlayın ve öğrenciye açık yönergeler verin.", minutes: 4, steps: ["Sınavda ölçülecek öğrenme çıktısını ve kapsamı önceden belirleyin.", "Her soru için tek bir temel beceriye odaklanın.", "Yaşa uygun, kısa ve birden fazla yoruma açık olmayan ifadeler kullanın.", "Sadece hatırlamayı değil; uygulama, gerekçe ve açıklamayı da ölçün.", "Cevap anahtarını ve puanlama ölçütünü öğrencilerden önce hazırlayın.", "Sonuçları eksik öğrenmeyi belirleyip sonraki dersin tekrarına yön verin."], tool: "quiz", toolLabel: "Mini quiz oluştur" },
  { id: "rubric-writing", category: "Ölçme-değerlendirme", title: "Öğrenci dostu rubrik oluşturma", summary: "Başarı ölçütlerini çalışmaya başlamadan önce görünür hâle getirin.", minutes: 3, steps: ["Görev için en önemli 3–5 ölçütü seçin.", "Her düzeyi gözlenebilir davranışlarla tarif edin.", "Ölçütleri öğrenci dilinde, kısa ve anlaşılır yazın.", "Rubriği örnek bir ürün üzerinde deneyip belirsiz ifadeleri düzeltin.", "Geri bildirimi yalnızca puanla değil, bir sonraki adımla birlikte verin."], tool: "rubric", toolLabel: "Rubrik oluştur" },
  { id: "class-routines", category: "Sınıf yönetimi", title: "Sınıf rutinlerini öğrencilerle kurma", summary: "Ders geçişlerini ve günlük işleri tutarlı, anlaşılır adımlara dönüştürün.", minutes: 3, steps: ["Ders başlangıcı, materyal kullanımı ve etkinlik geçişleri için az sayıda rutin seçin.", "Her rutini açıkça modelleyip öğrencilerle prova edin.", "Beklenen davranışı hatırlatan görsel veya kısa yönerge kullanın.", "İyi işleyen rutinleri fark edip olumlu geri bildirim verin.", "Rutinleri sınıfın ihtiyaçlarına göre düzenli aralıklarla gözden geçirin."], tool: null },
  { id: "parent-meeting", category: "Veli iletişimi", title: "Veli görüşmesini iş birliğiyle yürütme", summary: "Görüşmeyi ortak hedef ve takip edilebilir bir sonraki adımla tamamlayın.", minutes: 4, steps: ["Görüşmenin amacını ve konuşulacak başlıkları önceden paylaşın.", "Gözlemleri yargı yerine belirli örneklerle anlatın.", "Öğrencinin güçlü yönlerinden başlayıp aileyi de dinleyin.", "Ev ve okulda yapılabilecek küçük, gerçekçi adımları birlikte kararlaştırın.", "Takip tarihi belirleyin; görüşme notlarını erişimi sınırlı alanda saklayın."], tool: null },
  { id: "teacher-file", category: "Öğretmen dosyası", title: "Öğretmen dosyası için dönem kontrol listesi", summary: "Dönem başında gerekli plan ve toplantı kayıtlarını gözden geçirin.", minutes: 4, steps: ["Güncel yıllık çerçeve plan ve ders programını kontrol edin.", "Zümre ve kurul kararlarının tarih, katılımcı ve görev kayıtlarını düzenleyin.", "Sınıf içi değerlendirme ve destek çalışmalarının kayıtlarını uygun biçimde tutun.", "Veli toplantısı ve bireysel görüşme kayıtlarını erişim kısıtlı yerde saklayın.", "Okul yönetiminin istediği güncel belgeleri resmî yazı ve yönergelere göre doğrulayın."], tool: null },
];

function escapeHtml(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function eventDescriptionMarkup(value) {
  return String(value || "").split(/(https?:\/\/[^\s]+)/gi).map((part) => {
    if (!/^https?:\/\//i.test(part)) return escapeHtml(part).replace(/\n/g, "<br>");
    const suffix = (part.match(/[.,;!?)]*$/) || [""])[0];
    const url = suffix ? part.slice(0, -suffix.length) : part;
    return `<a href="${escapeHtml(url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(url)}</a>${escapeHtml(suffix)}`;
  }).join("");
}

function safeWebUrl(value) {
  const url = String(value || "").trim();
  return /^https?:\/\/[^\s]+$/i.test(url) ? url : "";
}

function teacherAvatarMarkup(teacher, extraClass = "") {
  const className = `teacher-avatar ${extraClass}`.trim();
  if (teacher.profile_image) return `<img class="${className}" src="${escapeHtml(teacher.profile_image)}" alt="" aria-hidden="true" loading="lazy" decoding="async">`;
  const initial = escapeHtml((teacher.name || "Ö").trim().slice(0, 1).toLocaleUpperCase("tr-TR"));
  return `<span class="${className} teacher-avatar-placeholder" aria-hidden="true">${initial}</span>`;
}

function showAlert(msg, type = "success") {
  const el = document.getElementById("global-alert");
  if (state.globalAlertTimer) clearTimeout(state.globalAlertTimer);
  el.textContent = msg;
  el.className = `alert alert-${type}`;
  el.classList.remove("hidden");
  state.globalAlertTimer = setTimeout(() => {
    el.classList.add("hidden");
    state.globalAlertTimer = null;
  }, 6000);
}

async function api(path, method = "GET", body = null) {
  state.apiPendingCount += 1;
  if (state.apiPendingCount === 1) {
    state.apiSlowAlertShown = false;
    state.apiSlowTimer = setTimeout(() => {
      if (state.apiPendingCount > 0 && !state.apiSlowAlertShown) {
        state.apiSlowAlertShown = true;
        showAlert("Sunucu 5 saniyedir yanıt vermedi. İsteğiniz devam ediyor; lütfen bekleyin.", "warning");
      }
    }, 5000);
  }
  try {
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
    if (!res.ok) {
      const err = new Error(data.error || "Bir hata oluştu.");
      err.status = res.status;
      throw err;
    }
    return data;
  } finally {
    state.apiPendingCount = Math.max(0, state.apiPendingCount - 1);
    if (state.apiPendingCount === 0) {
      clearTimeout(state.apiSlowTimer);
      state.apiSlowTimer = null;
      state.apiSlowAlertShown = false;
    }
  }
}

async function loadCaptchas() {
  const question = document.getElementById("login-captcha-question");
  if (!question) return;
  syncHumanVerificationUi();
  if (state.humanToken) return;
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

function syncHumanVerificationUi() {
  const card = document.querySelector(".human-check-card");
  const checkbox = document.getElementById("login-human-check");
  const answer = document.getElementById("login-captcha-answer");
  const passed = Boolean(state.humanToken);
  card?.classList.toggle("hidden", passed);
  if (checkbox) { checkbox.required = !passed; checkbox.disabled = passed; }
  if (answer) { answer.required = !passed; answer.disabled = passed; }
}

function initConsentModal() {
  if (localStorage.getItem("oa_consent") === "3") return;
  const backdrop = document.getElementById("consent-backdrop");
  const check = document.getElementById("consent-check");
  const btn = document.getElementById("consent-accept-btn");
  backdrop.classList.remove("hidden");
  check.addEventListener("change", () => {
    btn.disabled = !check.checked;
  });
  btn.addEventListener("click", () => {
    localStorage.setItem("oa_consent", "3");
    backdrop.classList.add("hidden");
  });
}

document.getElementById("footer-privacy-open")?.addEventListener("click", () => {
  document.getElementById("consent-backdrop")?.classList.remove("hidden");
});

async function checkAuth() {
  initTheme();
  if (state.passwordResetToken) {
    document.getElementById("auth-view").classList.add("hidden");
    document.getElementById("teacher-view").classList.add("hidden");
    document.getElementById("admin-view").classList.add("hidden");
    document.getElementById("password-reset-view").classList.remove("hidden");
    return;
  }
  if (state.isAdminPortal) {
    document.getElementById("login-heading").textContent = "Gizli Yönetici Girişi";
    document.getElementById("register-box").classList.add("hidden");
  }
  if (state.isModeratorPortal) {
    document.getElementById("login-heading").textContent = "Moderatör Girişi";
    document.getElementById("register-box").classList.add("hidden");
    const moderatorLink = document.getElementById("moderator-login-link");
    moderatorLink.href = "/";
    moderatorLink.textContent = "Öğretmen girişine dön";
  }

  const rememberedLogin = localStorage.getItem("oa_remembered_login") || "";
  const loginEmailInput = document.getElementById("login-email");
  if (rememberedLogin && loginEmailInput && !loginEmailInput.value) {
    loginEmailInput.value = rememberedLogin;
  }

  if (!state.token) {
    try {
      const autoRes = await api("/api/auto-login", "POST", {
        admin_portal: state.isAdminPortal,
        moderator_portal: state.isModeratorPortal,
      });
      if (autoRes && autoRes.authenticated && autoRes.token) {
        state.token = autoRes.token;
        state.csrf = autoRes.csrf_token || "";
        localStorage.setItem("oa_token", state.token);
        localStorage.setItem("oa_csrf", state.csrf);
      }
    } catch (_) {}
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
    document.getElementById("nav-login-btn").classList.add("hidden");
    document.getElementById("nav-register-btn").classList.add("hidden");
    const navUserName = document.getElementById("nav-user-name");
    const displayName = me.name || me.username || me.email;
    const subParts = [me.specialty, me.institution].filter(Boolean);
    const initials = displayName.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join("") || "?";
    const avatarHtml = me.profile_image
      ? `<img class="nav-user-avatar" src="${escapeHtml(me.profile_image)}" alt="${escapeHtml(displayName)}">`
      : `<span class="nav-user-avatar nav-user-avatar-fallback" aria-hidden="true">${escapeHtml(initials)}</span>`;
    navUserName.innerHTML = `${avatarHtml}<span class="nav-user-text"><span class="nav-user-fullname">${escapeHtml(displayName)}</span>${subParts.length ? `<span class="nav-user-meta">${escapeHtml(subParts.join(" · "))}</span>` : ""}</span>`;
    navUserName.classList.remove("hidden");
    document.getElementById("nav-moderator-badge").classList.toggle("hidden", me.role !== "moderator");
    document.getElementById("site-search-form").classList.toggle("hidden", me.role !== "teacher");
    document.getElementById("auth-view").classList.add("hidden");

    const isMod = me.role === "moderator";
    document.getElementById("switch-to-moderator-panel-btn")?.classList.toggle("hidden", !isMod);
    document.getElementById("switch-to-teacher-panel-btn")?.classList.toggle("hidden", !isMod);

    if (me.role === "admin" || (isMod && state.isModeratorPortal)) {
      document.getElementById("admin-view").classList.remove("hidden");
      document.getElementById("teacher-view").classList.add("hidden");
      document.getElementById("admin-view").classList.toggle("moderator-mode", isMod);
      document.getElementById("admin-view-heading").textContent = isMod ? "Moderatör Paneli" : "Yönetici Paneli";
      document.getElementById("moderator-suggestions-panel").classList.remove("hidden");
      loadAdminOverview();
      loadModeratorSuggestions();
      if (!state.moderatorSuggestionPoll) state.moderatorSuggestionPoll = setInterval(loadModeratorSuggestions, 60000);
    } else {
      document.getElementById("admin-view").classList.add("hidden");
      document.getElementById("teacher-view").classList.remove("hidden");
      const accountReviewBanner = document.getElementById("account-review-banner");
      accountReviewBanner.textContent = "Hesabınız yönetici onayı bekliyor. Onay sürecinde siteyi ve öğretmen özelliklerini kullanabilirsiniz.";
      accountReviewBanner.classList.toggle("hidden", me.status !== "pending");
      loadTeacherContent(me.id);
      fillProfileForm(me);
      renderTeacherHomeProfile(me);
      document.getElementById("profile-moderator-badge").classList.toggle("hidden", me.role !== "moderator");
      loadTeacherFriendRequests();
      loadTeacherConversations();
      if (!state.teacherColleaguePoll) state.teacherColleaguePoll = setInterval(() => {
        if (!document.getElementById("tab-colleagues")?.classList.contains("hidden")) {
          loadTeacherColleagues(state.selectedTeacherSpecialty);
        }
      }, 60000);
      if (!state.friendRequestPoll) state.friendRequestPoll = setInterval(loadTeacherFriendRequests, 30000);
      if (!state.messagePoll) state.messagePoll = setInterval(loadTeacherConversations, 30000);
      if (!state.activeChatPoll) state.activeChatPoll = setInterval(() => {
        if (document.hidden) return;
        const onMessages = !document.getElementById("tab-messages")?.classList.contains("hidden");
        const onGroups = !document.getElementById("tab-groups")?.classList.contains("hidden");
        if (onMessages) loadTeacherConversations(true);
        else if (onGroups && state.selectedTeacherGroupId && state.groupViewMode === "chat") {
          loadGroupChatIntoContainer(state.selectedTeacherGroupId, "group-inline-thread", true);
        }
      }, 8000);
      updateLimitBanner();
      loadEvents();
      loadTeacherAgenda();
      document.querySelector('.tab-btn[data-tab="tab-home"]')?.click();
    }
  } catch (e) {
    if (e && e.status === 401) {
      localStorage.removeItem("oa_token");
      localStorage.removeItem("oa_csrf");
      state.token = "";
      try {
        const autoRes = await api("/api/auto-login", "POST", {
          admin_portal: state.isAdminPortal,
          moderator_portal: state.isModeratorPortal,
        });
        if (autoRes && autoRes.authenticated && autoRes.token) {
          state.token = autoRes.token;
          state.csrf = autoRes.csrf_token || "";
          localStorage.setItem("oa_token", state.token);
          localStorage.setItem("oa_csrf", state.csrf);
          return checkAuth();
        }
      } catch (_) {}
      resetSessionState();
      showAuthView();
    } else {
      showAlert("Bağlantı kurulamadı. Oturumunuz korunuyor, lütfen sayfayı yenileyin.", "warning");
    }
  }
}

function initTheme() {
  const root = document.documentElement;
  root.dataset.theme = "light";
  root.dataset.accent = "olive";
  root.dataset.bsTheme = "light";
  root.style.setProperty("--tblr-primary", "#0AA69F");
  root.style.setProperty("--tblr-primary-rgb", "10, 166, 159");
  root.style.setProperty("--tblr-link-color", "#173653");
  root.style.setProperty("--tblr-link-color-rgb", "23, 54, 83");
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", "#173653");
}

function loadTeacherContent(userId) {
  state.teacherContentFavoriteKey = `oa_teacher_content_favorites_${userId}`;
  try {
    const saved = JSON.parse(localStorage.getItem(state.teacherContentFavoriteKey) || "[]");
    state.teacherContentFavorites = Array.isArray(saved) ? saved.filter((id) => teacherContentItems.some((item) => item.id === id)) : [];
  } catch (_) {
    state.teacherContentFavorites = [];
  }
  renderTeacherContent();
}

function renderTeacherContent() {
  const grid = document.getElementById("teacher-content-grid");
  const search = document.getElementById("teacher-content-search").value.trim().toLocaleLowerCase("tr-TR");
  const category = document.getElementById("teacher-content-category").value;
  const favoritesOnly = document.getElementById("teacher-content-favorites-only").checked;
  const favorites = new Set(state.teacherContentFavorites);
  const visible = teacherContentItems.filter((item) => {
    const text = `${item.category} ${item.title} ${item.summary} ${item.steps.join(" ")}`.toLocaleLowerCase("tr-TR");
    return (!search || text.includes(search)) && (category === "all" || item.category === category) && (!favoritesOnly || favorites.has(item.id));
  });
  document.getElementById("teacher-content-count").textContent = `${visible.length} içerik gösteriliyor`;
  if (!visible.length) {
    grid.innerHTML = "<p class='text-secondary'>Aramanızla eşleşen içerik yok.</p>";
    return;
  }
  grid.innerHTML = visible.map((item) => `
    <article class="teacher-content-card card-white">
      <div class="teacher-content-card-top"><span class="teacher-content-category">${escapeHtml(item.category)}</span><button class="btn btn-secondary btn-sm content-favorite-btn" type="button" data-favorite-id="${item.id}" aria-pressed="${favorites.has(item.id)}">${favorites.has(item.id) ? "★ Favorilerde" : "☆ Favorile"}</button></div>
      <h3>${escapeHtml(item.title)}</h3><p>${escapeHtml(item.summary)}</p>
      <details><summary>Rehberi oku · ${item.minutes} dk</summary><ol>${item.steps.map((step) => `<li>${escapeHtml(step)}</li>`).join("")}</ol></details>
      ${item.tool ? `<button class="btn btn-primary btn-sm teacher-content-tool-btn" type="button" data-content-tool="${item.tool}">${escapeHtml(item.toolLabel)}</button>` : ""}
    </article>`).join("");
}

document.getElementById("teacher-content-search").addEventListener("input", renderTeacherContent);
document.getElementById("teacher-content-category").addEventListener("change", renderTeacherContent);
document.getElementById("teacher-content-favorites-only").addEventListener("change", renderTeacherContent);

function renderSiteSearchResults(query, serverResults = { teachers: [], topics: [] }) {
  const resultBox = document.getElementById("site-search-results");
  const term = query.toLocaleLowerCase("tr-TR");
  const guides = teacherContentItems.filter((item) => `${item.category} ${item.title} ${item.summary} ${item.steps.join(" ")}`.toLocaleLowerCase("tr-TR").includes(term)).slice(0, 5);
  const events = state.events.filter((item) => `${item.title} ${item.subtitle || ""} ${item.description || ""}`.toLocaleLowerCase("tr-TR").includes(term)).slice(0, 4);
  const notes = state.notes.filter((item) => `${item.title} ${item.content}`.toLocaleLowerCase("tr-TR").includes(term)).slice(0, 4);
  const sections = [];
  const group = (title, content) => content && sections.push(`<section class="site-search-group"><h3>${title}</h3>${content}</section>`);
  group("Öğretmenler", (serverResults.teachers || []).map((teacher) => `<div class="site-search-item site-search-teacher-row"><button class="site-search-teacher-profile" type="button" onclick="openTeacherProfile(${teacher.id})">${teacherAvatarMarkup(teacher)}<span class="site-search-item-copy"><strong>${escapeHtml(teacher.name)}</strong><small>${escapeHtml(teacher.specialty || "Öğretmen")} · Profili aç</small></span></button><button class="btn ${teacher.is_following ? "btn-secondary" : "btn-primary"} btn-sm" type="button" onclick="toggleSearchTeacherFollow(${teacher.id}, ${Boolean(teacher.is_following)})">${teacher.is_following ? "Takibi Bırak" : "Takip Et"}</button></div>`).join(""));
  group("Öğretmenler Odası paylaşımları", (serverResults.topics || []).map((item) => `<button class="site-search-item" type="button" onclick="openForumTab(${item.id})"><span class="site-search-item-copy"><strong>${escapeHtml(item.title)}</strong><small>${escapeHtml(item.author_name)} · ${escapeHtml(item.category || "Paylaşım")}</small></span></button>`).join(""));
  group("Öğretmen içerikleri", guides.map((item) => `<button class="site-search-item" type="button" onclick="openSiteSearchItem('guide','${item.id}')"><span class="site-search-item-copy"><strong>${escapeHtml(item.title)}</strong><small>${escapeHtml(item.category)} · ${escapeHtml(item.summary)}</small></span></button>`).join(""));
  group("Etkinlikleriniz", events.map((item) => `<button class="site-search-item" type="button" onclick="openSiteSearchItem('event','${item.id}')"><span class="site-search-item-copy"><strong>${escapeHtml(item.title)}</strong><small>${escapeHtml(item.subtitle || item.event_date || "Tarihsiz bilgi")}</small></span></button>`).join(""));
  group("Takvim notlarınız", notes.map((item) => `<button class="site-search-item" type="button" onclick="openSiteSearchItem('note','${item.id}')"><span class="site-search-item-copy"><strong>${escapeHtml(item.title)}</strong><small>${escapeHtml(item.note_date)}</small></span></button>`).join(""));
  if (!sections.length) {
    resultBox.innerHTML = `<p class="site-search-empty">“${escapeHtml(query)}” için sonuç bulunamadı.${state.user ? "" : " Öğretmen ve paylaşım aramak için giriş yapın."}</p>`;
  } else {
    resultBox.innerHTML = sections.join("") + (!state.user ? '<p class="site-search-empty">Öğretmenleri ve paylaşımları aramak için giriş yapın.</p>' : "");
  }
  resultBox.classList.remove("hidden");
}

async function performSiteSearch() {
  const query = document.getElementById("site-search-input").value.trim();
  const resultBox = document.getElementById("site-search-results");
  if (!query) { resultBox.classList.add("hidden"); return; }
  const requestId = ++state.siteSearchSeq;
  resultBox.innerHTML = "<p class='site-search-empty'>Öğretmenler aranıyor…</p>";
  resultBox.classList.remove("hidden");
  let serverResults = { teachers: [], topics: [] };
  if (state.user && query.length >= 2) {
    try {
      const teacherResults = await api(`/api/search/teachers?q=${encodeURIComponent(query)}`);
      serverResults.teachers = teacherResults.teachers || [];
      if (requestId !== state.siteSearchSeq) return;
      renderSiteSearchResults(query, serverResults);
    } catch (error) {
      if (requestId === state.siteSearchSeq) resultBox.innerHTML = `<p class="site-search-empty">${escapeHtml(error.message)}</p>`;
      return;
    }
    try {
      const topicResults = await api(`/api/search/topics?q=${encodeURIComponent(query)}`);
      serverResults.topics = topicResults.topics || [];
    } catch (_) {}
  }
  if (requestId === state.siteSearchSeq) renderSiteSearchResults(query, serverResults);
}

window.openSiteSearchItem = (type, id) => {
  document.getElementById("site-search-results").classList.add("hidden");
  if (!state.user) {
    showAlert("Bu içeriği açmak için öğretmen girişi yapın.", "error");
    document.getElementById("login-form").scrollIntoView({ behavior: "smooth" });
    return;
  }
  if (type === "guide") {
    document.querySelector('.tab-btn[data-tab="tab-forum"]').click();
    showForumSection("teacher-content");
    const item = teacherContentItems.find((guide) => guide.id === id);
    document.getElementById("teacher-content-search").value = item?.title || "";
    renderTeacherContent();
    document.getElementById("teacher-content-grid").scrollIntoView({ behavior: "smooth", block: "start" });
  } else if (type === "event") {
    document.querySelector('.tab-btn[data-tab="tab-events"]').click();
    document.querySelector(`[data-event-id="${Number(id)}"]`)?.scrollIntoView({ behavior: "smooth", block: "center" });
  } else if (type === "note") {
    const note = state.notes.find((item) => Number(item.id) === Number(id));
    if (!note) return;
    state.selectedCalendarDate = String(note.note_date).slice(0, 10);
    const date = calendarDateFromKey(state.selectedCalendarDate);
    state.calendarMonth = new Date(date.getFullYear(), date.getMonth(), 1);
    renderNotesCalendar();
    document.querySelector('.tab-btn[data-tab="tab-notes"]').click();
    document.querySelector(`[data-note-id="${Number(id)}"]`)?.scrollIntoView({ behavior: "smooth", block: "center" });
  }
};

window.toggleSearchTeacherFollow = async (teacherId, isFollowing) => {
  try {
    if (isFollowing) await api(`/api/teachers/follow/${teacherId}`, "DELETE");
    else await api("/api/teachers/follow", "POST", { teacher_id: teacherId });
    await performSiteSearch();
    if (!isFollowing) await showSearchTeacherEvents(teacherId);
    showAlert(isFollowing ? "Öğretmen takibinizden çıkarıldı." : "Öğretmeni takip etmeye başladınız.", "success");
  } catch (error) {
    showAlert(error.message, "error");
  }
};

function teacherProfileActions(profile) {
  if (profile.teacher.status === "pending") return `<div class="teacher-profile-actions"><span class="teacher-friend-status">Hesap yönetici onayı bekliyor.</span></div>`;
  const following = profile.is_following;
  let friendshipAction = "";
  if (profile.friendship_status === "none") friendshipAction = `<button class="btn btn-primary" type="button" onclick="sendTeacherFriendRequest(${profile.teacher.id})">Arkadaş Ekle</button>`;
  else if (profile.friendship_status === "pending_sent") friendshipAction = `<button class="btn btn-secondary" type="button" disabled>İstek Gönderildi</button><button class="btn btn-secondary" type="button" onclick="removeTeacherFriend(${profile.teacher.id})">İsteği Geri Çek</button>`;
  else if (profile.friendship_status === "pending_received") friendshipAction = `<button class="btn btn-primary" type="button" onclick="respondTeacherFriendRequest(${profile.teacher.id},'accept')">İsteği Kabul Et</button><button class="btn btn-secondary" type="button" onclick="respondTeacherFriendRequest(${profile.teacher.id},'decline')">Reddet</button>`;
  else friendshipAction = `<span class="teacher-friend-status">Arkadaşsınız</span><button class="btn btn-secondary" type="button" onclick="removeTeacherFriend(${profile.teacher.id})">Arkadaşlıktan Çıkar</button>`;
  return `<div class="teacher-profile-actions"><button class="btn ${following ? "btn-secondary" : "btn-primary"}" type="button" onclick="toggleProfileTeacherFollow(${profile.teacher.id},${following})">${following ? "Takibi Bırak" : "Takip Et"}</button>${friendshipAction}<button class="btn btn-secondary" type="button" onclick="openTeacherMessage(${profile.teacher.id})">Mesaj Gönder</button><button class="btn btn-secondary" type="button" onclick="toggleProfileAIContents(${profile.teacher.id})">AI İçerikler</button></div>`;
}

const WA_SENDER_COLORS = ["#0AA69F", "#7c3aed", "#db2777", "#2563eb", "#d97706", "#059669", "#c026d3"];

function waSenderColor(senderId) {
  return WA_SENDER_COLORS[Math.abs(Number(senderId) || 0) % WA_SENDER_COLORS.length];
}

function waFormatTime(iso) {
  if (!iso) return "";
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return "";
  return dt.toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" });
}

function waFormatChatListTime(iso) {
  if (!iso) return "";
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return "";
  const today = new Date();
  const sameDay = dt.toDateString() === today.toDateString();
  if (sameDay) return waFormatTime(iso);
  const yesterday = new Date(today);
  yesterday.setDate(today.getDate() - 1);
  if (dt.toDateString() === yesterday.toDateString()) return "Dün";
  return dt.toLocaleDateString("tr-TR", { day: "2-digit", month: "2-digit" });
}

function waDayLabel(iso) {
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return "";
  const today = new Date();
  if (dt.toDateString() === today.toDateString()) return "Bugün";
  const yesterday = new Date(today);
  yesterday.setDate(today.getDate() - 1);
  if (dt.toDateString() === yesterday.toDateString()) return "Dün";
  return dt.toLocaleDateString("tr-TR", { day: "numeric", month: "long", year: "numeric" });
}

function waEventDateBadge(isoDate) {
  if (!isoDate) return { day: "", month: "" };
  const dt = new Date(`${String(isoDate).slice(0, 10)}T00:00:00`);
  if (Number.isNaN(dt.getTime())) return { day: String(isoDate), month: "" };
  return {
    day: String(dt.getDate()).padStart(2, "0"),
    month: dt.toLocaleDateString("tr-TR", { month: "short" }).toUpperCase(),
  };
}

function detectTurkishDateHint(text) {
  const raw = String(text || "").trim();
  if (!raw) return "";
  const norm = raw.toLocaleLowerCase("tr-TR");
  const hasIso = /\b\d{4}-\d{2}-\d{2}\b/.test(norm);
  const hasDmy = /\b\d{1,2}[./-]\d{1,2}[./-]\d{4}\b/.test(norm);
  const hasMonth = /\b\d{1,2}\s+(ocak|şubat|mart|nisan|mayıs|haziran|temmuz|ağustos|eylül|ekim|kasım|aralık)\b/.test(norm);
  const hasRel = /\b(bugün|yarın)\b/.test(norm);
  if (!hasIso && !hasDmy && !hasMonth && !hasRel) return "";
  return "📅 Mesajda tarih algılandı — gönderdiğinizde etkinlik bilgisi takvimle eşleştirilecek.";
}

function renderWaChatMessages(threadEl, messages, options = {}) {
  if (!threadEl) return;
  const { isGroup = false, groupId = null, savedKeys = new Set(), forceScroll = false } = options;
  const nearBottom = forceScroll || (threadEl.scrollHeight - threadEl.scrollTop - threadEl.clientHeight < 90);
  if (!messages.length) {
    threadEl.innerHTML = `<div class="wa-empty-thread"><p>Henüz mesaj yok. İlk mesajı siz gönderin.</p></div>`;
    return;
  }
  let lastDay = "";
  const html = messages.map((message) => {
    const dayLabel = waDayLabel(message.created_at);
    const dayDivider = dayLabel && dayLabel !== lastDay
      ? `<div class="wa-day-divider"><span>${escapeHtml(dayLabel)}</span></div>`
      : "";
    lastDay = dayLabel;
    const own = Number(message.sender_id) === Number(state.user.id);
    const timeText = waFormatTime(message.created_at);
    const senderHeader = isGroup && !own
      ? `<div class="wa-sender-name" style="color:${waSenderColor(message.sender_id)}">${escapeHtml(message.sender_name || "Öğretmen")}</div>`
      : "";
    let eventCardHtml = "";
    if (isGroup && message.event_date) {
      const badge = waEventDateBadge(message.event_date);
      const saved = savedKeys.has(`group-msg:${message.id}`);
      const title = message.event_title || message.content.slice(0, 90);
      eventCardHtml = `
        <div class="wa-event-card">
          <div class="wa-event-date-box"><strong>${escapeHtml(badge.day)}</strong><span>${escapeHtml(badge.month)}</span></div>
          <div class="wa-event-info">
            <strong>${escapeHtml(title)}</strong>
            <small>${escapeHtml(message.event_date)}${message.event_time ? ` · ${escapeHtml(message.event_time)}` : ""}</small>
          </div>
          ${saved
            ? `<span class="wa-event-synced-pill">✓ Takvimde</span>`
            : `<button class="wa-event-sync-btn" type="button" onclick="syncGroupMessageEvent(${Number(groupId)}, ${Number(message.id)})">+ Takvime Ekle</button>`}
        </div>`;
    }
    let attachmentHtml = "";
    if (isGroup && message.attachment_kind === "image" && (message.attachment_url || message.id)) {
      attachmentHtml = `
        <div class="wa-msg-media">
          <img class="wa-msg-img" src="${escapeHtml(message.attachment_url)}" alt="${escapeHtml(message.attachment_name || "Grup görseli")}" loading="lazy" onerror="loadProtectedGroupImage(this, ${Number(groupId)}, ${Number(message.id)})">
          <div class="wa-msg-media-bar">
            <small>${escapeHtml(message.attachment_name || "Görsel")}${message.attachment_size ? ` · ${escapeHtml(formatFileSize(message.attachment_size))}` : ""}</small>
            <button class="wa-file-dl-btn" type="button" onclick="downloadGroupAttachment(${Number(groupId)}, ${Number(message.id)}, '${escapeHtml(message.attachment_name || "gorsel.png")}')">İndir ↓</button>
          </div>
        </div>`;
    } else if (isGroup && message.attachment_kind === "file" && (message.attachment_url || message.attachment_name)) {
      attachmentHtml = `
        <div class="wa-file-card">
          <span class="wa-file-icon" aria-hidden="true">📄</span>
          <div class="wa-file-info">
            <strong>${escapeHtml(message.attachment_name || "Dosya")}</strong>
            <small>${escapeHtml(formatFileSize(message.attachment_size || 0))} · GitHub</small>
          </div>
          <button class="wa-file-dl-btn" type="button" onclick="downloadGroupAttachment(${Number(groupId)}, ${Number(message.id)}, '${escapeHtml(message.attachment_name || "dosya")}')">İndir ↓</button>
        </div>`;
    }
    const ticks = own
      ? `<span class="wa-ticks${isGroup || message.read_at ? " is-read" : ""}" aria-hidden="true">✓✓</span>`
      : "";
    const textHtml = message.content ? `<div class="wa-msg-text">${escapeHtml(message.content).replace(/\n/g, "<br>")}</div>` : "";
    return `${dayDivider}<div class="wa-msg-row${own ? " own" : ""}"><div class="wa-bubble">${senderHeader}${attachmentHtml}${textHtml}${eventCardHtml}<div class="wa-msg-meta"><time>${escapeHtml(timeText)}</time>${ticks}</div></div></div>`;
  }).join("");
  threadEl.innerHTML = html;
  if (nearBottom) threadEl.scrollTop = threadEl.scrollHeight;
}

window.openTeacherMessage = async (teacherId) => {
  document.getElementById("teacher-profile-dialog")?.close();
  document.querySelector('.tab-btn[data-tab="tab-messages"]')?.click();
  await loadTeacherConversation(Number(teacherId));
};

const GROUP_IMAGE_EXTS = new Set([".png", ".jpg", ".jpeg", ".webp", ".gif"]);
const GROUP_FILE_EXTS = new Set([".pdf", ".doc", ".docx", ".xls", ".xlsx", ".ppt", ".pptx", ".txt", ".csv", ".zip"]);
const GROUP_MAX_IMAGE_BYTES = 2 * 1024 * 1024;
const GROUP_MAX_FILE_BYTES = 3 * 1024 * 1024;

function formatFileSize(bytes) {
  const n = Number(bytes || 0);
  if (!n || n < 1024) return `${Math.max(0, n)} B`;
  if (n < 1024 * 1024) return `${Math.round(n / 1024)} KB`;
  return `${(n / (1024 * 1024)).toFixed(2)} MB`;
}

function readBlobAsDataUrl(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(new Error("Dosya okunamadı."));
    reader.readAsDataURL(blob);
  });
}

async function loadImageSource(file) {
  if (typeof createImageBitmap === "function") {
    try {
      const bmp = await createImageBitmap(file);
      return { source: bmp, width: bmp.width, height: bmp.height, cleanup: () => bmp.close?.() };
    } catch (_) {}
  }
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("Görsel okunamadı. Lütfen geçerli bir fotoğraf seçin."));
      el.src = url;
    });
    return {
      source: img,
      width: img.naturalWidth || img.width,
      height: img.naturalHeight || img.height,
      cleanup: () => URL.revokeObjectURL(url),
    };
  } catch (err) {
    URL.revokeObjectURL(url);
    throw err;
  }
}

async function shrinkImageToDataUrl(file, startMaxDim = 1080, maxDataUrlLen = 640_000) {
  if (!file) throw new Error("Görsel seçilmedi.");
  const decoded = await loadImageSource(file);
  try {
    const srcW = Math.max(1, decoded.width || 1);
    const srcH = Math.max(1, decoded.height || 1);
    const dimSteps = [1, 0.8, 0.65, 0.5, 0.36, 0.24, 0.16];
    const qualitySteps = [0.84, 0.72, 0.6, 0.48, 0.36, 0.28];
    let bestDataUrl = "";
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d");

    for (const factor of dimSteps) {
      const targetMax = Math.max(200, Math.round(startMaxDim * factor));
      const scale = Math.min(1, targetMax / Math.max(srcW, srcH));
      canvas.width = Math.max(1, Math.round(srcW * scale));
      canvas.height = Math.max(1, Math.round(srcH * scale));
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(decoded.source, 0, 0, canvas.width, canvas.height);

      for (const mime of ["image/webp", "image/jpeg"]) {
        for (const q of qualitySteps) {
          const out = canvas.toDataURL(mime, q);
          if (!out.startsWith(`data:${mime}`)) continue;
          if (!bestDataUrl || out.length < bestDataUrl.length) bestDataUrl = out;
          if (out.length <= maxDataUrlLen) return out;
        }
      }
    }
    if (bestDataUrl) return bestDataUrl;
    throw new Error("Görsel sıkıştırılamadı.");
  } finally {
    decoded.cleanup();
  }
}

async function prepareGroupAttachment(file) {
  if (!file) return null;
  const dotIdx = file.name.lastIndexOf(".");
  const ext = dotIdx >= 0 ? file.name.slice(dotIdx).toLowerCase() : "";
  const isImageByType = String(file.type || "").startsWith("image/");
  if (GROUP_IMAGE_EXTS.has(ext) || (isImageByType && !GROUP_FILE_EXTS.has(ext))) {
    if (ext === ".gif") {
      if (file.size > GROUP_MAX_IMAGE_BYTES) throw new Error("GIF boyutu en fazla 2 MB olabilir.");
      const dataUrl = await readBlobAsDataUrl(file);
      return { name: file.name, kind: "image", mime: "image/gif", size: file.size, data_base64: dataUrl, previewUrl: dataUrl };
    }
    let dataUrl = "";
    let outName = file.name;
    let outMime = file.type || "image/jpeg";
    if (file.size > 900_000 || !GROUP_IMAGE_EXTS.has(ext)) {
      dataUrl = await shrinkImageToDataUrl(file, 1600, 1_800_000);
      const isWebp = dataUrl.startsWith("data:image/webp");
      const baseStem = dotIdx > 0 ? file.name.slice(0, dotIdx) : (file.name || "kamera-foto");
      outName = `${baseStem}.${isWebp ? "webp" : "jpg"}`;
      outMime = isWebp ? "image/webp" : "image/jpeg";
    } else {
      dataUrl = await readBlobAsDataUrl(file);
    }
    const outSize = Math.round((dataUrl.split(",")[1] || "").length * 0.75);
    if (outSize > GROUP_MAX_IMAGE_BYTES) {
      throw new Error("Resim boyutu en fazla 2 MB olabilir.");
    }
    return { name: outName, kind: "image", mime: outMime, size: outSize, data_base64: dataUrl, previewUrl: dataUrl };
  }
  if (GROUP_FILE_EXTS.has(ext)) {
    if (file.size === 0 || file.size > GROUP_MAX_FILE_BYTES) {
      throw new Error("Dosya boyutu 0 B'dan büyük ve en fazla 3 MB olmalıdır.");
    }
    const dataUrl = await readBlobAsDataUrl(file);
    return { name: file.name, kind: "file", mime: file.type || "application/octet-stream", size: file.size, data_base64: dataUrl, previewUrl: "" };
  }
  throw new Error("İzin verilen türler: PNG, JPG, WebP, GIF, PDF, Word, Excel, PowerPoint, TXT, CSV, ZIP.");
}

function renderAttachmentPreviewBox(el, att, clearFnCall) {
  if (!el) return;
  if (!att) {
    el.innerHTML = "";
    el.classList.add("hidden");
    return;
  }
  const thumb = att.kind === "image" && att.previewUrl
    ? `<img src="${att.previewUrl}" alt="" class="wa-attach-thumb">`
    : `<span class="wa-file-icon" aria-hidden="true">📄</span>`;
  el.innerHTML = `
    <div class="wa-attach-preview-inner">
      ${thumb}
      <div class="wa-attach-meta">
        <strong>${escapeHtml(att.name)}</strong>
        <small>${escapeHtml(formatFileSize(att.size))} · GitHub'da saklanacak</small>
      </div>
      <button class="btn btn-danger btn-sm" type="button" onclick="${clearFnCall}">Kaldır</button>
    </div>`;
  el.classList.remove("hidden");
}

window.loadProtectedMediaImage = async (imgEl, endpointUrl) => {
  if (!imgEl || imgEl.dataset.fallbackTried === "1") return;
  imgEl.dataset.fallbackTried = "1";
  try {
    const res = await fetch(endpointUrl, {
      headers: state.token ? { Authorization: `Bearer ${state.token}` } : {},
    });
    if (!res.ok) return;
    const blob = await res.blob();
    imgEl.src = URL.createObjectURL(blob);
  } catch (_) {}
};

window.loadProtectedGroupImage = (imgEl, groupId, msgId) =>
  window.loadProtectedMediaImage(imgEl, `/api/teacher-groups/${Number(groupId)}/attachments/${Number(msgId)}`);

window.loadProtectedPostImage = (imgEl, postId) =>
  window.loadProtectedMediaImage(imgEl, `/api/teacher-posts/${Number(postId)}/image`);

window.downloadGroupAttachment = async (groupId, msgId, filename) => {
  try {
    const res = await fetch(`/api/teacher-groups/${Number(groupId)}/attachments/${Number(msgId)}`, {
      headers: state.token ? { Authorization: `Bearer ${state.token}` } : {},
    });
    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      throw new Error(errData.error || "Dosya indirilemedi.");
    }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename || "dosya";
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  } catch (error) {
    showAlert(error.message || "Dosya indirilemedi.", "error");
  }
};

function groupAvatarMarkup(group, extraClass = "") {
  const imgClass = `wa-group-avatar-img ${extraClass}`.trim();
  if (group?.group_image) {
    return `<img class="${imgClass}" src="${escapeHtml(group.group_image)}" alt="" aria-hidden="true" loading="lazy" decoding="async">`;
  }
  const spanClass = `wa-group-avatar ${extraClass}`.trim();
  return `<span class="${spanClass}" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg></span>`;
}

async function compressGroupImageFile(file) {
  if (!file) return "";
  return shrinkImageToDataUrl(file, 320, 320_000);
}

function renderWaChatList() {
  const root = document.getElementById("teacher-conversations-list");
  if (!root || state.user?.role !== "teacher") return;
  const query = state.waSearchQuery.trim().toLocaleLowerCase("tr-TR");
  const items = [];
  if (state.waFilter === "all" || state.waFilter === "groups") {
    for (const group of state.waGroups) {
      const attBadge = !group.last_message && group.last_attachment_kind
        ? (group.last_attachment_kind === "image" ? `📷 ${group.last_attachment_name || "Görsel"}` : `📎 ${group.last_attachment_name || "Dosya"}`)
        : "";
      const previewBody = group.last_message
        ? `${group.last_message_type === "event" ? "📅 " : ""}${group.last_message}`
        : attBadge;
      items.push({
        kind: "group",
        id: Number(group.id),
        name: group.name,
        group,
        subtitle: `${group.member_count} üye`,
        preview: previewBody
          ? `${group.last_sender_name ? `${group.last_sender_name.split(/\s+/)[0]}: ` : ""}${previewBody}`
          : (group.description || "Henüz grup mesajı yok"),
        time: group.last_message_at || group.created_at,
        unread: Number(group.unread_count || 0),
        active: state.activeChatType === "group" && Number(state.activeChatGroupId) === Number(group.id),
      });
    }
  }
  if (state.waFilter === "all" || state.waFilter === "direct") {
    for (const conv of state.waDirectConversations) {
      items.push({
        kind: "direct",
        id: Number(conv.teacher_id),
        name: conv.name,
        teacher: conv,
        subtitle: conv.specialty || "Öğretmen",
        preview: conv.last_message || "",
        time: conv.created_at,
        unread: Number(conv.unread_count || 0),
        active: state.activeChatType === "direct" && Number(state.currentMessageTeacherId) === Number(conv.teacher_id),
      });
    }
  }
  items.sort((a, b) => String(b.time || "").localeCompare(String(a.time || "")));
  const filtered = query
    ? items.filter((item) => `${item.name} ${item.preview} ${item.subtitle}`.toLocaleLowerCase("tr-TR").includes(query))
    : items;

  if (!filtered.length) {
    root.innerHTML = `<p class="text-secondary wa-empty-state">${query ? "Aramanızla eşleşen sohbet bulunamadı." : "Henüz sohbet veya grup yok. Üstten yeni sohbet veya grup başlatabilirsiniz."}</p>`;
    return;
  }
  root.innerHTML = filtered.map((item) => {
    const avatar = item.kind === "group"
      ? groupAvatarMarkup(item.group)
      : teacherAvatarMarkup({ ...item.teacher, id: item.id }, "wa-item-avatar");
    const onclick = item.kind === "group" ? `loadGroupConversation(${item.id})` : `loadTeacherConversation(${item.id})`;
    return `
      <button class="wa-chat-item${item.active ? " is-active" : ""}" type="button" onclick="${onclick}">
        ${avatar}
        <span class="wa-chat-item-body">
          <span class="wa-chat-item-top">
            <strong>${escapeHtml(item.name)}${item.kind === "group" ? ' <span class="wa-group-tag">Grup</span>' : ""}</strong>
            <time>${escapeHtml(waFormatChatListTime(item.time))}</time>
          </span>
          <span class="wa-chat-item-bottom">
            <small>${escapeHtml(item.preview)}</small>
            ${item.unread ? `<span class="wa-unread-count">${item.unread}</span>` : ""}
          </span>
        </span>
      </button>`;
  }).join("");
}

async function loadTeacherConversations(refreshOpenThread = true) {
  const root = document.getElementById("teacher-conversations-list");
  if (!root || state.user?.role !== "teacher") return;
  try {
    const [directData, groupData] = await Promise.all([
      api("/api/teacher-messages"),
      api("/api/teacher-groups").catch(() => ({ groups: [], total_unread: 0 })),
    ]);
    const directUnread = Number(directData.unread_count || 0);
    const groupUnread = Number(groupData.total_unread || 0);
    const count = directUnread + groupUnread;
    const hasNewUnread = state.messageUnreadCount === null ? count > 0 : count > state.messageUnreadCount;
    state.messageUnreadCount = count;
    const badge = document.getElementById("teacher-message-badge");
    badge.textContent = String(count);
    badge.classList.toggle("hidden", count === 0);
    const mobileBadge = document.getElementById("mobile-message-badge");
    if (mobileBadge) {
      mobileBadge.textContent = count > 9 ? "9+" : String(count);
      mobileBadge.classList.toggle("hidden", count === 0);
    }
    const summaryEl = document.getElementById("messages-unread-summary");
    if (summaryEl) {
      summaryEl.textContent = count ? `${count}` : "";
      summaryEl.classList.toggle("hidden", count === 0);
    }
    const homeMsgBadge = document.getElementById("home-message-badge");
    if (homeMsgBadge) {
      homeMsgBadge.textContent = count > 99 ? "99+" : String(count);
      homeMsgBadge.classList.toggle("hidden", count === 0);
    }
    const messageNotification = document.getElementById("message-notification");
    document.getElementById("message-notification-text").textContent = count === 1 ? "1 okunmamış mesajınız bulunuyor." : `${count} okunmamış mesajınız bulunuyor.`;
    if (!count && messageNotification.open) messageNotification.close();
    if (hasNewUnread && count && !messageNotification.open) messageNotification.showModal();
    state.waDirectConversations = directData.conversations || [];
    state.waGroups = groupData.groups || [];
    state.waGroupsFetched = true;
    renderTeacherGroupsList(state.waGroups);
    renderWaChatList();
    if (refreshOpenThread) {
      if (state.activeChatType === "group" && state.activeChatGroupId) {
        await loadGroupConversation(state.activeChatGroupId, false, true);
      } else if (state.activeChatType === "direct" && state.currentMessageTeacherId && state.waDirectConversations.some((item) => Number(item.teacher_id) === Number(state.currentMessageTeacherId))) {
        await loadTeacherConversation(state.currentMessageTeacherId, false, true);
      }
    }
  } catch (error) { root.innerHTML = `<p class='text-secondary'>${escapeHtml(error.message)}</p>`; }
}

window.openTeacherMessages = () => {
  const notification = document.getElementById("message-notification");
  if (notification?.open) notification.close();
  document.querySelector('.tab-btn[data-tab="tab-messages"]')?.click();
  document.getElementById("teacher-conversations-list")?.scrollIntoView({ behavior: "smooth", block: "center" });
};

window.loadTeacherConversation = async (teacherId, refreshList = true, silent = false) => {
  const thread = document.getElementById("direct-message-thread");
  const form = document.getElementById("direct-message-form");
  const shell = document.getElementById("wa-shell");
  if (!thread || !Number.isInteger(Number(teacherId))) return;
  const switched = state.activeChatType !== "direct" || Number(state.currentMessageTeacherId) !== Number(teacherId);
  state.activeChatType = "direct";
  state.activeChatGroupId = null;
  state.currentMessageTeacherId = Number(teacherId);
  shell?.classList.add("has-active-chat");
  if (switched && !silent) thread.innerHTML = "<div class='wa-empty-thread'><p>Mesajlar yükleniyor…</p></div>";
  try {
    const data = await api(`/api/teacher-messages/${Number(teacherId)}`);
    document.getElementById("direct-message-heading").textContent = data.teacher.name;
    document.getElementById("wa-active-subtitle").textContent = data.teacher.specialty || "Öğretmen · Birebir sohbet";
    const av = document.getElementById("wa-active-avatar");
    if (av) {
      av.innerHTML = teacherAvatarMarkup(data.teacher, "wa-header-avatar");
      av.classList.remove("hidden");
    }
    const actionsEl = document.getElementById("wa-active-actions");
    if (actionsEl) {
      actionsEl.innerHTML = `<button class="btn btn-secondary btn-sm" type="button" onclick="openTeacherProfile(${Number(data.teacher.id)})">Profili Aç</button>`;
    }
    document.getElementById("wa-attach-btn")?.classList.add("hidden");
    clearWaAttachment();
    document.getElementById("wa-event-toggle-btn")?.classList.add("hidden");
    document.getElementById("wa-event-composer")?.classList.add("hidden");
    document.getElementById("wa-date-hint")?.classList.add("hidden");
    const canMessage = data.teacher.role === "teacher" && data.teacher.status === "approved";
    form.classList.toggle("hidden", !canMessage);
    renderWaChatMessages(thread, data.messages || [], { isGroup: false, forceScroll: switched });
    if (!canMessage) {
      thread.insertAdjacentHTML("beforeend", "<p class='text-secondary'>Bu öğretmen hesabı şu anda aktif değil. Eski mesajları görüntüleyebilirsiniz.</p>");
    }
    renderWaChatList();
    if (refreshList) await loadTeacherConversations(false);
  } catch (error) {
    form.classList.add("hidden");
    document.getElementById("direct-message-heading").textContent = "Mesajlar";
    thread.innerHTML = `<div class="wa-empty-thread"><p>${escapeHtml(error.message)}</p></div>`;
  }
};

window.loadGroupConversation = async (groupId, refreshList = true, silent = false) => {
  const thread = document.getElementById("direct-message-thread");
  const form = document.getElementById("direct-message-form");
  const shell = document.getElementById("wa-shell");
  if (!thread || !Number.isInteger(Number(groupId))) return;
  const switched = state.activeChatType !== "group" || Number(state.activeChatGroupId) !== Number(groupId);
  state.activeChatType = "group";
  state.activeChatGroupId = Number(groupId);
  state.currentMessageTeacherId = null;
  shell?.classList.add("has-active-chat");
  if (switched && !silent) thread.innerHTML = "<div class='wa-empty-thread'><p>Grup sohbeti yükleniyor…</p></div>";
  try {
    const data = await api(`/api/teacher-groups/${Number(groupId)}/messages`);
    const group = data.group;
    document.getElementById("direct-message-heading").textContent = group.name;
    document.getElementById("wa-active-subtitle").textContent = `${group.member_count} üye · ${group.auto_sync_events ? "Etkinlikler takvime otomatik eklenir" : "Otomatik takvim kapalı"}`;
    const av = document.getElementById("wa-active-avatar");
    if (av) {
      av.innerHTML = groupAvatarMarkup(group, "wa-header-avatar");
      av.classList.remove("hidden");
    }
    const actionsEl = document.getElementById("wa-active-actions");
    if (actionsEl) {
      actionsEl.innerHTML = `
        <button class="btn btn-secondary btn-sm wa-sync-toggle${group.auto_sync_events ? " is-on" : ""}" type="button" onclick="toggleGroupAutoSync(${group.id}, ${!group.auto_sync_events})">${group.auto_sync_events ? "📅 Oto-Takvim Açık" : "📅 Oto-Takvim Kapalı"}</button>
        <button class="btn btn-secondary btn-sm" type="button" onclick="openGroupMembersFromChat(${group.id})">Üyeler</button>
        <button class="btn btn-danger btn-sm" type="button" onclick="leaveTeacherGroup(${group.id})">Gruptan Çık</button>`;
    }
    document.getElementById("wa-attach-btn")?.classList.remove("hidden");
    document.getElementById("wa-event-toggle-btn")?.classList.remove("hidden");
    form.classList.remove("hidden");
    renderWaChatMessages(thread, data.messages || [], {
      isGroup: true,
      groupId: group.id,
      savedKeys: new Set(data.saved_event_keys || []),
      forceScroll: switched,
    });
    renderWaChatList();
    if (refreshList) await loadTeacherConversations(false);
  } catch (error) {
    form.classList.add("hidden");
    thread.innerHTML = `<div class="wa-empty-thread"><p>${escapeHtml(error.message)}</p></div>`;
  }
};

window.openGroupMembersFromChat = async (groupId) => {
  state.selectedTeacherGroupId = Number(groupId);
  state.groupViewMode = "members";
  document.querySelector('.tab-btn[data-tab="tab-groups"]')?.click();
  await loadTeacherGroups();
};

window.toggleGroupAutoSync = async (groupId, nextEnabled) => {
  try {
    const res = await api(`/api/teacher-groups/${Number(groupId)}/preferences`, "PUT", { auto_sync_events: Boolean(nextEnabled) });
    showAlert(res.message, "success");
    if (state.activeChatType === "group" && Number(state.activeChatGroupId) === Number(groupId)) {
      await loadGroupConversation(groupId, false, true);
    }
    if (!document.getElementById("tab-groups")?.classList.contains("hidden")) {
      await loadTeacherGroups();
    }
  } catch (error) { showAlert(error.message, "error"); }
};

window.syncGroupMessageEvent = async (groupId, messageId) => {
  try {
    const res = await api(`/api/teacher-groups/${Number(groupId)}/sync-event`, "POST", { message_id: Number(messageId) });
    showAlert(res.message, "success");
    loadEvents();
    if (state.activeChatType === "group" && Number(state.activeChatGroupId) === Number(groupId)) {
      await loadGroupConversation(groupId, false, true);
    }
    if (!document.getElementById("tab-groups")?.classList.contains("hidden") && Number(state.selectedTeacherGroupId) === Number(groupId)) {
      await loadGroupChatIntoContainer(groupId, "group-inline-thread", true);
    }
  } catch (error) { showAlert(error.message, "error"); }
};

window.clearWaAttachment = () => {
  state.waPendingAttachment = null;
  const input = document.getElementById("wa-attach-input");
  if (input) input.value = "";
  renderAttachmentPreviewBox(document.getElementById("wa-attachment-preview"), null, "");
};

document.getElementById("wa-attach-input")?.addEventListener("change", async (event) => {
  const file = event.target.files?.[0];
  if (!file) return;
  try {
    const att = await prepareGroupAttachment(file);
    state.waPendingAttachment = att;
    renderAttachmentPreviewBox(document.getElementById("wa-attachment-preview"), att, "clearWaAttachment()");
  } catch (error) {
    clearWaAttachment();
    showAlert(error.message || "Dosya hazırlanamadı.", "error");
  }
});

async function sendActiveChatMessage(options = {}) {
  const input = document.getElementById("direct-message-content");
  const content = options.content !== undefined ? options.content : input.value.trim();
  const isEvent = options.message_type === "event";
  const isGroup = state.activeChatType === "group" && state.activeChatGroupId;
  const attachment = isGroup && !isEvent ? state.waPendingAttachment : null;
  if (!isEvent && !content && !attachment) return;
  if (isGroup) {
    const res = await api(`/api/teacher-groups/${Number(state.activeChatGroupId)}/messages`, "POST", {
      content,
      message_type: isEvent ? "event" : "text",
      event_title: options.event_title || "",
      event_date: options.event_date || "",
      event_time: options.event_time || "",
      attachment: attachment ? { name: attachment.name, mime: attachment.mime, data_base64: attachment.data_base64 } : null,
    });
    if (!isEvent) {
      input.value = "";
      input.style.height = "auto";
      clearWaAttachment();
    }
    document.getElementById("wa-date-hint")?.classList.add("hidden");
    await loadGroupConversation(state.activeChatGroupId, true, true);
    if (res.auto_synced) {
      showAlert(`Etkinlik paylaşıldı ve ${res.synced_members_count} üyenin takvimine otomatik eklendi.`, "success");
      loadEvents();
    }
    return;
  }
  if (!state.currentMessageTeacherId || !content) return;
  await api("/api/teacher-messages", "POST", { teacher_id: state.currentMessageTeacherId, content });
  input.value = "";
  input.style.height = "auto";
  await loadTeacherConversation(state.currentMessageTeacherId, true, true);
}

document.getElementById("direct-message-form")?.addEventListener("submit", async (event) => {
  event.preventDefault();
  const button = event.currentTarget.querySelector("button[type=submit]");
  button.disabled = true;
  try {
    await sendActiveChatMessage();
  } catch (error) { showAlert(error.message, "error"); }
  finally { button.disabled = false; }
});

document.getElementById("direct-message-content")?.addEventListener("input", (event) => {
  const el = event.currentTarget;
  el.style.height = "auto";
  el.style.height = `${Math.min(el.scrollHeight, 110)}px`;
  const hint = document.getElementById("wa-date-hint");
  if (!hint) return;
  if (state.activeChatType === "group") {
    const text = detectTurkishDateHint(el.value);
    hint.textContent = text;
    hint.classList.toggle("hidden", !text);
  } else {
    hint.classList.add("hidden");
  }
});

document.getElementById("direct-message-content")?.addEventListener("keydown", (event) => {
  if (event.key === "Enter" && !event.shiftKey) {
    event.preventDefault();
    document.getElementById("direct-message-form")?.requestSubmit();
  }
});

document.getElementById("wa-mobile-back")?.addEventListener("click", () => {
  document.getElementById("wa-shell")?.classList.remove("has-active-chat");
});

document.getElementById("wa-event-toggle-btn")?.addEventListener("click", () => {
  const panel = document.getElementById("wa-event-composer");
  panel?.classList.toggle("hidden");
  if (panel && !panel.classList.contains("hidden")) {
    document.getElementById("wa-event-title")?.focus();
  }
});

document.getElementById("wa-event-cancel-btn")?.addEventListener("click", () => {
  document.getElementById("wa-event-composer")?.classList.add("hidden");
});

document.getElementById("wa-event-send-btn")?.addEventListener("click", async () => {
  const title = document.getElementById("wa-event-title").value.trim();
  const evDate = document.getElementById("wa-event-date").value;
  const evTime = document.getElementById("wa-event-time").value;
  if (!title || !evDate) {
    showAlert("Etkinlik başlığı ve tarihi girin.", "error");
    return;
  }
  const btn = document.getElementById("wa-event-send-btn");
  btn.disabled = true;
  try {
    await sendActiveChatMessage({
      message_type: "event",
      event_title: title,
      event_date: evDate,
      event_time: evTime,
    });
    document.getElementById("wa-event-title").value = "";
    document.getElementById("wa-event-date").value = "";
    document.getElementById("wa-event-time").value = "";
    document.getElementById("wa-event-composer")?.classList.add("hidden");
  } catch (error) { showAlert(error.message, "error"); }
  finally { btn.disabled = false; }
});

document.querySelectorAll("[data-wa-filter]").forEach((btn) => {
  btn.addEventListener("click", () => {
    state.waFilter = btn.dataset.waFilter;
    document.querySelectorAll("[data-wa-filter]").forEach((b) => b.classList.toggle("is-active", b === btn));
    renderWaChatList();
  });
});

document.getElementById("wa-new-group-btn")?.addEventListener("click", () => {
  document.querySelector('.tab-btn[data-tab="tab-groups"]')?.click();
  const panel = document.getElementById("teacher-group-create-panel");
  if (panel) panel.open = true;
  document.getElementById("teacher-group-name")?.focus();
});

document.getElementById("wa-new-chat-btn")?.addEventListener("click", () => {
  const search = document.getElementById("wa-chat-search");
  search?.focus();
});

document.getElementById("wa-chat-search")?.addEventListener("input", (event) => {
  state.waSearchQuery = event.currentTarget.value;
  renderWaChatList();
  const resultsEl = document.getElementById("wa-teacher-search-results");
  if (!resultsEl) return;
  const q = state.waSearchQuery.trim();
  if (state.waSearchTimer) clearTimeout(state.waSearchTimer);
  if (q.length < 2) {
    resultsEl.classList.add("hidden");
    resultsEl.innerHTML = "";
    return;
  }
  state.waSearchTimer = setTimeout(async () => {
    try {
      const data = await api(`/api/search/teachers?q=${encodeURIComponent(q)}`);
      const teachers = data.teachers || [];
      if (!teachers.length) {
        resultsEl.classList.add("hidden");
        resultsEl.innerHTML = "";
        return;
      }
      resultsEl.innerHTML = `<div class="wa-search-section-label">Yeni sohbet başlat</div>` + teachers.map((teacher) => `
        <button class="wa-chat-item" type="button" onclick="startWaDirectChat(${teacher.id})">
          ${teacherAvatarMarkup(teacher, "wa-item-avatar")}
          <span class="wa-chat-item-body">
            <span class="wa-chat-item-top"><strong>${escapeHtml(teacher.name)}</strong></span>
            <span class="wa-chat-item-bottom"><small>${escapeHtml(teacher.specialty || "Öğretmen")}</small></span>
          </span>
        </button>`).join("");
      resultsEl.classList.remove("hidden");
    } catch (_) {}
  }, 240);
});

window.startWaDirectChat = async (teacherId) => {
  const search = document.getElementById("wa-chat-search");
  const resultsEl = document.getElementById("wa-teacher-search-results");
  if (search) search.value = "";
  state.waSearchQuery = "";
  if (resultsEl) {
    resultsEl.classList.add("hidden");
    resultsEl.innerHTML = "";
  }
  await loadTeacherConversation(Number(teacherId));
};

window.openMutualGroup = async (groupId) => {
  document.getElementById("teacher-profile-dialog")?.close();
  state.activeChatType = "group";
  state.activeChatGroupId = Number(groupId);
  document.querySelector('.tab-btn[data-tab="tab-messages"]')?.click();
  await loadGroupConversation(groupId);
};

window.openTeacherProfile = async (teacherId) => {
  if (!state.user) return showAlert("Öğretmen profillerini görmek için giriş yapın.", "error");
  const dialog = document.getElementById("teacher-profile-dialog");
  const content = document.getElementById("teacher-profile-content");
  document.getElementById("site-search-results").classList.add("hidden");
  content.innerHTML = "<p class='text-secondary'>Profil yükleniyor…</p>";
  if (!dialog.open) dialog.showModal();
  try {
    const profile = await api(`/api/teachers/${teacherId}/profile`);
    const teacher = profile.teacher;
    document.getElementById("teacher-profile-title").textContent = teacher.name;
    const isOwnProfile = Number(teacher.id) === Number(state.user?.id);
    const friends = Array.isArray(profile.friends) ? profile.friends : [];
    const mutualFriends = Array.isArray(profile.mutual_friends) ? profile.mutual_friends : [];
    const mutualGroups = Array.isArray(profile.mutual_groups) ? profile.mutual_groups : [];
    const renderFriendChips = (items, emptyText) => items.length
      ? `<div class="teacher-profile-friends-list">${items.map((f) => `<button type="button" class="teacher-friend-chip" onclick="openTeacherProfile(${f.id})">${f.profile_image ? `<img src="${escapeHtml(f.profile_image)}" alt="">` : `<span>${escapeHtml((f.name || "Ö").slice(0, 1).toLocaleUpperCase("tr-TR"))}</span>`}<span>${escapeHtml(f.name)}</span></button>`).join("")}</div>`
      : `<p class="text-secondary">${emptyText}</p>`;
    const mutualHtml = isOwnProfile ? "" : `
      <div class="teacher-profile-mutual-grid">
        <section class="teacher-profile-friends teacher-profile-mutual-friends">
          <h3>Ortak Arkadaşlarımız (${mutualFriends.length})</h3>
          ${renderFriendChips(mutualFriends, "Ortak arkadaşınız bulunmuyor.")}
        </section>
        <section class="teacher-profile-friends teacher-profile-mutual-groups">
          <h3>Ortak Gruplarımız (${mutualGroups.length})</h3>
          ${mutualGroups.length ? `<div class="teacher-profile-friends-list">${mutualGroups.map((g) => `<button type="button" class="teacher-friend-chip teacher-group-chip" onclick="openMutualGroup(${g.id})">${g.group_image ? `<img src="${escapeHtml(g.group_image)}" alt="">` : `<span class="teacher-group-chip-avatar">${escapeHtml((g.name || "G").slice(0, 1).toLocaleUpperCase("tr-TR"))}</span>`}<span>${escapeHtml(g.name)}</span><small>(${Number(g.member_count || 0)})</small></button>`).join("")}</div>` : `<p class="text-secondary">Ortak grubunuz bulunmuyor.</p>`}
        </section>
      </div>`;
    const friendsHtml = `<section class="teacher-profile-friends"><h3>Arkadaşları (${friends.length})</h3>${renderFriendChips(friends, "Henüz arkadaşı yok.")}</section>`;
    const metaText = [teacher.specialty, teacher.institution].filter(Boolean).join(" · ");
    const bioHtml = teacher.bio ? `<p class="teacher-profile-summary-bio">${escapeHtml(teacher.bio)}</p>` : "";
    const linksHtml = renderProfileLinksBar(teacher.profile_links);
    content.innerHTML = `<div class="teacher-profile-summary">${teacher.profile_image ? `<img class="profile-photo" src="${escapeHtml(teacher.profile_image)}" alt="${escapeHtml(teacher.name)} profil fotoğrafı">` : `<div class="teacher-profile-placeholder" aria-hidden="true">${escapeHtml((teacher.name || "Ö").slice(0, 1).toLocaleUpperCase("tr-TR"))}</div>`}<div><h3>${escapeHtml(teacher.name)}</h3><p>${escapeHtml(teacher.specialty || "Branş belirtilmemiş")}</p><p>${escapeHtml(teacher.institution || "Kurum belirtilmemiş")}</p>${bioHtml}${linksHtml}</div></div>${metaText ? `<p class="text-secondary" style="font-size:12px;margin:4px 0 8px;">${escapeHtml(metaText)}</p>` : ""}${teacherProfileActions(profile)}${mutualHtml}${friendsHtml}<section class="teacher-profile-events"><h3>Paylaşılan Etkinlik Takvimi</h3><div id="teacher-profile-event-list"><p class="text-secondary">Takvim yükleniyor…</p></div></section><section id="teacher-profile-ai-contents" class="teacher-profile-events hidden"><h3>AI İçerikler</h3><div id="teacher-profile-ai-content-list"></div></section>`;
    state.teacherProfileCalendarMonth = new Date(new Date().getFullYear(), new Date().getMonth(), 1);
    await loadTeacherProfileEvents(teacherId);
  } catch (error) {
    content.innerHTML = `<p class="text-secondary">${escapeHtml(error.message)}</p>`;
  }
};

async function loadTeacherProfileEvents(teacherId) {
  const list = document.getElementById("teacher-profile-event-list");
  if (!list) return;
  list.innerHTML = "<p class='text-secondary'>Etkinlikler yükleniyor…</p>";
  try {
    const data = await api(`/api/teachers/${teacherId}/events`);
    state.teacherProfileCalendarEvents = data.events;
    renderTeacherProfileCalendar();
  } catch (error) { list.innerHTML = `<p class='text-secondary'>${escapeHtml(error.message)}</p>`; }
}

function renderPublicAIContents(root, teacherName, contents) {
  if (!contents.length) {
    root.innerHTML = `<p class="text-secondary">${escapeHtml(teacherName)} henüz AI içeriği paylaşmamış.</p>`;
    return;
  }
  root.innerHTML = contents.map((item) => `<article class="public-ai-content"><h4>${escapeHtml(item.title)}</h4>${item.description ? `<p>${escapeHtml(item.description)}</p>` : ""}<a class="btn btn-secondary btn-sm" href="${escapeHtml(item.url)}" target="_blank" rel="noopener noreferrer">İçeriği Aç ↗</a></article>`).join("");
}

async function loadPublicAIContents(teacherId, root) {
  if (!root) return;
  root.innerHTML = "<p class='text-secondary'>AI içerikler yükleniyor…</p>";
  try {
    const data = await api(`/api/teachers/${Number(teacherId)}/ai-contents`);
    renderPublicAIContents(root, data.teacher.name, data.contents || []);
  } catch (error) { root.innerHTML = `<p class='text-secondary'>${escapeHtml(error.message)}</p>`; }
}

window.toggleProfileAIContents = async (teacherId) => {
  const section = document.getElementById("teacher-profile-ai-contents");
  if (!section) return;
  const opening = section.classList.contains("hidden");
  section.classList.toggle("hidden", !opening);
  if (opening) {
    await loadPublicAIContents(teacherId, document.getElementById("teacher-profile-ai-content-list"));
    section.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }
};

window.showTeacherAIContents = async (teacherId) => {
  const list = document.getElementById(`teacher-ai-contents-${teacherId}`);
  if (!list) return;
  const opening = list.classList.contains("hidden");
  list.classList.toggle("hidden", !opening);
  if (opening) await loadPublicAIContents(teacherId, list);
};

function renderTeacherProfileCalendar() {
  const list = document.getElementById("teacher-profile-event-list");
  if (!list) return;
  const month = state.teacherProfileCalendarMonth;
  const firstWeekday = (new Date(month.getFullYear(), month.getMonth(), 1).getDay() + 6) % 7;
  const daysInMonth = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  const cells = Array.from({ length: firstWeekday }, () => '<div class="teacher-calendar-day is-empty" aria-hidden="true"></div>');
  for (let day = 1; day <= daysInMonth; day += 1) {
    const key = `${month.getFullYear()}-${String(month.getMonth() + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
    const events = state.teacherProfileCalendarEvents.filter((event) => String(event.event_date).slice(0, 10) === key);
    cells.push(`<div class="teacher-calendar-day${events.length ? " has-event" : ""}"><span class="teacher-calendar-date">${day}</span>${events.map((event) => `<button class="teacher-calendar-event" type="button" title="${escapeHtml(event.title)} ayrıntılarını aç" onclick="showTeacherProfileEvent(${Number(event.id)})">${escapeHtml(event.title)}</button>`).join("")}</div>`);
  }
  list.innerHTML = `<div class="teacher-calendar-heading"><button class="btn btn-secondary btn-sm" type="button" aria-label="Önceki ay" onclick="changeTeacherProfileMonth(-1)">‹</button><strong>${month.toLocaleDateString("tr-TR", { month: "long", year: "numeric" })}</strong><button class="btn btn-secondary btn-sm" type="button" aria-label="Sonraki ay" onclick="changeTeacherProfileMonth(1)">›</button></div><div class="teacher-calendar-grid teacher-calendar-weekdays">${["Pzt", "Sal", "Çar", "Per", "Cum", "Cmt", "Paz"].map((day) => `<span>${day}</span>`).join("")}</div><div class="teacher-calendar-grid">${cells.join("")}</div><div id="teacher-profile-event-detail" class="teacher-profile-event-detail hidden" aria-live="polite"></div>${state.teacherProfileCalendarEvents.length ? "" : "<p class='text-secondary'>Bu öğretmen henüz etkinlik paylaşmamış.</p>"}`;
}

window.showTeacherProfileEvent = (eventId) => {
  const event = state.teacherProfileCalendarEvents.find((item) => Number(item.id) === Number(eventId));
  const detail = document.getElementById("teacher-profile-event-detail");
  if (!event || !detail) return;
  const eventDate = event.event_date ? new Date(`${String(event.event_date).slice(0, 10)}T00:00:00`).toLocaleDateString("tr-TR", { day: "numeric", month: "long", year: "numeric" }) : "Tarihsiz bilgi";
  detail.innerHTML = `<strong>${escapeHtml(event.title)}</strong><p>${eventDate}</p><p>${eventDescriptionMarkup(event.description || "Etkinlik açıklaması eklenmemiş.")}</p>`;
  detail.classList.remove("hidden");
  detail.scrollIntoView({ behavior: "smooth", block: "nearest" });
};

window.changeTeacherProfileMonth = (offset) => {
  state.teacherProfileCalendarMonth = new Date(state.teacherProfileCalendarMonth.getFullYear(), state.teacherProfileCalendarMonth.getMonth() + offset, 1);
  renderTeacherProfileCalendar();
};

window.toggleProfileTeacherFollow = async (teacherId, following) => {
  try {
    if (following) await api(`/api/teachers/follow/${teacherId}`, "DELETE");
    else await api("/api/teachers/follow", "POST", { teacher_id: teacherId });
    await openTeacherProfile(teacherId);
  } catch (error) { showAlert(error.message, "error"); }
};

window.sendTeacherFriendRequest = async (teacherId) => {
  try { const result = await api("/api/teachers/friends", "POST", { teacher_id: teacherId }); showAlert(result.message, "success"); await openTeacherProfile(teacherId); await loadTeacherFriendRequests(); await loadTeacherFriends(); }
  catch (error) { showAlert(error.message, "error"); }
};
window.respondTeacherFriendRequest = async (teacherId, action) => {
  try { const result = await api(`/api/teachers/friends/${teacherId}`, "PUT", { action }); showAlert(result.message, "success"); await loadTeacherFriendRequests(); await loadTeacherFriends(); await openTeacherProfile(teacherId); }
  catch (error) { showAlert(error.message, "error"); }
};
window.removeTeacherFriend = async (teacherId) => {
  try { await api(`/api/teachers/friends/${teacherId}`, "DELETE"); showAlert("Arkadaşlık isteği veya bağlantısı kaldırıldı.", "success"); await openTeacherProfile(teacherId); await loadTeacherFriendRequests(); await loadTeacherFriends(); }
  catch (error) { showAlert(error.message, "error"); }
};

async function loadTeacherFriendRequests() {
  const root = document.getElementById("teacher-friend-requests");
  if (!root || state.user?.role !== "teacher") return;
  try {
    const data = await api("/api/teacher-friend-requests");
    const requestIds = data.requests.map((teacher) => Number(teacher.id));
    if (state.friendRequestIds !== null) {
      const newRequests = requestIds.filter((id) => !state.friendRequestIds.includes(id));
      if (newRequests.length) showAlert(newRequests.length === 1 ? "Yeni bir arkadaşlık isteğiniz var." : `${newRequests.length} yeni arkadaşlık isteğiniz var.`, "success");
    }
    state.friendRequestIds = requestIds;
    const notification = document.getElementById("friend-request-notification");
    const notificationText = document.getElementById("friend-request-notification-text");
    notificationText.textContent = requestIds.length === 1 ? "Yeni bir arkadaşlık isteğiniz var." : `${requestIds.length} bekleyen arkadaşlık isteğiniz var.`;
    notification.classList.toggle("hidden", requestIds.length === 0);
    root.innerHTML = data.requests.length ? data.requests.map((teacher) => `<div class="teacher-friend-request"><div><strong>${escapeHtml(teacher.name)}</strong><small>${escapeHtml(teacher.specialty || "Öğretmen")}</small></div><button class="btn btn-primary btn-sm" type="button" onclick="respondTeacherFriendRequest(${teacher.id},'accept')">Kabul Et</button><button class="btn btn-secondary btn-sm" type="button" onclick="respondTeacherFriendRequest(${teacher.id},'decline')">Reddet</button></div>`).join("") : "<p class='text-secondary'>Bekleyen arkadaşlık isteği yok.</p>";
  } catch (error) { root.innerHTML = `<p class='text-secondary'>${escapeHtml(error.message)}</p>`; }
}

async function loadTeacherFriends() {
  const root = document.getElementById("teacher-friends-list");
  if (!root || state.user?.role !== "teacher") return;
  try {
    const data = await api("/api/teacher-friends");
    state.friendsLoaded = true;
    root.innerHTML = data.friends.length ? data.friends.map((teacher) => `<div class="teacher-friend-card">${teacherAvatarMarkup(teacher)}<div class="teacher-friend-copy"><strong>${escapeHtml(teacher.name)}</strong><small>${escapeHtml(teacher.specialty || "Öğretmen")}</small></div><div class="teacher-friend-actions"><button class="btn btn-secondary btn-sm" type="button" onclick="openTeacherProfile(${teacher.id})">Profili Aç</button><button class="btn btn-secondary btn-sm" type="button" onclick="openTeacherMessage(${teacher.id})">Mesaj Gönder</button><button class="btn btn-secondary btn-sm" type="button" onclick="toggleTeacherFollow(${teacher.id}, true)">Takibi Bırak</button><button class="btn btn-secondary btn-sm" type="button" onclick="toggleTeacherFriend(${teacher.id},'remove')">Arkadaşlıktan Çıkar</button></div></div>`).join("") : "<p class='text-secondary'>Henüz arkadaş eklemediniz. Ayın Öğretmenleri listesinden arkadaşlık isteği gönderebilirsiniz.</p>";
  } catch (error) { root.innerHTML = `<p class='text-secondary'>${escapeHtml(error.message)}</p>`; }
}

function renderTeacherGroupsList(groups = state.waGroups) {
  const root = document.getElementById("teacher-groups-list");
  if (!root) return;
  root.innerHTML = groups.length ? groups.map((group) => {
    const preview = group.last_message
      ? `${group.last_sender_name ? `${group.last_sender_name.split(/\s+/)[0]}: ` : ""}${group.last_message_type === "event" ? "📅 " : ""}${group.last_message}`
      : `${group.member_count} üye${group.is_owner ? " · Yönetici" : ""}`;
    const unread = Number(group.unread_count || 0);
    return `
      <button class="wa-chat-item${Number(group.id) === Number(state.selectedTeacherGroupId) ? " is-active" : ""}" type="button" onclick="openTeacherGroup(${group.id})">
        ${groupAvatarMarkup(group)}
        <span class="wa-chat-item-body">
          <span class="wa-chat-item-top"><strong>${escapeHtml(group.name)}</strong><time>${escapeHtml(waFormatChatListTime(group.last_message_at || group.created_at))}</time></span>
          <span class="wa-chat-item-bottom"><small>${escapeHtml(preview)}</small>${unread ? `<span class="wa-unread-count">${unread}</span>` : ""}</span>
        </span>
      </button>`;
  }).join("") : "<p class='text-secondary'>Henüz grubunuz yok. Bir grup oluşturun veya başka bir öğretmenden gruba eklemesini isteyin.</p>";
}

async function selectInitialTeacherGroup(groups = state.waGroups) {
  state.groupsLoaded = true;
  const selected = groups.find((group) => Number(group.id) === Number(state.selectedTeacherGroupId)) || groups[0];
  if (selected) {
    state.selectedTeacherGroupId = Number(selected.id);
    renderTeacherGroupsList(groups);
    await loadTeacherGroupDetail(selected.id, false);
  } else {
    state.selectedTeacherGroupId = null;
    renderTeacherGroupsList(groups);
    const detail = document.getElementById("teacher-group-detail");
    if (detail) detail.innerHTML = "<p class='text-secondary'>Bir grubu açın veya yeni grup oluşturun.</p>";
  }
}

async function loadTeacherGroups() {
  const root = document.getElementById("teacher-groups-list");
  if (!root || state.user?.role !== "teacher") return;
  try {
    const data = await api("/api/teacher-groups");
    const groups = data.groups || [];
    state.waGroups = groups;
    state.waGroupsFetched = true;
    await selectInitialTeacherGroup(groups);
  } catch (error) { root.innerHTML = `<p class='text-secondary'>${escapeHtml(error.message)}</p>`; }
}

async function loadTeacherColleagues(specialty = null) {
  const categories = document.getElementById("teacher-specialty-list");
  const list = document.getElementById("teacher-colleagues-list");
  if (!categories || !list || state.user?.role !== "teacher") return;
  const requestSeq = ++state.teacherColleagueRequestSeq;
  try {
    const query = specialty === null ? "" : `?branch=${encodeURIComponent(specialty)}`;
    const data = await api(`/api/teacher-colleagues${query}`);
    if (requestSeq !== state.teacherColleagueRequestSeq) return;
    state.colleaguesLoaded = true;
    const selected = specialty === null ? data.selected_specialty : specialty;
    state.selectedTeacherSpecialty = selected;
    categories.innerHTML = `<button class="teacher-specialty-button${selected === "__all__" ? " is-active" : ""}" type="button" data-teacher-specialty="__all__">Tüm Branşlar</button>${data.specialties.map((item) => `<button class="teacher-specialty-button${item.toLocaleLowerCase("tr-TR") === String(selected).toLocaleLowerCase("tr-TR") ? " is-active" : ""}" type="button" data-teacher-specialty="${escapeHtml(item)}">${escapeHtml(item)}</button>`).join("")}`;
    categories.querySelectorAll("[data-teacher-specialty]").forEach((button) => {
      button.addEventListener("click", () => loadTeacherColleagues(button.dataset.teacherSpecialty));
    });
    document.getElementById("teacher-colleagues-heading").textContent = selected === "__all__" ? "Tüm branşlardan öğretmenler" : `${selected} zümresi`;
    list.innerHTML = data.teachers.length ? data.teachers.map((teacher) => `<div class="teacher-colleague-card">${teacherAvatarMarkup(teacher)}<div class="teacher-friend-copy"><button class="teacher-colleague-name" type="button" onclick="openTeacherProfile(${teacher.id})">${escapeHtml(teacher.name)}</button><small>${escapeHtml([teacher.specialty, teacher.institution].filter(Boolean).join(" · ") || "Öğretmen")}</small></div>${Number(teacher.id) === Number(state.user.id) ? `<span class="text-secondary">Siz</span>` : teacher.status === "pending" ? `<span class="text-secondary">Onay bekliyor</span>` : `<div class="teacher-friend-actions"><button class="btn btn-secondary btn-sm" type="button" onclick="openTeacherProfile(${teacher.id})">Profili Aç</button><button class="btn btn-primary btn-sm" type="button" onclick="openTeacherMessage(${teacher.id})">Mesaj Gönder</button></div>`}</div>`).join("") : "<p class='text-secondary'>Bu branşta henüz öğretmen bulunmuyor.</p>";
  } catch (error) {
    if (requestSeq !== state.teacherColleagueRequestSeq) return;
    categories.innerHTML = `<p class='text-secondary'>${escapeHtml(error.message)}</p>`;
    list.innerHTML = `<p class='text-secondary'>${escapeHtml(error.message)}</p>`;
  }
}

window.openTeacherGroup = async (groupId) => {
  state.selectedTeacherGroupId = Number(groupId);
  renderTeacherGroupsList(state.waGroups);
  await loadTeacherGroupDetail(groupId, false);
};

window.setGroupDetailMode = async (groupId, mode) => {
  state.groupViewMode = mode === "members" ? "members" : "chat";
  await loadTeacherGroupDetail(groupId, false);
};

async function loadGroupChatIntoContainer(groupId, containerId, silent = false) {
  const thread = document.getElementById(containerId);
  if (!thread) return;
  if (!silent) thread.innerHTML = "<div class='wa-empty-thread'><p>Grup sohbeti yükleniyor…</p></div>";
  try {
    const data = await api(`/api/teacher-groups/${Number(groupId)}/messages`);
    renderWaChatMessages(thread, data.messages || [], {
      isGroup: true,
      groupId: Number(groupId),
      savedKeys: new Set(data.saved_event_keys || []),
      forceScroll: !silent,
    });
    return data;
  } catch (error) {
    thread.innerHTML = `<div class="wa-empty-thread"><p>${escapeHtml(error.message)}</p></div>`;
    return null;
  }
}

window.clearInlineGroupAttachment = (groupId) => {
  delete state.groupInlineAttachments[Number(groupId)];
  const input = document.getElementById(`group-inline-attach-input-${Number(groupId)}`);
  if (input) input.value = "";
  renderAttachmentPreviewBox(document.getElementById(`group-inline-attach-preview-${Number(groupId)}`), null, "");
};

window.handleInlineGroupAttach = async (groupId, inputEl) => {
  const file = inputEl?.files?.[0];
  if (!file) return;
  try {
    const att = await prepareGroupAttachment(file);
    state.groupInlineAttachments[Number(groupId)] = att;
    renderAttachmentPreviewBox(
      document.getElementById(`group-inline-attach-preview-${Number(groupId)}`),
      att,
      `clearInlineGroupAttachment(${Number(groupId)})`
    );
  } catch (error) {
    clearInlineGroupAttachment(groupId);
    showAlert(error.message || "Dosya hazırlanamadı.", "error");
  }
};

window.sendInlineGroupMessage = async (event, groupId, options = {}) => {
  if (event) event.preventDefault();
  const input = document.getElementById(`group-inline-input-${groupId}`);
  const isEvent = options.message_type === "event";
  const content = options.content !== undefined ? options.content : (input?.value.trim() || "");
  const attachment = !isEvent ? state.groupInlineAttachments[Number(groupId)] : null;
  if (!isEvent && !content && !attachment) return;
  const submitBtn = input?.closest("form")?.querySelector("button[type=submit]");
  if (submitBtn) submitBtn.disabled = true;
  try {
    const res = await api(`/api/teacher-groups/${Number(groupId)}/messages`, "POST", {
      content,
      message_type: isEvent ? "event" : "text",
      event_title: options.event_title || "",
      event_date: options.event_date || "",
      event_time: options.event_time || "",
      attachment: attachment ? { name: attachment.name, mime: attachment.mime, data_base64: attachment.data_base64 } : null,
    });
    if (!isEvent && input) {
      input.value = "";
      input.style.height = "auto";
      clearInlineGroupAttachment(groupId);
    }
    document.getElementById(`group-inline-hint-${groupId}`)?.classList.add("hidden");
    await loadGroupChatIntoContainer(groupId, "group-inline-thread", true);
    loadTeacherConversations(false);
    if (res.auto_synced) {
      showAlert(`Etkinlik paylaşıldı ve ${res.synced_members_count} üyenin takvimine otomatik eklendi.`, "success");
      loadEvents();
    }
  } catch (error) {
    showAlert(error.message, "error");
  } finally {
    if (submitBtn) submitBtn.disabled = false;
  }
};

function buildGroupDetailHeaderHtml(group, memberCount, autoSync, mode) {
  const isOwner = Boolean(group.is_owner);
  return `
    <header class="wa-group-detail-header">
      <div class="wa-group-detail-title">
        ${groupAvatarMarkup(group, "wa-header-avatar")}
        <div>
          <h2>${escapeHtml(group.name)}</h2>
          <p class="text-secondary">${memberCount} üye · ${escapeHtml(group.description || "Grup sohbeti ve etkinlik paylaşımı")}</p>
        </div>
      </div>
      <div class="wa-group-header-controls">
        <div class="wa-mode-switch" role="tablist">
          <button type="button" class="wa-mode-btn${mode === "chat" ? " is-active" : ""}" onclick="setGroupDetailMode(${group.id}, 'chat')">Sohbet</button>
          <button type="button" class="wa-mode-btn${mode === "members" ? " is-active" : ""}" onclick="setGroupDetailMode(${group.id}, 'members')">Üyeler (${memberCount})</button>
        </div>
        <button class="btn btn-secondary btn-sm wa-sync-toggle${autoSync ? " is-on" : ""}" type="button" onclick="toggleGroupAutoSync(${group.id}, ${!autoSync})">${autoSync ? "📅 Oto-Takvim Açık" : "📅 Oto-Takvim Kapalı"}</button>
        <button class="btn btn-danger btn-sm" type="button" onclick="leaveTeacherGroup(${group.id})">Gruptan Çık</button>
        ${isOwner ? `<button class="btn btn-danger btn-sm" type="button" onclick="deleteTeacherGroup(${group.id})">Grubu Sil</button>` : ""}
      </div>
    </header>`;
}

async function loadTeacherGroupDetail(groupId, refreshGroups = true) {
  const root = document.getElementById("teacher-group-detail");
  if (!root) return;
  try {
    const mode = state.groupViewMode === "members" ? "members" : "chat";
    const groupMeta = state.waGroups.find((g) => Number(g.id) === Number(groupId));

    if (mode === "chat") {
      if (groupMeta) {
        renderGroupChatShell(root, groupMeta, Number(groupMeta.member_count || 0), Boolean(groupMeta.auto_sync_events ?? true));
      }
      const msgData = await api(`/api/teacher-groups/${Number(groupId)}/messages`);
      const group = msgData.group;
      renderGroupChatShell(root, group, Number(group.member_count || 0), Boolean(group.auto_sync_events));
      const thread = document.getElementById("group-inline-thread");
      renderWaChatMessages(thread, msgData.messages || [], {
        isGroup: true,
        groupId: Number(group.id),
        savedKeys: new Set(msgData.saved_event_keys || []),
        forceScroll: true,
      });
      if (refreshGroups) await loadTeacherGroups();
      else loadTeacherConversations(false);
      return;
    }

    const data = await api(`/api/teacher-groups/${Number(groupId)}`);
    const group = data.group;
    const isOwner = Boolean(group.is_owner);
    const isAdmin = Boolean(group.is_admin || isOwner);
    const members = data.members || [];
    const autoSync = groupMeta ? Boolean(groupMeta.auto_sync_events) : Boolean(group.auto_sync_events);
    const headerHtml = buildGroupDetailHeaderHtml(group, members.length, autoSync, "members");
    const settingsHtml = isAdmin ? `
      <section class="wa-group-settings-card">
        <h3>Grup İkonu ve Bilgileri</h3>
        <div class="wa-group-photo-row">
          ${groupAvatarMarkup(group, "wa-group-settings-avatar")}
          <div class="wa-group-photo-actions">
            <label class="btn btn-secondary btn-sm wa-upload-label">
              <span>Resim Yükle</span>
              <input type="file" accept="image/*" hidden onchange="uploadGroupImage(${group.id}, this)">
            </label>
            ${group.group_image ? `<button class="btn btn-danger btn-sm" type="button" onclick="removeGroupImage(${group.id})">Resmi Kaldır</button>` : ""}
          </div>
        </div>
        <form class="wa-group-info-form" onsubmit="saveGroupInfo(event, ${group.id})">
          <div class="wa-group-info-fields">
            <input class="form-control" id="group-edit-name-${group.id}" maxlength="80" required value="${escapeHtml(group.name)}" placeholder="Grup adı">
            <input class="form-control" id="group-edit-desc-${group.id}" maxlength="300" value="${escapeHtml(group.description || "")}" placeholder="Grup açıklaması">
          </div>
          <button class="btn btn-primary btn-sm" type="submit">Bilgileri Kaydet</button>
        </form>
      </section>
      <hr>` : "";

    root.innerHTML = `${headerHtml}<div class="wa-group-members-panel">${settingsHtml}<h3>Üyeler (${members.length})</h3><div class="teacher-group-members">${members.map((teacher) => {
      const isSelf = Number(teacher.id) === Number(state.user.id);
      const memberIsOwner = Boolean(teacher.is_owner);
      const memberIsAdmin = Boolean(teacher.is_admin || memberIsOwner);
      const roleBadge = memberIsOwner
        ? '<span class="wa-role-badge is-owner">Grup Kurucusu</span>'
        : memberIsAdmin
          ? '<span class="wa-role-badge is-admin">Grup Yöneticisi</span>'
          : "";
      const roleBtn = isAdmin && !memberIsOwner
        ? `<button class="btn btn-secondary btn-sm" type="button" onclick="toggleGroupMemberRole(${group.id},${teacher.id},'${memberIsAdmin ? "member" : "admin"}')">${memberIsAdmin ? "Yöneticiliği Al" : "Yönetici Yap"}</button>`
        : "";
      const removeBtn = isSelf
        ? `<button class="btn btn-danger btn-sm" type="button" onclick="leaveTeacherGroup(${group.id})">Gruptan Çık</button>`
        : (isAdmin && !memberIsOwner && (isOwner || !memberIsAdmin))
          ? `<button class="btn btn-secondary btn-sm" type="button" onclick="removeTeacherFromGroup(${group.id},${teacher.id})">Çıkar</button>`
          : "";
      return `<div class="teacher-group-member">${teacherAvatarMarkup(teacher)}<div class="teacher-friend-copy"><strong>${escapeHtml(teacher.name)} ${roleBadge}</strong><small>${escapeHtml([teacher.specialty, teacher.institution].filter(Boolean).join(" · ") || "Öğretmen")}</small></div><div class="wa-member-actions">${roleBtn}${removeBtn}</div></div>`;
    }).join("")}</div>${isAdmin ? `<hr><h3>Öğretmen Ekle</h3><form class="teacher-group-search-form" onsubmit="searchTeachersForGroup(event,${group.id})"><label class="form-label" for="teacher-group-search-${group.id}">Ad, kullanıcı adı veya branş ara</label><div class="teacher-group-search-row"><input class="form-control" id="teacher-group-search-${group.id}" maxlength="80" required placeholder="Öğretmen ara"><button class="btn btn-secondary" type="submit">Ara</button></div></form><div id="teacher-group-search-results" class="teacher-group-search-results"></div>` : ""}</div>`;
    if (refreshGroups) await loadTeacherGroups();
  } catch (error) { root.innerHTML = `<p class='text-secondary'>${escapeHtml(error.message)}</p>`; }
}

function renderGroupChatShell(root, group, memberCount, autoSync) {
  const existingInput = document.getElementById(`group-inline-input-${group.id}`);
  if (existingInput) {
    const header = root.querySelector(".wa-group-detail-header");
    if (header) header.outerHTML = buildGroupDetailHeaderHtml(group, memberCount, autoSync, "chat");
    return;
  }
  const headerHtml = buildGroupDetailHeaderHtml(group, memberCount, autoSync, "chat");
  root.innerHTML = `
    ${headerHtml}
    <div class="wa-inline-chat-wrap">
      <div id="group-inline-thread" class="wa-thread wa-inline-thread" aria-live="polite"><div class="wa-empty-thread"><p>Grup sohbeti yükleniyor…</p></div></div>
      <div id="group-inline-event-box-${group.id}" class="wa-event-composer hidden">
        <div class="wa-event-composer-grid">
          <input id="group-inline-ev-title-${group.id}" class="form-control" type="text" maxlength="140" placeholder="Etkinlik başlığı (örn. Veli toplantısı)">
          <input id="group-inline-ev-date-${group.id}" class="form-control" type="date">
          <input id="group-inline-ev-time-${group.id}" class="form-control" type="time">
        </div>
        <div class="wa-event-composer-actions">
          <span class="text-secondary">Gruptaki üyelerin takvimine otomatik eklenir.</span>
          <button class="btn btn-secondary btn-sm" type="button" onclick="document.getElementById('group-inline-event-box-${group.id}').classList.add('hidden')">İptal</button>
          <button class="btn btn-primary btn-sm" type="button" id="group-inline-ev-send-${group.id}">Etkinliği Paylaş</button>
        </div>
      </div>
      <div id="group-inline-hint-${group.id}" class="wa-date-hint hidden"></div>
      <div id="group-inline-attach-preview-${group.id}" class="wa-attachment-preview hidden"></div>
      <form class="wa-composer" onsubmit="sendInlineGroupMessage(event, ${group.id})">
        <label class="wa-icon-btn wa-composer-attach" title="Resim veya dosya ekle (GitHub · Resim ≤ 2 MB, Dosya ≤ 3 MB)">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m21.44 11.05-9.19 9.19a6 6 0 0 1-8.49-8.49l8.57-8.57A4 4 0 1 1 18 8.84l-8.59 8.57a2 2 0 0 1-2.83-2.83l8.49-8.48"/></svg>
          <input id="group-inline-attach-input-${group.id}" type="file" accept=".png,.jpg,.jpeg,.webp,.gif,.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.csv,.zip" hidden onchange="handleInlineGroupAttach(${group.id}, this)">
        </label>
        <button class="wa-icon-btn wa-composer-attach" type="button" title="Etkinlik paylaş ve takvime ekle" onclick="document.getElementById('group-inline-event-box-${group.id}').classList.toggle('hidden')"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 13V6a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h8"/><path d="M16 2v4M8 2v4M3 10h18M19 16v6M16 19h6"/></svg></button>
        <textarea id="group-inline-input-${group.id}" class="form-control wa-input" rows="1" maxlength="2000" placeholder="Gruba mesaj, resim, dosya veya tarihli duyuru gönderin…"></textarea>
        <button class="wa-send-btn" type="submit" aria-label="Gönder"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m22 2-7 20-4-9-9-4z"/><path d="M22 2 11 13"/></svg></button>
      </form>
    </div>`;
  const inlineInput = document.getElementById(`group-inline-input-${group.id}`);
  inlineInput?.addEventListener("input", () => {
    inlineInput.style.height = "auto";
    inlineInput.style.height = `${Math.min(inlineInput.scrollHeight, 110)}px`;
    const hintEl = document.getElementById(`group-inline-hint-${group.id}`);
    if (hintEl) {
      const text = detectTurkishDateHint(inlineInput.value);
      hintEl.textContent = text;
      hintEl.classList.toggle("hidden", !text);
    }
  });
  inlineInput?.addEventListener("keydown", (ev) => {
    if (ev.key === "Enter" && !ev.shiftKey) {
      ev.preventDefault();
      inlineInput.closest("form")?.requestSubmit();
    }
  });
  document.getElementById(`group-inline-ev-send-${group.id}`)?.addEventListener("click", async () => {
    const t = document.getElementById(`group-inline-ev-title-${group.id}`).value.trim();
    const d = document.getElementById(`group-inline-ev-date-${group.id}`).value;
    const tm = document.getElementById(`group-inline-ev-time-${group.id}`).value;
    if (!t || !d) { showAlert("Etkinlik başlığı ve tarihi girin.", "error"); return; }
    await sendInlineGroupMessage(null, group.id, { message_type: "event", event_title: t, event_date: d, event_time: tm });
    document.getElementById(`group-inline-event-box-${group.id}`)?.classList.add("hidden");
  });
}

window.searchTeachersForGroup = async (event, groupId) => {
  event.preventDefault();
  const input = document.getElementById(`teacher-group-search-${groupId}`);
  const results = document.getElementById("teacher-group-search-results");
  const query = input.value.trim();
  if (!query) return;
  results.innerHTML = "<p class='text-secondary'>Öğretmenler aranıyor…</p>";
  try {
    const data = await api(`/api/search/teachers?q=${encodeURIComponent(query)}`);
    results.innerHTML = data.teachers.length ? data.teachers.map((teacher) => `<div class="teacher-group-member">${teacherAvatarMarkup(teacher)}<div class="teacher-friend-copy"><strong>${escapeHtml(teacher.name)}</strong><small>${escapeHtml([teacher.specialty, teacher.institution].filter(Boolean).join(" · ") || "Öğretmen")}</small></div><button class="btn btn-primary btn-sm" type="button" onclick="addTeacherToGroup(${groupId},${teacher.id})">Gruba Ekle</button></div>`).join("") : "<p class='text-secondary'>Bu aramayla eşleşen öğretmen bulunamadı.</p>";
  } catch (error) { results.innerHTML = `<p class='text-secondary'>${escapeHtml(error.message)}</p>`; }
};

window.addTeacherToGroup = async (groupId, teacherId) => {
  try {
    const result = await api(`/api/teacher-groups/${groupId}/members`, "POST", { teacher_id: teacherId });
    showAlert(result.message, "success");
    await loadTeacherGroupDetail(groupId);
  } catch (error) { showAlert(error.message, "error"); }
};

window.removeTeacherFromGroup = async (groupId, teacherId) => {
  try {
    const result = await api(`/api/teacher-groups/${groupId}/members/${teacherId}`, "DELETE");
    showAlert(result.message, "success");
    await loadTeacherGroups();
    loadTeacherConversations(false);
  } catch (error) { showAlert(error.message, "error"); }
};

window.leaveTeacherGroup = async (groupId) => {
  if (!window.confirm("Bu gruptan çıkmak istediğinize emin misiniz?")) return;
  try {
    const result = await api(`/api/teacher-groups/${Number(groupId)}/members/${Number(state.user.id)}`, "DELETE");
    if (Number(state.selectedTeacherGroupId) === Number(groupId)) state.selectedTeacherGroupId = null;
    if (state.activeChatType === "group" && Number(state.activeChatGroupId) === Number(groupId)) {
      state.activeChatGroupId = null;
      state.activeChatType = "direct";
      document.getElementById("wa-shell")?.classList.remove("has-active-chat");
      document.getElementById("direct-message-form")?.classList.add("hidden");
      document.getElementById("direct-message-heading").textContent = "Sohbet seçin";
      document.getElementById("wa-active-subtitle").textContent = "Mesajlaşmak için soldan bir kişi veya grup seçin.";
      document.getElementById("wa-active-avatar")?.classList.add("hidden");
      document.getElementById("wa-active-actions").innerHTML = "";
    }
    showAlert(result.message, "success");
    await loadTeacherGroups();
    await loadTeacherConversations(false);
  } catch (error) { showAlert(error.message, "error"); }
};

window.toggleGroupMemberRole = async (groupId, teacherId, role) => {
  try {
    const result = await api(`/api/teacher-groups/${Number(groupId)}/members/${Number(teacherId)}`, "PUT", { role });
    showAlert(result.message, "success");
    await loadTeacherGroupDetail(groupId, false);
  } catch (error) { showAlert(error.message, "error"); }
};

window.uploadGroupImage = async (groupId, input) => {
  const file = input?.files && input.files[0];
  if (!file) return;
  try {
    const group_image = await compressGroupImageFile(file);
    const result = await api(`/api/teacher-groups/${Number(groupId)}`, "PUT", { group_image });
    showAlert(result.message, "success");
    await loadTeacherGroups();
    loadTeacherConversations(false);
  } catch (error) {
    showAlert(error.message || "Görsel yüklenemedi.", "error");
    if (input) input.value = "";
  }
};

window.removeGroupImage = async (groupId) => {
  try {
    const result = await api(`/api/teacher-groups/${Number(groupId)}`, "PUT", { group_image: "" });
    showAlert(result.message, "success");
    await loadTeacherGroups();
    loadTeacherConversations(false);
  } catch (error) { showAlert(error.message, "error"); }
};

window.saveGroupInfo = async (event, groupId) => {
  event.preventDefault();
  const name = document.getElementById(`group-edit-name-${groupId}`)?.value.trim() || "";
  const description = document.getElementById(`group-edit-desc-${groupId}`)?.value.trim() || "";
  try {
    const result = await api(`/api/teacher-groups/${Number(groupId)}`, "PUT", { name, description });
    showAlert(result.message, "success");
    await loadTeacherGroups();
    loadTeacherConversations(false);
  } catch (error) { showAlert(error.message, "error"); }
};

window.deleteTeacherGroup = async (groupId) => {
  if (!window.confirm("Bu grup ve üyelikleri silinsin mi?")) return;
  try {
    const result = await api(`/api/teacher-groups/${groupId}`, "DELETE");
    state.selectedTeacherGroupId = null;
    showAlert(result.message, "success");
    await loadTeacherGroups();
    loadTeacherConversations(false);
  } catch (error) { showAlert(error.message, "error"); }
};

document.getElementById("teacher-group-create-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  const name = document.getElementById("teacher-group-name").value.trim();
  const description = document.getElementById("teacher-group-description").value.trim();
  const imageInput = document.getElementById("teacher-group-image");
  const button = form.querySelector("button[type=submit]");
  button.disabled = true;
  try {
    const group_image = imageInput?.files?.[0] ? await compressGroupImageFile(imageInput.files[0]) : "";
    const result = await api("/api/teacher-groups", "POST", { name, description, group_image });
    state.selectedTeacherGroupId = Number(result.id);
    form.reset();
    const createPanel = document.getElementById("teacher-group-create-panel");
    if (createPanel) createPanel.open = false;
    showAlert(result.message, "success");
    await loadTeacherGroups();
    loadTeacherConversations(false);
  } catch (error) { showAlert(error.message, "error"); }
  finally { button.disabled = false; }
});

window.openFriendRequests = () => {
  document.querySelector('.tab-btn[data-tab="tab-profile"]')?.click();
  document.getElementById("teacher-friend-requests")?.scrollIntoView({ behavior: "smooth", block: "center" });
};

document.getElementById("teacher-profile-close").addEventListener("click", () => document.getElementById("teacher-profile-dialog").close());

window.showSearchTeacherEvents = async (teacherId) => {
  const list = document.getElementById(`site-search-teacher-events-${teacherId}`);
  if (!list) return;
  list.classList.remove("hidden");
  list.innerHTML = "<p class='text-secondary'>Etkinlikler yükleniyor…</p>";
  try {
    const data = await api(`/api/teachers/${teacherId}/events`);
    list.innerHTML = `<strong>${escapeHtml(data.teacher.name)} · Etkinlikleri</strong>${data.events.length
      ? `<ul>${data.events.map((item) => `<li><span>${escapeHtml(item.title)}</span><time>${item.event_date ? new Date(`${String(item.event_date).slice(0, 10)}T00:00:00`).toLocaleDateString("tr-TR") : "Tarihsiz bilgi"}</time></li>`).join("")}</ul>`
      : "<p class='text-secondary'>Henüz etkinlik paylaşılmamış.</p>"}`;
  } catch (error) {
    list.innerHTML = `<p class='text-secondary'>${escapeHtml(error.message)}</p>`;
  }
};

document.getElementById("site-search-input").addEventListener("input", () => {
  clearTimeout(state.siteSearchTimer);
  state.siteSearchTimer = setTimeout(performSiteSearch, 150);
});
document.getElementById("site-search-form").addEventListener("submit", (event) => {
  event.preventDefault();
  performSiteSearch();
});
document.addEventListener("click", (event) => {
  if (!event.target.closest("#site-search-form")) document.getElementById("site-search-results").classList.add("hidden");
});
document.getElementById("teacher-content-grid").addEventListener("click", (event) => {
  const favoriteButton = event.target.closest("[data-favorite-id]");
  if (favoriteButton) {
    const id = favoriteButton.dataset.favoriteId;
    state.teacherContentFavorites = state.teacherContentFavorites.includes(id)
      ? state.teacherContentFavorites.filter((favorite) => favorite !== id)
      : [...state.teacherContentFavorites, id];
    localStorage.setItem(state.teacherContentFavoriteKey, JSON.stringify(state.teacherContentFavorites));
    renderTeacherContent();
    return;
  }
  const toolButton = event.target.closest("[data-content-tool]");
  if (toolButton) {
    document.querySelector('.tab-btn[data-tab="tab-ai"]').click();
    document.getElementById("ai-material-kind").value = toolButton.dataset.contentTool;
  }
});

/* Keep the active choice in sync after the browser restores the page. */
window.addEventListener("pageshow", () => {
  initTheme();
});

function formatProfileLinkLabel(url) {
  const raw = String(url || "").trim();
  if (!raw) return "";
  try {
    const parsed = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`);
    const host = parsed.hostname.replace(/^www\./i, "");
    const path = (parsed.pathname || "").replace(/\/+$/, "");
    const query = parsed.search || "";
    return `${host}${path}${query}` || raw;
  } catch (_) {
    return raw.replace(/^https?:\/\/(www\.)?/i, "").replace(/\/+$/, "");
  }
}

function renderProfileLinksBar(links) {
  const items = Array.isArray(links) ? links.filter((item) => item && item.url) : [];
  if (!items.length) return "";
  return `<div class="teacher-profile-links-bar">${items.map((item) => `<a class="teacher-profile-link-pill" href="${escapeHtml(item.url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(formatProfileLinkLabel(item.url))} ↗</a>`).join("")}</div>`;
}

function createProfileLinkRowMarkup(url = "") {
  return `<div class="profile-link-row">
    <input class="form-control profile-link-url" type="text" inputmode="url" maxlength="300" placeholder="https://siteadi.com" value="${escapeHtml(url)}">
    <button class="btn btn-danger btn-sm profile-link-remove" type="button" aria-label="Bağlantıyı kaldır">Sil</button>
  </div>`;
}

function renderProfileLinkRows(links = []) {
  const root = document.getElementById("profile-links-list");
  if (!root) return;
  const list = Array.isArray(links) ? links : [];
  root.innerHTML = list.length
    ? list.map((item) => createProfileLinkRowMarkup(typeof item === "string" ? item : (item?.url || ""))).join("")
    : `<p class="text-secondary profile-links-empty">Henüz bağlantı eklenmedi. "+ Bağlantı Ekle" butonunu kullanabilirsiniz.</p>`;
}

function collectProfileLinks() {
  const rows = [...document.querySelectorAll("#profile-links-list .profile-link-row")];
  return rows
    .map((row) => ({
      url: row.querySelector(".profile-link-url")?.value.trim() || "",
    }))
    .filter((item) => item.url);
}

document.getElementById("profile-add-link-btn")?.addEventListener("click", () => {
  const root = document.getElementById("profile-links-list");
  if (!root) return;
  const count = root.querySelectorAll(".profile-link-row").length;
  if (count >= 8) {
    showAlert("En fazla 8 profil bağlantısı ekleyebilirsiniz.", "error");
    return;
  }
  root.querySelector(".profile-links-empty")?.remove();
  root.insertAdjacentHTML("beforeend", createProfileLinkRowMarkup());
  root.querySelector(".profile-link-row:last-child .profile-link-url")?.focus();
});

document.getElementById("profile-links-list")?.addEventListener("click", (event) => {
  const btn = event.target.closest(".profile-link-remove");
  if (!btn) return;
  const row = btn.closest(".profile-link-row");
  row?.remove();
  const root = document.getElementById("profile-links-list");
  if (root && !root.querySelector(".profile-link-row")) {
    renderProfileLinkRows([]);
  }
});

function fillProfileForm(user) {
  document.getElementById("profile-moderator-badge")?.classList.toggle("hidden", user.role !== "moderator");
  document.getElementById("profile-name").value = user.name || "";
  document.getElementById("profile-username").value = user.username || "";
  document.getElementById("profile-email").value = user.email || "";
  document.getElementById("profile-specialty").value = user.specialty || "";
  document.getElementById("profile-phone").value = user.phone || "";
  document.getElementById("profile-institution").value = user.institution || "";
  const bioInput = document.getElementById("profile-bio");
  if (bioInput) bioInput.value = user.bio || "";
  renderProfileLinkRows(user.profile_links || []);
  state.profileImageData = user.profile_image || "";
  setProfilePhotoPreview(state.profileImageData);
}

async function loadMyAIContents() {
  const root = document.getElementById("teacher-ai-contents-list");
  if (!root || state.user?.role !== "teacher") return;
  root.innerHTML = "<p class='text-secondary'>İçerikler yükleniyor…</p>";
  try {
    const data = await api("/api/my-ai-contents");
    state.myAiContentsLoaded = true;
    root.innerHTML = data.contents.length ? data.contents.map((item) => `<article class="teacher-ai-content-row"><div><h3>${escapeHtml(item.title)}</h3><a href="${escapeHtml(item.url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(item.url)}</a>${item.description ? `<p>${escapeHtml(item.description)}</p>` : ""}</div><div class="ai-content-row-actions"><button class="btn btn-secondary btn-sm" type="button" onclick="editMyAIContent(${item.id})">Düzenle</button><button class="btn btn-danger btn-sm" type="button" onclick="deleteMyAIContent(${item.id})">Sil</button></div></article>`).join("") : "<p class='text-secondary'>Henüz AI içeriği kaydetmediniz.</p>";
  } catch (error) { root.innerHTML = `<p class='text-secondary'>${escapeHtml(error.message)}</p>`; }
}

async function loadContacts() {
  const root = document.getElementById("contacts-list");
  if (!root) return;
  root.innerHTML = "<p class='text-secondary'>Kullanıcılar yükleniyor…</p>";
  try {
    const data = await api("/api/contacts");
    state.contactsLoaded = true;
    root.innerHTML = data.contacts.length ? data.contacts.map((contact) => {
      const websiteHref = String(contact.website || "").trim();
      const websiteLabel = String(contact.website_label || websiteHref.replace(/^https?:\/\//i, "")).trim();
      const linksHtml = [
        `<a href="mailto:${escapeHtml(contact.email)}">${escapeHtml(contact.email)}</a>`,
        websiteHref ? `<a href="${escapeHtml(websiteHref)}" target="_blank" rel="noopener noreferrer">${escapeHtml(websiteLabel)}</a>` : "",
      ].filter(Boolean).join("");
      return `<article class="contact-card"><div><strong>${escapeHtml(contact.name)}</strong><span class="contact-role">${escapeHtml(contact.role_label)}</span></div><div class="contact-links">${linksHtml}</div></article>`;
    }).join("") : "<p class='text-secondary'>Listelenecek kullanıcı bulunamadı.</p>";
  } catch (error) { root.innerHTML = `<p class='text-secondary'>${escapeHtml(error.message)}</p>`; }
}

window.deleteMyAIContent = async (contentId) => {
  try {
    await api(`/api/my-ai-contents/${Number(contentId)}`, "DELETE");
    await loadMyAIContents();
    showAlert("AI içerik kaydı silindi.", "success");
  } catch (error) { showAlert(error.message, "error"); }
};

window.editMyAIContent = async (contentId) => {
  try {
    const data = await api("/api/my-ai-contents");
    const item = data.contents.find((content) => Number(content.id) === Number(contentId));
    if (!item) throw new Error("Düzenlenecek AI içerik kaydı bulunamadı.");
    document.getElementById("teacher-ai-content-edit-id").value = item.id;
    document.getElementById("teacher-ai-content-title").value = item.title;
    document.getElementById("teacher-ai-content-url").value = item.url;
    document.getElementById("teacher-ai-content-description").value = item.description || "";
    document.getElementById("teacher-ai-content-heading").textContent = "AI İçeriğini Düzenle";
    document.getElementById("teacher-ai-content-submit").textContent = "Değişiklikleri Kaydet";
    document.getElementById("teacher-ai-content-cancel").classList.remove("hidden");
    document.getElementById("teacher-ai-content-status").textContent = "";
    document.getElementById("teacher-ai-content-editor").scrollIntoView({ behavior: "smooth", block: "start" });
    document.getElementById("teacher-ai-content-title").focus({ preventScroll: true });
  } catch (error) { showAlert(error.message, "error"); }
};

function resetMyAIContentEditor() {
  const form = document.getElementById("teacher-ai-content-form");
  form.reset();
  document.getElementById("teacher-ai-content-edit-id").value = "";
  document.getElementById("teacher-ai-content-heading").textContent = "AI İçeriği Ekle";
  document.getElementById("teacher-ai-content-submit").textContent = "AI İçeriği Kaydet";
  document.getElementById("teacher-ai-content-cancel").classList.add("hidden");
  document.getElementById("teacher-ai-content-status").textContent = "";
}

document.getElementById("teacher-ai-content-cancel")?.addEventListener("click", resetMyAIContentEditor);

document.getElementById("teacher-ai-content-form")?.addEventListener("submit", async (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  const button = form.querySelector('button[type="submit"]');
  const status = document.getElementById("teacher-ai-content-status");
  const editId = document.getElementById("teacher-ai-content-edit-id").value;
  button.disabled = true;
  status.textContent = "Kaydediliyor…";
  try {
    const result = await api(editId ? `/api/my-ai-contents/${Number(editId)}` : "/api/my-ai-contents", editId ? "PUT" : "POST", {
      title: document.getElementById("teacher-ai-content-title").value,
      url: document.getElementById("teacher-ai-content-url").value,
      description: document.getElementById("teacher-ai-content-description").value,
    });
    resetMyAIContentEditor();
    status.textContent = result.message;
    await loadMyAIContents();
  } catch (error) { status.textContent = error.message; }
  finally { button.disabled = false; }
});

const teacherProfileRecordModules = {
  experience: { title: "Özgeçmiş", field: "Görev / görev unvanı", institution: "Kurum / görev yeri", description: "Görev ve deneyim özeti", placeholder: "Örn. Sınıf Öğretmeni" },
  education: { title: "Eğitimler", field: "Okul / program", institution: "Üniversite / kurum", description: "Bölüm, derece veya açıklama", placeholder: "Örn. Eğitim Fakültesi" },
  training: { title: "Hizmet İçi Eğitimler", field: "Eğitim adı", institution: "Düzenleyen kurum", description: "Eğitim içeriği veya kazanımları", placeholder: "Örn. Kapsayıcı Eğitim Kursu" },
  career: { title: "Kariyer Basamakları", field: "Unvan / basamak", institution: "Kurum", description: "Atama veya unvan bilgisi", placeholder: "Örn. Uzman Öğretmen" },
  certificate: { title: "Sertifika ve Belgeler", field: "Belge / sertifika adı", institution: "Veren kurum", description: "Belgeye ilişkin açıklama", placeholder: "Belge başlığı" },
  award: { title: "Ödüller ve Başarılar", field: "Ödül / başarı", institution: "Veren kurum", description: "Kısa açıklama", placeholder: "Başarı veya ödül" },
};

async function loadTeacherProfileRecords(openCategory = "") {
  const root = document.getElementById("teacher-profile-record-modules");
  if (!root || state.user?.role !== "teacher") return;
  try {
    const data = await api("/api/profile-records");
    state.profileRecordsLoaded = true;
    state.profileRecords = data.records || [];
    root.innerHTML = Object.entries(teacherProfileRecordModules).map(([category, config]) => {
      const records = state.profileRecords.filter((item) => item.category === category);
      return `<details class="teacher-profile-module" data-profile-module="${category}"${openCategory === category ? " open" : ""}><summary><span>${config.title}</span><small>${records.length} kayıt</small></summary><div class="teacher-profile-module-body"><form class="teacher-profile-record-form" data-profile-record-category="${category}"><div class="grid-12"><div class="form-group col-6"><label class="form-label" for="profile-record-title-${category}">${config.field}</label><input class="form-control" id="profile-record-title-${category}" name="title" maxlength="160" required placeholder="${config.placeholder}"></div><div class="form-group col-6"><label class="form-label" for="profile-record-institution-${category}">${config.institution}</label><input class="form-control" id="profile-record-institution-${category}" name="institution" maxlength="160"></div><div class="form-group col-6"><label class="form-label" for="profile-record-start-${category}">Başlangıç tarihi</label><input class="form-control" id="profile-record-start-${category}" name="start_date" type="date"></div><div class="form-group col-6"><label class="form-label" for="profile-record-end-${category}">Bitiş tarihi</label><input class="form-control" id="profile-record-end-${category}" name="end_date" type="date"></div><div class="form-group col-12"><label class="form-label" for="profile-record-description-${category}">${config.description}</label><textarea class="form-control" id="profile-record-description-${category}" name="description" maxlength="2000" rows="2"></textarea></div></div><button class="btn btn-primary btn-sm" type="submit">Kaydı Ekle</button></form><div class="teacher-profile-record-list">${records.length ? records.map((record) => {
        const period = [record.start_date, record.end_date].filter(Boolean).map((value) => new Date(`${value}T00:00:00`).toLocaleDateString("tr-TR", { month: "short", year: "numeric" })).join(" – ") || "Tarih belirtilmemiş";
        return `<article class="teacher-profile-record"><div><h4>${escapeHtml(record.title)}</h4><small>${escapeHtml([record.institution, period].filter(Boolean).join(" · "))}</small>${record.description ? `<p>${escapeHtml(record.description)}</p>` : ""}</div><button class="btn btn-danger btn-sm" type="button" aria-label="${escapeHtml(record.title)} kaydını sil" onclick="deleteTeacherProfileRecord(${record.id},'${category}')">Sil</button></article>`;
      }).join("") : "<p class='text-secondary'>Bu bölümde henüz kayıt yok.</p>"}</div></div></details>`;
    }).join("");
  } catch (error) { root.innerHTML = `<p class='text-secondary'>${escapeHtml(error.message)}</p>`; }
}

document.getElementById("teacher-profile-record-modules").addEventListener("submit", async (event) => {
  const form = event.target.closest("form[data-profile-record-category]");
  if (!form) return;
  event.preventDefault();
  const values = Object.fromEntries(new FormData(form).entries());
  const button = form.querySelector("button[type=submit]");
  button.disabled = true;
  try {
    const result = await api("/api/profile-records", "POST", { ...values, category: form.dataset.profileRecordCategory });
    await loadTeacherProfileRecords(form.dataset.profileRecordCategory);
    showAlert(result.message, "success");
  } catch (error) { showAlert(error.message, "error"); }
  finally { button.disabled = false; }
});

window.deleteTeacherProfileRecord = async (recordId, category) => {
  try {
    await api(`/api/profile-records/${recordId}`, "DELETE");
    await loadTeacherProfileRecords(category);
    showAlert("Özgeçmiş kaydı silindi.", "success");
  } catch (error) { showAlert(error.message, "error"); }
};

function setProfilePhotoPreview(src) {
  const preview = document.getElementById("profile-photo-preview");
  preview.src = src || "data:image/svg+xml," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128"><rect width="128" height="128" rx="64" fill="#C5C598"/><text x="64" y="82" text-anchor="middle" font-size="54" fill="#654D3E">Ö</text></svg>');
}

document.getElementById("profile-photo-input").addEventListener("change", async (event) => {
  const file = event.target.files && event.target.files[0];
  if (!file) return;
  try {
    state.profileImageData = await shrinkImageToDataUrl(file, 384, 240_000);
    setProfilePhotoPreview(state.profileImageData);
  } catch (error) {
    showAlert(error.message || "Fotoğraf okunamadı.", "error");
    event.target.value = "";
  }
});

document.getElementById("profile-photo-remove").addEventListener("click", () => {
  state.profileImageData = "";
  document.getElementById("profile-photo-input").value = "";
  setProfilePhotoPreview("");
});

document.getElementById("profile-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const submit = event.currentTarget.querySelector('button[type="submit"]');
  const usernameVal = (document.getElementById("profile-username")?.value || "").trim();
  if (!/^[A-Za-z0-9._-]{1,64}$/.test(usernameVal)) {
    showAlert("Kullanıcı adı boşluk, Türkçe karakter veya @ içeremez; yalnızca İngilizce harf, rakam ve . _ - kullanın.", "error");
    document.getElementById("profile-username")?.focus();
    return;
  }
  submit.disabled = true;
  try {
    await api("/api/profile", "PUT", {
      name: document.getElementById("profile-name").value,
      username: document.getElementById("profile-username").value,
      email: document.getElementById("profile-email").value,
      specialty: document.getElementById("profile-specialty").value,
      phone: document.getElementById("profile-phone").value,
      institution: document.getElementById("profile-institution").value,
      bio: document.getElementById("profile-bio")?.value || "",
      profile_links: collectProfileLinks(),
      profile_image: state.profileImageData,
      current_password: document.getElementById("profile-current-password").value,
      new_password: document.getElementById("profile-new-password").value,
    });
    const updatedUser = await api("/api/me");
    state.user = updatedUser;
    fillProfileForm(updatedUser);
    renderTeacherHomeProfile(updatedUser);
    document.getElementById("profile-current-password").value = "";
    document.getElementById("profile-new-password").value = "";
    showAlert("Profiliniz güncellendi.", "success");
  } catch (error) {
    showAlert(error.message, "error");
  } finally {
    submit.disabled = false;
  }
});

function showAuthView() {
  document.getElementById("auth-view").classList.remove("hidden");
  document.getElementById("teacher-view").classList.add("hidden");
  document.getElementById("admin-view").classList.add("hidden");
  document.getElementById("nav-logout-btn").classList.add("hidden");
  document.getElementById("nav-user-name").classList.add("hidden");
  document.getElementById("nav-moderator-badge").classList.add("hidden");
  document.getElementById("nav-login-btn").classList.remove("hidden");
  document.getElementById("nav-register-btn").classList.toggle("hidden", state.isAdminPortal || state.isModeratorPortal);
  document.getElementById("login-register-btn")?.classList.toggle("hidden", state.isAdminPortal || state.isModeratorPortal);
  document.getElementById("site-search-form").classList.add("hidden");
  loadCaptchas();
}

function updateLimitBanner() {
  const u = state.user;
  const limit = Number(u.tokens_monthly_limit) || 0;
  const remaining = Number(u.tokens_remaining) || 0;
  document.getElementById("token-status").textContent = `${remaining} / ${limit}`;
  const usedRatio = limit > 0 ? (limit - remaining) / limit : 0;
  const warn = document.getElementById("token-warning");
  if (limit > 0 && usedRatio >= 0.8) {
    warn.textContent = "Token bakiyenizin %80'inden fazlasını kullandınız.";
    warn.classList.remove("hidden");
  } else {
    warn.textContent = "";
    warn.classList.add("hidden");
  }
}

function renderTeacherHomeProfile(user = state.user) {
  const card = document.getElementById("teacher-home-profile");
  if (!card || !user) return;
  const fullName = user.name || (user.username && !user.username.includes("@") ? user.username : "") || "Öğretmen";
  const bioInline = String(user.bio || "").trim().replace(/\s*\n+\s*/g, " · ");
  const bioMarkup = bioInline
    ? `<p id="teacher-home-meta" class="teacher-home-meta teacher-home-bio">${escapeHtml(bioInline)}</p>`
    : `<p id="teacher-home-meta" class="teacher-home-meta text-secondary teacher-home-bio-empty">Biyografi eklenmemiş — Profili düzenle ile ekleyin.</p>`;
  const linkItems = Array.isArray(user.profile_links) ? user.profile_links.filter((item) => item && item.url) : [];
  const inlineLinksHtml = linkItems.map((item) => `<a class="teacher-profile-link-pill" href="${escapeHtml(item.url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(formatProfileLinkLabel(item.url))} ↗</a>`).join("");
  card.innerHTML = `
    <button type="button" class="teacher-home-avatar-btn" title="Profilimi aç" onclick="document.querySelector('.tab-btn[data-tab=\\'tab-profile\\']')?.click()">
      <span class="teacher-home-avatar-ring">${teacherAvatarMarkup(user, "teacher-home-avatar")}</span>
    </button>
    <div class="teacher-home-profile-info">
      <div class="teacher-home-header-row">
        <h1 id="teacher-home-greeting">${escapeHtml(fullName)}</h1>
        <button type="button" class="teacher-home-edit-link" onclick="document.querySelector('.tab-btn[data-tab=\\'tab-profile\\']')?.click()">Profili düzenle</button>
      </div>
      ${bioMarkup}
      <div class="teacher-home-profile-tags">
        ${user.specialty ? `<span class="teacher-home-chip">${escapeHtml(user.specialty)}</span>` : ""}
        ${user.institution ? `<span class="teacher-home-chip is-soft">${escapeHtml(user.institution)}</span>` : ""}
        ${inlineLinksHtml}
      </div>
    </div>`;
  const composerAvatar = document.getElementById("home-composer-avatar");
  if (composerAvatar) composerAvatar.innerHTML = teacherAvatarMarkup(user, "home-composer-avatar-img");
}

function formatPostTimeLabel(isoStr) {
  if (!isoStr) return "";
  const ts = Date.parse(isoStr);
  if (!Number.isFinite(ts)) return "";
  const diffMin = Math.floor((Date.now() - ts) / 60000);
  if (diffMin < 1) return "Az önce";
  if (diffMin < 60) return `${diffMin} dk önce`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr} sa önce`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 7) return `${diffDay} gün önce`;
  return new Intl.DateTimeFormat("tr-TR", { day: "numeric", month: "short", year: "numeric" }).format(new Date(ts));
}

async function compressPostImageFile(file) {
  return shrinkImageToDataUrl(file, 1080, 640_000);
}

function renderHomePostCard(post) {
  const authorMeta = [post.author_specialty, post.author_institution].filter(Boolean).join(" · ");
  const comments = Array.isArray(post.comments) ? post.comments : [];
  const postImg = post.image_url || post.image_data || "";
  const authorAvatar = teacherAvatarMarkup({
    id: post.teacher_id,
    name: post.author_name,
    profile_image: post.author_image,
  }, "home-post-avatar");
  return `
    <article class="card-white home-post-card" data-post-id="${Number(post.id)}">
      <header class="home-post-header">
        <button class="home-post-author-btn" type="button" onclick="openTeacherProfile(${Number(post.teacher_id)})">
          ${authorAvatar}
          <span class="home-post-author-meta">
            <strong>${escapeHtml(post.author_name || "Öğretmen")}</strong>
            <small>${escapeHtml(authorMeta || "Öğretmen")}${post.created_at ? ` · ${escapeHtml(formatPostTimeLabel(post.created_at))}` : ""}</small>
          </span>
        </button>
        <div class="home-post-header-right">
          <span class="home-post-category-badge">${escapeHtml(post.category || "Genel")}</span>
          ${post.can_delete ? `<button class="btn btn-danger btn-sm home-post-delete-btn" type="button" onclick="deleteHomePost(${Number(post.id)})">Sil</button>` : ""}
        </div>
      </header>
      ${post.content ? `<div class="home-post-body">${escapeHtml(post.content)}</div>` : ""}
      ${post.link_url ? `<a class="home-post-link-card" href="${escapeHtml(post.link_url)}" target="_blank" rel="noopener noreferrer"><span>Bağlantıyı aç</span><small>${escapeHtml(post.link_url)}</small></a>` : ""}
      ${postImg ? `<div class="home-post-media"><img src="${escapeHtml(postImg)}" alt="${escapeHtml(post.author_name || "Öğretmen")} paylaşımı" loading="lazy" onerror="loadProtectedPostImage(this, ${Number(post.id)})"></div>` : ""}
      <div class="home-post-actions-row">
        <button class="home-post-action-btn${post.liked_by_me ? " is-liked" : ""}" type="button" onclick="toggleHomePostLike(${Number(post.id)})">
          <span>${post.liked_by_me ? "Beğenildi" : "Beğen"}</span>
          <strong id="home-post-like-count-${Number(post.id)}">${Number(post.likes_count || 0)}</strong>
        </button>
        <button class="home-post-action-btn" type="button" onclick="focusHomePostComment(${Number(post.id)})">
          <span>Yorum Yap</span>
          <strong id="home-post-comment-count-${Number(post.id)}">${Number(post.comments_count || comments.length)}</strong>
        </button>
      </div>
      <div class="home-post-comments-wrap">
        <div id="home-post-comments-${Number(post.id)}" class="home-post-comments-list">
          ${comments.map((c) => renderHomePostCommentItem(post.id, c)).join("")}
        </div>
        <form class="home-comment-form" onsubmit="submitHomePostComment(event, ${Number(post.id)})">
          <input id="home-comment-input-${Number(post.id)}" class="form-control home-comment-input" type="text" maxlength="800" placeholder="Yorum yazın…" required>
          <button class="btn btn-secondary btn-sm" type="submit">Gönder</button>
        </form>
      </div>
    </article>`;
}

function renderHomePostCommentItem(postId, comment) {
  return `
    <div class="home-post-comment" data-comment-id="${Number(comment.id)}">
      <div class="home-post-comment-bubble">
        <div class="home-post-comment-top">
          <button type="button" class="home-comment-author-btn" onclick="openTeacherProfile(${Number(comment.teacher_id)})">${escapeHtml(comment.author_name || "Öğretmen")}</button>
          <small>${escapeHtml(formatPostTimeLabel(comment.created_at))}</small>
          ${comment.can_delete ? `<button type="button" class="home-comment-delete-btn" onclick="deleteHomePostComment(${Number(postId)}, ${Number(comment.id)})">Sil</button>` : ""}
        </div>
        <p>${escapeHtml(comment.content)}</p>
      </div>
    </div>`;
}

function renderHomeFeedList() {
  const root = document.getElementById("home-feed-list");
  if (!root) return;
  const posts = Array.isArray(state.homeFeedPosts) ? state.homeFeedPosts : [];
  root.innerHTML = posts.length
    ? posts.map(renderHomePostCard).join("")
    : `<div class="card-white home-feed-empty"><p class="text-secondary">Bu görünümde henüz paylaşım yok. İlk paylaşımı yukarıdan siz yapabilirsiniz.</p></div>`;
}

async function loadHomeFeed(scope = state.homeFeedScope, force = true) {
  const root = document.getElementById("home-feed-list");
  if (!root || !state.user) return;
  state.homeFeedScope = scope || "all";
  document.querySelectorAll(".home-feed-filter-pill").forEach((btn) => {
    btn.classList.toggle("is-active", btn.dataset.feedScope === state.homeFeedScope);
  });
  if (!state.homeFeedLoaded || force) {
    if (!state.homeFeedLoaded) root.innerHTML = "<p class='text-secondary'>Paylaşımlar yükleniyor…</p>";
    try {
      const data = await api(`/api/teacher-posts?scope=${encodeURIComponent(state.homeFeedScope)}`);
      state.homeFeedPosts = Array.isArray(data.posts) ? data.posts : [];
      state.homeFeedLoaded = true;
      renderHomeFeedList();
    } catch (error) {
      root.innerHTML = `<div class="card-white home-feed-empty"><p class="text-secondary">${escapeHtml(error.message)}</p></div>`;
    }
  } else {
    renderHomeFeedList();
  }
}

window.focusHomePostComment = (postId) => {
  document.getElementById(`home-comment-input-${Number(postId)}`)?.focus();
};

window.toggleHomePostLike = async (postId) => {
  try {
    const res = await api(`/api/teacher-posts/${Number(postId)}/like`, "POST", {});
    const post = state.homeFeedPosts.find((p) => Number(p.id) === Number(postId));
    if (post) {
      post.liked_by_me = Boolean(res.liked);
      post.likes_count = Number(res.likes_count || 0);
    }
    const card = document.querySelector(`.home-post-card[data-post-id="${Number(postId)}"]`);
    const likeBtn = card?.querySelector(".home-post-action-btn");
    if (likeBtn) {
      likeBtn.classList.toggle("is-liked", Boolean(res.liked));
      const label = likeBtn.querySelector("span");
      const countEl = likeBtn.querySelector("strong");
      if (label) label.textContent = res.liked ? "Beğenildi" : "Beğen";
      if (countEl) countEl.textContent = String(Number(res.likes_count || 0));
    }
  } catch (error) { showAlert(error.message, "error"); }
};

window.submitHomePostComment = async (event, postId) => {
  event.preventDefault();
  const form = event.currentTarget;
  const input = document.getElementById(`home-comment-input-${Number(postId)}`);
  const submit = form?.querySelector('button[type="submit"]');
  const content = (input?.value || "").trim();
  if (!content) return;
  if (submit) submit.disabled = true;
  try {
    const res = await api(`/api/teacher-posts/${Number(postId)}/comments`, "POST", { content });
    if (input) input.value = "";
    const post = state.homeFeedPosts.find((p) => Number(p.id) === Number(postId));
    if (post) {
      post.comments = Array.isArray(post.comments) ? [...post.comments, res.comment] : [res.comment];
      post.comments_count = Number(res.comments_count || post.comments.length);
    }
    const list = document.getElementById(`home-post-comments-${Number(postId)}`);
    if (list && res.comment) {
      list.insertAdjacentHTML("beforeend", renderHomePostCommentItem(postId, res.comment));
    }
    const countEl = document.getElementById(`home-post-comment-count-${Number(postId)}`);
    if (countEl) countEl.textContent = String(Number(res.comments_count || 0));
  } catch (error) {
    showAlert(error.message, "error");
  } finally {
    if (submit) submit.disabled = false;
  }
};

window.deleteHomePost = async (postId) => {
  if (!confirm("Bu paylaşımı silmek istediğinize emin misiniz?")) return;
  try {
    await api(`/api/teacher-posts/${Number(postId)}`, "DELETE");
    state.homeFeedPosts = state.homeFeedPosts.filter((p) => Number(p.id) !== Number(postId));
    renderHomeFeedList();
    showAlert("Paylaşım silindi.", "success");
  } catch (error) { showAlert(error.message, "error"); }
};

window.deleteHomePostComment = async (postId, commentId) => {
  try {
    await api(`/api/teacher-posts/${Number(postId)}/comments/${Number(commentId)}`, "DELETE");
    const post = state.homeFeedPosts.find((p) => Number(p.id) === Number(postId));
    if (post && Array.isArray(post.comments)) {
      post.comments = post.comments.filter((c) => Number(c.id) !== Number(commentId));
      post.comments_count = post.comments.length;
    }
    document.querySelector(`.home-post-comment[data-comment-id="${Number(commentId)}"]`)?.remove();
    const countEl = document.getElementById(`home-post-comment-count-${Number(postId)}`);
    if (countEl && post) countEl.textContent = String(post.comments_count);
  } catch (error) { showAlert(error.message, "error"); }
};

document.querySelectorAll(".home-feed-filter-pill").forEach((pill) => {
  pill.addEventListener("click", () => {
    loadHomeFeed(pill.dataset.feedScope || "all", true);
  });
});

document.getElementById("home-post-link-toggle")?.addEventListener("click", () => {
  const wrap = document.getElementById("home-post-link-wrap");
  if (!wrap) return;
  wrap.classList.toggle("hidden");
  if (!wrap.classList.contains("hidden")) {
    document.getElementById("home-post-link-url")?.focus();
  }
});

document.getElementById("home-post-image")?.addEventListener("change", async (event) => {
  const file = event.target.files?.[0];
  if (!file) return;
  try {
    const dataUrl = await compressPostImageFile(file);
    state.homePostImageData = dataUrl;
    const img = document.getElementById("home-post-image-preview");
    if (img) img.src = dataUrl;
    document.getElementById("home-post-image-preview-wrap")?.classList.remove("hidden");
  } catch (error) {
    showAlert(error.message || "Görsel eklenemedi.", "error");
    event.target.value = "";
  }
});

document.getElementById("home-post-image-remove")?.addEventListener("click", () => {
  state.homePostImageData = "";
  const input = document.getElementById("home-post-image");
  if (input) input.value = "";
  const img = document.getElementById("home-post-image-preview");
  if (img) img.src = "";
  document.getElementById("home-post-image-preview-wrap")?.classList.add("hidden");
});

document.getElementById("home-post-form")?.addEventListener("submit", async (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  const submit = document.getElementById("home-post-submit");
  const content = (document.getElementById("home-post-content")?.value || "").trim();
  const category = document.getElementById("home-post-category")?.value || "Genel";
  const linkUrl = (document.getElementById("home-post-link-url")?.value || "").trim();
  if (!content && !state.homePostImageData) {
    showAlert("Paylaşım metni veya fotoğraf ekleyin.", "error");
    return;
  }
  if (submit) submit.disabled = true;
  try {
    const res = await api("/api/teacher-posts", "POST", {
      content,
      category,
      link_url: linkUrl,
      image_data: state.homePostImageData,
    });
    if (form) form.reset();
    state.homePostImageData = "";
    const previewImg = document.getElementById("home-post-image-preview");
    if (previewImg) previewImg.src = "";
    document.getElementById("home-post-image-preview-wrap")?.classList.add("hidden");
    document.getElementById("home-post-link-wrap")?.classList.add("hidden");
    if (res.post) {
      state.homeFeedPosts = [res.post, ...(state.homeFeedPosts || [])];
      state.homeFeedLoaded = true;
      renderHomeFeedList();
    } else {
      await loadHomeFeed(state.homeFeedScope, true);
    }
    showAlert("Paylaşımınız yayınlandı.", "success");
  } catch (error) {
    showAlert(error.message, "error");
  } finally {
    if (submit) submit.disabled = false;
  }
});

async function loadLeaderboard() {
  const data = await api("/api/leaderboard");
  state.leaderboardLoaded = true;
  document.getElementById("leaderboard-month").textContent = "Öğretmenleri keşfet";
  const list = document.getElementById("teacher-leaderboard");
  const storyList = document.getElementById("teacher-story-list");
  renderTeacherHomeProfile(state.user);
  if (!data.teachers.length) {
    list.innerHTML = "<li class='text-secondary'>Şu anda önerilebilecek başka öğretmen yok.</li>";
    storyList.innerHTML = "<p class='text-secondary'>Yeni öğretmenler katıldıkça burada görünecek.</p>";
    return;
  }
  storyList.innerHTML = data.teachers.slice(0, 12).map((teacher) => `
    <button class="teacher-story" type="button" title="${escapeHtml(teacher.name)} profilini aç" onclick="openTeacherProfile(${teacher.id})">
      <span class="teacher-story-ring">${teacherAvatarMarkup(teacher, "teacher-story-avatar")}</span>
      <span>${escapeHtml(teacher.name.split(/\s+/)[0])}</span>
    </button>
  `).join("");
  list.innerHTML = data.teachers.slice(0, 7).map((teacher) => {
    const isFollowing = Boolean(teacher.is_following);
    const teacherDetails = [teacher.specialty, teacher.institution].filter((value) => String(value || "").trim()).map(escapeHtml).join(" · ") || "Branş ve görev yeri eklenmemiş";
    return `
      <li class="teacher-suggestion-card">
        <button class="teacher-suggestion-profile" type="button" title="${escapeHtml(teacher.name)} profilini aç" onclick="openTeacherProfile(${teacher.id})">
          ${teacherAvatarMarkup(teacher, "leaderboard-avatar")}
          <span><strong>${escapeHtml(teacher.name)}</strong><small>${teacherDetails}</small></span>
        </button>
        <button class="teacher-suggestion-follow ${isFollowing ? "is-following" : ""}" type="button" onclick="toggleTeacherFollow(${teacher.id}, ${isFollowing})">${isFollowing ? "Takip ediliyor" : "Takip et"}</button>
        <div id="teacher-events-${teacher.id}" class="teacher-events-list hidden"></div>
        <div id="teacher-ai-contents-${teacher.id}" class="teacher-events-list hidden"></div>
      </li>
    `;
  }).join("");
}

window.toggleTeacherFollow = async (teacherId, isFollowing) => {
  try {
    if (isFollowing) await api(`/api/teachers/follow/${teacherId}`, "DELETE");
    else await api("/api/teachers/follow", "POST", { teacher_id: teacherId });
    await loadLeaderboard();
    if (!isFollowing) await showTeacherEvents(teacherId, true);
    showAlert(isFollowing ? "Öğretmen takibinizden çıkarıldı." : "Öğretmeni takip etmeye başladınız.", "success");
  } catch (error) {
    showAlert(error.message, "error");
  }
};

window.toggleTeacherFriend = async (teacherId, action) => {
  try {
    if (action === "add") {
      const result = await api("/api/teachers/friends", "POST", { teacher_id: teacherId });
      showAlert(result.message, "success");
    } else if (action === "accept") {
      const result = await api(`/api/teachers/friends/${teacherId}`, "PUT", { action: "accept" });
      showAlert(result.message, "success");
      await loadTeacherFriendRequests();
    } else {
      await api(`/api/teachers/friends/${teacherId}`, "DELETE");
      showAlert("Öğretmen arkadaş listenizden çıkarıldı.", "success");
    }
    await loadLeaderboard();
    await loadTeacherFriends();
  } catch (error) {
    showAlert(error.message, "error");
  }
};

window.showTeacherEvents = async (teacherId, forceOpen = false) => {
  const list = document.getElementById(`teacher-events-${teacherId}`);
  if (!list) return;
  if (!forceOpen && !list.classList.contains("hidden")) {
    list.classList.add("hidden");
    return;
  }
  list.classList.remove("hidden");
  list.innerHTML = "<p class='text-secondary'>Etkinlikler yükleniyor…</p>";
  try {
    const data = await api(`/api/teachers/${teacherId}/events`);
    list.innerHTML = `<strong>${escapeHtml(data.teacher.name)} · Etkinlikleri</strong>${data.events.length
      ? `<ul>${data.events.map((event) => `<li><span>${escapeHtml(event.title)}</span><time>${event.event_date ? new Date(`${String(event.event_date).slice(0, 10)}T00:00:00`).toLocaleDateString("tr-TR") : "Tarihsiz bilgi"}</time></li>`).join("")}</ul>`
      : "<p class='text-secondary'>Henüz etkinlik paylaşılmamış.</p>"}`;
  } catch (error) {
    list.innerHTML = `<p class='text-secondary'>${escapeHtml(error.message)}</p>`;
  }
};

// Login
document.getElementById("login-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  try {
    const identifier = document.getElementById("login-email").value.trim();
    const rememberMe = document.getElementById("login-remember")?.checked ?? true;
    const payload = {
      email: identifier,
      identifier,
      password: document.getElementById("login-password").value,
      remember_me: rememberMe,
      admin_portal: state.isAdminPortal,
      moderator_portal: state.isModeratorPortal,
    };
    const res = await api("/api/login", "POST", payload);
    if (res.human_token) {
      state.humanToken = res.human_token;
      localStorage.setItem("oa_human_token", state.humanToken);
      syncHumanVerificationUi();
    }
    state.token = res.token;
    state.csrf = res.csrf_token;
    if (rememberMe) {
      localStorage.setItem("oa_remembered_login", identifier);
    } else {
      localStorage.removeItem("oa_remembered_login");
    }
    localStorage.setItem("oa_token", res.token);
    localStorage.setItem("oa_csrf", res.csrf_token);
    showAlert("Giriş başarılı.", "success");
    checkAuth();
  } catch (err) {
    showAlert(err.message, "error");
    if (err.message.toLocaleLowerCase("tr-TR").includes("insan doğrulaması süresi")) {
      state.humanToken = "";
      localStorage.removeItem("oa_human_token");
      syncHumanVerificationUi();
      loadCaptchas();
    } else if (!state.humanToken) {
      loadCaptchas();
    }
  }
});

document.getElementById("forgot-password-open").addEventListener("click", () => {
  const panel = document.getElementById("forgot-password-panel");
  panel.classList.remove("hidden");
  const typedLogin = document.getElementById("login-email").value.trim();
  document.getElementById("forgot-password-email").value = typedLogin.includes("@") && typedLogin.includes(".") ? typedLogin : "";
  document.getElementById("forgot-password-result").textContent = "";
  document.getElementById("forgot-password-email").focus();
});

document.getElementById("forgot-password-cancel").addEventListener("click", () => {
  document.getElementById("forgot-password-panel").classList.add("hidden");
});

document.getElementById("forgot-password-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const button = event.currentTarget.querySelector('button[type="submit"]');
  const result = document.getElementById("forgot-password-result");
  button.disabled = true;
  result.textContent = "E-posta gönderiliyor…";
  try {
    const response = await api("/api/password/forgot", "POST", {
      email: document.getElementById("forgot-password-email").value.trim(),
    });
    result.textContent = response.message;
  } catch (error) {
    result.textContent = error.message;
  } finally {
    button.disabled = false;
  }
});

document.getElementById("password-reset-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const password = document.getElementById("reset-password").value;
  const confirmation = document.getElementById("reset-password-confirm").value;
  const result = document.getElementById("password-reset-result");
  const button = event.currentTarget.querySelector('button[type="submit"]');
  if (password !== confirmation) {
    result.textContent = "Şifreler eşleşmiyor.";
    return;
  }
  button.disabled = true;
  result.textContent = "Şifre yenileniyor…";
  try {
    const response = await api("/api/password/reset", "POST", {
      token: state.passwordResetToken,
      password,
    });
    localStorage.removeItem("oa_token");
    localStorage.removeItem("oa_csrf");
    state.token = "";
    state.csrf = "";
    state.passwordResetToken = "";
    window.history.replaceState({}, "", "/");
    document.getElementById("password-reset-view").classList.add("hidden");
    document.getElementById("auth-view").classList.remove("hidden");
    showAuthView();
    showAlert(response.message, "success");
  } catch (error) {
    result.textContent = error.message;
  } finally {
    button.disabled = false;
  }
});

// Register
document.getElementById("register-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  try {
    const email = document.getElementById("reg-email").value;
    const password = document.getElementById("reg-password").value;
    const res = await api("/api/register", "POST", {
      name: document.getElementById("reg-name").value,
      email,
      password,
    });
    const loginRes = await api("/api/login", "POST", {
      identifier: email,
      password,
      admin_portal: false,
      moderator_portal: false,
    });
    state.token = loginRes.token;
    state.csrf = loginRes.csrf_token;
    localStorage.setItem("oa_token", loginRes.token);
    localStorage.setItem("oa_csrf", loginRes.csrf_token);
    showAlert(res.message || "Kayıt başarılı, giriş yapıldı.", "success");
    checkAuth();
  } catch (err) {
    showAlert(err.message, "error");
  }
});

// Header profile click navigates to home from anywhere
document.getElementById("nav-user-name")?.addEventListener("click", () => {
  if (!state.user) return;
  closeIntroVideo();
  closeMobileMore();
  const profileDialog = document.getElementById("teacher-profile-dialog");
  if (profileDialog?.open) profileDialog.close();
  const upcomingDialog = document.getElementById("upcoming-events-dialog");
  if (upcomingDialog?.open) upcomingDialog.close();
  if (state.user.role === "teacher") {
    document.querySelector('.tab-btn[data-tab="tab-home"]')?.click();
  }
  window.scrollTo({ top: 0, behavior: "smooth" });
});

// Moderator panel switchers
document.getElementById("switch-to-moderator-panel-btn")?.addEventListener("click", () => {
  if (!state.user || state.user.role !== "moderator") return;
  state.isModeratorPortal = true;
  checkAuth();
  window.scrollTo({ top: 0, behavior: "smooth" });
});

document.getElementById("switch-to-teacher-panel-btn")?.addEventListener("click", () => {
  if (!state.user || state.user.role !== "moderator") return;
  state.isModeratorPortal = false;
  checkAuth();
  window.scrollTo({ top: 0, behavior: "smooth" });
});

// Logout
document.getElementById("nav-logout-btn").addEventListener("click", async () => {
  try { await api("/api/logout", "POST", {}); } catch (_) {}
  localStorage.removeItem("oa_token");
  localStorage.removeItem("oa_csrf");
  state.token = "";
  resetSessionState();
  showAuthView();
});

document.getElementById("nav-login-btn").addEventListener("click", () => {
  document.getElementById("login-form")?.scrollIntoView({ behavior: "smooth", block: "center" });
  document.getElementById("login-email")?.focus({ preventScroll: true });
});

function focusRegisterForm() {
  document.getElementById("register-form")?.scrollIntoView({ behavior: "smooth", block: "center" });
  document.getElementById("reg-name")?.focus({ preventScroll: true });
}

document.getElementById("nav-register-btn").addEventListener("click", focusRegisterForm);
document.getElementById("login-register-btn")?.addEventListener("click", focusRegisterForm);

// Keep the teacher guides inside the Teacher Room instead of showing them as a top-level tab.
const teacherContentPanel = document.getElementById("tab-teacher-content");
const teacherForum = document.getElementById("tab-forum");
if (teacherContentPanel && teacherForum) {
  teacherContentPanel.classList.remove("tab-panel");
  teacherContentPanel.classList.add("forum-content-view");
  teacherForum.append(teacherContentPanel);
}

function showForumSection(section) {
  const showGuides = section === "teacher-content";
  document.querySelectorAll("#tab-forum .forum-community-module").forEach((module) => module.classList.toggle("hidden", showGuides));
  document.getElementById("tab-teacher-content")?.classList.toggle("hidden", !showGuides);
  document.querySelectorAll("#tab-forum .forum-section-btn").forEach((button) => {
    const active = button.dataset.forumSection === section;
    button.classList.toggle("btn-primary", active);
    button.classList.toggle("btn-secondary", !active);
  });
  if (!showGuides) backToForumList();
}

document.querySelectorAll(".forum-section-btn").forEach((button) => {
  button.addEventListener("click", () => showForumSection(button.dataset.forumSection));
});

document.querySelectorAll(".sidebar-nav .tab-btn").forEach((button) => {
  const labelSource = button.cloneNode(true);
  labelSource.querySelectorAll("svg, .message-count-badge").forEach((item) => item.remove());
  const label = labelSource.textContent.trim().replace(/\s+/g, " ");
  button.title = label;
  button.setAttribute("aria-label", label);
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
    const tabId = btn.dataset.tab;
    document.getElementById(tabId).classList.remove("hidden");
    if (tabId === "tab-classes") {
      switchClassesView("overview");
      ensureClassesLoaded();
      if (!state.scheduleLoaded) loadSchedule();
    }
    if (tabId === "tab-schedule") {
      ensureClassesLoaded();
      if (!state.scheduleLoaded) loadSchedule();
    }
    if (tabId === "tab-meetings") {
      ensureClassesLoaded().then(() => {
        if (!state.parentMeetingsLoaded) loadParentMeetings();
      });
    }
    if (tabId === "tab-events") {
      ensureClassesLoaded();
      if (!state.eventsLoaded) loadEvents();
    }
    if (tabId === "tab-forum") {
      showForumSection("community");
      if (!state.forumLoaded) loadForumTopics();
    }
    if (tabId === "tab-colleagues" && !state.colleaguesLoaded) loadTeacherColleagues(state.selectedTeacherSpecialty);
    if (tabId === "tab-groups") {
      if (!state.groupsLoaded) {
        if (state.waGroupsFetched) selectInitialTeacherGroup(state.waGroups);
        else loadTeacherGroups();
      } else if (state.selectedTeacherGroupId && state.groupViewMode === "chat") {
        loadGroupChatIntoContainer(state.selectedTeacherGroupId, "group-inline-thread", true);
      }
    }
    if (tabId === "tab-messages") loadTeacherConversations(true);
    if (tabId === "tab-friends" && !state.friendsLoaded) loadTeacherFriends();
    if (tabId === "tab-links" && !state.usefulLinksLoaded) loadUsefulLinks();
    if (tabId === "tab-profile" && !state.profileRecordsLoaded) loadTeacherProfileRecords();
    if (tabId === "tab-notes") {
      if (!state.notesLoaded) loadNotes();
      loadTeacherAgenda();
    }
    if (tabId === "tab-contacts" && !state.contactsLoaded) loadContacts();
    if (tabId === "tab-ai-contents" && !state.myAiContentsLoaded) loadMyAIContents();
    if (tabId === "tab-suggestions" && !state.mySuggestionsLoaded) loadMySuggestions();
    if (tabId === "tab-home") {
      if (!state.leaderboardLoaded) loadLeaderboard();
      if (!state.homeFeedLoaded) loadHomeFeed(state.homeFeedScope, true);
      renderUpcomingEventTicker();
    }
    if (tabId === "tab-agenda") loadTeacherAgenda();
    syncMobileNav(tabId);
    closeMobileMore();
  });
});

window.printTeacherPanel = (panelId) => {
  const panel = document.getElementById(panelId);
  if (!panel || !panel.classList.contains("tab-panel")) return;
  document.querySelectorAll(".print-report-active").forEach((item) => item.classList.remove("print-report-active"));
  panel.classList.add("print-report-active");
  document.body.classList.add("print-report-mode");
  window.print();
};

window.addEventListener("afterprint", () => {
  document.body.classList.remove("print-report-mode");
  document.querySelectorAll(".print-report-active").forEach((panel) => panel.classList.remove("print-report-active"));
});

// Classes & Students
function normalizeStudentSearch(value) {
  return String(value || "").toLocaleLowerCase("tr-TR").normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

function renderStudentFinder() {
  const input = document.getElementById("student-finder-input");
  const results = document.getElementById("student-finder-results");
  if (!input || !results) return;
  const query = normalizeStudentSearch(input.value.trim());
  if (!query) { results.innerHTML = ""; return; }
  const matches = state.students.filter((student) => normalizeStudentSearch(student.name).includes(query));
  results.innerHTML = matches.length
    ? `<div class="student-finder-list">${matches.slice(0, 20).map((student) => {
      const classInfo = state.classes.find((item) => Number(item.id) === Number(student.class_id));
      return `<button class="student-finder-result" type="button" data-student-id="${student.id}" data-student-class="${student.class_id}"><strong>${escapeHtml(student.name)}</strong><span>${escapeHtml(classInfo?.name || "Sınıf bulunamadı")}${classInfo?.grade ? ` · ${escapeHtml(classInfo.grade)}` : ""}</span></button>`;
    }).join("")}</div>${matches.length > 20 ? `<small class="text-secondary">İlk 20 sonuç gösteriliyor (${matches.length} eşleşme).</small>` : ""}`
    : '<p class="text-secondary student-finder-empty">Bu adla eşleşen öğrenci bulunamadı.</p>';
}

document.getElementById("student-finder-input")?.addEventListener("input", renderStudentFinder);
document.getElementById("student-finder-results")?.addEventListener("click", (event) => {
  const result = event.target.closest("[data-student-class]");
  if (!result) return;
  const studentId = Number(result.dataset.studentId);
  const classId = String(result.dataset.studentClass);
  const select = document.getElementById("student-management-class");
  select.value = classId;
  state.selectedManagementClassId = classId;
  renderStudentManagement();
  document.querySelector(`[data-managed-student-row="${studentId}"]`)?.scrollIntoView({ behavior: "smooth", block: "center" });
});

async function ensureClassesLoaded() {
  if (state.classesLoaded) return;
  if (!state.classesLoadingPromise) {
    state.classesLoadingPromise = loadClasses().finally(() => {
      state.classesLoadingPromise = null;
    });
  }
  await state.classesLoadingPromise;
}

async function loadClasses() {
  if (!state.scheduleLoaded && !state.scheduleLoading) { state.scheduleLoading = true; loadSchedule().finally(() => { state.scheduleLoading = false; }); }
  if (!state.classPlansLoaded && !state.classPlansLoading) { state.classPlansLoading = true; loadClassAnnualPlans().finally(() => { state.classPlansLoading = false; state.classPlansLoaded = true; }); }
  const data = await api("/api/classes");
  state.classes = data.classes;
  state.students = data.students;
  state.classesLoaded = true;
  renderStudentFinder();
  renderClassesOverview();
  if (state.parentMeetings) renderParentMeetings();

  const trackingSelect = document.getElementById("tracking-class");
  const previousTrackingClass = trackingSelect.value;
  trackingSelect.innerHTML = data.classes.map((c) => `<option value="${c.id}">${escapeHtml(c.name)}</option>`).join("");
  if (data.classes.some((c) => String(c.id) === previousTrackingClass)) trackingSelect.value = previousTrackingClass;
  const meetingStudent = document.getElementById("meeting-student");
  const previousMeetingStudent = meetingStudent.value;
  meetingStudent.innerHTML = `<option value="">Öğrenci seçilmedi</option>${data.students.map((student) => `<option value="${student.id}">${escapeHtml(student.name)}</option>`).join("")}`;
  if (data.students.some((student) => String(student.id) === previousMeetingStudent)) meetingStudent.value = previousMeetingStudent;
  if (!document.getElementById("tracking-date").value) {
    const now = new Date();
    document.getElementById("tracking-date").value = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
  }

  const sSelect = document.getElementById("student-class");
  const eSelect = document.getElementById("event-class");
  sSelect.innerHTML = data.classes.map((c) => `<option value="${c.id}">${escapeHtml(c.name)}</option>`).join("");
  eSelect.innerHTML = `<option value="">Seçiniz</option>` + sSelect.innerHTML;
  const managementSelect = document.getElementById("student-management-class");
  const previousManagementClass = String(state.selectedManagementClassId || managementSelect.value || "");
  managementSelect.innerHTML = data.classes.length ? data.classes.map((c) => `<option value="${c.id}">${escapeHtml(c.name)}</option>`).join("") : '<option value="">Önce sınıf oluşturun</option>';
  state.selectedManagementClassId = data.classes.some((c) => String(c.id) === previousManagementClass) ? previousManagementClass : String(data.classes[0]?.id || "");
  managementSelect.value = state.selectedManagementClassId;
  renderStudentManagement();

  const list = document.getElementById("classes-list");
  const detailPanelToKeep = document.getElementById("class-detail-panel");
  if (detailPanelToKeep && list.contains(detailPanelToKeep)) list.after(detailPanelToKeep);
  if (!data.classes.length) {
    state.selectedClassDetailId = null;
    document.getElementById("class-detail-panel").classList.add("hidden");
    list.innerHTML = "<p class='text-secondary'>Henüz sınıf oluşturulmadı.</p>";
    document.getElementById("attendance-list").innerHTML = "<tr><td colspan='2' class='text-secondary'>Önce bir sınıf oluşturun.</td></tr>";
    document.getElementById("homework-list").innerHTML = "";
    loadAttendanceReport();
    return;
  }

  list.innerHTML = data.classes.map((c) => {
    const studs = data.students.filter((s) => Number(s.class_id) === Number(c.id));
    return `
      <article class="card class-list-card">
        <div class="class-list-card-heading">
          <button class="class-open-button" type="button" data-class-open="${c.id}" aria-expanded="${Number(state.selectedClassDetailId) === Number(c.id)}">
            <span><strong>${escapeHtml(c.name)}</strong><small>${c.grade ? `${escapeHtml(c.grade)} · ` : ""}${studs.length} öğrenci${classLessonDays(c) ? ` · <span class="class-lesson-days">${escapeHtml(classLessonDays(c))}</span>` : ""} · Sınıf ayrıntılarını aç</small></span><span aria-hidden="true">›</span>
          </button>
          <div class="class-card-actions"><button class="btn btn-secondary" type="button" onclick="editClass(${c.id})">Sınıfı Düzenle</button><button class="btn btn-danger" type="button" onclick="deleteClass(${c.id})">Sınıfı Sil</button></div>
        </div>
      </article>
    `;
  }).join("");
  list.querySelectorAll(".class-list-card").forEach((card) => {
    card.addEventListener("click", handleClassCardClick);
  });
  if (state.selectedClassDetailId && !data.classes.some((item) => Number(item.id) === Number(state.selectedClassDetailId))) state.selectedClassDetailId = null;
  if (state.selectedClassDetailId) await renderClassDetail(state.selectedClassDetailId);
  if (data.classes.length) loadClassTracking();
  else {
    document.getElementById("attendance-list").innerHTML = "<tr><td colspan='2' class='text-secondary'>Önce bir sınıf oluşturun.</td></tr>";
    document.getElementById("homework-list").innerHTML = "";
  }
  loadAttendanceReport();
}

function classLessonDays(c) {
  const order = ["Pazartesi", "Salı", "Çarşamba", "Perşembe", "Cuma", "Cumartesi", "Pazar"];
  const rows = scheduleRowsForClass(c, state.weeklyProgramRows || []).filter((row) => row.weekday);
  const items = [...new Map(rows.map((row) => [`${row.weekday}|${row.lesson_times || ""}`, row])).values()]
    .sort((a, b) => order.indexOf(a.weekday) - order.indexOf(b.weekday));
  return items.map((row) => `${String(row.weekday).trim()}${row.lesson_times ? ` ${row.lesson_times}` : ""}`).join(" · ");
}

function renderStudentManagement() {
  const select = document.getElementById("student-management-class");
  const body = document.getElementById("student-management-rows");
  if (!select || !body) return;
  const classId = Number(select.value || state.selectedManagementClassId);
  const students = state.students.filter((student) => Number(student.class_id) === classId);
  body.innerHTML = students.length ? students.map((student) => `<tr data-managed-student-row="${student.id}"><td><strong>${escapeHtml(student.name)}</strong><small>${student.student_number ? `Okul no: ${escapeHtml(student.student_number)}` : ""}</small></td><td><select class="form-control student-target-class" data-target-for="${student.id}" aria-label="${escapeHtml(student.name)} için hedef sınıf"><option value="">Sınıf seç...</option>${state.classes.filter((item) => Number(item.id) !== Number(student.class_id)).map((item) => `<option value="${item.id}">${escapeHtml(item.name)}</option>`).join("")}</select></td><td><div class="student-management-actions"><button class="btn btn-secondary btn-sm" type="button" data-student-move="${student.id}">Taşı</button><button class="btn btn-danger btn-sm" type="button" data-student-delete="${student.id}">Sınıftan sil</button></div></td></tr>`).join("") : '<tr><td colspan="3" class="text-secondary">Bu sınıfta öğrenci bulunmuyor.</td></tr>';
  document.getElementById("student-management-count").textContent = `${students.length} aktif öğrenci. Taşıma işlemi öğrencinin önceki yoklama kayıtlarını korur.`;
}

document.getElementById("student-management-class").addEventListener("change", (event) => {
  state.selectedManagementClassId = event.target.value;
  renderStudentManagement();
});

document.getElementById("student-management-view").addEventListener("click", async (event) => {
  const moveButton = event.target.closest("[data-student-move]");
  const deleteButton = event.target.closest("[data-student-delete]");
  if (moveButton) {
    const studentId = Number(moveButton.dataset.studentMove);
    const target = document.querySelector(`[data-target-for="${studentId}"]`)?.value;
    if (!target) { showAlert("Öğrenciyi taşımak için hedef sınıf seçin.", "error"); return; }
    await moveStudent(studentId, target);
  }
  if (deleteButton) await deleteStudent(Number(deleteButton.dataset.studentDelete));
});

document.getElementById("student-management-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  const name = document.getElementById("managed-student-name").value.trim();
  if (!state.selectedManagementClassId) { showAlert("Öğrenci eklemek için önce sınıf oluşturun.", "error"); return; }
  try {
    await api("/api/students", "POST", { class_id: Number(state.selectedManagementClassId), name, student_number: document.getElementById("managed-student-number").value.trim() });
    form.reset();
    await loadClasses();
    showAlert("Öğrenci sınıfa eklendi.", "success");
  } catch (error) { showAlert(error.message, "error"); }
});

function parseBulkStudents(text) {
  return String(text || "").split(/\r?\n/).map((line) => line.trim()).filter(Boolean).map((line) => {
    let number = "", name = line;
    const parts = line.split(/\t|;|,/).map((p) => p.trim()).filter(Boolean);
    if (parts.length >= 2) {
      const numIdx = parts.findIndex((p) => /^\d{1,10}$/.test(p));
      if (numIdx >= 0) { number = parts[numIdx]; name = parts.filter((_, i) => i !== numIdx).join(" "); }
      else name = parts.join(" ");
    } else {
      const m = line.match(/^(\d{1,10})[\s.\-)]+(.+)$/) || line.match(/^(.+?)\s+(\d{1,10})$/);
      if (m) {
        if (/^\d+$/.test(m[1])) { number = m[1]; name = m[2]; } else { name = m[1]; number = m[2]; }
      }
    }
    return { name: name.trim(), student_number: number };
  }).filter((s) => s.name);
}

document.getElementById("student-bulk-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!state.selectedManagementClassId) { showAlert("Önce bir sınıf seçin veya oluşturun.", "error"); return; }
  const list = parseBulkStudents(document.getElementById("student-bulk-text").value);
  if (!list.length) { showAlert("Eklenecek öğrenci bulunamadı.", "error"); return; }
  try {
    const res = await api("/api/students/bulk", "POST", { class_id: Number(state.selectedManagementClassId), students: list });
    document.getElementById("student-bulk-text").value = "";
    await loadClasses();
    showAlert(res?.message || `${list.length} öğrenci eklendi.`, "success");
  } catch (error) { showAlert(error.message, "error"); }
});

function renderClassesOverview() {
  const classes = state.classes || [];
  const students = state.students || [];
  const scheduleRows = state.weeklyProgramRows || [];
  const weekly = scheduleRows.reduce((sum, row) => sum + (Number(row.weekly_hours) || 0), 0);
  const annual = scheduleRows.reduce((sum, row) => sum + (Number(row.annual_plan_hours) || 0), 0);
  document.getElementById("overview-class-count").textContent = classes.length;
  document.getElementById("overview-student-count").textContent = students.length;
  document.getElementById("overview-weekly-hours").textContent = weekly;
  document.getElementById("overview-annual-hours").textContent = annual;
  document.getElementById("classes-welcome-line").textContent = `${state.user?.institution || "Öğretmen çalışma alanı"} · ${classes.length} sınıf/grup ve ${students.length} öğrenci kaydı`;
  document.getElementById("overview-classes-list").innerHTML = classes.length ? classes.map((item) => {
    const count = students.filter((student) => Number(student.class_id) === Number(item.id)).length;
    const lessons = scheduleRowsForClass(item, scheduleRows);
    const lessonDetails = [...new Set(lessons.map((row) => `${row.weekday}${row.lesson_times ? ` · ${row.lesson_times}` : ""}`))];
    const currentPlan = getCurrentWeekPlanForClass(item.name);
    const planLine = currentPlan
      ? (Number(currentPlan.lesson_hours) === 0
        ? `<small class="overview-class-times" style="color:#b45309;font-weight:600;margin-top:4px;">📅 ${currentPlan.week_no}. Hafta (${escapeHtml(currentPlan.lesson_date)}): ${escapeHtml(currentPlan.activity || "Tatil")}</small>`
        : `<small class="overview-class-times" style="color:#0f766e;font-weight:600;margin-top:4px;">📌 ${currentPlan.week_no}. Hafta: ${escapeHtml(currentPlan.topic || currentPlan.module_name || "Planlı ders")}</small>`)
      : "";
    return `<button type="button" class="overview-class-card" data-overview-class="${item.id}"><strong>${escapeHtml(item.name)}</strong><span>${escapeHtml(item.grade || "Sınıf / grup")} · ${count} öğrenci</span><small class="overview-class-times">${lessonDetails.length ? lessonDetails.map(escapeHtml).join(" · ") : "Ders günü ve saati eklenmemiş"}</small>${planLine}<b aria-hidden="true">→</b></button>`;
  }).join("") : "<p class='text-secondary'>Henüz sınıf eklenmemiş. Sınıf oluşturmak için Sınıflarım menüsüne geçin.</p>";
}

async function loadAttendanceReport() {
  const filter = document.getElementById("attendance-report-class");
  if (!filter) return;
  const previous = filter.value;
  try {
    const data = await api("/api/attendance-report");
    state.attendanceReportRows = data.rows || [];
    filter.innerHTML = `<option value="">Tüm sınıflar</option>${state.classes.map((item) => `<option value="${item.id}">${escapeHtml(item.name)}${item.grade ? ` (${escapeHtml(item.grade)})` : ""}</option>`).join("")}`;
    if ([...filter.options].some((option) => option.value === previous)) filter.value = previous;
    renderAttendanceReport();
  } catch (error) { showAlert(error.message, "error"); }
}

function renderAttendanceReport() {
  const filterValue = document.getElementById("attendance-report-class").value;
  const rows = state.attendanceReportRows.filter((item) => !filterValue || String(item.class_id) === filterValue);
  const classHours = (className) => {
    const normalize = (value) => String(value || "").toLocaleLowerCase("tr-TR").replace(/\s+/g, "").replace(/\([^)]*\)/g, "");
    const classKey = normalize(className);
    const program = (state.weeklyProgramRows || []).find((item) => {
      const groupKey = normalize(item.group_name);
      return groupKey && (classKey === groupKey || classKey.startsWith(groupKey) || groupKey.startsWith(classKey));
    });
    return program ? Number(program.weekly_hours) : null;
  };
  document.getElementById("attendance-report-rows").innerHTML = rows.length ? rows.map((item) => {
    const hours = classHours(item.class_name);
    const absent = Number(item.absent_days) || 0;
    return `<tr><td>${escapeHtml(item.class_name)}${item.class_grade ? ` (${escapeHtml(item.class_grade)})` : ""}</td><td>${escapeHtml(item.student_name)}</td><td>${Number(item.present_days) || 0}</td><td class="${absent ? "attendance-report-absence" : ""}">${absent}</td><td>${hours === null ? "—" : absent * hours}</td></tr>`;
  }).join("") : '<tr><td colspan="5" class="text-secondary">Gösterilecek öğrenci veya yoklama kaydı bulunmuyor.</td></tr>';
  const absent = rows.reduce((sum, item) => sum + (Number(item.absent_days) || 0), 0);
  document.getElementById("overview-attendance-summary").innerHTML = absent ? `<strong>${absent}</strong><span>gelmedi kaydı</span>` : "<span>Henüz gelmedi olarak işaretlenmiş yoklama bulunmuyor.</span>";
}

function switchClassesView(view) {
  document.querySelectorAll(".classes-subview").forEach((panel) => panel.classList.add("hidden"));
  document.getElementById(({ overview: "classes-overview-view", manage: "classes-manage-view", "annual-plan": "class-annual-plan-view", "student-management": "student-management-view", "attendance-report": "attendance-report-view" })[view] || "classes-overview-view").classList.remove("hidden");
  document.querySelectorAll("[data-classes-view]").forEach((button) => button.classList.toggle("active", button.dataset.classesView === view));
  if (view === "attendance-report") loadAttendanceReport();
  if (view === "annual-plan") loadClassAnnualPlans();
}

function normalizePlanClassKey(name) {
  return String(name || "")
    .toLocaleLowerCase("tr-TR")
    .replace(/[\/\\\-_\s]+/g, "")
    .trim();
}

function parsePlanDate(dateStr) {
  const s = String(dateStr || "").trim();
  const dmy = s.match(/^(\d{1,2})\.(\d{1,2})\.(\d{4})$/);
  if (dmy) return new Date(Number(dmy[3]), Number(dmy[2]) - 1, Number(dmy[1]));
  const ymd = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (ymd) return new Date(Number(ymd[1]), Number(ymd[2]) - 1, Number(ymd[3]));
  return null;
}

function detectCurrentPlanWeek(plans = state.classAnnualPlans || []) {
  if (!plans.length) return null;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const monday = new Date(today);
  const day = (monday.getDay() + 6) % 7;
  monday.setDate(monday.getDate() - day);
  const sunday = new Date(monday);
  sunday.setDate(monday.getDate() + 6);

  const byWeek = new Map();
  plans.forEach((p) => {
    const w = Number(p.week_no) || 0;
    if (!w) return;
    const dt = parsePlanDate(p.lesson_date);
    if (!byWeek.has(w)) byWeek.set(w, []);
    if (dt) byWeek.get(w).push(dt);
  });

  // 1) Exact match: any lesson date in this Monday..Sunday week
  for (const [w, dates] of byWeek.entries()) {
    if (dates.some((d) => d >= monday && d <= sunday)) return w;
  }
  // 2) Nearest upcoming or most recent week
  let bestWeek = [...byWeek.keys()].sort((a, b) => a - b)[0] || null;
  let bestDiff = Infinity;
  for (const [w, dates] of byWeek.entries()) {
    for (const d of dates) {
      const diff = Math.abs(d.getTime() - today.getTime());
      if (diff < bestDiff) {
        bestDiff = diff;
        bestWeek = w;
      }
    }
  }
  return bestWeek;
}

function getCurrentWeekPlanForClass(className) {
  const plans = state.classAnnualPlans || [];
  if (!plans.length) return null;
  const key = normalizePlanClassKey(className);
  const currentWeek = state.currentDetectedPlanWeek || detectCurrentPlanWeek(plans);
  if (!currentWeek) return null;
  const weekPlans = plans.filter((p) => Number(p.week_no) === Number(currentWeek));
  return weekPlans.find((p) => p.class_key === key || normalizePlanClassKey(p.class_name) === key)
    || weekPlans.find((p) => {
      const pk = p.class_key || normalizePlanClassKey(p.class_name);
      return pk && key && (key.startsWith(pk) || pk.startsWith(key));
    })
    || null;
}

async function loadClassAnnualPlans() {
  try {
    const data = await api("/api/class-plans");
    state.classAnnualPlans = data.plans || [];
    state.currentDetectedPlanWeek = detectCurrentPlanWeek(state.classAnnualPlans);
    if (!state.selectedPlanWeek || !state.classAnnualPlans.some((p) => Number(p.week_no) === Number(state.selectedPlanWeek))) {
      state.selectedPlanWeek = state.currentDetectedPlanWeek;
    }
    renderClassAnnualPlanView();
    renderClassesOverview();
  } catch (err) {
    console.warn("Yıllık plan yüklenemedi:", err);
  }
}

function renderClassAnnualPlanView() {
  const plans = state.classAnnualPlans || [];
  const controls = document.getElementById("annual-plan-controls");
  const clearBtn = document.getElementById("annual-plan-clear-btn");
  const container = document.getElementById("annual-plan-content");
  if (!container) return;

  if (!plans.length) {
    controls?.classList.add("hidden");
    clearBtn?.classList.add("hidden");
    container.innerHTML = `<div style="padding:24px;border:1px dashed #cbd5e1;border-radius:12px;text-align:center;color:#475569;">
      <p style="margin:0 0 8px;font-weight:600;">Henüz yıllık plan yüklenmemiş</p>
      <p style="margin:0;font-size:0.92rem;">Yukarıdaki <b>Excel Yıllık Plan Yükle</b> butonuna tıklayarak her sınıfın ayrı sayfasının bulunduğu Excel dosyanızı (.xlsx) seçin. Sistem bulunduğunuz haftaya göre tüm sınıfların konusunu otomatik gösterecektir.</p>
    </div>`;
    return;
  }

  controls?.classList.remove("hidden");
  clearBtn?.classList.remove("hidden");

  const weeks = [...new Set(plans.map((p) => Number(p.week_no)).filter((w) => w > 0))].sort((a, b) => a - b);
  const classNames = [...new Set(plans.map((p) => p.class_name))];
  const currentWeek = state.currentDetectedPlanWeek || weeks[0];
  if (!state.selectedPlanWeek || !weeks.includes(Number(state.selectedPlanWeek))) {
    state.selectedPlanWeek = currentWeek;
  }

  const weekSelect = document.getElementById("annual-plan-week-select");
  if (weekSelect) {
    weekSelect.innerHTML = weeks.map((w) => {
      const sample = plans.find((p) => Number(p.week_no) === w);
      const month = sample?.month_name ? ` · ${sample.month_name}` : "";
      const badge = w === currentWeek ? " (Bu Hafta)" : "";
      return `<option value="${w}" ${Number(state.selectedPlanWeek) === w ? "selected" : ""}>${w}. Hafta${escapeHtml(month)}${badge}</option>`;
    }).join("");
  }

  const classSelect = document.getElementById("annual-plan-class-select");
  if (classSelect) {
    const selectedClass = state.selectedPlanClass || "";
    classSelect.innerHTML = `<option value="">Tüm Sınıflar (Seçili Hafta)</option>` +
      classNames.map((cn) => `<option value="${escapeHtml(cn)}" ${selectedClass === cn ? "selected" : ""}>${escapeHtml(cn)} (Tüm Yıl)</option>`).join("");
  }

  const selectedClass = state.selectedPlanClass || "";
  if (selectedClass) {
    const classRows = plans.filter((p) => p.class_name === selectedClass).sort((a, b) => (Number(a.week_no) || 0) - (Number(b.week_no) || 0));
    container.innerHTML = `<div class="table-wrap"><table class="attendance-report-table">
      <thead><tr><th>Hafta</th><th>Tarih</th><th>Saat</th><th>Modül</th><th>Tema / Konu</th><th>Kazanım</th><th>Etkinlik / Süreç</th></tr></thead>
      <tbody>${classRows.map((r) => {
        const isCurrent = Number(r.week_no) === Number(currentWeek);
        const isHoliday = Number(r.lesson_hours) === 0;
        const rowStyle = isCurrent
          ? "background:#ecfdf5;outline:2px solid #0AA69F;"
          : (isHoliday ? "background:#f8fafc;color:#64748b;" : "");
        return `<tr style="${rowStyle}">
          <td><strong>${r.week_no}. Hafta</strong>${isCurrent ? '<br><span style="font-size:0.75rem;color:#0f766e;font-weight:700;">BU HAFTA</span>' : ""}</td>
          <td>${escapeHtml(r.lesson_date || r.month_name)}</td>
          <td>${isHoliday ? "Tatil" : `${r.lesson_hours} sa`}</td>
          <td>${escapeHtml(r.module_name || "—")}</td>
          <td><strong>${escapeHtml(r.topic || (isHoliday ? "Tatil / Ders Yok" : "—"))}</strong></td>
          <td style="font-size:0.86rem;">${escapeHtml(r.outcome || "—")}</td>
          <td style="font-size:0.86rem;">${escapeHtml(r.activity || "—")}</td>
        </tr>`;
      }).join("")}</tbody></table></div>`;
    return;
  }

  const weekNo = Number(state.selectedPlanWeek);
  const weekRows = plans.filter((p) => Number(p.week_no) === weekNo);
  const isCurrentWeek = weekNo === currentWeek;
  container.innerHTML = `
    <div style="margin-bottom:12px;display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px;">
      <strong style="font-size:1.05rem;">${weekNo}. Hafta Konuları ${isCurrentWeek ? '<span style="background:#0AA69F;color:#fff;padding:2px 8px;border-radius:999px;font-size:0.78rem;margin-left:6px;">BU HAFTA</span>' : ""}</strong>
      <span class="text-secondary" style="font-size:0.9rem;">${weekRows.length} sınıf gösteriliyor</span>
    </div>
    <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(310px,1fr));gap:14px;">
      ${weekRows.map((r) => {
        const isHoliday = Number(r.lesson_hours) === 0;
        const planId = Number(r.id) || 0;
        const isOpen = Number(state.activePlanShareId) === planId && !isHoliday;
        const defaultText = `${r.class_name} sınıfı ile ${r.week_no}. Hafta (${r.lesson_date || r.month_name}) dersimizde "${r.topic || r.module_name}"${r.module_name && r.topic ? ` (${r.module_name})` : ""} konusunda gerçekleştirdiğimiz öğrenci etkinliği:`;
        const rk = r.class_key || normalizePlanClassKey(r.class_name);
        const matchedSched = (state.weeklyProgramRows || []).find((sr) => {
          const sk = normalizePlanClassKey(sr.group_name);
          return sk && rk && (sk === rk || sk.startsWith(rk) || rk.startsWith(sk));
        });
        const dt = parsePlanDate(r.lesson_date);
        const trDays = ["Pazar", "Pazartesi", "Salı", "Çarşamba", "Perşembe", "Cuma", "Cumartesi"];
        const dayLabel = (matchedSched && matchedSched.weekday) || (dt ? trDays[dt.getDay()] : "");
        const timeLabel = matchedSched && matchedSched.lesson_times ? matchedSched.lesson_times : "";
        const schedSummary = [dayLabel, timeLabel].filter(Boolean).join(" · ");
        return `<article class="card annual-plan-card" data-plan-card-id="${planId}" style="padding:14px;border-left:4px solid ${isHoliday ? "#f59e0b" : "#0AA69F"};margin:0;user-select:text;-webkit-user-select:text;">
          <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px;margin-bottom:4px;">
            <div>
              <strong style="font-size:1rem;display:block;">${escapeHtml(r.class_name)}</strong>
              ${schedSummary ? `<small style="font-size:0.78rem;color:#0f766e;font-weight:600;display:block;margin-top:2px;">🕒 ${escapeHtml(schedSummary)}</small>` : ""}
            </div>
            <span style="font-size:0.82rem;padding:2px 8px;border-radius:999px;white-space:nowrap;background:${isHoliday ? "#fef3c7;color:#92400e" : "#e6f7f6;color:#0f766e"};font-weight:600;">${escapeHtml(r.lesson_date || r.month_name)} · ${isHoliday ? "Tatil" : `${r.lesson_hours} saat`}</span>
          </div>
          ${isHoliday
            ? `<p style="margin:6px 0 0;color:#92400e;font-weight:500;">${escapeHtml(r.activity || "Resmî tatil / ara tatil")}</p>`
            : `${r.module_name ? `<div style="font-size:0.82rem;color:#64748b;margin-bottom:4px;">Modül: <b>${escapeHtml(r.module_name)}</b></div>` : ""}
               <div style="font-size:0.98rem;font-weight:700;color:#0f172a;margin-bottom:6px;">${escapeHtml(r.topic || "Konu belirtilmemiş")}</div>
               ${r.outcome ? `<div style="font-size:0.85rem;color:#334155;margin-bottom:6px;"><b>Kazanım:</b> ${escapeHtml(r.outcome)}</div>` : ""}
               ${r.activity ? `<div style="font-size:0.84rem;color:#475569;margin-bottom:4px;"><b>Etkinlik:</b> ${escapeHtml(r.activity)}</div>` : ""}
               ${r.materials ? `<div style="font-size:0.8rem;color:#64748b;"><b>Araçlar:</b> ${escapeHtml(r.materials)}</div>` : ""}`
          }
          ${r.special_days ? `<div style="margin-top:6px;font-size:0.78rem;color:#7c3aed;">★ ${escapeHtml(r.special_days)}</div>` : ""}
          ${!isHoliday ? `
            <div style="margin-top:10px;padding-top:8px;border-top:1px solid #e2e8f0;display:flex;justify-content:flex-end;gap:8px;flex-wrap:wrap;">
              <button type="button" class="btn btn-secondary btn-sm" data-plan-copy="${planId}">📋 Kopyala</button>
              <button type="button" class="btn btn-secondary btn-sm" data-plan-share-toggle="${planId}">${isOpen ? "Kapat" : "🔗 Etkinlik Linki Paylaş"}</button>
            </div>
            ${isOpen ? `
              <form class="plan-share-form" data-plan-share-form="${planId}" style="margin-top:10px;padding:12px;border-radius:10px;background:#f8fafc;border:1px solid #cbd5e1;cursor:default;">
                <div class="form-group" style="margin-bottom:8px;">
                  <label class="form-label" style="font-size:0.84rem;margin-bottom:4px;">Öğrenci Etkinliği Web Adresi (URL)</label>
                  <input type="url" class="form-control plan-share-url" placeholder="https://scratch.mit.edu/... veya etkinlik linki" required>
                </div>
                <div class="form-group" style="margin-bottom:10px;">
                  <label class="form-label" style="font-size:0.84rem;margin-bottom:4px;">Anasayfada Yayınlanacak Metin</label>
                  <textarea class="form-control plan-share-text" rows="3" required>${escapeHtml(defaultText)}</textarea>
                </div>
                <div style="display:flex;gap:8px;justify-content:flex-end;">
                  <button type="button" class="btn btn-secondary btn-sm" data-plan-share-cancel="${planId}">Vazgeç</button>
                  <button type="submit" class="btn btn-primary btn-sm">Anasayfada Yayınla</button>
                </div>
              </form>
            ` : ""}
          ` : ""}
        </article>`;
      }).join("")}
    </div>`;
}

function formatExcelDateCell(val) {
  if (val === null || val === undefined || val === "") return "";
  if (typeof val === "number" && val > 20000 && val < 80000) {
    const utcDays = Math.floor(val - 25569);
    const d = new Date(utcDays * 86400 * 1000);
    const dd = String(d.getUTCDate()).padStart(2, "0");
    const mm = String(d.getUTCMonth() + 1).padStart(2, "0");
    const yyyy = d.getUTCFullYear();
    return `${dd}.${mm}.${yyyy}`;
  }
  return String(val).trim();
}

function parseAnnualPlanWorkbook(workbook, XLSX) {
  const rows = [];
  const skipSheets = new Set(["dersprogramı", "dersprogrami", "bilgiler", "özet", "ozet", "kapak"]);
  for (const sheetName of workbook.SheetNames || []) {
    const normSheet = normalizePlanClassKey(sheetName);
    if (!normSheet || skipSheets.has(normSheet)) continue;
    const sheet = workbook.Sheets[sheetName];
    if (!sheet) continue;
    const matrix = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: "" });
    let headerIdx = -1;
    let cols = {};
    for (let i = 0; i < Math.min(matrix.length, 15); i++) {
      const cells = (matrix[i] || []).map((c) => String(c || "").toLocaleLowerCase("tr-TR").replace(/\s+/g, " ").trim());
      if (cells.filter(Boolean).length < 3) continue;
      const hasWeek = cells.some((c) => c.includes("hafta"));
      const hasTopic = cells.some((c) => c.includes("konu") || c.includes("tema") || c.includes("kazanım") || c.includes("kazanim"));
      if (hasWeek && hasTopic) {
        headerIdx = i;
        cells.forEach((c, idx) => {
          if (c === "ay" || c.startsWith("ay ")) cols.month = idx;
          else if (c.includes("hafta") && !c.includes("belirli") && cols.week === undefined) cols.week = idx;
          else if (c.includes("tarih")) cols.date = idx;
          else if (c.includes("saat")) cols.hours = idx;
          else if (c.includes("modül") || c.includes("modul") || c.includes("ünite") || c.includes("unite")) cols.module = idx;
          else if (c.includes("tema") || c.includes("konu")) cols.topic = idx;
          else if (c.includes("kazanım") || c.includes("kazanim") || c.includes("çıktı") || c.includes("cikti")) cols.outcome = idx;
          else if (c.includes("etkinlik") || c.includes("süreç") || c.includes("surec")) cols.activity = idx;
          else if (c.includes("araç") || c.includes("arac") || c.includes("gereç") || c.includes("materyal")) cols.materials = idx;
          else if (c.includes("ölçme") || c.includes("olcme") || c.includes("değerlendirme")) cols.assessment = idx;
          else if (c.includes("belirli gün") || c.includes("belirli gun")) cols.special = idx;
        });
        break;
      }
    }
    if (headerIdx === -1) continue;
    for (let r = headerIdx + 1; r < matrix.length; r++) {
      const row = matrix[r] || [];
      const weekRaw = cols.week !== undefined ? row[cols.week] : "";
      const weekNum = parseInt(String(weekRaw || "").replace(/[^\d]/g, ""), 10);
      if (!weekNum || weekNum < 1 || weekNum > 60) continue;
      const monthName = cols.month !== undefined ? String(row[cols.month] || "").trim() : "";
      const lessonDate = cols.date !== undefined ? formatExcelDateCell(row[cols.date]) : "";
      const hoursVal = cols.hours !== undefined ? parseInt(String(row[cols.hours] || "0").replace(/[^\d]/g, ""), 10) : 0;
      rows.push({
        class_name: sheetName.trim(),
        class_key: normSheet,
        month_name: monthName,
        week_no: weekNum,
        lesson_date: lessonDate,
        lesson_hours: Number.isFinite(hoursVal) ? hoursVal : 0,
        module_name: cols.module !== undefined ? String(row[cols.module] || "").trim() : "",
        topic: cols.topic !== undefined ? String(row[cols.topic] || "").trim() : "",
        outcome: cols.outcome !== undefined ? String(row[cols.outcome] || "").trim() : "",
        activity: cols.activity !== undefined ? String(row[cols.activity] || "").trim() : "",
        materials: cols.materials !== undefined ? String(row[cols.materials] || "").trim() : "",
        assessment: cols.assessment !== undefined ? String(row[cols.assessment] || "").trim() : "",
        special_days: cols.special !== undefined ? String(row[cols.special] || "").trim() : "",
      });
    }
  }
  return rows;
}

document.getElementById("annual-plan-excel-file")?.addEventListener("change", async (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  try {
    const XLSX = await loadSheetJs();
    const buf = await file.arrayBuffer();
    const workbook = XLSX.read(buf, { type: "array" });
    const parsedRows = parseAnnualPlanWorkbook(workbook, XLSX);
    if (!parsedRows.length) {
      throw new Error("Excel dosyasında uygun yıllık plan sayfası bulunamadı (Hafta ve Konu/Tema sütunları gerekli).");
    }
    const res = await api("/api/class-plans/import", "POST", { rows: parsedRows, replace_all: true });
    showAlert(res.message || "Yıllık plan yüklendi.", "success");
    await loadClassAnnualPlans();
  } catch (err) {
    showAlert(err.message || "Excel yıllık planı yüklenemedi.", "error");
  } finally {
    e.target.value = "";
  }
});

document.getElementById("annual-plan-week-select")?.addEventListener("change", (e) => {
  state.selectedPlanWeek = Number(e.target.value) || state.currentDetectedPlanWeek;
  renderClassAnnualPlanView();
});
document.getElementById("annual-plan-class-select")?.addEventListener("change", (e) => {
  state.selectedPlanClass = e.target.value || "";
  renderClassAnnualPlanView();
});
document.getElementById("annual-plan-prev-week")?.addEventListener("click", () => {
  const weeks = [...new Set((state.classAnnualPlans || []).map((p) => Number(p.week_no)).filter((w) => w > 0))].sort((a, b) => a - b);
  const idx = weeks.indexOf(Number(state.selectedPlanWeek));
  if (idx > 0) { state.selectedPlanWeek = weeks[idx - 1]; renderClassAnnualPlanView(); }
});
document.getElementById("annual-plan-next-week")?.addEventListener("click", () => {
  const weeks = [...new Set((state.classAnnualPlans || []).map((p) => Number(p.week_no)).filter((w) => w > 0))].sort((a, b) => a - b);
  const idx = weeks.indexOf(Number(state.selectedPlanWeek));
  if (idx >= 0 && idx < weeks.length - 1) { state.selectedPlanWeek = weeks[idx + 1]; renderClassAnnualPlanView(); }
});
document.getElementById("annual-plan-today-btn")?.addEventListener("click", () => {
  state.selectedPlanClass = "";
  state.selectedPlanWeek = state.currentDetectedPlanWeek || detectCurrentPlanWeek(state.classAnnualPlans);
  renderClassAnnualPlanView();
});
document.getElementById("annual-plan-content")?.addEventListener("click", (e) => {
  if (e.target.closest(".plan-share-form")) {
    const cancelBtn = e.target.closest("[data-plan-share-cancel]");
    if (cancelBtn) {
      state.activePlanShareId = null;
      renderClassAnnualPlanView();
    }
    return;
  }
  const copyBtn = e.target.closest("[data-plan-copy]");
  if (copyBtn) {
    const copyId = Number(copyBtn.dataset.planCopy || 0);
    const r = (state.classAnnualPlans || []).find((p) => Number(p.id) === copyId);
    if (r) {
      const parts = [
        `${r.class_name} — ${r.week_no}. Hafta (${r.lesson_date || r.month_name || ""})`,
        r.module_name ? `Modül: ${r.module_name}` : "",
        r.topic ? `Konu: ${r.topic}` : "",
        r.outcome ? `Kazanım: ${r.outcome}` : "",
        r.activity ? `Etkinlik: ${r.activity}` : "",
        r.materials ? `Araçlar: ${r.materials}` : "",
      ].filter(Boolean);
      const textToCopy = parts.join("\n");
      navigator.clipboard?.writeText(textToCopy).then(
        () => showAlert("Yıllık plan metni panoya kopyalandı.", "success"),
        () => showAlert("Kopyalama başarısız oldu, metni seçerek kopyalayabilirsiniz.", "error")
      );
    }
    return;
  }
  const toggleBtn = e.target.closest("[data-plan-share-toggle]");
  if (!toggleBtn) return;
  const targetId = Number(toggleBtn.dataset.planShareToggle || 0);
  if (!targetId) return;
  const planRow = (state.classAnnualPlans || []).find((p) => Number(p.id) === targetId);
  if (!planRow || Number(planRow.lesson_hours) === 0) return;
  state.activePlanShareId = Number(state.activePlanShareId) === targetId ? null : targetId;
  renderClassAnnualPlanView();
  if (state.activePlanShareId) {
    document.querySelector(`[data-plan-share-form="${targetId}"] .plan-share-url`)?.focus();
  }
});

document.getElementById("annual-plan-content")?.addEventListener("submit", async (e) => {
  const form = e.target.closest(".plan-share-form");
  if (!form) return;
  e.preventDefault();
  const urlInput = form.querySelector(".plan-share-url");
  const textInput = form.querySelector(".plan-share-text");
  const submitBtn = form.querySelector('button[type="submit"]');
  let linkUrl = (urlInput?.value || "").trim();
  const content = (textInput?.value || "").trim();
  if (!linkUrl) {
    showAlert("Lütfen etkinliğin web adresini (URL) girin.", "error");
    return;
  }
  if (!/^https?:\/\//i.test(linkUrl)) linkUrl = `https://${linkUrl}`;
  if (submitBtn) submitBtn.disabled = true;
  try {
    const res = await api("/api/teacher-posts", "POST", {
      content,
      category: "Etkinlik",
      link_url: linkUrl,
      image_data: "",
    });
    if (res.post) {
      state.homeFeedPosts = [res.post, ...(state.homeFeedPosts || [])];
      state.homeFeedLoaded = true;
      renderHomeFeedList();
    }
    state.activePlanShareId = null;
    renderClassAnnualPlanView();
    showAlert("Etkinlik anasayfanızda yayınlandı!", "success");
  } catch (err) {
    showAlert(err.message || "Etkinlik yayınlanamadı.", "error");
  } finally {
    if (submitBtn) submitBtn.disabled = false;
  }
});

document.getElementById("annual-plan-clear-btn")?.addEventListener("click", async () => {
  if (!confirm("Yüklü tüm yıllık plan kayıtları silinsin mi?")) return;
  try {
    await api("/api/class-plans", "DELETE");
    state.classAnnualPlans = [];
    state.selectedPlanWeek = null;
    state.selectedPlanClass = "";
    renderClassAnnualPlanView();
    renderClassesOverview();
    showAlert("Yıllık plan temizlendi.", "success");
  } catch (err) { showAlert(err.message, "error"); }
});

document.getElementById("tab-classes").addEventListener("click", async (event) => {
  const viewButton = event.target.closest("[data-classes-view]");
  if (viewButton) { switchClassesView(viewButton.dataset.classesView); return; }
  if (event.target.closest("[data-classes-go='schedule']")) {
    document.querySelector('.tab-btn[data-tab="tab-schedule"]')?.click();
    return;
  }
  const overviewClass = event.target.closest("[data-overview-class]");
  if (overviewClass) {
    const classId = Number(overviewClass.dataset.overviewClass);
    switchClassesView("manage");
    state.selectedClassDetailId = classId;
    await loadClasses();
  }
});
document.getElementById("attendance-report-class").addEventListener("change", renderAttendanceReport);

async function renderClassDetail(classId) {
  const panel = document.getElementById("class-detail-panel");
  const classInfo = state.classes.find((item) => Number(item.id) === Number(classId));
  if (!classInfo) { panel.classList.add("hidden"); panel.innerHTML = ""; return; }
  const card = [...document.querySelectorAll("[data-class-open]")].find((item) => Number(item.dataset.classOpen) === Number(classId))?.closest(".class-list-card");
  if (card && panel.parentElement !== card) card.append(panel);
  panel.classList.remove("hidden");
  panel.innerHTML = "<p class='text-secondary'>Sınıf bilgileri yükleniyor…</p>";
  const dateValue = document.getElementById("tracking-date").value;
  let data;
  try {
    data = await api(`/api/class-tracking?class_id=${classId}&date=${dateValue}&compact=1`);
  } catch (error) {
    if (Number(state.selectedClassDetailId) !== Number(classId)) return;
    panel.innerHTML = `<div class="class-detail-load-error"><p class="text-secondary">Sınıf bilgileri alınamadı: ${escapeHtml(error.message)}</p><button class="btn btn-secondary btn-sm" type="button" data-class-detail-retry="${classId}">Tekrar dene</button></div>`;
    return;
  }
  const students = state.students.filter((item) => Number(item.class_id) === Number(classId));
  panel.innerHTML = `<div class="class-detail-heading"><div><p class="text-secondary">SINIF YOKLAMASI</p><h3>${escapeHtml(classInfo.name)} ${classInfo.grade ? `· ${escapeHtml(classInfo.grade)}` : ""}</h3></div><label class="class-detail-date">Yoklama tarihi<input class="form-control" type="date" data-detail-date value="${escapeHtml(dateValue)}" aria-label="Yoklama tarihi"></label><button class="btn btn-secondary btn-sm" type="button" data-class-detail-edit-toggle aria-expanded="false">Düzenle</button><button class="btn btn-secondary btn-sm" type="button" data-class-close>Kapat</button></div>
    <div class="class-detail-attendance">${students.map((student) => {
      const status = data.attendance[student.id] || "";
      return `<div class="class-attendance-row" data-attendance-row data-student-id="${student.id}" data-status="${status}"><strong>${escapeHtml(student.name)}</strong><div class="attendance-choice-group"><button type="button" class="attendance-choice ${status === "present" ? "active present" : ""}" data-attendance-choice="present" aria-pressed="${status === "present"}">Geldi</button><button type="button" class="attendance-choice ${status === "absent" ? "active absent" : ""}" data-attendance-choice="absent" aria-pressed="${status === "absent"}">Gelmedi</button><button type="button" class="attendance-choice ${status === "excused" ? "active excused" : ""}" data-attendance-choice="excused" aria-pressed="${status === "excused"}">İzinli</button></div></div>`;
    }).join("") || "<p class='text-secondary'>Bu sınıfa henüz öğrenci eklenmedi.</p>"}</div>
    <div class="class-detail-save-row"><span class="text-secondary">${students.length} öğrenci · Seçili tarih için</span><button class="btn btn-primary" type="button" data-attendance-save ${students.length ? "" : "disabled"}>Yoklamayı Kaydet</button></div>
    <div class="class-detail-edit-tools hidden"><details class="class-history-details class-transfer-details"><summary>Öğrenciyi başka sınıfa taşı</summary><form class="class-student-transfer-form"><label class="form-group"><span class="form-label">Taşınacak öğrenci</span><select class="form-control" name="student_id" required>${students.map((student) => `<option value="${student.id}">${escapeHtml(student.name)}</option>`).join("")}</select></label><label class="form-group"><span class="form-label">Hedef sınıf</span><select class="form-control" name="class_id" required>${state.classes.filter((item) => Number(item.id) !== Number(classId)).map((item) => `<option value="${item.id}">${escapeHtml(item.name)}</option>`).join("")}</select></label><button class="btn btn-secondary" type="submit" ${!students.length || state.classes.length < 2 ? "disabled" : ""}>Öğrenciyi Taşı</button></form><p class="text-secondary">Taşınan öğrencinin yoklama geçmişi korunur. Diğer öğrenciler ve sınıf kaydı yerinde kalır.</p></details></div>
    <details class="class-history-details" data-class-history><summary>Yoklama geçmişini yükle</summary><div data-class-history-content><p class="text-secondary">Açınca yoklama geçmişi yüklenecek.</p></div></details>
    <div class="class-detail-edit-tools hidden"><details class="class-history-details"><summary>Öğrenci listesini yönet</summary><div class="class-detail-roster">${students.map((student) => `<div class="class-student-row"><div><strong>${escapeHtml(student.name)}</strong><small>Okul no: ${escapeHtml(student.student_number || "-")}</small></div><div class="class-student-actions"><select class="form-control" aria-label="${escapeHtml(student.name)} öğrencisini başka sınıfa taşı" onchange="moveStudent(${student.id}, this.value)">${state.classes.map((item) => `<option value="${item.id}" ${Number(item.id) === Number(classId) ? "selected" : ""}>${escapeHtml(item.name)}</option>`).join("")}</select><button class="btn btn-danger btn-sm" type="button" onclick="deleteStudent(${student.id})">Sil</button></div></div>`).join("") || "<p class='text-secondary'>Bu sınıfta öğrenci yok.</p>"}</div></details></div>`;
}

async function handleClassCardClick(event) {
  const card = event.currentTarget;
  if (event.target.closest(".class-detail-panel, .class-card-actions")) return;
  const button = event.target.closest("[data-class-open]") || card.querySelector("[data-class-open]");
  if (!button) return;
  const classId = Number(button.dataset.classOpen);
  state.selectedClassDetailId = Number(state.selectedClassDetailId) === classId ? null : classId;
  if (state.selectedClassDetailId) document.getElementById("tracking-class").value = String(classId);
  document.querySelectorAll("[data-class-open]").forEach((item) => item.setAttribute("aria-expanded", String(Number(item.dataset.classOpen) === Number(state.selectedClassDetailId))));
  await renderClassDetail(state.selectedClassDetailId);
}

document.getElementById("class-detail-panel").addEventListener("click", async (event) => {
  const retry = event.target.closest("[data-class-detail-retry]");
  if (retry) { await renderClassDetail(Number(retry.dataset.classDetailRetry)); return; }
  if (event.target.closest("[data-class-close]")) { state.selectedClassDetailId = null; document.getElementById("class-detail-panel").classList.add("hidden"); return; }
  const editToggle = event.target.closest("[data-class-detail-edit-toggle]");
  if (editToggle) {
    const tools = [...document.querySelectorAll("#class-detail-panel .class-detail-edit-tools")];
    const open = tools.some((item) => item.classList.contains("hidden"));
    tools.forEach((item) => item.classList.toggle("hidden", !open));
    editToggle.textContent = open ? "Düzenlemeyi bitir" : "Düzenle";
    editToggle.setAttribute("aria-expanded", String(open));
    return;
  }
  const tab = event.target.closest("[data-detail-tab]");
  if (tab) {
    document.querySelectorAll("[data-detail-tab]").forEach((item) => item.classList.toggle("active", item === tab));
    document.querySelectorAll("[data-detail-section]").forEach((item) => item.classList.toggle("hidden", item.dataset.detailSection !== tab.dataset.detailTab));
  }
  const choice = event.target.closest("[data-attendance-choice]");
  if (choice) {
    const row = choice.closest("[data-attendance-row]");
    row.dataset.status = choice.dataset.attendanceChoice;
    row.querySelectorAll("[data-attendance-choice]").forEach((item) => {
      const active = item === choice;
      item.classList.toggle("active", active);
      item.classList.toggle("present", active && item.dataset.attendanceChoice === "present");
      item.classList.toggle("absent", active && item.dataset.attendanceChoice === "absent");
      item.classList.toggle("excused", active && item.dataset.attendanceChoice === "excused");
      item.setAttribute("aria-pressed", String(active));
    });
    return;
  }
  if (event.target.closest("[data-attendance-save]")) {
    const rows = [...document.querySelectorAll("#class-detail-panel [data-attendance-row]")];
    if (rows.some((row) => !row.dataset.status)) { showAlert("Kaydetmeden önce her öğrenci için yoklama durumu seçin.", "error"); return; }
    const saveButton = event.target.closest("[data-attendance-save]");
    saveButton.disabled = true;
    try {
      const result = await api("/api/attendance/bulk", "POST", {
        class_id: Number(state.selectedClassDetailId),
        date: document.getElementById("class-detail-panel").querySelector("[data-detail-date]").value,
        records: rows.map((row) => ({ student_id: Number(row.dataset.studentId), status: row.dataset.status })),
      });
      document.getElementById("tracking-date").value = document.getElementById("class-detail-panel").querySelector("[data-detail-date]").value;
      await renderClassDetail(state.selectedClassDetailId);
      await loadAttendanceReport();
      showAlert(`${result.saved} öğrencinin yoklaması kaydedildi.`, "success");
    } catch (error) { saveButton.disabled = false; showAlert(error.message, "error"); }
  }
});

document.getElementById("class-detail-panel").addEventListener("toggle", async (event) => {
  const details = event.target.closest("[data-class-history]");
  if (!details || !details.open || details.dataset.loaded === "true" || details.dataset.loading === "true") return;
  details.dataset.loading = "true";
  const content = details.querySelector("[data-class-history-content]");
  content.innerHTML = "<p class='text-secondary'>Yoklama geçmişi yükleniyor…</p>";
  try {
    const data = await api(`/api/class-tracking?class_id=${state.selectedClassDetailId}&date=${document.getElementById("tracking-date").value}&history=1`);
    const rows = data.attendance_history || [];
    details.querySelector("summary").textContent = `Yoklama geçmişi (${rows.length} kayıt)`;
    content.innerHTML = `<div class="table-wrap"><table><thead><tr><th>Tarih</th><th>Öğrenci</th><th>Durum</th></tr></thead><tbody>${rows.map((record) => `<tr><td>${escapeHtml(record.attendance_date)}</td><td>${escapeHtml(record.student_name)}</td><td>${({ present: "Geldi", absent: "Gelmedi", excused: "İzinli" })[record.status] || ""}</td></tr>`).join("") || '<tr><td colspan="3" class="text-secondary">Henüz yoklama geçmişi bulunmuyor.</td></tr>'}</tbody></table></div>`;
    details.dataset.loaded = "true";
  } catch (error) {
    content.innerHTML = `<p class="text-secondary">Geçmiş yüklenemedi: ${escapeHtml(error.message)}. Tekrar açmayı deneyin.</p>`;
  } finally { delete details.dataset.loading; }
}, true);

document.getElementById("class-detail-panel").addEventListener("change", async (event) => {
  const dateInput = event.target.closest("[data-detail-date]");
  if (dateInput) { document.getElementById("tracking-date").value = dateInput.value; await renderClassDetail(state.selectedClassDetailId); return; }
});

document.getElementById("class-detail-panel").addEventListener("submit", async (event) => {
  const form = event.target.closest(".class-student-transfer-form");
  if (!form) return;
  event.preventDefault();
  const values = new FormData(form);
  await moveStudent(Number(values.get("student_id")), Number(values.get("class_id")));
});

async function loadClassTracking() {
  const classId = document.getElementById("tracking-class").value;
  const dateValue = document.getElementById("tracking-date").value;
  if (!classId || !dateValue) return;
  const data = await api(`/api/class-tracking?class_id=${classId}&date=${dateValue}`);
  document.getElementById("attendance-list").innerHTML = data.students.map((student) => `
    <tr><td>${escapeHtml(student.name)}</td><td><select class="form-control attendance-status" data-student-id="${student.id}" aria-label="${escapeHtml(student.name)} yoklama durumu">
      <option value="" ${!data.attendance[student.id] ? "selected" : ""}>İşaretlenmedi</option>
      <option value="present" ${data.attendance[student.id] === "present" ? "selected" : ""}>Geldi</option>
      <option value="absent" ${data.attendance[student.id] === "absent" ? "selected" : ""}>Gelmedi</option>
      <option value="excused" ${data.attendance[student.id] === "excused" ? "selected" : ""}>İzinli</option>
    </select><span class="print-only attendance-print-value">${({ present: "Geldi", absent: "Gelmedi", excused: "İzinli" })[data.attendance[student.id]] || "İşaretlenmedi"}</span></td></tr>`).join("") || "<tr><td colspan='2' class='text-secondary'>Bu sınıfta öğrenci bulunmuyor.</td></tr>";
  document.getElementById("homework-list").innerHTML = data.homework.map((work) => `
    <article class="homework-item"><h4>${escapeHtml(work.title)} <small class="text-secondary">· ${escapeHtml(work.due_date)}</small></h4>
      <div class="homework-student-list">${data.students.map((student) => `<label class="checkbox-row"><input type="checkbox" class="homework-check" data-assignment-id="${work.id}" data-student-id="${student.id}" ${data.homework_checks[`${work.id}-${student.id}`] ? "checked" : ""}><span>${escapeHtml(student.name)}</span></label>`).join("") || "<span class='text-secondary'>Öğrenci yok.</span>"}</div>
    </article>`).join("") || "<p class='text-secondary'>Bu sınıf için henüz ödev eklenmedi.</p>";
}

document.getElementById("tracking-class").addEventListener("change", loadClassTracking);
document.getElementById("tracking-date").addEventListener("change", async () => {
  await loadClassTracking();
  if (state.selectedClassDetailId) await renderClassDetail(state.selectedClassDetailId);
});
document.getElementById("attendance-list").addEventListener("change", async (event) => {
  const select = event.target.closest(".attendance-status");
  if (!select || select.closest("#class-detail-panel") || !select.value) return;
  try {
    await api("/api/attendance", "POST", { student_id: Number(select.dataset.studentId), date: document.getElementById("tracking-date").value, status: select.value });
    const printable = select.parentElement.querySelector(".attendance-print-value");
    printable.textContent = ({ present: "Geldi", absent: "Gelmedi", excused: "İzinli" })[select.value] || "İşaretlenmedi";
    showAlert("Yoklama kaydedildi.", "success");
  } catch (error) { showAlert(error.message, "error"); }
});

document.getElementById("homework-list").addEventListener("change", async (event) => {
  const check = event.target.closest(".homework-check");
  if (!check) return;
  try {
    await api("/api/homework-check", "POST", { assignment_id: Number(check.dataset.assignmentId), student_id: Number(check.dataset.studentId), completed: check.checked });
    showAlert("Ödev durumu kaydedildi.", "success");
  } catch (error) { check.checked = !check.checked; showAlert(error.message, "error"); }
});

document.getElementById("homework-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  try {
    await api("/api/homework", "POST", { class_id: Number(document.getElementById("tracking-class").value), title: document.getElementById("homework-title").value, due_date: document.getElementById("homework-due-date").value });
    form.reset();
    await loadClassTracking();
    showAlert("Ödev eklendi.", "success");
  } catch (error) { showAlert(error.message, "error"); }
});

async function loadParentMeetings() {
  const warning = document.getElementById("meeting-encryption-warning");
  try {
    const data = await api("/api/parent-meetings");
    state.parentMeetings = data.meetings;
    state.parentMeetingsLoaded = true;
    warning.classList.add("hidden");
    renderParentMeetings();
  } catch (error) {
    if (error.message.includes("PARENT_NOTES_ENCRYPTION_KEY") || error.message.includes("şifreleme anahtarı")) {
      warning.textContent = error.message;
      warning.classList.remove("hidden");
      return;
    }
    showAlert(error.message, "error");
  }
}

function renderParentMeetings() {
  const list = document.getElementById("parent-meetings-list");
  if (!state.parentMeetings || !state.parentMeetings.length) {
    list.innerHTML = "<p class='text-secondary'>Henüz veli görüşmesi kaydı yok.</p>";
    return;
  }
  list.innerHTML = state.parentMeetings.map((meeting) => {
    const student = state.students.find((s) => Number(s.id) === Number(meeting.student_id));
    const when = new Date(meeting.meeting_at).toLocaleString("tr-TR");
    return `<article class="meeting-note"><div class="header-inner"><div><h3>${escapeHtml(meeting.contact_name)}${student ? ` · ${escapeHtml(student.name)}` : ""}</h3><time>${escapeHtml(when)}</time></div><div><button class="btn btn-secondary btn-sm" type="button" onclick="editParentMeeting(${meeting.id})">Düzenle</button> <button class="btn btn-danger btn-sm" type="button" onclick="deleteParentMeeting(${meeting.id})">Sil</button></div></div><p>${escapeHtml(meeting.notes).replace(/\n/g, "<br>")}</p></article>`;
  }).join("");
}

window.editParentMeeting = (id) => {
  const meeting = state.parentMeetings.find((item) => Number(item.id) === Number(id));
  if (!meeting) return;
  state.parentMeetingEditId = meeting.id;
  document.getElementById("meeting-student").value = meeting.student_id || "";
  document.getElementById("meeting-at").value = meeting.meeting_at.slice(0, 16);
  document.getElementById("meeting-contact").value = meeting.contact_name;
  document.getElementById("meeting-notes").value = meeting.notes;
  document.getElementById("meeting-submit").textContent = "Görüşmeyi Güncelle";
  document.getElementById("meeting-cancel-edit").classList.remove("hidden");
  document.getElementById("tab-meetings").scrollIntoView({ behavior: "smooth" });
};

window.deleteParentMeeting = async (id) => {
  if (!window.confirm("Bu veli görüşme kaydını silmek istiyor musunuz?")) return;
  try {
    await api(`/api/parent-meetings/${id}`, "DELETE");
    await loadParentMeetings();
    showAlert("Görüşme kaydı silindi.", "success");
  } catch (error) { showAlert(error.message, "error"); }
};

document.getElementById("meeting-cancel-edit").addEventListener("click", () => {
  state.parentMeetingEditId = null;
  document.getElementById("meeting-form").reset();
  document.getElementById("meeting-submit").textContent = "Görüşmeyi Kaydet";
  document.getElementById("meeting-cancel-edit").classList.add("hidden");
});

document.getElementById("meeting-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  const body = {
    student_id: document.getElementById("meeting-student").value || null,
    meeting_at: document.getElementById("meeting-at").value,
    contact_name: document.getElementById("meeting-contact").value,
    notes: document.getElementById("meeting-notes").value,
  };
  try {
    if (state.parentMeetingEditId) await api(`/api/parent-meetings/${state.parentMeetingEditId}`, "PUT", body);
    else await api("/api/parent-meetings", "POST", body);
    state.parentMeetingEditId = null;
    form.reset();
    document.getElementById("meeting-submit").textContent = "Görüşmeyi Kaydet";
    document.getElementById("meeting-cancel-edit").classList.add("hidden");
    await loadParentMeetings();
    showAlert("Görüşme notu şifrelenerek kaydedildi.", "success");
  } catch (error) { showAlert(error.message, "error"); }
});

window.moveStudent = async (sid, newClassId) => {
  if (!newClassId) return;
  try {
    await api(`/api/students/${sid}`, "PUT", { class_id: Number(newClassId) });
    showAlert("Öğrenci başka sınıfa taşındı. Önceki yoklama kayıtları korundu.", "success");
    await loadClasses();
  } catch (error) { showAlert(error.message, "error"); }
};

window.deleteStudent = async (sid) => {
  if (!window.confirm("Bu öğrenciyi sınıftan silmek istediğinizden emin misiniz? Öğrenciye bağlı yoklama ve ödev kayıtları da kalıcı olarak silinir.")) return;
  try {
    await api(`/api/students/${sid}`, "DELETE");
    await loadClasses();
    showAlert("Öğrenci ve ilişkili kayıtları silindi.", "success");
  } catch (error) { showAlert(error.message, "error"); }
};

window.deleteClass = async (cid) => {
  const item = state.classes.find((current) => Number(current.id) === Number(cid));
  if (!window.confirm(`“${item?.name || "Bu sınıf"}” sınıfını silmek istediğinizden emin misiniz? Sınıftaki öğrenciler ve ilişkili yoklama/ödev kayıtları kalıcı olarak silinir.`)) return;
  try {
    await api(`/api/classes/${cid}`, "DELETE");
    await loadClasses();
    showAlert("Sınıf silindi.", "success");
  } catch (error) { showAlert(error.message, "error"); }
};

document.getElementById("delete-all-classes-btn")?.addEventListener("click", async () => {
  const count = state.classes.length;
  if (!count) { showAlert("Silinecek sınıf yok.", "error"); return; }
  if (!window.confirm(`${count} sınıfın TÜMÜ silinecek. Öğrenciler ve ilişkili yoklama/ödev kayıtları kalıcı olarak silinir. Bu işlem geri alınamaz. Devam edilsin mi?`)) return;
  const typed = window.prompt('Onaylamak için SİL yazın:');
  if (String(typed || "").trim().toLocaleUpperCase("tr-TR") !== "SİL") { showAlert("Silme işlemi iptal edildi.", "error"); return; }
  try {
    await api("/api/classes", "DELETE");
    state.selectedClassDetailId = null;
    await loadClasses();
    showAlert("Tüm sınıflar ve öğrenciler silindi.", "success");
  } catch (error) { showAlert(error.message, "error"); }
});

window.editClass = (cid) => {
  const item = state.classes.find((current) => Number(current.id) === Number(cid));
  if (!item) return;
  state.editingClassId = Number(cid);
  document.getElementById("class-name").value = item.name;
  document.getElementById("class-grade").value = item.grade || "";
  document.getElementById("class-form-heading").textContent = "Sınıfı Düzenle";
  document.getElementById("class-submit-btn").textContent = "Değişiklikleri Kaydet";
  document.getElementById("class-cancel-edit-btn").classList.remove("hidden");
  switchClassesView("manage");
  document.getElementById("class-form").scrollIntoView({ behavior: "smooth", block: "center" });
};

document.getElementById("class-cancel-edit-btn").addEventListener("click", () => {
  state.editingClassId = null;
  document.getElementById("class-form").reset();
  document.getElementById("class-form-heading").textContent = "Yeni Sınıf";
  document.getElementById("class-submit-btn").textContent = "Sınıf Oluştur";
  document.getElementById("class-cancel-edit-btn").classList.add("hidden");
});

document.getElementById("class-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const body = { name: document.getElementById("class-name").value.trim(), grade: document.getElementById("class-grade").value.trim() };
  try {
    if (state.editingClassId) await api(`/api/classes/${state.editingClassId}`, "PUT", body);
    else await api("/api/classes", "POST", body);
    state.editingClassId = null;
    e.target.reset();
    document.getElementById("class-form-heading").textContent = "Yeni Sınıf";
    document.getElementById("class-submit-btn").textContent = "Sınıf Oluştur";
    document.getElementById("class-cancel-edit-btn").classList.add("hidden");
    await loadClasses();
    showAlert("Sınıf bilgileri kaydedildi.", "success");
  } catch (error) { showAlert(error.message, "error"); }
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

let pendingExcelClassImport = null;
let sheetJsLoadPromise = null;
const excelFileInput = document.getElementById("classes-excel-file");
const excelPreview = document.getElementById("excel-import-preview");
const excelStatus = document.getElementById("excel-import-status");
const excelImportButton = document.getElementById("excel-import-submit");

function loadSheetJs() {
  if (window.XLSX) return Promise.resolve(window.XLSX);
  if (!sheetJsLoadPromise) {
    sheetJsLoadPromise = new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = "https://cdn.sheetjs.com/xlsx-0.20.3/package/dist/xlsx.full.min.js";
      script.async = true;
      script.onload = () => {
        if (window.XLSX) resolve(window.XLSX);
        else { sheetJsLoadPromise = null; reject(new Error("Excel okuyucu yüklenemedi.")); }
      };
      script.onerror = () => { sheetJsLoadPromise = null; reject(new Error("Excel okuyucu indirilemedi. İnternet bağlantısını kontrol edin.")); };
      document.head.append(script);
    });
  }
  return sheetJsLoadPromise;
}

function normalizeExcelHeader(value) {
  return String(value ?? "").trim().toLocaleLowerCase("tr-TR").replace(/ı/g, "i").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]/g, "");
}

function showExcelImportError(message) {
  pendingExcelClassImport = null;
  excelPreview.hidden = true;
  excelImportButton.disabled = true;
  excelStatus.textContent = message;
  excelStatus.className = "text-secondary excel-import-status error";
}

function parseExcelClassSheet(rows) {
  const aliases = {
    class: new Set(["sinif", "sinifadi", "classname", "class"]),
    grade: new Set(["kademesube", "kademesinif", "kademe", "sube", "grade", "branch"]),
    student: new Set(["ogrenciadisoyadi", "ogrenciadi", "ogrenci", "adsoyad", "studentname", "student"]),
    number: new Set(["okulnumarasi", "ogrencinumarasi", "okulno", "ogrencino", "studentnumber", "number"]),
  };
  let headerRow = -1;
  let columns = {};
  for (let index = 0; index < Math.min(rows.length, 15); index += 1) {
    const normalized = rows[index].map(normalizeExcelHeader);
    const found = {};
    for (const [field, values] of Object.entries(aliases)) found[field] = normalized.findIndex((cell) => values.has(cell));
    if (found.class >= 0 && found.student >= 0) { headerRow = index; columns = found; break; }
  }
  if (headerRow < 0) throw new Error("Sütun başlıkları bulunamadı. Şablonda Sınıf Adı ve Öğrenci Adı Soyadı sütunları olmalı.");

  const groups = new Map();
  const errors = [];
  let lastClass = "";
  let lastGrade = "";
  let studentCount = 0;
  let duplicateCount = 0;
  const cell = (row, column) => column >= 0 ? String(row[column] ?? "").trim() : "";

  for (let index = headerRow + 1; index < rows.length; index += 1) {
    const row = rows[index];
    const rawClass = cell(row, columns.class);
    const rawGrade = cell(row, columns.grade);
    const studentName = cell(row, columns.student);
    const studentNumber = cell(row, columns.number);
    if (!rawClass && !rawGrade && !studentName && !studentNumber) continue;
    if (rawClass && normalizeExcelHeader(rawClass) !== normalizeExcelHeader(lastClass)) {
      lastClass = rawClass;
      lastGrade = rawGrade;
    } else if (rawGrade) {
      lastGrade = rawGrade;
    }
    const className = rawClass || lastClass;
    const grade = rawGrade || lastGrade;
    const excelLine = index + 1;
    if (!className) { errors.push(`Satır ${excelLine}: Sınıf adı eksik.`); continue; }
    if (className.length > 120 || grade.length > 40) { errors.push(`Satır ${excelLine}: Sınıf adı en fazla 120, kademe/şube 40 karakter olabilir.`); continue; }
    if (studentName && studentName.length > 120) { errors.push(`Satır ${excelLine}: Öğrenci adı en fazla 120 karakter olabilir.`); continue; }
    if (studentNumber.length > 30) { errors.push(`Satır ${excelLine}: Okul numarası en fazla 30 karakter olabilir.`); continue; }
    if (!studentName && studentNumber) { errors.push(`Satır ${excelLine}: Okul numarası var, öğrenci adı eksik.`); continue; }

    const key = `${normalizeExcelHeader(className)}|${normalizeExcelHeader(grade)}`;
    if (!groups.has(key)) groups.set(key, { name: className.replace(/\s+/g, " "), grade: grade.replace(/\s+/g, " "), students: [], _seen: new Set() });
    if (!studentName) continue;
    const group = groups.get(key);
    const studentKey = studentNumber ? `number:${normalizeExcelHeader(studentNumber)}` : `name:${normalizeExcelHeader(studentName)}`;
    if (group._seen.has(studentKey)) { duplicateCount += 1; continue; }
    group._seen.add(studentKey);
    group.students.push({ name: studentName.replace(/\s+/g, " "), student_number: studentNumber });
    studentCount += 1;
  }

  if (!groups.size) throw new Error(errors[0] || "Dosyada içe aktarılacak sınıf bulunamadı.");
  if (groups.size > 200) throw new Error("Tek dosyada en fazla 200 sınıf aktarabilirsiniz.");
  if (studentCount > 5000) throw new Error("Tek dosyada en fazla 5.000 öğrenci aktarabilirsiniz.");
  return { groups: [...groups.values()].map(({ _seen, ...group }) => group), errors, studentCount, duplicateCount };
}

excelFileInput.addEventListener("change", async () => {
  const file = excelFileInput.files?.[0];
  excelStatus.textContent = "";
  excelPreview.hidden = true;
  pendingExcelClassImport = null;
  excelImportButton.disabled = true;
  if (!file) return;
  if (file.size > 10 * 1024 * 1024) return showExcelImportError("Excel dosyası 10 MB’tan küçük olmalı.");
  try {
    const XLSX = await loadSheetJs();
    const workbook = XLSX.read(await file.arrayBuffer(), { type: "array", sheetRows: 5016 });
    const firstSheet = workbook.Sheets[workbook.SheetNames[0]];
    if (!firstSheet) throw new Error("Dosyada okunabilir bir çalışma sayfası yok.");
    const fullRange = firstSheet["!fullref"] || firstSheet["!ref"];
    if (fullRange && XLSX.utils.decode_range(fullRange).e.r > 5015) throw new Error("Bir dosyada en fazla 5.000 öğrenci satırı işlenebilir.");
    const rows = XLSX.utils.sheet_to_json(firstSheet, { header: 1, defval: "", raw: false, blankrows: true });
    const parsed = parseExcelClassSheet(rows);
    pendingExcelClassImport = parsed.groups;
    const summary = `${file.name}: ${parsed.groups.length} sınıf, ${parsed.studentCount} öğrenci aktarılacak.${parsed.duplicateCount ? ` Dosyadaki ${parsed.duplicateCount} yinelenen öğrenci satırı atlandı.` : ""}`;
    document.getElementById("excel-import-summary").textContent = summary;
    const errorsBox = document.getElementById("excel-import-errors");
    errorsBox.hidden = parsed.errors.length === 0;
    errorsBox.textContent = parsed.errors.length ? `${parsed.errors.length} sorunlu satır aktarılmayacak: ${parsed.errors.slice(0, 6).join(" ")}${parsed.errors.length > 6 ? " Diğerleri de atlandı." : ""}` : "";
    const body = document.getElementById("excel-import-rows");
    body.replaceChildren();
    for (const group of parsed.groups.slice(0, 12)) {
      const tr = document.createElement("tr");
      for (const value of [group.name, group.grade || "—", String(group.students.length)]) {
        const td = document.createElement("td"); td.textContent = value; tr.append(td);
      }
      body.append(tr);
    }
    if (parsed.groups.length > 12) {
      const tr = document.createElement("tr"), td = document.createElement("td");
      td.colSpan = 3; td.textContent = `… ve ${parsed.groups.length - 12} sınıf daha`; tr.append(td); body.append(tr);
    }
    excelPreview.hidden = false;
    excelImportButton.disabled = false;
    excelStatus.textContent = parsed.errors.length ? "Ön izleme hazır. Sorunlu satırlar içe aktarılmayacak; aktarımı onaylayabilirsiniz." : "Ön izleme hazır. Bilgileri kontrol edip aktarımı onaylayın.";
    excelStatus.className = "text-secondary excel-import-status";
  } catch (error) {
    showExcelImportError(error.message || "Excel dosyası okunamadı.");
  }
});

document.getElementById("excel-template-download").addEventListener("click", async () => {
  try {
    const response = await fetch("/templates/ogrenci-sablonu.xlsx", { cache: "no-store" });
    if (response.ok) {
      const blob = await response.blob();
      const link = document.createElement("a");
      link.href = URL.createObjectURL(blob);
      link.download = "ogrenci-sablonu.xlsx";
      document.body.append(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(link.href), 2000);
      return;
    }
  } catch (_) { /* şablon dosyası alınamazsa aşağıdaki yedek şablon üretilir */ }
  let XLSX;
  try { XLSX = await loadSheetJs(); }
  catch (error) { excelStatus.textContent = error.message; excelStatus.className = "text-secondary excel-import-status error"; return; }
  const workbook = XLSX.utils.book_new();
  const data = XLSX.utils.aoa_to_sheet([
    ["Sınıf Adı", "Kademe / Şube", "Öğrenci Adı Soyadı", "Okul Numarası"],
    ["4-A", "4. Sınıf / A Şubesi", "Ayşe Yılmaz", "0001"],
    ["", "", "Mehmet Demir", "0002"],
    ["5-B", "5. Sınıf / B Şubesi", "Zeynep Kaya", "0001"],
  ]);
  data["!cols"] = [{ wch: 22 }, { wch: 18 }, { wch: 28 }, { wch: 18 }];
  XLSX.utils.book_append_sheet(workbook, data, "Öğrenciler");
  const guide = XLSX.utils.aoa_to_sheet([
    ["Kullanım"],
    ["Öğrenciler sayfasındaki örnek satırları kendi sınıf ve öğrenci bilgilerinizle değiştirin veya altına yeni satırlar ekleyin."],
    ["Her öğrenci için ayrı bir satır kullanın. Aynı sınıftaki sonraki öğrencilerde Sınıf Adı ve Kademe / Şube hücrelerini boş bırakabilirsiniz."],
    ["Okul numaraları metin olarak tutulur; baştaki sıfırları koruyabilirsiniz."],
    ["Sınıfı öğrencisiz oluşturmak için yalnızca Sınıf Adı ve isteğe bağlı Kademe / Şube yazın."],
  ]);
  guide["!cols"] = [{ wch: 100 }];
  XLSX.utils.book_append_sheet(workbook, guide, "Kullanım");
  XLSX.writeFile(workbook, "ogretmen-ajandasi-sinif-sablonu.xlsx");
});

excelImportButton.addEventListener("click", async () => {
  if (!pendingExcelClassImport?.length) return;
  excelImportButton.disabled = true;
  excelStatus.textContent = "Sınıflar ve öğrenciler kaydediliyor…";
  try {
    const result = await api("/api/classes/import", "POST", { classes: pendingExcelClassImport });
    excelStatus.textContent = `${result.classes_created} yeni sınıf oluşturuldu, ${result.classes_reused} mevcut sınıf kullanıldı; ${result.students_created} öğrenci eklendi, ${result.students_skipped} mevcut öğrenci atlandı.`;
    excelStatus.className = "text-secondary excel-import-status success";
    excelFileInput.value = "";
    excelPreview.hidden = true;
    pendingExcelClassImport = null;
    document.getElementById("excel-import-panel").open = false;
    await loadClasses();
    showAlert("Excel aktarımı tamamlandı. Sınıflarınız ve öğrencileriniz kaydedildi.");
  } catch (error) {
    excelStatus.textContent = error.message || "Excel verileri kaydedilemedi.";
    excelStatus.className = "text-secondary excel-import-status error";
    excelImportButton.disabled = false;
  }
});

const scheduleDays = ["Pazartesi", "Salı", "Çarşamba", "Perşembe", "Cuma", "Cumartesi", "Pazar"];
const scheduleFieldColumns = ["Gün", "Sınıf / Grup", "Program", "Ders Saatleri", "Haftalık Saat", "Yıllık Plan Saati", "Ders Günü", "Durum"];
const sampleScheduleRows = [
  { weekday: "Çarşamba", group_name: "B1/235-A6", program_name: "BYF 1", lesson_times: "16.20–17.00 / 17.10–17.50", weekly_hours: 2, annual_plan_hours: 70, lesson_days: 35, status: "B1 = BYF 1 kabulüyle düzenlendi" },
  { weekday: "Çarşamba", group_name: "B1/235-A5", program_name: "BYF 1", lesson_times: "18.00–18.40 / 18.50–19.30", weekly_hours: 2, annual_plan_hours: 70, lesson_days: 35, status: "B1 = BYF 1 kabulüyle düzenlendi" },
  { weekday: "Cuma", group_name: "B1/345-A2", program_name: "BYF 1", lesson_times: "16.20–17.00 / 17.10–17.50", weekly_hours: 2, annual_plan_hours: 70, lesson_days: 35, status: "B1 = BYF 1 kabulüyle düzenlendi" },
  { weekday: "Cuma", group_name: "B1/245-A1", program_name: "BYF 1", lesson_times: "18.00–18.40 / 18.50–19.30", weekly_hours: 2, annual_plan_hours: 70, lesson_days: 35, status: "B1 = BYF 1 kabulüyle düzenlendi" },
  { weekday: "Cumartesi", group_name: "B1/6-S4", program_name: "BYF 1", lesson_times: "09.00–09.40 / 10.00–10.40", weekly_hours: 2, annual_plan_hours: 64, lesson_days: 32, status: "B1 = BYF 1 kabulüyle düzenlendi" },
  { weekday: "Cumartesi", group_name: "U/6-S1", program_name: "Uyum", lesson_times: "10.50–11.30 / 11.40–12.20", weekly_hours: 2, annual_plan_hours: 64, lesson_days: 32, status: "Temel bilgisayar becerileriyle dolduruldu" },
  { weekday: "Cumartesi", group_name: "D2/6-Ö1", program_name: "Destek 2", lesson_times: "12.40–13.20 / 13.30–14.10", weekly_hours: 2, annual_plan_hours: 62, lesson_days: 31, status: "Kaynak kazanım kodları teyit bekliyor" },
  { weekday: "Cumartesi", group_name: "B1/6-Ö3", program_name: "BYF 1", lesson_times: "14.20–15.00 / 15.10–15.50", weekly_hours: 2, annual_plan_hours: 62, lesson_days: 31, status: "B1 = BYF 1 kabulüyle düzenlendi" },
];
let pendingScheduleImport = null;
let scheduleProfile = { name: "", specialty: "", institution: "" };

function scheduleYearTitle(year) {
  return `${year || "2026–2027"} HAFTALIK DERS PROGRAMI`;
}

function scheduleProfileCaption(profile = (state.user || scheduleProfile)) {
  const teacher = [profile.name, profile.specialty ? `${profile.specialty} Öğretmeni` : ""].filter(Boolean).join(" / ");
  return [profile.institution, teacher].filter(Boolean).join(" — ") || "Öğretmen ve kurum bilgileri profilinizden alınır.";
}

function updateScheduleHeader() {
  document.getElementById("schedule-title").textContent = scheduleYearTitle(document.getElementById("schedule-academic-year").value.trim());
  document.getElementById("schedule-profile-line").textContent = scheduleProfileCaption();
}

function readScheduleRows() {
  return [...document.querySelectorAll("#schedule-grid tr")].map((tr) => {
    const value = (key) => tr.querySelector(`[data-field="${key}"]`)?.value?.trim() || "";
    return {
      weekday: value("weekday"),
      group_name: value("group_name"),
      program_name: value("program_name"),
      lesson_times: value("lesson_times"),
      weekly_hours: Number(value("weekly_hours") || 0),
      annual_plan_hours: Number(value("annual_plan_hours") || 0),
      lesson_days: Number(value("lesson_days") || 0),
      status: value("status"),
    };
  }).filter((row) => row.group_name || row.program_name || row.lesson_times || row.weekly_hours || row.annual_plan_hours || row.lesson_days || row.status);
}

function updateScheduleTotals() {
  document.querySelectorAll("#schedule-grid tr").forEach((tr) => {
    tr.querySelectorAll("[data-field]").forEach((field) => {
      const printValue = field.parentElement.querySelector(".schedule-cell-print");
      if (printValue) printValue.textContent = field.value;
    });
  });
  const rows = readScheduleRows();
  const total = (key) => rows.reduce((sum, row) => sum + (Number(row[key]) || 0), 0);
  document.getElementById("schedule-total-weekly").textContent = total("weekly_hours");
  document.getElementById("schedule-total-annual").textContent = total("annual_plan_hours");
  document.getElementById("schedule-total-days").textContent = total("lesson_days");
}

function renderSchedule(rows = []) {
  const tbody = document.getElementById("schedule-grid");
  tbody.innerHTML = rows.map((row) => `<tr>
    <td><select class="form-control" data-field="weekday" aria-label="Gün">${scheduleDays.map((day) => `<option value="${day}" ${row.weekday === day ? "selected" : ""}>${day}</option>`).join("")}</select><span class="print-only schedule-cell-print">${escapeHtml(row.weekday || "")}</span></td>
    <td><input class="form-control" data-field="group_name" maxlength="120" value="${escapeHtml(row.group_name || "")}" aria-label="Sınıf / Grup"><span class="print-only schedule-cell-print">${escapeHtml(row.group_name || "")}</span></td>
    <td><input class="form-control" data-field="program_name" maxlength="120" value="${escapeHtml(row.program_name || "")}" aria-label="Program"><span class="print-only schedule-cell-print">${escapeHtml(row.program_name || "")}</span></td>
    <td><input class="form-control" data-field="lesson_times" maxlength="120" value="${escapeHtml(row.lesson_times || "")}" placeholder="09.00–09.40 / 10.00–10.40" aria-label="Ders Saatleri"><span class="print-only schedule-cell-print">${escapeHtml(row.lesson_times || "")}</span></td>
    <td><input class="form-control schedule-number" data-field="weekly_hours" type="number" min="0" max="40" step="1" value="${Number(row.weekly_hours) || 0}" aria-label="Haftalık Saat"><span class="print-only schedule-cell-print">${Number(row.weekly_hours) || 0}</span></td>
    <td><input class="form-control schedule-number" data-field="annual_plan_hours" type="number" min="0" max="2000" step="1" value="${Number(row.annual_plan_hours) || 0}" aria-label="Yıllık Plan Saati"><span class="print-only schedule-cell-print">${Number(row.annual_plan_hours) || 0}</span></td>
    <td><input class="form-control schedule-number" data-field="lesson_days" type="number" min="0" max="365" step="1" value="${Number(row.lesson_days) || 0}" aria-label="Ders Günü"><span class="print-only schedule-cell-print">${Number(row.lesson_days) || 0}</span></td>
    <td><input class="form-control" data-field="status" maxlength="500" value="${escapeHtml(row.status || "")}" aria-label="Durum"><span class="print-only schedule-cell-print">${escapeHtml(row.status || "")}</span></td>
    <td><button class="btn btn-secondary btn-sm schedule-remove-row" type="button" aria-label="Satırı sil">Sil</button></td>
  </tr>`).join("");
  updateScheduleTotals();
  updateScheduleHeader();
}

document.getElementById("schedule-grid").addEventListener("input", updateScheduleTotals);
document.getElementById("schedule-grid").addEventListener("change", updateScheduleTotals);
document.getElementById("schedule-grid").addEventListener("click", (event) => {
  if (event.target.closest(".schedule-remove-row")) {
    event.target.closest("tr").remove();
    updateScheduleTotals();
  }
});
document.getElementById("schedule-academic-year").addEventListener("input", updateScheduleHeader);
document.getElementById("schedule-add-row").addEventListener("click", () => {
  const rows = readScheduleRows();
  rows.push({ weekday: "Pazartesi", group_name: "", program_name: "", lesson_times: "", weekly_hours: 0, annual_plan_hours: 0, lesson_days: 0, status: "" });
  renderSchedule(rows);
});

function parseExcelSchedule(rows) {
  const aliases = {
    day: new Set(["gun", "haftagunu", "weekday", "day"]),
    group: new Set(["sinifgrup", "sinif", "grup", "classgroup", "group"]),
    program: new Set(["program", "dersprogrami", "courseprogram"]),
    times: new Set(["derssaatleri", "derssaati", "saatler", "timeslots", "lessonhours"]),
    weekly: new Set(["haftaliksaat", "haftaliksaatler", "haftalikderssaati", "weeklyhours"]),
    annual: new Set(["yillikplansaat", "yillikplansaatleri", "yilliksaati", "annualplanhours"]),
    days: new Set(["dersgunu", "dersgunleri", "yillikdersgunu", "lessondays"]),
    status: new Set(["durum", "status", "not", "aciklama"]),
  };
  let headerRow = -1;
  let columns = {};
  for (let index = 0; index < Math.min(rows.length, 20); index += 1) {
    const normalized = rows[index].map(normalizeExcelHeader);
    const found = {};
    for (const [field, values] of Object.entries(aliases)) found[field] = normalized.findIndex((cell) => values.has(cell));
    if (found.day >= 0 && found.group >= 0 && found.program >= 0 && found.times >= 0) { headerRow = index; columns = found; break; }
  }
  if (headerRow < 0) throw new Error("Başlıklar bulunamadı. Gün, Sınıf / Grup, Program ve Ders Saatleri sütunlarını kontrol edin.");

  const dayNames = new Map([
    ["pazartesi", "Pazartesi"], ["pzt", "Pazartesi"], ["monday", "Pazartesi"],
    ["sali", "Salı"], ["sal", "Salı"], ["tuesday", "Salı"],
    ["carsamba", "Çarşamba"], ["cars", "Çarşamba"], ["wednesday", "Çarşamba"],
    ["persembe", "Perşembe"], ["pers", "Perşembe"], ["thursday", "Perşembe"],
    ["cuma", "Cuma"], ["friday", "Cuma"],
    ["cumartesi", "Cumartesi"], ["cmt", "Cumartesi"], ["saturday", "Cumartesi"],
    ["pazar", "Pazar"], ["sunday", "Pazar"],
  ]);
  const errors = [];
  const imported = [];
  const cell = (row, column) => column >= 0 ? String(row[column] ?? "").trim() : "";
  const number = (value, label, line, max) => {
    if (!value) return 0;
    const parsed = Number(String(value).replace(",", "."));
    if (!Number.isInteger(parsed) || parsed < 0 || parsed > max) {
      errors.push(`Satır ${line}: ${label} 0 ile ${max} arasında bir sayı olmalı.`);
      return null;
    }
    return parsed;
  };
  let lastDay = "";
  for (let index = headerRow + 1; index < rows.length; index += 1) {
    const row = rows[index];
    const rawDay = cell(row, columns.day);
    const rawGroup = cell(row, columns.group);
    const rawProgram = cell(row, columns.program);
    const rawTimes = cell(row, columns.times);
    const rawWeekly = cell(row, columns.weekly);
    const rawAnnual = cell(row, columns.annual);
    const rawDays = cell(row, columns.days);
    const status = cell(row, columns.status);
    if (![rawDay, rawGroup, rawProgram, rawTimes, rawWeekly, rawAnnual, rawDays, status].some(Boolean)) continue;
    const dayKey = normalizeExcelHeader(rawDay);
    if (dayKey === "toplam") break;
    if (dayKey) lastDay = dayNames.get(dayKey) || "";
    const weekday = lastDay;
    const line = index + 1;
    if (!weekday) { errors.push(`Satır ${line}: Gün geçersiz veya eksik.`); continue; }
    if (rawGroup.length > 120 || rawProgram.length > 120 || rawTimes.length > 120 || status.length > 500) {
      errors.push(`Satır ${line}: Metin alanlarından biri izin verilen uzunluğu aşıyor.`);
      continue;
    }
    const weekly = number(rawWeekly, "Haftalık Saat", line, 40);
    const annual = number(rawAnnual, "Yıllık Plan Saati", line, 2000);
    const lessonDays = number(rawDays, "Ders Günü", line, 365);
    if ([weekly, annual, lessonDays].includes(null)) continue;
    imported.push({ weekday, group_name: rawGroup, program_name: rawProgram, lesson_times: rawTimes, weekly_hours: weekly, annual_plan_hours: annual, lesson_days: lessonDays, status });
    if (imported.length > 200) throw new Error("Tek dosyada en fazla 200 program satırı aktarabilirsiniz.");
  }
  if (!imported.length) throw new Error(errors[0] || "Dosyada aktarılacak program satırı bulunamadı.");
  const titleText = rows.slice(0, headerRow).flat().map(String).join(" ");
  const yearMatch = titleText.match(/(20\d{2})\s*[–—-]\s*(20\d{2})/);
  return { rows: imported, errors, academic_year: yearMatch ? `${yearMatch[1]}–${yearMatch[2]}` : "" };
}

document.getElementById("schedule-excel-template-download").addEventListener("click", async () => {
  let XLSX;
  try { XLSX = await loadSheetJs(); }
  catch (error) {
    scheduleExcelStatus.textContent = error.message;
    scheduleExcelStatus.className = "text-secondary excel-import-status error";
    return;
  }
  const workbook = XLSX.utils.book_new();
  const year = document.getElementById("schedule-academic-year").value.trim() || "2026–2027";
  const rows = sampleScheduleRows.map((row) => [row.weekday, row.group_name, row.program_name, row.lesson_times, row.weekly_hours, row.annual_plan_hours, row.lesson_days, row.status]);
  const data = XLSX.utils.aoa_to_sheet([
    [scheduleYearTitle(year)],
    [scheduleProfileCaption()],
    [],
    scheduleFieldColumns,
    ...rows,
    ["TOPLAM", "", "", "", 16, 532, 266, ""],
    [],
    ["8 grubun toplam haftalık yükü 16 ders saatidir. U/6-S1 dahil yıllık toplam 532 ders saati planlanmıştır; tatil günlerine kazanım atanmamıştır."],
  ]);
  data["!cols"] = [{ wch: 17 }, { wch: 20 }, { wch: 18 }, { wch: 34 }, { wch: 17 }, { wch: 20 }, { wch: 14 }, { wch: 56 }];
  data["!merges"] = ["A1:H1", "A2:H2", "A15:H15"].map((range) => XLSX.utils.decode_range(range));
  data.E13 = { t: "n", f: "SUM(E5:E12)", v: 16 };
  data.F13 = { t: "n", f: "SUM(F5:F12)", v: 532 };
  data.G13 = { t: "n", f: "SUM(G5:G12)", v: 266 };
  XLSX.utils.book_append_sheet(workbook, data, "Ders Programı");
  const guide = XLSX.utils.aoa_to_sheet([
    ["Kullanım"],
    ["Ders Programı sayfasındaki örnek satırları kendi programınızla değiştirin. Başlık satırını ve sütun adlarını koruyun."],
    ["Gün, Sınıf / Grup, Program ve Ders Saatleri alanları gereklidir. Aynı günün devam satırlarında Gün hücresi boş bırakılabilir."],
    ["Haftalık Saat, Yıllık Plan Saati ve Ders Günü alanlarına sıfır veya pozitif sayı girin. Durum alanı kısa bir not içindir."],
    ["TOPLAM satırı otomatik hesaplanır. Dosyada bu satırdan sonra ek kayıt yazmayın."],
  ]);
  guide["!cols"] = [{ wch: 115 }];
  XLSX.utils.book_append_sheet(workbook, guide, "Kullanım");
  XLSX.writeFile(workbook, "ogretmen-ajandasi-ders-programi-sablonu.xlsx");
});

const scheduleExcelFileInput = document.getElementById("schedule-excel-file");
const scheduleExcelPreview = document.getElementById("schedule-excel-preview");
const scheduleExcelErrors = document.getElementById("schedule-excel-errors");
const scheduleExcelStatus = document.getElementById("schedule-excel-status");
const scheduleExcelImportButton = document.getElementById("schedule-excel-import-submit");

function showScheduleExcelError(message) {
  pendingScheduleImport = null;
  scheduleExcelPreview.hidden = true;
  scheduleExcelImportButton.disabled = true;
  scheduleExcelStatus.textContent = message;
  scheduleExcelStatus.className = "text-secondary excel-import-status error";
}

scheduleExcelFileInput.addEventListener("change", async () => {
  const file = scheduleExcelFileInput.files?.[0];
  scheduleExcelStatus.textContent = "";
  scheduleExcelPreview.hidden = true;
  scheduleExcelImportButton.disabled = true;
  pendingScheduleImport = null;
  if (!file) return;
  if (file.size > 10 * 1024 * 1024) return showScheduleExcelError("Excel dosyası 10 MB’tan küçük olmalı.");
  try {
    const XLSX = await loadSheetJs();
    const workbook = XLSX.read(await file.arrayBuffer(), { type: "array", sheetRows: 501 });
    const firstSheet = workbook.Sheets[workbook.SheetNames[0]];
    if (!firstSheet) throw new Error("Dosyada okunabilir bir çalışma sayfası yok.");
    const fullRange = firstSheet["!fullref"] || firstSheet["!ref"];
    if (fullRange && XLSX.utils.decode_range(fullRange).e.r > 500) throw new Error("Bir dosyada en fazla 500 satır işlenebilir.");
    const sheetRows = XLSX.utils.sheet_to_json(firstSheet, { header: 1, defval: "", raw: false, blankrows: true });
    const parsed = parseExcelSchedule(sheetRows);
    pendingScheduleImport = parsed.rows;
    if (parsed.academic_year) document.getElementById("schedule-academic-year").value = parsed.academic_year;
    updateScheduleHeader();
    document.getElementById("schedule-excel-summary").textContent = `${file.name}: ${parsed.rows.length} program satırı aktarılmaya hazır.${parsed.errors.length ? ` ${parsed.errors.length} sorunlu satır aktarılmayacak.` : ""}`;
    scheduleExcelErrors.hidden = parsed.errors.length === 0;
    scheduleExcelErrors.textContent = parsed.errors.length ? `${parsed.errors.length} sorunlu satır aktarılmayacak: ${parsed.errors.slice(0, 6).join(" ")}${parsed.errors.length > 6 ? " Diğer satırlar da atlandı." : ""}` : "";
    const body = document.getElementById("schedule-excel-rows");
    body.replaceChildren();
    for (const entry of parsed.rows.slice(0, 12)) {
      const tr = document.createElement("tr");
      for (const value of [entry.weekday, entry.group_name, entry.program_name, entry.lesson_times, entry.weekly_hours, entry.annual_plan_hours, entry.lesson_days, entry.status || "—"]) {
        const td = document.createElement("td");
        td.textContent = value;
        tr.append(td);
      }
      body.append(tr);
    }
    if (parsed.rows.length > 12) {
      const tr = document.createElement("tr");
      const td = document.createElement("td");
      td.colSpan = 8;
      td.textContent = `… ve ${parsed.rows.length - 12} kayıt daha`;
      tr.append(td);
      body.append(tr);
    }
    scheduleExcelPreview.hidden = false;
    scheduleExcelImportButton.disabled = false;
    scheduleExcelStatus.textContent = parsed.errors.length ? "Ön izleme hazır. Sorunlu satırlar aktarılmayacak; kalan program kaydedilebilir." : "Ön izleme hazır. Programı kaydetmeden önce satırları kontrol edin.";
    scheduleExcelStatus.className = "text-secondary excel-import-status";
  } catch (error) {
    showScheduleExcelError(error.message || "Excel dosyası okunamadı.");
  }
});

async function saveSchedule(rows, academicYear) {
  const result = await api("/api/weekly-program", "PUT", { rows, academic_year: academicYear });
  state.weeklyProgramRows = rows;
  renderClassesOverview();
  return result;
}

function normalizeScheduleGroup(value) {
  return String(value || "").toLocaleLowerCase("tr-TR").replace(/[^0-9a-zçğıöşü]/g, "");
}

function scheduleGroupBase(value) {
  let text = String(value || "").replace(/\s*\([^)]*\)\s*$/, "").trim();
  text = text.replace(/\s+[A-Za-zÇĞİÖŞÜçğıöşü]{1,2}$/, "").trim();
  return normalizeScheduleGroup(text);
}

function scheduleRowsForClass(classItem, rows = state.weeklyProgramRows || []) {
  const aliases = [classItem.name, classItem.grade ? `${classItem.name} ${classItem.grade}` : "", classItem.grade ? `${classItem.name} (${classItem.grade})` : ""]
    .map(normalizeScheduleGroup).filter(Boolean);
  const direct = rows.filter((row) => aliases.includes(normalizeScheduleGroup(row.group_name)));
  if (direct.length) return direct;

  const base = scheduleGroupBase(classItem.name);
  if (!base) return [];
  const baseRows = rows.filter((row) => scheduleGroupBase(row.group_name) === base);
  const groups = [...new Set(baseRows.map((row) => normalizeScheduleGroup(row.group_name)))];
  if (groups.length === 1) return baseRows;

  const gradeKey = normalizeScheduleGroup(classItem.grade);
  if (gradeKey) {
    const programRows = baseRows.filter((row) => normalizeScheduleGroup(row.program_name) === gradeKey);
    const programGroups = [...new Set(programRows.map((row) => normalizeScheduleGroup(row.group_name)))];
    if (programGroups.length === 1) return programRows;
  }
  const nameKey = normalizeScheduleGroup(classItem.name);
  const prefixRows = rows.filter((row) => { const key = normalizeScheduleGroup(row.group_name); return key && (nameKey.startsWith(key) || (nameKey.length >= 5 && key.startsWith(nameKey))); });
  if (new Set(prefixRows.map((row) => normalizeScheduleGroup(row.group_name))).size === 1) return prefixRows;
  return [];
}

function scheduleGroupNames(rows) {
  const names = new Map();
  rows.forEach((row) => {
    const name = String(row.group_name || "").trim();
    const key = normalizeScheduleGroup(name);
    if (name && key && !names.has(key)) names.set(key, name);
  });
  return [...names.values()];
}

function getScheduleClassConflicts(rows) {
  const groups = scheduleGroupNames(rows);
  return state.classes.map((classItem) => {
    const classKey = normalizeScheduleGroup(classItem.name);
    const targets = groups.filter((groupName) => normalizeScheduleGroup(groupName) !== classKey && scheduleGroupBase(groupName) === scheduleGroupBase(classItem.name));
    const students = state.students.filter((student) => Number(student.class_id) === Number(classItem.id));
    return targets.length && students.length ? { classItem, students, targets } : null;
  }).filter(Boolean);
}

function openScheduleClassSync(conflicts) {
  const container = document.getElementById("schedule-class-sync-conflicts");
  container.innerHTML = conflicts.map(({ classItem, students, targets }) => `<section class="schedule-sync-conflict"><h3>Mevcut sınıf: ${escapeHtml(classItem.name)}</h3><p>${students.length} öğrenci · Eşleşen program grupları: ${targets.map(escapeHtml).join(", ")}</p><div class="schedule-sync-student-list">${students.map((student) => `<label class="schedule-sync-student"><span>${escapeHtml(student.name)}</span><select class="form-control" data-schedule-transfer-student="${student.id}" aria-label="${escapeHtml(student.name)} öğrencisi için hedef program grubu"><option value="">Mevcut sınıfında kalsın</option>${targets.map((target) => `<option value="${escapeHtml(target)}">${escapeHtml(target)} sınıfına taşı</option>`).join("")}</select></label>`).join("")}</div></section>`).join("");
  document.getElementById("schedule-class-sync-status").textContent = "";
  document.getElementById("schedule-class-sync-modal").querySelectorAll("button, select").forEach((el) => { el.disabled = false; });
  document.getElementById("schedule-class-sync-modal").classList.remove("hidden");
  document.getElementById("schedule-class-sync-modal").querySelector("select")?.focus();
}

async function syncSavedScheduleClasses(transfers = []) {
  const result = await api("/api/weekly-program/classes", "PUT", { transfers });
  await loadClasses();
  renderClassesOverview();
  return result;
}

function scheduleClassSyncSummary(result) {
  const parts = [];
  const created = Number(result.classes_created) || 0;
  const moved = Number(result.students_moved) || 0;
  if (created) parts.push(`${created} yeni sınıf/grup oluşturuldu`);
  if (moved) parts.push(`${moved} öğrenci seçtiğiniz gruplara taşındı`);
  if (!parts.length) parts.push("Mevcut sınıflar korundu; öğrenci taşınmadı");
  return `${parts.join(". ")}.`;
}

async function completeScheduleClassSync(transfers) {
  const modal = document.getElementById("schedule-class-sync-modal");
  const status = document.getElementById("schedule-class-sync-status");
  const buttons = [...modal.querySelectorAll("button")];
  buttons.forEach((button) => { button.disabled = true; });
  status.textContent = "Sınıf grupları hazırlanıyor…";
  try {
    const result = await syncSavedScheduleClasses(transfers);
    modal.classList.add("hidden");
    buttons.forEach((button) => { button.disabled = false; });
    showAlert(scheduleClassSyncSummary(result), "success");
  } catch (error) {
    status.textContent = error.message || "Sınıflar güncellenemedi.";
    buttons.forEach((button) => { button.disabled = false; });
  }
}

document.getElementById("schedule-class-sync-stay-btn").addEventListener("click", () => completeScheduleClassSync([]));
document.getElementById("schedule-class-sync-form").addEventListener("submit", (event) => {
  event.preventDefault();
  const transfers = [...event.currentTarget.querySelectorAll("[data-schedule-transfer-student]")]
    .filter((select) => select.value)
    .map((select) => ({ student_id: Number(select.dataset.scheduleTransferStudent), group_name: select.value }));
  completeScheduleClassSync(transfers);
});

async function saveScheduleAndSyncClasses(rows, academicYear) {
  await saveSchedule(rows, academicYear);
  const conflicts = getScheduleClassConflicts(rows);
  if (conflicts.length) {
    openScheduleClassSync(conflicts);
    return { pending: true };
  }
  return { pending: false, result: await syncSavedScheduleClasses([]) };
}

scheduleExcelImportButton.addEventListener("click", async () => {
  if (!pendingScheduleImport?.length) return;
  scheduleExcelImportButton.disabled = true;
  scheduleExcelStatus.textContent = "Ders programı kaydediliyor…";
  try {
    const result = await saveScheduleAndSyncClasses(pendingScheduleImport, document.getElementById("schedule-academic-year").value.trim());
    renderSchedule(pendingScheduleImport);
    scheduleExcelStatus.textContent = result.pending
      ? "Program kaydedildi. Mevcut sınıflar korunuyor; açılan pencerede öğrenci taşıma seçiminizi yapın."
      : `Program kaydedildi. ${scheduleClassSyncSummary(result.result)}`;
    scheduleExcelStatus.className = "text-secondary excel-import-status success";
    pendingScheduleImport = null;
    scheduleExcelFileInput.value = "";
  } catch (error) {
    scheduleExcelStatus.textContent = error.message || "Ders programı kaydedilemedi.";
    scheduleExcelStatus.className = "text-secondary excel-import-status error";
    scheduleExcelImportButton.disabled = false;
  }
});

function renderSchedule(rows = []) {
  const items = Array.isArray(rows) ? rows : [];
  const tbody = document.getElementById("schedule-grid");
  tbody.innerHTML = items.map((row) => `<tr>
    <td><select class="form-control" data-field="weekday" aria-label="Gün">${scheduleDays.map((day) => `<option value="${day}" ${row.weekday === day ? "selected" : ""}>${day}</option>`).join("")}</select><span class="print-only schedule-cell-print">${escapeHtml(row.weekday || "")}</span></td>
    <td><input class="form-control" data-field="group_name" maxlength="120" value="${escapeHtml(row.group_name || "")}" aria-label="Sınıf / Grup"><span class="print-only schedule-cell-print">${escapeHtml(row.group_name || "")}</span></td>
    <td><input class="form-control" data-field="program_name" maxlength="120" value="${escapeHtml(row.program_name || "")}" aria-label="Program"><span class="print-only schedule-cell-print">${escapeHtml(row.program_name || "")}</span></td>
    <td><input class="form-control" data-field="lesson_times" maxlength="120" value="${escapeHtml(row.lesson_times || "")}" placeholder="09.00–09.40 / 10.00–10.40" aria-label="Ders Saatleri"><span class="print-only schedule-cell-print">${escapeHtml(row.lesson_times || "")}</span></td>
    <td><input class="form-control schedule-number" data-field="weekly_hours" type="number" min="0" max="40" step="1" value="${Number(row.weekly_hours) || 0}" aria-label="Haftalık Saat"><span class="print-only schedule-cell-print">${Number(row.weekly_hours) || 0}</span></td>
    <td><input class="form-control schedule-number" data-field="annual_plan_hours" type="number" min="0" max="2000" step="1" value="${Number(row.annual_plan_hours) || 0}" aria-label="Yıllık Plan Saati"><span class="print-only schedule-cell-print">${Number(row.annual_plan_hours) || 0}</span></td>
    <td><input class="form-control schedule-number" data-field="lesson_days" type="number" min="0" max="365" step="1" value="${Number(row.lesson_days) || 0}" aria-label="Ders Günü"><span class="print-only schedule-cell-print">${Number(row.lesson_days) || 0}</span></td>
    <td><input class="form-control" data-field="status" maxlength="500" value="${escapeHtml(row.status || "")}" aria-label="Durum"><span class="print-only schedule-cell-print">${escapeHtml(row.status || "")}</span></td>
    <td><button class="btn btn-secondary btn-sm schedule-remove-row" type="button" aria-label="Satırı sil">Sil</button></td>
  </tr>`).join("");
  updateScheduleTotals();
  updateScheduleHeader();
}

async function loadSchedule() {
  try {
    const data = await api("/api/weekly-program");
    state.weeklyProgramRows = data.rows || [];
    state.scheduleLoaded = true;
    scheduleProfile = data.profile || scheduleProfile;
    document.getElementById("schedule-academic-year").value = data.academic_year || "2026–2027";
    renderSchedule(data.rows || []);
    renderClassesOverview();
    if (state.classes?.length) loadClasses();
  } catch (error) {
    showAlert(error.message, "error");
  }
}

document.getElementById("schedule-save-btn").addEventListener("click", async () => {
  const rows = readScheduleRows();
  try {
    const result = await saveScheduleAndSyncClasses(rows, document.getElementById("schedule-academic-year").value.trim());
    if (result.pending) showAlert("Program kaydedildi. Öğrenci taşıma seçiminiz bekleniyor; mevcut sınıflar korunuyor.", "success");
    else showAlert(`Haftalık ders programı kaydedildi. ${scheduleClassSyncSummary(result.result)}`, "success");
  } catch (error) {
    showAlert(error.message, "error");
  }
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

function eventTimestamp(date) {
  return new Date(`${date}T00:00:00+03:00`).getTime();
}

function renderUpcomingEventTicker() {
  const track = document.getElementById("event-countdown-track");
  const modalList = document.getElementById("upcoming-events-modal-list");
  const mobileBadge = document.getElementById("mobile-upcoming-badge");
  const homeCount = document.getElementById("home-upcoming-mobile-count");

  const entries = [
    ...publicEvents2027.map((event) => ({ ...event, type: "public" })),
    ...state.events.map((event) => ({
      title: event.title,
      date: event.event_date,
      type: "teacher",
    })),
    ...(state.teacherAgenda.events || []).filter((event) => event.date && !event.estimated).map((event) => ({
      title: `Ajandam: ${event.name || "Etkinlik"}`,
      date: event.date,
      type: "agenda",
    })),
  ]
    .map((event) => ({ ...event, timestamp: eventTimestamp(event.date) }))
    .filter((event) => Number.isFinite(event.timestamp) && event.date >= new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Istanbul", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date()))
    .sort((a, b) => a.timestamp - b.timestamp);

  const count = entries.length;
  if (mobileBadge) {
    mobileBadge.textContent = count > 99 ? "99+" : String(count);
    mobileBadge.classList.toggle("hidden", count === 0);
  }
  if (homeCount) {
    homeCount.textContent = String(count);
    homeCount.classList.toggle("hidden", count === 0);
  }

  if (!count) {
    if (track) {
      track.classList.add("is-empty");
      track.innerHTML = '<div class="event-countdown-item">Yaklaşan etkinlik bulunmuyor.</div>';
    }
    if (modalList) {
      modalList.innerHTML = '<div class="event-countdown-item">Yaklaşan etkinlik bulunmuyor.</div>';
    }
    return;
  }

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
      <span class="event-countdown-time" data-event-target="${event.timestamp}" data-event-date="${escapeHtml(event.date)}"></span>
    </div>`;
  }).join("");

  if (modalList) {
    modalList.innerHTML = items;
  }

  if (track) {
    track.classList.remove("is-empty");
    track.innerHTML = `<div class="event-countdown-sequence">${items}</div>`;
    track.classList.remove("is-scrolling");
    const viewport = track.closest(".event-countdown-viewport");
    if (viewport && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      requestAnimationFrame(() => {
        if (!viewport.isConnected || viewport.clientHeight === 0) return;
        const sequence = track.querySelector(".event-countdown-sequence");
        if (!sequence || sequence.scrollHeight <= viewport.clientHeight + 8) return;
        const duration = Math.max(24, Math.min(75, Math.round(sequence.scrollHeight / 12)));
        track.style.setProperty("--event-countdown-duration", `${duration}s`);
        track.insertAdjacentHTML("beforeend", `<div class="event-countdown-sequence" aria-hidden="true">${items}</div>`);
        track.classList.add("is-scrolling");
      });
    }
  }
  updateEventCountdowns();
}

window.openUpcomingEventsDialog = () => {
  closeMobileMore();
  renderUpcomingEventTicker();
  const dialog = document.getElementById("upcoming-events-dialog");
  if (dialog && !dialog.open) dialog.showModal();
};

document.getElementById("upcoming-events-close")?.addEventListener("click", () => {
  document.getElementById("upcoming-events-dialog")?.close();
});

document.getElementById("upcoming-events-dialog")?.addEventListener("click", (event) => {
  if (event.target === event.currentTarget) event.currentTarget.close();
});

document.getElementById("upcoming-events-go-calendar")?.addEventListener("click", () => {
  document.getElementById("upcoming-events-dialog")?.close();
  document.querySelector('.tab-btn[data-tab="tab-notes"]')?.click();
});

function updateEventCountdowns() {
  const now = Date.now();
  let hasExpiredEntry = false;
  document.querySelectorAll(".event-countdown-time").forEach((element) => {
    const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Istanbul", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(now));
    const days = Math.ceil((Date.parse(`${element.dataset.eventDate}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / 86400000);
    if (days < 0) {
      element.textContent = "Başladı";
      hasExpiredEntry = true;
      return;
    }
    element.textContent = days > 0 ? `${days} gün kaldı` : "Bugün";
  });
  if (hasExpiredEntry) renderUpcomingEventTicker();
}

async function loadEvents() {
  const data = await api("/api/events");
  state.events = data.events;
  state.eventsLoaded = true;
  renderNotesCalendar();
  renderReminderBanner(data.events);
  renderUpcomingEventTicker();
  const list = document.getElementById("events-list");
  if (!data.events.length) {
    list.innerHTML = "<p class='text-secondary'>Henüz etkinlik yok.</p>";
    return;
  }
  list.innerHTML = data.events.map((ev) => `
    <div class="card" data-event-id="${ev.id}">
      <div style="display:flex; justify-content:space-between; align-items:center;">
        <div><h3>${escapeHtml(ev.title)}</h3>${ev.subtitle ? `<h4 class="event-subtitle">${escapeHtml(ev.subtitle)}</h4>` : ""}</div>
        <div style="display:flex; gap:8px;">
          <button class="btn btn-secondary" type="button" onclick="editEvent(${ev.id})">Düzenle</button>
          <button class="btn btn-danger" type="button" onclick="deleteEvent(${ev.id})">Sil</button>
        </div>
      </div>
      <p class="text-secondary">${ev.event_date ? escapeHtml(new Date(`${String(ev.event_date).slice(0, 10)}T00:00:00`).toLocaleDateString("tr-TR", { day: "numeric", month: "long", year: "numeric" })) : "Tarihsiz bilgi"} ${ev.class_name ? `| Sınıf: ${escapeHtml(ev.class_name)}` : ""}</p>
      ${ev.description ? `<p>${eventDescriptionMarkup(ev.description)}</p>` : ""}
      ${safeWebUrl(ev.website_url) ? `<p><a class="btn btn-secondary btn-sm" href="${escapeHtml(safeWebUrl(ev.website_url))}" target="_blank" rel="noopener noreferrer">Web adresini aç ↗</a></p>` : ""}
    </div>
  `).join("");
}

const teacherAgendaTypes = {
  program: { key: "programs", label: "Kategori" },
  project: { key: "projects", label: "Proje" },
  event: { key: "events", label: "Tarih" },
  link: { key: "links", label: "Bağlantı" },
  file: { key: "files", label: "Dosya" },
};

async function loadTeacherAgenda() {
  if (state.teacherAgendaLoaded || state.teacherAgendaLoading) return;
  state.teacherAgendaLoading = true;
  const tree = document.getElementById("teacher-agenda-tree");
  tree.innerHTML = "<p class='text-secondary'>Ajandanız yükleniyor…</p>";
  try {
    const result = await api("/api/teacher-agenda");
    state.teacherAgenda = result.agenda || { programs: [], projects: [], events: [], links: [], files: [] };
    state.teacherAgendaRevision = Number(result.revision) || 0;
    state.teacherAgendaLoaded = true;
    renderTeacherAgenda();
    renderNotesCalendar();
    renderUpcomingEventTicker();
  } catch (error) {
    tree.innerHTML = `<div class="teacher-agenda-empty"><p>Ajandanız yüklenemedi: ${escapeHtml(error.message)}</p><button type="button" class="btn btn-secondary btn-sm" data-agenda-retry>Tekrar dene</button></div>`;
  } finally { state.teacherAgendaLoading = false; }
}

async function saveTeacherAgenda() {
  const status = document.getElementById("teacher-agenda-status");
  status.textContent = "Ajandanız kaydediliyor…";
  document.getElementById("teacher-agenda-tree").setAttribute("aria-busy", "true");
  try {
    const result = await api("/api/teacher-agenda", "PUT", { agenda: state.teacherAgenda });
    state.teacherAgendaRevision = Number(result.revision) || state.teacherAgendaRevision;
    status.textContent = "Ajandanız kaydedildi.";
    renderTeacherAgenda();
    renderNotesCalendar();
    renderUpcomingEventTicker();
  } catch (error) {
    status.textContent = `Ajanda kaydedilemedi: ${error.message}`;
    showAlert(error.message, "error");
  } finally { document.getElementById("teacher-agenda-tree").removeAttribute("aria-busy"); }
}

function teacherAgendaIds(programId) {
  const programs = state.teacherAgenda.programs || [];
  const ids = new Set([String(programId)]);
  let changed = true;
  while (changed) {
    changed = false;
    programs.forEach((item) => {
      if (ids.has(String(item.parent || "")) && !ids.has(String(item.id))) { ids.add(String(item.id)); changed = true; }
    });
  }
  return ids;
}

function teacherAgendaDirectStats(programId) {
  const id = String(programId);
  const data = state.teacherAgenda;
  return {
    children: data.programs.filter((item) => String(item.parent || "") === id).length,
    projects: data.projects.filter((item) => String(item.program || "") === id).length,
    events: data.events.filter((item) => String(item.program || "") === id).length,
    links: data.links.filter((item) => String(item.program || "") === id).length,
    files: data.files.filter((item) => String(item.program || "") === id).length,
  };
}

function teacherAgendaDateLabel(value) {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(String(value))) return "Tarih belirtilmemiş";
  const dateValue = new Date(`${value}T00:00:00`);
  return Number.isNaN(dateValue.getTime()) ? String(value) : dateValue.toLocaleDateString("tr-TR", { day: "numeric", month: "long", year: "numeric" });
}

function teacherAgendaCalendarItems() {
  if (!state.teacherAgendaLoaded) return [];
  const programs = new Map((state.teacherAgenda.programs || []).map((item) => [String(item.id), item]));
  const projects = new Map((state.teacherAgenda.projects || []).map((item) => [String(item.id), item]));
  const datedCategories = (state.teacherAgenda.programs || []).filter((item) => /^\d{4}-\d{2}-\d{2}$/.test(String(item.date || "").slice(0, 10))).map((item) => ({
    id: `agenda-category-${item.id}`,
    event_date: String(item.date).slice(0, 10),
    title: item.name || "Kategori",
    agenda: true,
    agenda_kind: "category",
    agenda_context: item.parent ? programs.get(String(item.parent))?.name || "" : "Ajandam kategorisi",
  }));
  const datedEvents = (state.teacherAgenda.events || []).flatMap((item) => {
    if (item.estimated) return [];
    const start = String(item.date || "").slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(start)) return [];
    const storedEnd = /^\d{4}-\d{2}-\d{2}$/.test(String(item.end || "").slice(0, 10)) && String(item.end).slice(0, 10) >= start ? String(item.end).slice(0, 10) : start;
    const program = programs.get(String(item.program || ""));
    const project = projects.get(String(item.project || ""));
    const context = [program?.name, project?.name].filter(Boolean).join(" · ");
    return [{ ...item, id: `agenda-${item.id}-${start}`, event_date: start, title: item.name || "Ajandam kaydı", agenda: true, agenda_kind: "event", agenda_context: context, agenda_period_end: storedEnd !== start ? storedEnd : "" }];
  });
  return [...datedCategories, ...datedEvents];
}

function teacherAgendaCleanTimeText(value) {
  return String(value || "").replace(/\s+(?:saat\s*)?\d{1,2}[.:]\d{2}\b/gi, "").replace(/\s+([.,;])/g, "$1").replace(/\s{2,}/g, " ").trim();
}

function teacherAgendaAddButton(type, label, programId, projectId = "") {
  return `<button class="btn btn-secondary btn-sm teacher-agenda-add-scoped" type="button" data-agenda-add="${type}" data-program-id="${escapeHtml(programId)}" ${projectId ? `data-project-id="${escapeHtml(projectId)}"` : ""}>+ ${label}</button>`;
}

function renderTeacherAgendaItemRows(type, items) {
  if (!items.length) return "";
  const key = teacherAgendaTypes[type].key;
  const rows = items.map((item) => {
    const id = escapeHtml(item.id);
    const name = escapeHtml(item.name || "Başlıksız kayıt");
    const edit = `<button class="btn btn-secondary btn-sm" type="button" data-agenda-edit="${type}" data-id="${id}" aria-label="${teacherAgendaTypes[type].label} bilgisini düzenle">Düzenle</button>`;
    const del = `<button class="btn btn-danger btn-sm" type="button" data-agenda-delete="${type}" data-id="${id}" aria-label="${teacherAgendaTypes[type].label} kaydını sil">Sil</button>`;
    if (type === "project") {
      const projectId = String(item.id);
      const programId = String(item.program || "");
      const relatedEvents = state.teacherAgenda.events.filter((entry) => String(entry.project || "") === projectId);
      const relatedLinks = state.teacherAgenda.links.filter((entry) => String(entry.project || "") === projectId);
      const relatedFiles = state.teacherAgenda.files.filter((entry) => String(entry.project || "") === projectId);
      const related = renderTeacherAgendaItemRows("event", relatedEvents) + renderTeacherAgendaItemRows("link", relatedLinks) + renderTeacherAgendaItemRows("file", relatedFiles);
      const scopedActions = `<div class="teacher-agenda-project-tools">${teacherAgendaAddButton("event", "Tarih", programId, projectId)}${teacherAgendaAddButton("link", "Bağlantı", programId, projectId)}${teacherAgendaAddButton("file", "Dosya", programId, projectId)}</div>`;
      return `<div class="teacher-agenda-project-block"><div class="teacher-agenda-entry"><span class="teacher-agenda-entry-icon" aria-hidden="true">▰</span><button class="teacher-agenda-entry-open" type="button" data-agenda-open="project" data-id="${id}"><strong>${name}</strong><small>${escapeHtml(item.status || "Proje")}${item.createdAt ? ` · ${escapeHtml(item.createdAt)}` : ""}</small></button><div class="teacher-agenda-entry-actions">${edit}${del}</div></div><div class="teacher-agenda-project-related">${scopedActions}${related}</div></div>`;
    }
    if (type === "link") {
      const url = safeWebUrl(item.url);
      return `<div class="teacher-agenda-entry"><span class="teacher-agenda-entry-icon" aria-hidden="true">↗</span><div class="teacher-agenda-entry-copy">${url ? `<a href="${escapeHtml(url)}" target="_blank" rel="noopener noreferrer">${name}</a>` : `<strong>${name}</strong>`}<small>${escapeHtml(item.notes || "")}</small></div><div class="teacher-agenda-entry-actions">${edit}${del}</div></div>`;
    }
    if (type === "file") {
      const url = safeWebUrl(item.url || item.downloadURL || item.website);
      return `<div class="teacher-agenda-entry"><span class="teacher-agenda-entry-icon" aria-hidden="true">▱</span><div class="teacher-agenda-entry-copy">${url ? `<a href="${escapeHtml(url)}" target="_blank" rel="noopener noreferrer" download>${name}</a>` : `<strong>${name}</strong>`}<small>${escapeHtml(item.notes || "")}</small></div><div class="teacher-agenda-entry-actions">${edit}${del}</div></div>`;
    }
    const dateText = type === "event" ? `<small>${escapeHtml(teacherAgendaDateLabel(item.date))}${item.end && item.end !== item.date ? ` – ${escapeHtml(teacherAgendaDateLabel(item.end))}` : ""}${item.done ? " · Tamamlandı" : ""}${item.estimated ? " · Tahmini" : ""}</small>` : `<small>${escapeHtml(item.status || "Proje")}${item.createdAt ? ` · ${escapeHtml(item.createdAt)}` : ""}</small>`;
    return `<div class="teacher-agenda-entry"><span class="teacher-agenda-entry-icon" aria-hidden="true">${type === "event" ? "▦" : "▰"}</span><button class="teacher-agenda-entry-open" type="button" data-agenda-open="${type}" data-id="${id}"><strong>${name}</strong>${dateText}</button><div class="teacher-agenda-entry-actions">${edit}${del}</div></div>`;
  }).join("");
  const heading = ({ project: "Projeler", event: "Tarihler", link: "Bağlantılar", file: "Dosyalar" })[type] || teacherAgendaTypes[type].label;
  return `<section class="teacher-agenda-bucket"><h4>${heading}</h4>${rows}</section>`;
}

function renderTeacherAgendaCategory(program, ancestors = new Set()) {
  const id = String(program.id);
  if (ancestors.has(id)) return "";
  const nextAncestors = new Set(ancestors); nextAncestors.add(id);
  const children = state.teacherAgenda.programs.filter((item) => String(item.parent || "") === id)
    .sort((a, b) => (Number(a.sortOrder) || 0) - (Number(b.sortOrder) || 0));
  const stats = teacherAgendaDirectStats(id);
  const color = /^#[0-9a-f]{6}$/i.test(program.color || "") ? program.color : "#6b7f53";
  const categoryEdit = `<div class="teacher-agenda-category-tools"><button class="btn btn-secondary btn-sm" type="button" data-agenda-edit="program" data-id="${escapeHtml(program.id)}">Kategoriyi düzenle</button><button class="btn btn-danger btn-sm" type="button" data-agenda-delete="program" data-id="${escapeHtml(program.id)}">Sil</button></div>`;
  const childMarkup = children.map((item) => renderTeacherAgendaCategory(item, nextAncestors)).join("");
  const categoryIds = teacherAgendaIds(id);
  const categoryProjectIds = new Set(state.teacherAgenda.projects.filter((item) => categoryIds.has(String(item.program || ""))).map((item) => String(item.id)));
  const categoryDates = [
    ...(program.date ? [{ name: `${program.name || "Kategori"} tarihi`, date: program.date }] : []),
    ...state.teacherAgenda.events.filter((item) => (categoryIds.has(String(item.program || "")) || categoryProjectIds.has(String(item.project || ""))) && item.date),
  ].sort((a, b) => String(a.date).localeCompare(String(b.date)));
  const dateSummary = categoryDates.length
    ? `<div class="teacher-agenda-category-date-summary"><strong>Önemli tarihler</strong><ul>${categoryDates.map((item) => `<li><span>${escapeHtml(item.name || "Etkinlik")}</span><time>${escapeHtml(teacherAgendaDateLabel(item.date))}${item.end && item.end !== item.date ? ` – ${escapeHtml(teacherAgendaDateLabel(item.end))}` : ""}</time></li>`).join("")}</ul></div>`
    : "";
  const itemsMarkup = renderTeacherAgendaItemRows("project", state.teacherAgenda.projects.filter((item) => String(item.program || "") === id)) +
    renderTeacherAgendaItemRows("event", state.teacherAgenda.events.filter((item) => String(item.program || "") === id && !item.project)) +
    renderTeacherAgendaItemRows("link", state.teacherAgenda.links.filter((item) => String(item.program || "") === id && !item.project)) +
    renderTeacherAgendaItemRows("file", state.teacherAgenda.files.filter((item) => String(item.program || "") === id && !item.project));
  const countText = `${stats.children ? `${stats.children} alt kategori · ` : ""}${stats.projects} proje · ${stats.events} tarih · ${stats.links} bağlantı · ${stats.files} dosya`;
  const scopedActions = `<div class="teacher-agenda-category-add">${teacherAgendaAddButton("program", "Alt kategori", id)}${teacherAgendaAddButton("project", "Proje", id)}${teacherAgendaAddButton("event", "Tarih", id)}${teacherAgendaAddButton("link", "Bağlantı", id)}${teacherAgendaAddButton("file", "Dosya", id)}</div>`;
  return `<details class="teacher-agenda-category" style="--agenda-category-color:${color}"><summary><span class="teacher-agenda-category-dot"></span><strong>${escapeHtml(program.name || "Başlıksız kategori")}</strong><small>${countText}</small></summary><div class="teacher-agenda-category-content">${program.subtitle ? `<p class="teacher-agenda-category-subtitle">${escapeHtml(program.subtitle)}</p>` : ""}${program.notes ? `<p class="teacher-agenda-category-notes">${eventDescriptionMarkup(teacherAgendaCleanTimeText(program.notes))}</p>` : ""}${dateSummary}${categoryEdit}${scopedActions}${childMarkup}${itemsMarkup}${(itemsMarkup || childMarkup) ? "" : "<p class='text-secondary teacher-agenda-no-items'>Bu kategoride henüz kayıt yok.</p>"}</div></details>`;
}

function renderTeacherAgenda() {
  const root = document.getElementById("teacher-agenda-tree");
  if (!root) return;
  const programs = state.teacherAgenda.programs || [];
  const knownIds = new Set(programs.map((item) => String(item.id)));
  const top = programs.filter((item) => !item.parent || !knownIds.has(String(item.parent)))
    .sort((a, b) => (Number(a.sortOrder) || 0) - (Number(b.sortOrder) || 0));
  root.innerHTML = top.length ? top.map((program) => renderTeacherAgendaCategory(program)).join("") : `<div class="teacher-agenda-empty"><h2>Ajandanız hazır</h2><p>Kategorilerinizi, projelerinizi, tarihlerinizi ve kaynak bağlantılarınızı burada düzenleyin.</p><button class="btn btn-primary" type="button" data-agenda-add="program">İlk kategoriyi ekle</button></div>`;
}

function teacherAgendaSelect(name, label, value, items, labelFn, allowBlank = false) {
  return `<label class="form-group"><span class="form-label">${label}</span><select class="form-control" name="${name}" ${allowBlank ? "" : "required"}>${allowBlank ? '<option value="">Genel / seçilmedi</option>' : ""}${items.map((item) => `<option value="${escapeHtml(item.id)}" ${String(item.id) === String(value || "") ? "selected" : ""}>${escapeHtml(labelFn(item))}</option>`).join("")}</select></label>`;
}

function openTeacherAgendaForm(type, item = null) {
  const dialog = document.getElementById("teacher-agenda-dialog");
  const form = document.getElementById("teacher-agenda-form");
  const programOptions = state.teacherAgenda.programs;
  const projectOptions = state.teacherAgenda.projects;
  const excludedParentIds = item && type === "program" ? teacherAgendaIds(item.id) : new Set();
  const typeInfo = teacherAgendaTypes[type];
  if (!typeInfo) return;
  const field = (name, label, value = "", attrs = "") => `<label class="form-group"><span class="form-label">${label}</span><input class="form-control" name="${name}" value="${escapeHtml(value)}" ${attrs}></label>`;
  const textarea = (name, label, value = "") => `<label class="form-group"><span class="form-label">${label}</span><textarea class="form-control" name="${name}" rows="3">${escapeHtml(value)}</textarea></label>`;
  const checkbox = (name, label, checked) => `<label class="teacher-agenda-checkbox"><input type="checkbox" name="${name}" ${checked ? "checked" : ""}> ${label}</label>`;
  const fixedProgram = !item?.id && item?.program ? programOptions.find((program) => String(program.id) === String(item.program)) : null;
  const programField = fixedProgram
    ? `<input type="hidden" name="program" value="${escapeHtml(fixedProgram.id)}"><p class="teacher-agenda-scope-label">Kategori: <strong>${escapeHtml(fixedProgram.name)}</strong></p>`
    : teacherAgendaSelect("program", "Kategori", item?.program || "", programOptions, (p) => p.name);
  const fixedProject = !item?.id && item?.project ? projectOptions.find((project) => String(project.id) === String(item.project)) : null;
  const scopedProjects = item?.program ? projectOptions.filter((project) => String(project.program || "") === String(item.program)) : projectOptions;
  const projectField = fixedProject
    ? `<input type="hidden" name="project" value="${escapeHtml(fixedProject.id)}"><p class="teacher-agenda-scope-label">Proje: <strong>${escapeHtml(fixedProject.name)}</strong></p>`
    : fixedProgram && ["event", "link", "file"].includes(type)
      ? `<input type="hidden" name="project" value=""><p class="teacher-agenda-scope-label">Bu kayıt yalnızca <strong>${escapeHtml(fixedProgram.name)}</strong> kategorisine eklenecek.</p>`
    : teacherAgendaSelect("project", "İlgili proje", item?.project || "", scopedProjects, (p) => p.name, true);
  const fixedParent = !item?.id && item?.parent ? programOptions.find((program) => String(program.id) === String(item.parent)) : null;
  const parentField = fixedParent
    ? `<input type="hidden" name="parent" value="${escapeHtml(fixedParent.id)}"><p class="teacher-agenda-scope-label">Üst kategori: <strong>${escapeHtml(fixedParent.name)}</strong></p>`
    : teacherAgendaSelect("parent", "Üst kategori", item?.parent || "", programOptions.filter((p) => !excludedParentIds.has(String(p.id))), (p) => p.name, true);
  let fields = "";
  if (type === "program") {
    fields = field("name", "Kategori adı", item?.name || "", "required maxlength=180") + field("subtitle", "Alt başlık", item?.subtitle || "") + field("date", "Kategori tarihi (takvimde göster)", item?.date || "", 'type="date"') + parentField + field("color", "Renk", item?.color || "#58866c", 'type="color"') + field("sortOrder", "Sıralama", item?.sortOrder ?? "", 'type="number"') + textarea("notes", "Açıklama", item?.notes || "");
  } else if (type === "project") {
    fields = field("name", "Proje adı", item?.name || "", "required maxlength=240") + programField + field("website", "Web adresi", item?.website || "", 'type="url" placeholder="https://"') + field("status", "Durum", item?.status || "Hazırlanıyor") + field("advisor", "Danışman", item?.advisor || "") + field("students", "Öğrenciler", item?.students || "") + textarea("notes", "Açıklama", item?.notes || "");
  } else if (type === "event") {
    fields = field("name", "Tarih / konu başlığı", item?.name || "", "required maxlength=200") + programField + projectField + field("date", "Başlangıç tarihi", item?.date || "", 'type="date"') + field("end", "Bitiş tarihi", item?.end || "", 'type="date"') + field("remind", "Kaç gün önce hatırlatılsın?", item?.remind ?? 7, 'type="number" min="0" max="365"') + checkbox("estimated", "Tahmini tarih / dönem", item?.estimated) + checkbox("done", "Tamamlandı", item?.done) + checkbox("historical", "Geçmiş takvim kaydı", item?.historical) + checkbox("archived", "Arşivlenmiş", item?.archived) + textarea("notes", "Açıklama", item?.notes || "");
  } else if (type === "link") {
    fields = field("name", "Bağlantı adı", item?.name || "", "required maxlength=180") + programField + projectField + field("url", "Web adresi", item?.url || "", 'type="url" required placeholder="https://"') + textarea("notes", "Açıklama", item?.notes || "");
  } else {
    fields = field("name", "Dosya adı", item?.name || "", "required maxlength=180") + programField + projectField + field("url", "Dosya / web adresi", item?.url || item?.downloadURL || "", 'type="url" placeholder="https://"') + textarea("notes", "Açıklama", item?.notes || "");
  }
  form.dataset.type = type;
  form.dataset.id = item?.id || "";
  form.innerHTML = `<div class="teacher-agenda-dialog-heading"><div><p class="text-secondary">AJANDAM</p><h2>${item ? "Kaydı düzenle" : `Yeni ${typeInfo.label.toLocaleLowerCase("tr-TR")}`}</h2></div><button class="btn btn-secondary btn-sm" type="button" data-agenda-dialog-close>Kapat</button></div><div class="teacher-agenda-form-grid">${fields}</div><div class="teacher-agenda-dialog-actions"><button class="btn btn-secondary" type="button" data-agenda-dialog-close>Vazgeç</button><button class="btn btn-primary" type="submit">Kaydet</button></div>`;
  dialog.showModal();
  form.querySelector("[name=name]")?.focus();
}

function openTeacherAgendaItem(type, id) {
  const item = (state.teacherAgenda[teacherAgendaTypes[type]?.key] || []).find((entry) => String(entry.id) === String(id));
  if (!item) return;
  const dialog = document.getElementById("teacher-agenda-item-dialog");
  const program = state.teacherAgenda.programs.find((entry) => String(entry.id) === String(item.program));
  const project = state.teacherAgenda.projects.find((entry) => String(entry.id) === String(item.project));
  const dateLine = type === "event" ? `<p>${escapeHtml(teacherAgendaDateLabel(item.date))}${item.end && item.end !== item.date ? ` – ${escapeHtml(teacherAgendaDateLabel(item.end))}` : ""}</p>` : "";
  const url = safeWebUrl(item.website || item.url || item.downloadURL);
  const metadata = [program?.name, project?.name, item.status, item.advisor ? `Danışman: ${item.advisor}` : "", item.students ? `Öğrenciler: ${item.students}` : "", item.remind ? `${item.remind} gün önce hatırlatma` : "", item.estimated ? "Tahmini tarih" : "", item.historical ? "Geçmiş takvim kaydı" : "", item.archived ? "Arşivlenmiş" : "", item.done ? "Tamamlandı" : ""].filter(Boolean);
  dialog.innerHTML = `<div class="teacher-agenda-dialog-heading"><div><p class="text-secondary">${escapeHtml(teacherAgendaTypes[type].label.toLocaleUpperCase("tr-TR"))}</p><h2>${escapeHtml(item.name || "Başlıksız kayıt")}</h2></div><button class="btn btn-secondary btn-sm" type="button" data-agenda-detail-close>Kapat</button></div>${dateLine}${metadata.length ? `<p class="teacher-agenda-item-meta">${metadata.map(escapeHtml).join(" · ")}</p>` : ""}${item.notes ? `<div class="teacher-agenda-item-notes">${eventDescriptionMarkup(item.notes)}</div>` : ""}${url ? `<p><a class="btn btn-primary" href="${escapeHtml(url)}" target="_blank" rel="noopener noreferrer">${type === "file" ? "Dosyayı aç" : "Web adresini aç"} ↗</a></p>` : ""}<div class="teacher-agenda-dialog-actions"><button class="btn btn-secondary" type="button" data-agenda-detail-close>Kapat</button><button class="btn btn-secondary" type="button" data-agenda-edit="${type}" data-id="${escapeHtml(item.id)}">Düzenle</button></div>`;
  dialog.showModal();
}

document.getElementById("tab-agenda").addEventListener("click", async (event) => {
  if (event.target.closest("[data-agenda-retry]")) { state.teacherAgendaLoaded = false; await loadTeacherAgenda(); return; }
  const add = event.target.closest("[data-agenda-add]");
  if (add) {
    const type = add.dataset.agendaAdd;
    const programId = add.dataset.programId || "";
    const project = add.dataset.projectId ? state.teacherAgenda.projects.find((item) => String(item.id) === String(add.dataset.projectId)) : null;
    const defaults = project ? { program: project.program, project: project.id } : (programId ? (type === "program" ? { parent: programId } : { program: programId }) : null);
    openTeacherAgendaForm(type, defaults);
    return;
  }
  if (event.target.closest("[data-agenda-dialog-close]")) { document.getElementById("teacher-agenda-dialog").close(); return; }
  if (event.target.closest("[data-agenda-detail-close]")) { document.getElementById("teacher-agenda-item-dialog").close(); return; }
  const edit = event.target.closest("[data-agenda-edit]");
  if (edit) {
    const type = edit.dataset.agendaEdit;
    const item = (state.teacherAgenda[teacherAgendaTypes[type]?.key] || []).find((entry) => String(entry.id) === String(edit.dataset.id));
    document.getElementById("teacher-agenda-item-dialog").close();
    openTeacherAgendaForm(type, item || null);
    return;
  }
  const open = event.target.closest("[data-agenda-open]");
  if (open) { openTeacherAgendaItem(open.dataset.agendaOpen, open.dataset.id); return; }
  const del = event.target.closest("[data-agenda-delete]");
  if (del) {
    const type = del.dataset.agendaDelete;
    const key = teacherAgendaTypes[type]?.key;
    const item = (state.teacherAgenda[key] || []).find((entry) => String(entry.id) === String(del.dataset.id));
    if (type === "program" && item) {
      const ids = teacherAgendaIds(item.id);
      const projectIds = new Set(state.teacherAgenda.projects.filter((entry) => ids.has(String(entry.program))).map((entry) => String(entry.id)));
      const childCount = [...ids].filter((id) => id !== String(item.id)).length;
      const projectCount = projectIds.size;
      const eventCount = state.teacherAgenda.events.filter((entry) => ids.has(String(entry.program)) || projectIds.has(String(entry.project))).length;
      const linkCount = state.teacherAgenda.links.filter((entry) => ids.has(String(entry.program)) || projectIds.has(String(entry.project))).length;
      const fileCount = state.teacherAgenda.files.filter((entry) => ids.has(String(entry.program)) || projectIds.has(String(entry.project))).length;
      if (childCount || projectCount || eventCount || linkCount || fileCount) {
        const details = [childCount && `${childCount} alt kategori`, projectCount && `${projectCount} proje`, eventCount && `${eventCount} tarih`, linkCount && `${linkCount} bağlantı`, fileCount && `${fileCount} dosya`].filter(Boolean).join(", ");
        showAlert(`“${item.name}” kategorisi silinemez. Altında ${details} bulunuyor. Bu kayıtları önce taşıyın veya silin.`, "error");
        return;
      }
    }
    if (!item || !window.confirm(`“${item.name || teacherAgendaTypes[type].label}” kaydını silmek istediğinizden emin misiniz?`)) return;
    if (type === "program") {
      const ids = teacherAgendaIds(item.id);
      const projectIds = new Set(state.teacherAgenda.projects.filter((entry) => ids.has(String(entry.program))).map((entry) => String(entry.id)));
      state.teacherAgenda.programs = state.teacherAgenda.programs.filter((entry) => !ids.has(String(entry.id)));
      state.teacherAgenda.projects = state.teacherAgenda.projects.filter((entry) => !projectIds.has(String(entry.id)));
      state.teacherAgenda.events = state.teacherAgenda.events.filter((entry) => !ids.has(String(entry.program)));
      state.teacherAgenda.links = state.teacherAgenda.links.filter((entry) => !ids.has(String(entry.program)));
      state.teacherAgenda.files = state.teacherAgenda.files.filter((entry) => !ids.has(String(entry.program)));
      [state.teacherAgenda.events, state.teacherAgenda.links, state.teacherAgenda.files].forEach((items) => items.forEach((entry) => { if (projectIds.has(String(entry.project))) entry.project = ""; }));
    } else {
      state.teacherAgenda[key] = state.teacherAgenda[key].filter((entry) => String(entry.id) !== String(item.id));
      if (type === "project") ["events", "links", "files"].forEach((collection) => state.teacherAgenda[collection].forEach((entry) => { if (String(entry.project) === String(item.id)) entry.project = ""; }));
    }
    await saveTeacherAgenda();
    return;
  }
});

document.getElementById("teacher-agenda-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  const type = form.dataset.type;
  const key = teacherAgendaTypes[type]?.key;
  if (!key) return;
  const values = new FormData(form);
  const existing = state.teacherAgenda[key].find((item) => String(item.id) === String(form.dataset.id)) || {};
  const item = { ...existing, id: existing.id || (crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(16).slice(2)}`) };
  ["name", "subtitle", "parent", "color", "notes", "program", "project", "website", "status", "advisor", "students", "url", "date", "end", "time"].forEach((field) => {
    if (values.has(field)) item[field] = String(values.get(field) || "").trim();
  });
  if (values.has("sortOrder")) item.sortOrder = Number(values.get("sortOrder")) || 0;
  if (values.has("remind")) item.remind = Math.max(0, Number(values.get("remind")) || 0);
  ["estimated", "done", "historical", "archived"].forEach((field) => { if (form.querySelector(`[name="${field}"]`)) item[field] = values.has(field); });
  if (item.project) {
    const relatedProject = state.teacherAgenda.projects.find((project) => String(project.id) === String(item.project));
    if (relatedProject) item.program = relatedProject.program;
  }
  if (type === "event") item.time = "";
  if (type === "file" && item.url) item.downloadURL = item.url;
  const index = state.teacherAgenda[key].findIndex((entry) => String(entry.id) === String(item.id));
  if (index >= 0) state.teacherAgenda[key][index] = item;
  else state.teacherAgenda[key].push(item);
  document.getElementById("teacher-agenda-dialog").close();
  await saveTeacherAgenda();
});

function renderReminderBanner(events) {
  const banner = document.getElementById("reminder-banner");
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const end = new Date(today);
  end.setDate(end.getDate() + 7);
  const upcoming = events.filter((event) => {
    const eventDate = new Date(`${event.event_date}T00:00:00`);
    return eventDate >= today && eventDate <= end;
  });
  if (!upcoming.length) {
    banner.classList.add("hidden");
    return;
  }
  const todayKey = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
  const todayEvents = upcoming.filter((event) => event.event_date === todayKey);
  const prefix = todayEvents.length ? "Bugün" : "Bu hafta";
  const summary = upcoming.slice(0, 3).map((event) => `${escapeHtml(event.title)} · ${new Date(`${event.event_date}T00:00:00`).toLocaleDateString("tr-TR")}`).join("  |  ");
  banner.innerHTML = `<strong>${prefix} yaklaşan etkinlikler:</strong> ${summary}`;
  banner.classList.remove("hidden");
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
  document.getElementById("event-subtitle").value = ev.subtitle || "";
  document.getElementById("event-date").value = ev.event_date || "";
  document.getElementById("event-website").value = ev.website_url || "";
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
      subtitle: document.getElementById("event-subtitle").value,
      event_date: document.getElementById("event-date").value,
      event_time: "",
      website_url: document.getElementById("event-website").value,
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
  state.notes = data.notes;
  state.notesLoaded = true;
  renderNotesCalendar();
  const list = document.getElementById("notes-list");
  if (!data.notes.length) {
    list.innerHTML = "<p class='text-secondary'>Henüz not eklenmedi.</p>";
    return;
  }
  list.innerHTML = data.notes.map((n) => `
    <div class="card" data-note-id="${n.id}">
      <div style="display:flex; justify-content:space-between; align-items:center;">
        <h3>${escapeHtml(n.title)}</h3>
        <button class="btn btn-danger" type="button" onclick="deleteNote(${n.id})">Sil</button>
      </div>
      <p class="text-secondary">${escapeHtml(n.note_date)}</p>
      <p>${escapeHtml(n.content)}</p>
    </div>
  `).join("");
}

function calendarDateKey(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function calendarDateFromKey(key) {
  const [year, month, day] = key.split("-").map(Number);
  return new Date(year, month - 1, day);
}

function renderNotesCalendar() {
  const grid = document.getElementById("notes-calendar-grid");
  if (!grid) return;
  if (!state.selectedCalendarDate) state.selectedCalendarDate = calendarDateKey(new Date());
  const noteDateInput = document.getElementById("note-date");
  if (noteDateInput && !noteDateInput.value) noteDateInput.value = state.selectedCalendarDate;

  const year = state.calendarMonth.getFullYear();
  const month = state.calendarMonth.getMonth();
  const firstDay = new Date(year, month, 1);
  const mondayOffset = (firstDay.getDay() + 6) % 7;
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const cellCount = Math.ceil((mondayOffset + daysInMonth) / 7) * 7;
  const calendarEvents = [...(state.events || []), ...teacherAgendaCalendarItems()];
  document.getElementById("notes-calendar-month").textContent = firstDay.toLocaleDateString("tr-TR", { month: "long", year: "numeric" });

  grid.innerHTML = Array.from({ length: cellCount }, (_, index) => {
    const date = new Date(year, month, index - mondayOffset + 1);
    const key = calendarDateKey(date);
    const mebItems = mebCalendarItems.filter((item) => key === item.start);
    const events = calendarEvents.filter((item) => String(item.event_date || "").slice(0, 10) === key);
    const notes = (state.notes || []).filter((item) => String(item.note_date || "").slice(0, 10) === key);
    const isToday = key === calendarDateKey(new Date());
    const classes = ["notes-calendar-day", date.getMonth() !== month ? "outside-month" : "", key === state.selectedCalendarDate ? "selected" : "", isToday ? "today" : ""].filter(Boolean).join(" ");
    const markers = [
      ...mebItems.map((item) => `<span class="calendar-day-tag meb-tag" title="MEB: ${escapeHtml(item.title)}"><i></i>${escapeHtml(item.title)}</span>`),
      ...events.slice(0, 2).map((item) => `<span class="calendar-day-tag ${item.agenda ? "agenda-tag" : "event-tag"}" title="${item.agenda ? "Ajandam" : "Etkinlik"}: ${escapeHtml(item.title)}"><i></i>${escapeHtml(item.title)}</span>`),
      ...notes.slice(0, 1).map((item) => `<span class="calendar-day-tag note-tag" title="Not: ${escapeHtml(item.title)}"><i></i>${escapeHtml(item.title)}</span>`),
      (events.length > 2 || notes.length > 1) ? `<span class="calendar-day-more">+${Math.max(0, events.length - 2) + Math.max(0, notes.length - 1)} başka</span>` : "",
    ].join("");
    const count = mebItems.length + events.length + notes.length;
    return `<button class="${classes}" type="button" role="gridcell" data-calendar-date="${key}" aria-label="${date.toLocaleDateString("tr-TR", { dateStyle: "long" })}${count ? `, ${count} kayıt` : ""}" aria-pressed="${key === state.selectedCalendarDate}"><span class="calendar-day-number">${date.getDate()}</span><span class="calendar-day-markers">${markers}</span></button>`;
  }).join("");
  renderCalendarDayDetail();
}

function renderCalendarDayDetail() {
  const detail = document.getElementById("notes-calendar-day-detail");
  if (!detail || !state.selectedCalendarDate) return;
  const key = state.selectedCalendarDate;
  const date = calendarDateFromKey(key);
  const mebItems = mebCalendarItems.filter((item) => key === item.start);
  const events = [...(state.events || []), ...teacherAgendaCalendarItems()].filter((item) => String(item.event_date || "").slice(0, 10) === key);
  const notes = (state.notes || []).filter((item) => String(item.note_date || "").slice(0, 10) === key);
  const entries = [
    ...mebItems.map((item) => `<li class="detail-meb">MEB: ${escapeHtml(item.title)}${item.end && item.end !== item.start ? ` · Tarih aralığı: ${escapeHtml(teacherAgendaDateLabel(item.start))} – ${escapeHtml(teacherAgendaDateLabel(item.end))}` : ""}</li>`),
    ...events.map((item) => item.agenda
      ? `<li class="detail-agenda-event">Ajandam${item.agenda_context ? ` · ${escapeHtml(item.agenda_context)}` : ""}: ${escapeHtml(item.title)}${item.agenda_period_end ? ` · Tarih aralığı: ${escapeHtml(teacherAgendaDateLabel(item.date))} – ${escapeHtml(teacherAgendaDateLabel(item.agenda_period_end))}` : ""}</li>`
      : `<li class="detail-event">Etkinlik: ${escapeHtml(item.title)}</li>`),
    ...notes.map((item) => `<li class="detail-note">Not: ${escapeHtml(item.title)}</li>`),
  ];
  detail.innerHTML = `<div><strong>${date.toLocaleDateString("tr-TR", { dateStyle: "full" })}</strong>${entries.length ? `<ul>${entries.join("")}</ul>` : "<p>Bu gün için kayıt yok.</p>"}</div><button id="calendar-day-add-note" class="btn btn-primary" type="button">Bu güne not ekle</button>`;
  document.getElementById("calendar-day-add-note").addEventListener("click", () => {
    document.getElementById("note-date").value = key;
    document.getElementById("note-form").scrollIntoView({ behavior: "smooth", block: "center" });
    document.getElementById("note-title").focus({ preventScroll: true });
  });
}

document.getElementById("notes-calendar-grid").addEventListener("click", (event) => {
  const day = event.target.closest("[data-calendar-date]");
  if (!day) return;
  state.selectedCalendarDate = day.dataset.calendarDate;
  const selectedDate = calendarDateFromKey(state.selectedCalendarDate);
  state.calendarMonth = new Date(selectedDate.getFullYear(), selectedDate.getMonth(), 1);
  document.getElementById("note-date").value = state.selectedCalendarDate;
  renderNotesCalendar();
});

document.getElementById("notes-calendar-prev").addEventListener("click", () => {
  state.calendarMonth = new Date(state.calendarMonth.getFullYear(), state.calendarMonth.getMonth() - 1, 1);
  state.selectedCalendarDate = calendarDateKey(state.calendarMonth);
  document.getElementById("note-date").value = state.selectedCalendarDate;
  renderNotesCalendar();
});
document.getElementById("notes-calendar-next").addEventListener("click", () => {
  state.calendarMonth = new Date(state.calendarMonth.getFullYear(), state.calendarMonth.getMonth() + 1, 1);
  state.selectedCalendarDate = calendarDateKey(state.calendarMonth);
  document.getElementById("note-date").value = state.selectedCalendarDate;
  renderNotesCalendar();
});
document.getElementById("notes-calendar-today").addEventListener("click", () => {
  const today = new Date();
  state.calendarMonth = new Date(today.getFullYear(), today.getMonth(), 1);
  state.selectedCalendarDate = calendarDateKey(today);
  document.getElementById("note-date").value = state.selectedCalendarDate;
  renderNotesCalendar();
});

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
  state.usefulLinksLoaded = true;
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
const AI_HISTORY_KEY = "ogretmen_ai_history";

function loadAiHistory() {
  try {
    return JSON.parse(localStorage.getItem(AI_HISTORY_KEY) || "[]");
  } catch {
    return [];
  }
}

function saveAiHistoryItem(topic, analysis) {
  const history = loadAiHistory();
  history.unshift({
    id: Date.now(),
    topic: topic.trim(),
    analysis,
    createdAt: new Date().toLocaleString("tr-TR", { dateStyle: "short", timeStyle: "short" }),
  });
  localStorage.setItem(AI_HISTORY_KEY, JSON.stringify(history.slice(0, 10)));
  renderAiHistory();
}

function renderAiHistory() {
  const section = document.getElementById("ai-history-section");
  const list = document.getElementById("ai-history-list");
  if (!section || !list) return;
  const history = loadAiHistory();
  if (!history.length) {
    section.classList.add("hidden");
    list.innerHTML = "";
    return;
  }
  section.classList.remove("hidden");
  list.innerHTML = history.map((item) => `
    <button type="button" class="ai-history-item" data-id="${item.id}">
      <span class="ai-history-topic">${escapeHtml(item.topic)}</span>
      <span class="ai-history-date">${escapeHtml(item.createdAt)}</span>
    </button>
  `).join("");
  list.querySelectorAll(".ai-history-item").forEach((btn) => {
    btn.addEventListener("click", () => {
      const found = loadAiHistory().find((h) => String(h.id) === btn.dataset.id);
      if (!found) return;
      document.getElementById("ai-topic").value = found.topic;
      document.getElementById("ai-result").textContent = found.analysis;
      document.getElementById("ai-copy-btn").classList.remove("hidden");
    });
  });
}

document.getElementById("ai-copy-btn").addEventListener("click", async () => {
  const text = document.getElementById("ai-result").textContent;
  if (!text) return;
  const btn = document.getElementById("ai-copy-btn");
  try {
    await navigator.clipboard.writeText(text);
    const prev = btn.textContent;
    btn.textContent = "Kopyalandı!";
    setTimeout(() => { btn.textContent = prev; }, 1800);
  } catch {
    showAlert("Kopyalama başarısız oldu.", "error");
  }
});

document.getElementById("ai-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const submitBtn = document.getElementById("ai-submit-btn");
  const loadingEl = document.getElementById("ai-loading");
  const resultEl = document.getElementById("ai-result");
  const copyBtn = document.getElementById("ai-copy-btn");
  const topic = document.getElementById("ai-topic").value;

  submitBtn.disabled = true;
  submitBtn.textContent = "Analiz Oluşturuluyor...";
  loadingEl.classList.remove("hidden");
  copyBtn.classList.add("hidden");

  try {
    const res = await api("/api/ai-analyze", "POST", { topic });
    resultEl.textContent = res.analysis;
    copyBtn.classList.remove("hidden");
    saveAiHistoryItem(topic, res.analysis);
    state.user.tokens_remaining = res.tokens_remaining;
    updateLimitBanner();
    showAlert(`Analiz tamamlandı. ${res.token_cost} token kullanıldı.`, "success");
  } catch (err) {
    showAlert(err.message, "error");
  } finally {
    submitBtn.disabled = false;
    submitBtn.textContent = "Analiz Oluştur";
    loadingEl.classList.add("hidden");
  }
});

renderAiHistory();

document.getElementById("ai-material-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const button = document.getElementById("ai-material-submit");
  const result = document.getElementById("ai-material-result");
  button.disabled = true;
  button.textContent = "Hazırlanıyor…";
  try {
    const response = await api("/api/ai-material", "POST", {
      kind: document.getElementById("ai-material-kind").value,
      grade: document.getElementById("ai-material-grade").value,
      topic: document.getElementById("ai-material-topic").value,
      duration: Number(document.getElementById("ai-material-duration").value),
    });
    result.textContent = response.result;
    state.user.tokens_remaining = response.tokens_remaining;
    updateLimitBanner();
    showAlert(`İçerik hazırlandı. ${response.token_cost} token kullanıldı.`, "success");
  } catch (error) {
    showAlert(error.message, "error");
  } finally {
    button.disabled = false;
    button.textContent = "İçerik Oluştur";
  }
});

/* Old AI Analyze */
if (false) document.getElementById("ai-form").addEventListener("submit", async (e) => {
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
  const isModerator = state.user && state.user.role === "moderator";
  const backupButton = document.getElementById("admin-backup-btn");
  document.getElementById("admin-token-heading").classList.toggle("hidden", isModerator);
  document.getElementById("admin-token-panel").classList.toggle("hidden", isModerator);
  document.getElementById("admin-audit-panel").classList.toggle("hidden", isModerator);
  document.getElementById("admin-github-panel")?.classList.toggle("hidden", isModerator);
  backupButton.classList.toggle("hidden", isModerator);
  const data = await api(isModerator ? "/api/moderator/overview" : "/api/admin/overview");
  const tbody = document.getElementById("admin-users-tbody");
  tbody.innerHTML = data.users.map((u) => `
    <tr>
      <td>${escapeHtml(u.name)}</td>
      <td>${escapeHtml(u.email)}</td>
      <td>${u.role === "moderator" ? "Moderatör" : "Öğretmen"}</td>
      <td>${escapeHtml(u.status)}</td>
      ${isModerator ? `
        <td style="display:flex; gap:8px; flex-wrap:wrap;">
          ${u.status !== "approved" ? `<button class="btn btn-primary" type="button" onclick="moderatorUserAction(${u.id}, 'approve')">Onayla</button>` : `<button class="btn btn-secondary" type="button" onclick="moderatorUserAction(${u.id}, 'passive')">Pasif Yap</button>`}
          ${u.status !== "rejected" ? `<button class="btn btn-danger" type="button" onclick="moderatorUserAction(${u.id}, 'reject')">Reddet</button>` : ""}
        </td>
      ` : `
        <td>${u.tokens_remaining} / ${u.tokens_monthly_limit}</td>
        <td style="display:flex; gap:8px; flex-wrap:wrap;">
          ${u.status !== "approved" || !u.email_verified ? `<button class="btn btn-primary" type="button" onclick="adminUserAction(${u.id}, 'approve')">Onayla</button>` : ""}
          <button class="btn btn-secondary" type="button" onclick="adminUserAction(${u.id}, 'passive')">Pasif Yap</button>
          <button class="btn btn-secondary" type="button" onclick="adminUserAction(${u.id}, 'add_tokens', 100)">+100 Token</button>
          ${u.role === "moderator" ? `<button class="btn btn-secondary" type="button" onclick="adminUserAction(${u.id}, 'make_teacher')">Öğretmen Yap</button>` : (u.status === "approved" ? `<button class="btn btn-secondary" type="button" onclick="adminUserAction(${u.id}, 'make_moderator')">Moderatör Yap</button>` : "")}
          <button class="btn btn-danger" type="button" onclick="adminUserAction(${u.id}, 'delete')">Sil</button>
        </td>
      `}
    </tr>
  `).join("");

  if (isModerator) return;
  const ghStatusEl = document.getElementById("admin-github-status-text");
  if (ghStatusEl && data.github_storage) {
    const gh = data.github_storage;
    ghStatusEl.textContent = gh.configured
      ? `GITHUB_TOKEN tanımlı · Depo: ${gh.repo} · Dal: ${gh.branch}`
      : `GITHUB_TOKEN eksik · Hedef Depo: ${gh.repo} · Dal: ${gh.branch}`;
  }
  document.getElementById("admin-token-logs").innerHTML = data.token_logs
    .map((l) => `<p class="text-secondary">${escapeHtml(l.email)}: ${l.amount} (${escapeHtml(l.action)})</p>`)
    .join("");
  document.getElementById("admin-audit-logs").innerHTML = data.audit_logs
    .map((l) => `<p class="text-secondary">${escapeHtml(l.created_at.slice(0, 19))} - ${escapeHtml(l.action)} (${escapeHtml(l.actor_email || "-")})</p>`)
    .join("");
}

async function loadModeratorSuggestions() {
  const panel = document.getElementById("moderator-suggestions-panel");
  if (!panel || !state.user || !["admin", "moderator"].includes(state.user.role)) return;
  const root = document.getElementById("moderator-suggestions-list");
  root.innerHTML = "<p class='text-secondary'>Mesajlar yükleniyor…</p>";
  try {
    const data = await api("/api/moderator/suggestions");
    root.innerHTML = data.messages.length ? data.messages.map((item) => `
      <article class="suggestion-message-card ${item.status === "new" ? "is-new" : ""}">
        <div class="suggestion-message-heading"><span class="suggestion-type-badge">${escapeHtml(item.category)}</span><strong>${escapeHtml(item.subject)}</strong><span class="suggestion-status">${item.status === "new" ? "Yeni" : "Okundu"}</span></div>
        <p>${escapeHtml(item.message).replace(/\n/g, "<br>")}</p>
        <small>${escapeHtml(item.sender_name)} · ${escapeHtml(item.sender_email)} · ${escapeHtml(formatForumDate(item.created_at))}</small>
        ${item.status === "new" ? `<button class="btn btn-secondary btn-sm" type="button" onclick="markSuggestionRead(${item.id})">Okundu olarak işaretle</button>` : ""}
      </article>`).join("") : "<p class='text-secondary'>Henüz öneri veya istek gönderilmemiş.</p>";
  } catch (error) { root.innerHTML = `<p class="text-secondary">${escapeHtml(error.message)}</p>`; }
}

window.markSuggestionRead = async (messageId) => {
  try {
    await api("/api/moderator/suggestions/read", "POST", { message_id: messageId });
    await loadModeratorSuggestions();
  } catch (error) { showAlert(error.message, "error"); }
};

document.getElementById("moderator-suggestions-refresh")?.addEventListener("click", loadModeratorSuggestions);

async function loadMySuggestions() {
  const root = document.getElementById("my-suggestions-list");
  if (!root) return;
  root.innerHTML = "<p class='text-secondary'>Mesajlar yükleniyor…</p>";
  try {
    const data = await api("/api/suggestions");
    state.mySuggestionsLoaded = true;
    root.innerHTML = data.messages.length ? data.messages.map((item) => `<article class="suggestion-message-card"><div class="suggestion-message-heading"><span class="suggestion-type-badge">${escapeHtml(item.category)}</span><strong>${escapeHtml(item.subject)}</strong><span class="suggestion-status">${item.status === "new" ? "İletildi" : "Okundu"}</span></div><p>${escapeHtml(item.message).replace(/\n/g, "<br>")}</p><small>${escapeHtml(formatForumDate(item.created_at))}</small></article>`).join("") : "<p class='text-secondary'>Henüz mesaj göndermediniz.</p>";
  } catch (error) { root.innerHTML = `<p class="text-secondary">${escapeHtml(error.message)}</p>`; }
}

document.getElementById("suggestion-form")?.addEventListener("submit", async (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  const button = form.querySelector('button[type="submit"]');
  const status = document.getElementById("suggestion-submit-status");
  button.disabled = true;
  status.textContent = "Gönderiliyor…";
  try {
    const result = await api("/api/suggestions", "POST", {
      category: document.getElementById("suggestion-category").value,
      subject: document.getElementById("suggestion-subject").value,
      message: document.getElementById("suggestion-message").value,
    });
    status.textContent = result.message;
    form.reset();
    await loadMySuggestions();
  } catch (error) { status.textContent = error.message; }
  finally { button.disabled = false; }
});

window.adminUserAction = async (user_id, action, amount = 0) => {
  try {
    await api("/api/admin/user-action", "POST", { user_id, action, amount });
    showAlert("İşlem tamamlandı.", "success");
    loadAdminOverview();
  } catch (err) {
    showAlert(err.message, "error");
  }
};

window.moderatorUserAction = async (user_id, action) => {
  try {
    await api("/api/moderator/user-action", "POST", { user_id, action });
    showAlert("Başvuru işlemi tamamlandı.", "success");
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

document.getElementById("admin-github-test-btn")?.addEventListener("click", async () => {
  const btn = document.getElementById("admin-github-test-btn");
  const statusEl = document.getElementById("admin-github-status-text");
  if (btn) btn.disabled = true;
  try {
    const res = await api("/api/admin/github-test", "POST", {});
    if (statusEl) statusEl.textContent = res.message;
    showAlert(res.message, "success");
  } catch (error) {
    if (statusEl) statusEl.textContent = error.message;
    showAlert(error.message, "error");
  } finally {
    if (btn) btn.disabled = false;
  }
});

initConsentModal();
setInterval(updateEventCountdowns, 1000);
checkAuth();

// Forum
let activeForumTopicId = null;
let activeForumCategory = "";
let activeForumTag = "";

const FORUM_CATEGORIES = [
  { key: "", label: "Tümü" },
  { key: "Ders ve Etkinlik Paylaşımı", label: "Ders ve Etkinlik" },
  { key: "Yapay Zekâ ve Teknoloji", label: "Yapay Zekâ" },
  { key: "Öğretmenler Odası", label: "Öğretmenler Odası" },
  { key: "Materyal Bankası", label: "Materyal Bankası" },
  { key: "Sınıf Yönetimi", label: "Sınıf Yönetimi" },
  { key: "Branş Grupları", label: "Branş Grupları" },
  { key: "Duyurular", label: "Duyurular" },
  { key: "Öneri ve Geliştirme Alanı", label: "Öneri ve Geliştirme" },
];

const DAILY_AI_TIPS = [
  "Ders planı hazırlarken yapay zekâya sınıf düzeyini, süreyi ve kazanımı net verin; 3 farklı etkinlik alternatifi isteyin.",
  "Öğrenciler için farklılaştırılmış çalışma kâğıtları üretirken 'kolay, orta, ileri düzey' olarak 3 kademe talep edin.",
  "Veli bilgilendirme metinlerini yapay zekâ ile yapıcı ve empatik bir tonda taslaklayıp kendi üslubunuza göre düzenleyin.",
  "Sınıf içi tartışma soruları oluştururken Bloom taksonomisinin analiz ve değerlendirme basamaklarını vurgulayın.",
  "Rubrik hazırlarken ölçütleri 4 düzeyli (Başlangıç, Gelişmekte, Yeterli, İleri) tablo halinde istemeyi deneyin.",
];

function formatForumDate(iso) {
  if (!iso) return "";
  try {
    return new Date(iso).toLocaleString("tr-TR", { dateStyle: "short", timeStyle: "short" });
  } catch {
    return iso;
  }
}

function renderForumCategoryFilters() {
  const container = document.getElementById("forum-category-filters");
  if (!container) return;
  container.innerHTML = FORUM_CATEGORIES.map((c) => `
    <button type="button" class="forum-filter-pill ${activeForumCategory === c.key ? "active" : ""}" onclick="setForumCategory('${c.key}')">
      ${escapeHtml(c.label)}
    </button>
  `).join("") + (activeForumTag ? `<button type="button" class="forum-filter-pill active" onclick="setForumTag('')">#${escapeHtml(activeForumTag)} &times;</button>` : "");
}

function setForumCategory(cat) {
  activeForumCategory = cat;
  renderForumCategoryFilters();
  loadForumTopics();
}

function setForumTag(tag) {
  activeForumTag = tag.replace(/^#/, "");
  renderForumCategoryFilters();
  loadForumTopics();
}

function renderHomeTopicList(elId, items, emptyText) {
  const el = document.getElementById(elId);
  if (!el) return;
  if (!items || !items.length) {
    el.innerHTML = `<p class="text-secondary" style="font-size:0.85rem;">${escapeHtml(emptyText)}</p>`;
    return;
  }
  el.innerHTML = items.map((t) => `
    <button type="button" class="home-block-item" onclick="openForumTab(${t.id})">
      <span class="home-block-item-title">${escapeHtml(t.title)}</span>
      <span class="home-block-item-meta">${escapeHtml(t.category || "")} &middot; ${t.views || 0} okunma &middot; ${t.reply_count || 0} yanıt</span>
    </button>
  `).join("");
}

async function loadForumHome() {
  const tipEl = document.getElementById("home-ai-tip");
  if (tipEl) {
    const dayIndex = Math.floor(Date.now() / 86400000) % DAILY_AI_TIPS.length;
    tipEl.textContent = DAILY_AI_TIPS[dayIndex];
  }
  try {
    const data = await api("/api/forum/home");
    renderHomeTopicList("home-recent-topics", data.recent_topics, "Henüz konu açılmamış.");
    renderHomeTopicList("home-most-viewed", data.most_viewed, "Henüz okunan konu yok.");
    renderHomeTopicList("home-latest-replied", data.latest_replied, "Henüz yanıtlanan konu yok.");
    renderHomeTopicList("home-weekly-popular", data.weekly_popular, "Henüz popüler içerik yok.");
    renderHomeTopicList("home-materials", data.materials, "Henüz materyal paylaşılmamış.");

    const teachersEl = document.getElementById("home-active-teachers");
    if (teachersEl) {
      const teachers = data.active_teachers || [];
      teachersEl.innerHTML = teachers.length
        ? teachers.map((u, idx) => `
            <div class="home-block-static-item">
              <span><strong>${idx + 1}. ${escapeHtml(u.name)}</strong></span>
              <span class="home-block-item-meta">${u.topic_count} konu &middot; ${u.reply_count} yanıt</span>
            </div>
          `).join("")
        : `<p class="text-secondary" style="font-size:0.85rem;">Henüz veri yok.</p>`;
    }

    const eventsEl = document.getElementById("home-upcoming-events");
    if (eventsEl) {
      const evs = data.upcoming_events || [];
      eventsEl.innerHTML = evs.length
        ? evs.map((ev) => `
            <div class="home-block-static-item">
              <span>${escapeHtml(ev.title)}</span>
              <span class="home-block-item-meta">${escapeHtml(ev.event_date)}</span>
            </div>
          `).join("")
        : `<p class="text-secondary" style="font-size:0.85rem;">Yaklaşan etkinlik yok.</p>`;
    }
  } catch {
    // Ignore silently
  }
}

async function loadForumTopics() {
  renderForumCategoryFilters();
  loadForumHome();
  try {
    const params = new URLSearchParams();
    if (activeForumCategory) params.set("category", activeForumCategory);
    if (activeForumTag) params.set("tag", activeForumTag);
    const qs = params.toString() ? `?${params.toString()}` : "";
    const data = await api(`/api/forum/topics${qs}`);
    state.forumLoaded = true;
    const topics = data.topics || [];
    const el = document.getElementById("forum-topics-list");
    if (!el) return;
    if (!topics.length) {
      el.innerHTML = `<p class="text-secondary">Bu filtrede henüz konu yok. İlk konuyu siz açabilirsiniz.</p>`;
      return;
    }
    el.innerHTML = topics.map((t) => `
      <button type="button" class="forum-topic-card" onclick="openForumTab(${t.id})">
        <div class="forum-topic-card-main">
          <div class="forum-topic-badges">
            <span class="forum-cat-badge">${escapeHtml(t.category || "Öğretmenler Odası")}</span>
            ${(t.tags || "").split(/\s+/).filter(Boolean).slice(0, 3).map((tg) => `<span class="forum-tag-badge">${escapeHtml(tg.startsWith("#") ? tg : "#" + tg)}</span>`).join("")}
          </div>
          <strong class="forum-topic-title">${escapeHtml(t.title)}</strong>
          <span class="forum-topic-meta">${escapeHtml(t.author_name)} &middot; ${escapeHtml(formatForumDate(t.created_at))} &middot; ${t.views || 0} okunma &middot; ${t.likes_count || 0} beğeni</span>
        </div>
        <span class="forum-reply-badge">${t.reply_count} yanıt</span>
      </button>
    `).join("");
  } catch {
    // Ignore silently on initial load if unauthenticated
  }
}

function openForumTab(topicId = null) {
  if (!state.user) {
    showAlert("Paylaşım detaylarını görmek ve mesaj yazmak için lütfen giriş yapın.", "error");
    document.getElementById("login-form")?.scrollIntoView({ behavior: "smooth" });
    return;
  }
  const forumBtn = document.querySelector('.tab-btn[data-tab="tab-forum"]');
  if (forumBtn) forumBtn.click();
  if (topicId) {
    openForumTopic(topicId);
  } else {
    backToForumList();
  }
}

function openForumCategory(category) {
  if (!state.user) {
    showAlert(`"${category}" kategorisindeki konuları görmek için lütfen giriş yapın.`, "error");
    document.getElementById("login-form")?.scrollIntoView({ behavior: "smooth" });
    return;
  }
  openForumTab();
  setForumCategory(category);
}

function backToForumList() {
  activeForumTopicId = null;
  document.getElementById("forum-detail-view")?.classList.add("hidden");
  document.getElementById("forum-topics-view")?.classList.remove("hidden");
}

async function toggleTopicLike(topicId) {
  try {
    const result = await api("/api/forum/topics/like", "POST", { topic_id: topicId });
    const button = document.querySelector("#forum-topic-detail .forum-topic-like-button");
    if (button) {
      button.classList.toggle("btn-primary", result.liked);
      button.classList.toggle("btn-secondary", !result.liked);
      button.setAttribute("aria-pressed", String(result.liked));
      button.textContent = `Beğen (${result.likes_count || 0})`;
    }
    loadForumTopics();
    showAlert(result.liked ? "Beğeniniz kaydedildi." : "Beğeniniz kaldırıldı.", "success");
  } catch (err) {
    showAlert(err.message, "error");
  }
}

async function toggleReplyHelpful(replyId) {
  try {
    await api("/api/forum/replies/helpful", "POST", { reply_id: replyId });
    if (activeForumTopicId) await openForumTopic(activeForumTopicId);
  } catch (err) {
    showAlert(err.message, "error");
  }
}

async function openForumTopic(topicId) {
  try {
    const data = await api(`/api/forum/replies?topic_id=${topicId}`);
    activeForumTopicId = topicId;
    document.getElementById("forum-topics-view").classList.add("hidden");
    document.getElementById("forum-detail-view").classList.remove("hidden");

    const t = data.topic;
    const isOwner = state.user && (state.user.id === t.teacher_id || state.user.role === "admin");
    document.getElementById("forum-topic-detail").innerHTML = `
      <div class="forum-topic-badges" style="margin-top:12px;">
        <span class="forum-cat-badge">${escapeHtml(t.category || "Öğretmenler Odası")}</span>
        ${(t.tags || "").split(/\s+/).filter(Boolean).map((tg) => `<span class="forum-tag-badge">${escapeHtml(tg.startsWith("#") ? tg : "#" + tg)}</span>`).join("")}
      </div>
      <h2 style="margin-top:8px;">${escapeHtml(t.title)}</h2>
      <p class="forum-topic-meta">${escapeHtml(t.author_name)} &middot; ${escapeHtml(formatForumDate(t.created_at))} &middot; ${t.views || 0} okunma</p>
      <p class="forum-topic-body">${escapeHtml(t.content)}</p>
      <div style="margin-top:12px;">
        <button type="button" class="forum-topic-like-button btn ${t.liked_by_me ? "btn-primary" : "btn-secondary"} btn-sm" aria-pressed="${Boolean(t.liked_by_me)}" onclick="toggleTopicLike(${t.id})">
          Beğen (${t.likes_count || 0})
        </button>
      </div>
    `;

    const repliesEl = document.getElementById("forum-replies-list");
    const replies = data.replies || [];
    if (!replies.length) {
      repliesEl.innerHTML = `<p class="text-secondary">Henüz yanıt yok. İlk yanıtı siz yazın.</p>`;
    } else {
      repliesEl.innerHTML = replies.map((r) => `
        <div class="forum-reply-item ${r.is_helpful ? "forum-reply-helpful" : ""}">
          <div class="forum-reply-header">
            <div class="forum-topic-meta">
              <strong>${escapeHtml(r.author_name)}</strong> &middot; ${escapeHtml(formatForumDate(r.created_at))}
              ${r.is_helpful ? `<span class="forum-helpful-badge">Faydalı yanıt</span>` : ""}
            </div>
            ${isOwner ? `<button type="button" class="btn btn-secondary btn-sm" onclick="toggleReplyHelpful(${r.id})">${r.is_helpful ? "İşareti Kaldır" : "Faydalı İşaretle"}</button>` : ""}
          </div>
          <p class="forum-reply-body">${escapeHtml(r.content)}</p>
        </div>
      `).join("");
    }
  } catch (err) {
    showAlert(err.message, "error");
  }
}

document.getElementById("forum-topic-form")?.addEventListener("submit", async (e) => {
  e.preventDefault();
  const categoryEl = document.getElementById("forum-topic-category");
  const titleEl = document.getElementById("forum-topic-title");
  const tagsEl = document.getElementById("forum-topic-tags");
  const contentEl = document.getElementById("forum-topic-content");
  try {
    const res = await api("/api/forum/topics", "POST", {
      category: categoryEl ? categoryEl.value : "Öğretmenler Odası",
      title: titleEl.value,
      tags: tagsEl ? tagsEl.value : "",
      content: contentEl.value,
    });
    titleEl.value = "";
    if (tagsEl) tagsEl.value = "";
    contentEl.value = "";
    showAlert("Forum konusu yayınlandı.", "success");
    await loadForumTopics();
    if (res.id) await openForumTopic(res.id);
  } catch (err) {
    showAlert(err.message, "error");
  }
});

document.getElementById("forum-reply-form")?.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (!activeForumTopicId) return;
  const contentEl = document.getElementById("forum-reply-content");
  const submittedContent = contentEl.value.trim();
  if (!submittedContent) return;
  const submitButton = e.currentTarget.querySelector('button[type="submit"]');
  if (submitButton) submitButton.disabled = true;
  try {
    const result = await api("/api/forum/replies", "POST", {
      topic_id: activeForumTopicId,
      content: submittedContent,
    });
    contentEl.value = "";
    const repliesEl = document.getElementById("forum-replies-list");
    if (!repliesEl.querySelector(".forum-reply-item")) repliesEl.replaceChildren();
    const savedReply = result.reply || {};
    const reply = document.createElement("div");
    reply.className = "forum-reply-item";
    if (savedReply.id) reply.dataset.replyId = String(savedReply.id);
    const header = document.createElement("div");
    header.className = "forum-reply-header";
    const authorLine = document.createElement("div");
    authorLine.className = "forum-topic-meta";
    const author = document.createElement("strong");
    author.textContent = savedReply.author_name || state.user?.name || state.user?.username || state.user?.email || "Öğretmen";
    const createdAt = savedReply.created_at ? new Date(savedReply.created_at) : new Date();
    authorLine.append(author, document.createTextNode(` · ${formatForumDate(createdAt.toISOString())}`));
    header.append(authorLine);
    const body = document.createElement("p");
    body.className = "forum-reply-body";
    body.textContent = savedReply.content || submittedContent;
    reply.append(header, body);
    repliesEl.append(reply);
    showAlert("Yanıtınız eklendi.", "success");
    loadForumTopics();
  } catch (err) {
    showAlert(err.message, "error");
  } finally {
    if (submitButton) submitButton.disabled = false;
  }
});

loadForumHome();

const mobilePrimaryTabs = new Set(["tab-home", "tab-notes"]);
let deferredInstallPrompt = null;
initMobileApp();

function syncMobileNav(tabId) {
  document.querySelectorAll("[data-mobile-tab]").forEach((button) => {
    const active = button.dataset.mobileTab === tabId;
    button.classList.toggle("is-active", active);
    if (button.classList.contains("mobile-tab")) button.setAttribute("aria-current", active ? "page" : "false");
  });
  const moreButton = document.getElementById("mobile-more-btn");
  if (moreButton) moreButton.classList.toggle("is-active", Boolean(tabId) && !mobilePrimaryTabs.has(tabId));
}

function closeMobileMore() {
  document.getElementById("mobile-more-sheet")?.classList.add("hidden");
  document.getElementById("mobile-more-btn")?.setAttribute("aria-expanded", "false");
}

function openMobileTab(tabId) {
  document.querySelector(`.dashboard-tabs .tab-btn[data-tab="${tabId}"]`)?.click();
}

function initMobileApp() {
  syncMobileNav("tab-home");
  document.querySelectorAll("[data-mobile-tab]").forEach((button) => {
    button.addEventListener("click", () => openMobileTab(button.dataset.mobileTab));
  });
  const moreButton = document.getElementById("mobile-more-btn");
  const moreSheet = document.getElementById("mobile-more-sheet");
  moreButton?.addEventListener("click", () => {
    const open = moreSheet.classList.contains("hidden");
    moreSheet.classList.toggle("hidden", !open);
    moreButton.setAttribute("aria-expanded", open ? "true" : "false");
  });
  document.getElementById("mobile-more-close")?.addEventListener("click", closeMobileMore);
  document.getElementById("mobile-more-backdrop")?.addEventListener("click", closeMobileMore);
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") closeMobileMore();
  });

  const standalone = window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone === true;
  const dismissed = localStorage.getItem("oa_install_dismissed") === "1";
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
  const installCard = document.getElementById("pwa-install-card");
  const showIosHint = () => {
    document.getElementById("pwa-install-ios")?.classList.remove("hidden");
    document.getElementById("mobile-install-ios")?.classList.remove("hidden");
  };
  if (!standalone && !dismissed && ios && window.matchMedia("(max-width: 900px)").matches) {
    installCard?.classList.remove("hidden");
    showIosHint();
  }
  document.getElementById("pwa-install-dismiss")?.addEventListener("click", () => {
    localStorage.setItem("oa_install_dismissed", "1");
    installCard?.classList.add("hidden");
  });
  const install = async () => {
    if (!deferredInstallPrompt) return;
    deferredInstallPrompt.prompt();
    await deferredInstallPrompt.userChoice;
    deferredInstallPrompt = null;
    document.getElementById("pwa-install-btn")?.classList.add("hidden");
    document.getElementById("mobile-install-btn")?.classList.add("hidden");
    installCard?.classList.add("hidden");
  };
  document.getElementById("pwa-install-btn")?.addEventListener("click", install);
  document.getElementById("mobile-install-btn")?.addEventListener("click", install);
  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();
    deferredInstallPrompt = event;
    if (standalone) return;
    document.getElementById("pwa-install-btn")?.classList.remove("hidden");
    document.getElementById("mobile-install-btn")?.classList.remove("hidden");
    if (!dismissed) installCard?.classList.remove("hidden");
  });
  window.addEventListener("appinstalled", () => {
    installCard?.classList.add("hidden");
    document.getElementById("mobile-install-btn")?.classList.add("hidden");
  });
  if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
    navigator.serviceWorker.register("/sw.js").catch(() => {});
  }
}
