// js/app.js
const WikiApp = {
  modalStack: [],
  pendingActionAfterAuth: null,
  editingSpeciesId: null,
  isCreatingSpecies: false,
  pendingImageMeta: null,
  refreshTimer: null,

  async start() {
    await WikiDB.init(msg => {
      document.getElementById("mainView").innerHTML = `<p>${msg}</p>`;
    });
    this.syncAuthUI();
    WikiUI.buildSidebar();
    WikiUI.updateSyncBadge();
    WikiRouter.openFromHash();
    this.startAutoRefresh();
    document.addEventListener("click", () => {
      const m = document.getElementById("speciesMoreMenu");
      if (m) m.classList.remove("open");
    });
  },

  syncAuthUI() {
    const btn = document.getElementById("controlBtn");
    const info = document.getElementById("adminUserInfo");
    if (currentAuthUser) {
      if (btn) btn.textContent = "🛠️ لوحة التحكم";
      if (info) info.textContent = `مسجل الدخول: ${currentAuthUser.email || "مخول"}`;
    } else {
      if (btn) btn.textContent = "🔐 التحكم";
      if (info) info.textContent = "غير مسجل";
      this.closeAdminDrawer();
    }
  },

  async openControlPanelFlow() {
    await WikiDB.restoreSession();
    this.syncAuthUI();
    if (currentAuthUser) {
      this.openAdminDrawer();
    } else {
      this.pendingActionAfterAuth = () => this.openAdminDrawer();
      this.openModal("authModal", true);
    }
  },

  openAdminDrawer() {
    if (!currentAuthUser) {
      this.pendingActionAfterAuth = () => this.openAdminDrawer();
      this.openModal("authModal", true);
      return;
    }
    this.syncAuthUI();
    document.getElementById("adminDrawer")?.classList.add("open");
    document.getElementById("drawerBackdrop")?.classList.add("open");
  },

  closeAdminDrawer() {
    document.getElementById("adminDrawer")?.classList.remove("open");
    document.getElementById("drawerBackdrop")?.classList.remove("open");
  },

  openDbModalFromDrawer() {
    if (!currentAuthUser) {
      this.closeAdminDrawer();
      this.pendingActionAfterAuth = () => this.openDbModalFromDrawer();
      this.openModal("authModal", true);
      return;
    }
    this.closeAdminDrawer();
    this.fillDbInputs();
    this.openModal("dbModal", true);
  },

  async logoutAdmin() {
    await WikiDB.signOut();
    this.closeAdminDrawer();
    this.syncAuthUI();
    this.toast("تم تسجيل الخروج");
    if (WikiRouter.stack[WikiRouter.stack.length - 1]?.view === "species") {
      WikiUI.renderSpecies(WikiRouter.stack[WikiRouter.stack.length - 1].id, false);
    }
  },

  startAutoRefresh() {
    if (this.refreshTimer) clearInterval(this.refreshTimer);
    this.refreshTimer = setInterval(() => this.refreshSilent(), AUTO_REFRESH_INTERVAL_MS);
  },

  async refreshSilent() {
    const prevCount = allSpecies.length;
    await WikiDB.init(null, true);
    this.syncAuthUI();
    WikiUI.buildSidebar();
    WikiUI.updateSyncBadge();
    if (allSpecies.length !== prevCount) {
      this.toast("تم تحديث بيانات الموسوعة تلقائياً");
    }
  },

  toggleSidebar() {
    document.getElementById("sidebarPanel").classList.toggle("open");
  },

  toggleMoreMenu(e) {
    e.stopPropagation();
    const m = document.getElementById("speciesMoreMenu");
    if (m) m.classList.toggle("open");
  },

  openModal(modalId, pushStack = true) {
    const top = this.modalStack[this.modalStack.length - 1];
    if (pushStack && top !== modalId) {
      this.modalStack.push(modalId);
    }
    document.querySelectorAll(".modal").forEach(el => el.classList.remove("open"));
    const target = document.getElementById(modalId);
    if (target) target.classList.add("open");
  },

  closeModalStep() {
    if (this.modalStack.length > 0) {
      this.modalStack.pop();
    }
    document.querySelectorAll(".modal").forEach(el => el.classList.remove("open"));
    const prev = this.modalStack[this.modalStack.length - 1];
    if (prev) {
      document.getElementById(prev).classList.add("open");
    } else {
      this.modalStack = [];
    }
  },

  fillDbInputs() {
    document.getElementById("sbUrl").value = localStorage.getItem("sb_url") || DEFAULT_SUPABASE_URL;
    document.getElementById("sbKey").value = localStorage.getItem("sb_key") || DEFAULT_SUPABASE_KEY;
    document.getElementById("sbTable").value = localStorage.getItem("sb_table") || DEFAULT_TABLE_NAME;
    document.getElementById("exportFormat").value = localStorage.getItem("export_format") || "normalized";
  },

  async saveDbConfig() {
    await WikiDB.restoreSession();
    if (!currentAuthUser) {
      this.openModal("authModal", true);
      return;
    }
    localStorage.setItem("sb_url", document.getElementById("sbUrl").value.trim());
    localStorage.setItem("sb_key", document.getElementById("sbKey").value.trim());
    localStorage.setItem("sb_table", document.getElementById("sbTable").value.trim() || "organisms");
    localStorage.setItem("export_format", document.getElementById("exportFormat").value);
    this.closeModalStep();
    await WikiDB.init(null, false);
    this.syncAuthUI();
    WikiUI.buildSidebar();
    WikiUI.updateSyncBadge();
    WikiRouter.resetHome();
    this.toast("تم حفظ الإعدادات وتحديث البيانات");
  },

  async openAddSpeciesModal() {
    await WikiDB.restoreSession();
    if (!currentAuthUser) {
      this.closeAdminDrawer();
      this.pendingActionAfterAuth = () => this.openAddSpeciesModal();
      this.openModal("authModal", true);
      return;
    }
    this.closeAdminDrawer();
    this.isCreatingSpecies = true;
    this.editingSpeciesId = null;
    this.pendingImageMeta = null;
    document.getElementById("editModalTitle").textContent = "إضافة كائن جديد";
    document.getElementById("deleteSpeciesBtn").style.display = "none";
    document.getElementById("editArabicName").value = "";
    document.getElementById("editSciName").value = "";
    document.getElementById("editKingdom").value = "الحيوانات";
    document.getElementById("editGroup").value = "";
    document.getElementById("editStatus").value = "DD";
    document.getElementById("editImageUrl").value = "";
    document.getElementById("editDesc").value = "";
    this.openModal("editModal", true);
  },

  async openEditFlow(id) {
    this.editingSpeciesId = id;
    this.isCreatingSpecies = false;
    await WikiDB.restoreSession();
    if (currentAuthUser) {
      this.openEditModal(id);
    } else {
      this.pendingActionAfterAuth = () => this.openEditModal(id);
      this.openModal("authModal", true);
    }
  },

  openEditModal(id) {
    const sp = allSpecies.find(s => String(s.id) === String(id));
    if (!sp) return;
    this.isCreatingSpecies = false;
    this.pendingImageMeta = null;
    document.getElementById("editModalTitle").textContent = "تعديل / حذف الكائن";
    document.getElementById("deleteSpeciesBtn").style.display = "inline-block";
    document.getElementById("editArabicName").value = sp.arabic_name === UNDEFINED_LABEL ? "" : sp.arabic_name;
    document.getElementById("editSciName").value = sp.scientific_name === UNDEFINED_LABEL ? "" : sp.scientific_name;
    document.getElementById("editKingdom").value = sp.kingdom === UNDEFINED_LABEL ? "" : sp.kingdom;
    document.getElementById("editGroup").value = sp.taxon_group === UNDEFINED_LABEL ? "" : sp.taxon_group;
    document.getElementById("editStatus").value = sp.status || "DD";
    document.getElementById("editImageUrl").value = sp.image_url || "";
    document.getElementById("editDesc").value = sp.description === UNDEFINED_LABEL ? "" : sp.description;
    this.openModal("editModal", true);
  },

  async replaceEmptyImageFromWeb() {
    const input = document.getElementById("editImageUrl");
    const currentUrl = input.value.trim();
    if (currentUrl) {
      this.toast("الحقل غير فارغ؛ امسح الرابط أولاً لتبديل الصورة الخالية");
      return;
    }

    const sciName = document.getElementById("editSciName").value.trim();
    const arName = document.getElementById("editArabicName").value.trim();
    if (!sciName && !arName) {
      alert("أدخل الاسم اللاتيني أو العربي أولاً للبحث عن صورة.");
      return;
    }

    const btn = document.getElementById("replaceImageBtn");
    if (btn) btn.disabled = true;
    this.toast("جاري البحث عن صورة بديلة...");

    try {
      const sp = {
        id: this.editingSpeciesId,
        scientific_name: sciName || arName,
        arabic_name: arName || sciName,
        image_url: ""
      };
      const media = await WikiMedia.getSpeciesMedia(sp, {
        ignoreDbImage: true,
        forceRefresh: true
      });
      if (!media || !media.url) {
        alert("لم يتم العثور على صورة مناسبة من الإنترنت.");
        return;
      }
      input.value = media.url;
      this.pendingImageMeta = {
        image_credit: media.credit || "",
        image_source_url: media.pageUrl || media.url
      };
      this.toast("تم وضع الصورة البديلة؛ اضغط حفظ لتثبيتها");
    } finally {
      if (btn) btn.disabled = false;
    }
  },

  async submitLogin() {
    const email = document.getElementById("authEmail").value.trim();
    const pass = document.getElementById("authPass").value;
    try {
      await WikiDB.signIn(email, pass);
      this.syncAuthUI();
      this.toast("تم تسجيل الدخول وحفظ الجلسة");
      const next = this.pendingActionAfterAuth;
      this.pendingActionAfterAuth = null;
      this.modalStack.pop();
      if (next) next();
      else this.closeModalStep();
    } catch (e) {
      alert("فشل تسجيل الدخول: " + (e.message || e));
    }
  },

  async saveSpeciesEdit() {
    await WikiDB.restoreSession();
    if (!currentAuthUser) {
      this.openModal("authModal", true);
      return;
    }
    const imageUrl = document.getElementById("editImageUrl").value.trim();
    const payload = {
      arabic_name: document.getElementById("editArabicName").value.trim() || UNDEFINED_LABEL,
      scientific_name: document.getElementById("editSciName").value.trim() || UNDEFINED_LABEL,
      kingdom: document.getElementById("editKingdom").value.trim() || UNDEFINED_LABEL,
      taxon_group: document.getElementById("editGroup").value.trim() || UNDEFINED_LABEL,
      status: document.getElementById("editStatus").value || "DD",
      image_url: imageUrl,
      description: document.getElementById("editDesc").value.trim() || UNDEFINED_LABEL
    };
    if (this.pendingImageMeta && imageUrl) {
      payload.image_credit = this.pendingImageMeta.image_credit;
      payload.image_source_url = this.pendingImageMeta.image_source_url;
    }
    try {
      if (this.isCreatingSpecies) {
        const created = await WikiDB.insertSpecies(payload);
        this.pendingImageMeta = null;
        this.modalStack = [];
        document.querySelectorAll(".modal").forEach(el => el.classList.remove("open"));
        WikiUI.buildSidebar();
        WikiUI.updateSyncBadge();
        if (created && created.id !== undefined) WikiUI.renderSpecies(created.id, false);
        else WikiRouter.resetHome();
        this.toast("تمت إضافة الكائن الجديد");
      } else {
        const id = this.editingSpeciesId;
        await WikiDB.updateSpecies(id, payload);
        this.pendingImageMeta = null;
        this.modalStack = [];
        document.querySelectorAll(".modal").forEach(el => el.classList.remove("open"));
        WikiUI.buildSidebar();
        WikiUI.updateSyncBadge();
        WikiUI.renderSpecies(id, false);
        this.toast("تم حفظ التعديل وتحديث البيانات");
      }
    } catch (e) {
      alert("تعذر الحفظ: " + (e.message || e));
    }
  },

  async deleteCurrentSpecies() {
    await WikiDB.restoreSession();
    if (!currentAuthUser) {
      this.openModal("authModal", true);
      return;
    }
    const id = this.editingSpeciesId;
    if (!confirm("هل أنت متأكد من حذف هذا الكائن نهائياً؟")) return;
    try {
      await WikiDB.deleteSpecies(id);
      this.pendingImageMeta = null;
      this.modalStack = [];
      document.querySelectorAll(".modal").forEach(el => el.classList.remove("open"));
      WikiUI.buildSidebar();
      WikiUI.updateSyncBadge();
      WikiRouter.resetHome();
      this.toast("تم حذف الكائن");
    } catch (e) {
      alert("تعذر الحذف: " + (e.message || e));
    }
  },

  shareSpecies(id) {
    const sp = allSpecies.find(s => String(s.id) === String(id));
    if (!sp) return;
    const url = `${window.location.origin}${window.location.pathname}#/wiki/species/${encodeURIComponent(sp.id)}`;
    if (navigator.share) {
      navigator.share({ title: sp.arabic_name, url }).catch(() => {});
    } else if (navigator.clipboard) {
      navigator.clipboard.writeText(url).then(() => this.toast("تم نسخ رابط الكائن"));
    }
  },

  toast(msg) {
    const el = document.getElementById("toastBox");
    el.textContent = msg;
    el.classList.add("show");
    clearTimeout(this._toastTimer);
    this._toastTimer = setTimeout(() => el.classList.remove("show"), 3000);
  }
};

window.addEventListener("DOMContentLoaded", () => WikiApp.start());
