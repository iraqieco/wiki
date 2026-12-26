// js/router.js
const WikiRouter = {
  stack: [],

  buildHash(state) {
    if (state.view === "home") return "#/wiki/";
    if (state.view === "all") return "#/wiki/all";
    if (state.view === "group") return `#/wiki/category/${encodeURIComponent(state.kingdom)}/${encodeURIComponent(state.group)}`;
    if (state.view === "species") return `#/wiki/species/${encodeURIComponent(state.id)}`;
    if (state.view === "search") return `#/wiki/search/${encodeURIComponent(state.query || "")}`;
    return "#/wiki/";
  },

  push(state, pushBrowser = true) {
    const prev = this.stack[this.stack.length - 1];
    if (!prev || JSON.stringify(prev) !== JSON.stringify(state)) {
      this.stack.push(state);
    }
    if (pushBrowser) {
      history.pushState(state, "", this.buildHash(state));
    }
  },

  resetHome() {
    this.stack = [{ view: "home" }];
    history.replaceState({ view: "home" }, "", "#/wiki/");
    WikiUI.renderHome(false);
  },

  goBack() {
    if (this.stack.length > 1) {
      this.stack.pop();
      const target = this.stack[this.stack.length - 1];
      this.renderState(target, false);
    } else {
      this.resetHome();
    }
  },

  renderState(state, pushBrowser = false) {
    if (!state) return this.resetHome();
    if (state.view === "home") WikiUI.renderHome(pushBrowser);
    else if (state.view === "all") WikiUI.renderAllList(pushBrowser);
    else if (state.view === "group") WikiUI.renderGroup(state.kingdom, state.group, pushBrowser);
    else if (state.view === "species") WikiUI.renderSpecies(state.id, pushBrowser);
    else if (state.view === "search") WikiUI.renderSearch(state.query || "", pushBrowser);
  },

  openFromHash() {
    const h = window.location.hash || "";
    const matchSpecies = h.match(/^#\/wiki\/species\/(.+)$/);
    if (matchSpecies) {
      const key = decodeURIComponent(matchSpecies[1]);
      const found = allSpecies.find(s => String(s.id) === key || s.scientific_name === key);
      if (found) {
        this.stack = [{ view: "home" }, { view: "species", id: found.id }];
        history.replaceState({ view: "species", id: found.id }, "", h);
        WikiUI.renderSpecies(found.id, false);
        return;
      }
    }
    this.resetHome();
  }
};

window.addEventListener("popstate", (e) => {
  if (e.state) {
    if (WikiRouter.stack.length > 1) WikiRouter.stack.pop();
    WikiRouter.renderState(e.state, false);
  } else {
    WikiRouter.resetHome();
  }
});
