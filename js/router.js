// js/router.js
const WikiRouter = {
  stack: [{ view: "home" }],
  _suppressHashChange: false,

  init() {
    window.addEventListener("popstate", () => {
      if (this._suppressHashChange) {
        this._suppressHashChange = false;
        return;
      }
      this.handleBrowserBack();
    });
    window.addEventListener("hashchange", () => {
      if (this._suppressHashChange) {
        this._suppressHashChange = false;
        return;
      }
      this.openFromHash();
    });
  },

  current() {
    return this.stack[this.stack.length - 1] || { view: "home" };
  },

  isHome() {
    const cur = this.current();
    return cur.view === "home";
  },

  push(state, pushBrowser = true) {
    const prev = this.current();
    const same =
      prev &&
      prev.view === state.view &&
      String(prev.id ?? "") === String(state.id ?? "") &&
      String(prev.kingdom ?? "") === String(state.kingdom ?? "") &&
      String(prev.group ?? "") === String(state.group ?? "") &&
      String(prev.query ?? "") === String(state.query ?? "");

    if (state.view === "home") {
      this.stack = [{ view: "home" }];
      this.syncUrl(state, false);
      return;
    }

    if (!same) {
      this.stack.push(state);
    }

    if (pushBrowser) {
      this.syncUrl(state, true);
    } else {
      this.syncUrl(state, false);
    }
  },

  syncUrl(state, usePush) {
    const hash = this.buildHash(state);
    try {
      this._suppressHashChange = true;
      if (usePush) {
        window.history.pushState(state, "", hash);
      } else {
        window.history.replaceState(state, "", hash);
      }
    } catch (e) {
      window.location.hash = hash;
    } finally {
      setTimeout(() => {
        this._suppressHashChange = false;
      }, 50);
    }
  },

  buildHash(state) {
    if (!state || state.view === "home") return "#/wiki/home";
    if (state.view === "all") return "#/wiki/all";
    if (state.view === "group") {
      return `#/wiki/group/${encodeURIComponent(state.kingdom)}/${encodeURIComponent(state.group)}`;
    }
    if (state.view === "search") {
      return `#/wiki/search/${encodeURIComponent(state.query || "")}`;
    }
    if (state.view === "species") {
      return `#/wiki/species/${encodeURIComponent(state.id)}`;
    }
    return "#/wiki/home";
  },

  resetHome() {
    this.stack = [{ view: "home" }];
    this.syncUrl({ view: "home" }, false);
    WikiUI.renderHome(false);
  },

  goBack() {
    // إذا كان هناك مودال أو لوحة جانبية مفتوحة أغلقها أولاً
    if (window.WikiApp) {
      if (WikiApp.modalStack && WikiApp.modalStack.length > 0) {
        WikiApp.closeModalStep();
        return;
      }
      const drawer = document.getElementById("adminDrawer");
      if (drawer && drawer.classList.contains("open")) {
        WikiApp.closeAdminDrawer();
        return;
      }
    }

    // إذا كنا في الرئيسية، لا نرجع لخطوات سابقة بل نترك الخروج
    if (this.isHome()) {
      this.exitSite();
      return;
    }

    // غير ذلك: نعود مباشرة إلى الرئيسية ونفرغ السجل الداخلي
    this.resetHome();
  },

  handleBrowserBack() {
    if (window.WikiApp) {
      if (WikiApp.modalStack && WikiApp.modalStack.length > 0) {
        WikiApp.closeModalStep();
        this.syncUrl(this.current(), false);
        return;
      }
      const drawer = document.getElementById("adminDrawer");
      if (drawer && drawer.classList.contains("open")) {
        WikiApp.closeAdminDrawer();
        this.syncUrl(this.current(), false);
        return;
      }
    }

    if (!this.isHome()) {
      this.resetHome();
      return;
    }

    // في الرئيسية بالفعل: اترك المتصفح يخرج للخلف فعلياً
    this.exitSite();
  },

  exitSite() {
    // محاولة إغلاق النافذة إن فُتحت برمجياً، وإلا الرجوع خطوة خارج الموقع
    try {
      if (window.history.length > 1) {
        window.history.go(-1);
      }
    } catch (e) {}
  },

  openFromHash() {
    const h = decodeURIComponent(window.location.hash || "");
    if (!h || h === "#" || h === "#/wiki/home") {
      this.stack = [{ view: "home" }];
      WikiUI.renderHome(false);
      return;
    }
    if (h === "#/wiki/all") {
      WikiUI.renderAllList(false);
      return;
    }
    const groupMatch = h.match(/^#\/wiki\/group\/([^/]+)\/(.+)$/);
    if (groupMatch) {
      WikiUI.renderGroup(groupMatch[1], groupMatch[2], false);
      return;
    }
    const searchMatch = h.match(/^#\/wiki\/search\/(.*)$/);
    if (searchMatch) {
      const inp = document.getElementById("globalSearch");
      if (inp) inp.value = searchMatch[1];
      WikiUI.renderSearch(searchMatch[1], false);
      return;
    }
    const spMatch = h.match(/^#\/wiki\/species\/(.+)$/);
    if (spMatch) {
      const found = allSpecies.find(s => String(s.id) === String(spMatch[1]) || s.scientific_name === spMatch[1]);
      if (found) {
        WikiUI.renderSpecies(found.id, false);
        return;
      }
    }
    this.resetHome();
  }
};

WikiRouter.init();
