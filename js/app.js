// js/app.js
const WikiApp = {
  modalStack: [],
  pendingActionAfterAuth: null,
  editingSpeciesId: null,
  refreshTimer: null,

  async start() {
    await WikiDB.init(msg => {
      document.getElementById("mainView").innerHTML = `<p>${msg}</p>`;
    });
    WikiUI.buildSidebar();
    WikiUI.updateSyncBadge();
    WikiRouter.openFromHash();
    this.startAutoRefresh();
    document.addEventListener("click", () => {
      const m = document.getElementById("speciesMoreMenu");
      if (m) m.classList.remove("open");
    });
  },

  startAutoRefresh() {
    if (this.refreshTimer) clearInterval(this.refreshTimer);
    this.refreshTimer = setInterval(() => this.refreshSilent(), AUTO_REFRESH_INTERVAL_MS);
  },

  async refreshSilent() {
    const prevCount = allSpecies.length;
    await WikiDB.init(null, true);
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

  openDbModalFlow() {
    if (currentAuthUser) {
      this.fillDbInputs();
      this.openModal("dbModal", true);
    } else {
      this.pendingActionAfterAuth = () => {
        this.fillDbInputs();
        this.openModal("dbModal", false);
      };
      this.openModal("authModal", true);
    }
  },

  fillDbInputs() {
    document.getElementById("sbUrl").value = localStorage.getItem("sb_url") || DEFAULT_SUPABASE_URL;
    document.getElementById("sbKey").value = localStorage.getItem("sb_key") || DEFAULT_SUPABASE_KEY;
    document.getElementById("sbTable").value = localStorage.getItem("sb_table") || DEFAULT_TABLE_NAME;
    document.getElementById("exportFormat").value = localStorage.getItem("export_format") || "normalized";
  },

  async saveDbConfig() {
    localStorage.setItem("sb_url", document.getElementById("sbUrl").value.trim());
    localStorage.setItem("sb_key", document.getElementById("sbKey").value.trim());
    localStorage.setItem("sb_table", document.getElementById("sbTable").value.trim() || "organisms");
    localStorage.setItem("export_format", document.getElementById("exportFormat").value);
    this.closeModalStep();
    await WikiDB.init(null, false);
    WikiUI.buildSidebar();
    WikiUI.updateSyncBadge();
    WikiRouter.resetHome();
    this.toast("تم حفظ الإعدادات وتحديث البيانات");
  },

  openEditFlow(id) {
    this.editingSpeciesId = id;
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
    document.getElementById("editArabicName").value = sp.arabic_name === UNDEFINED_LABEL ? "" : sp.arabic_name;
    document.getElementById("editSciName").value = sp.scientific_name === UNDEFINED_LABEL ? "" : sp.scientific_name;
    document.getElementById("editKingdom").value = sp.kingdom === UNDEFINED_LABEL ? "" : sp.kingdom;
    document.getElementById("editGroup").value = sp.taxon_group === UNDEFINED_LABEL ? "" : sp.taxon_group;
    document.getElementById("editStatus").value = sp.status || "DD";
    document.getElementById("editImageUrl").value = sp.image_url || "";
    document.getElementById("editDesc").value = sp.description === UNDEFINED_LABEL ? "" : sp.description;
    this.openModal("editModal", true);
  },

  async submitLogin() {
    const email = document.getElementById("authEmail").value.trim();
    const pass = document.getElementById("authPass").value;
    try {
      await WikiDB.signIn(email, pass);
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
    const id = this.editingSpeciesId;
    const payload = {
      arabic_name: document.getElementById("editArabicName").value.trim() || UNDEFINED_LABEL,
      scientific_name: document.getElementById("editSciName").value.trim() || UNDEFINED_LABEL,
      kingdom: document.getElementById("editKingdom").value.trim() || UNDEFINED_LABEL,
      taxon_group: document.getElementById("editGroup").value.trim() || UNDEFINED_LABEL,
      status: document.getElementById("editStatus").value || "DD",
      image_url: document.getElementById("editImageUrl").value.trim(),
      description: document.getElementById("editDesc").value.trim() || UNDEFINED_LABEL
    };
    try {
      await WikiDB.updateSpecies(id, payload);
      this.modalStack = [];
      document.querySelectorAll(".modal").forEach(el => el.classList.remove("open"));
      WikiUI.buildSidebar();
      WikiUI.updateSyncBadge();
      WikiUI.renderSpecies(id, false);
      this.toast("تم حفظ التعديل وتحديث الموقع تلقائياً");
    } catch (e) {
      alert("تعذر حفظ التعديل: " + (e.message || e));
    }
  },

  async deleteCurrentSpecies() {
    const id = this.editingSpeciesId;
    if (!confirm("هل أنت متأكد من حذف هذا الكائن نهائياً؟")) return;
    try {
      await WikiDB.deleteSpecies(id);
      this.modalStack = [];
      document.querySelectorAll(".modal").forEach(el => el.classList.remove("open"));
      WikiUI.buildSidebar();
      WikiUI.updateSyncBadge();
      WikiRouter.resetHome();
      this.toast("تم حذف الكائن وتحديث الموقع تلقائياً");
    } catch (e) {
      alert("تعذر الحذف: " + (e.message || e));
    }
  },

  downloadSpecies(id) {
    const sp = allSpecies.find(s => String(s.id) === String(id));
    if (!sp) return;
    const slug = (sp.scientific_name || "species").replace(/\s+/g, "_");
    WikiDB.exportToJson(`${slug}.json`, [sp]);
    this.toast("تم تنزيل بيانات النوع");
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
