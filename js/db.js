// js/db.js
const WikiDB = {
  getClient() {
    const url = localStorage.getItem("sb_url") || DEFAULT_SUPABASE_URL;
    const key = localStorage.getItem("sb_key") || DEFAULT_SUPABASE_KEY;
    if (!url || !key || !window.supabase) return null;
    if (!supabaseClient || supabaseClient._customUrl !== url || supabaseClient._customKey !== key) {
      supabaseClient = window.supabase.createClient(url, key, {
        auth: { persistSession: true, autoRefreshToken: true }
      });
      supabaseClient._customUrl = url;
      supabaseClient._customKey = key;
    }
    return supabaseClient;
  },

  async restoreSession() {
    const client = this.getClient();
    if (!client) return null;
    try {
      const { data } = await client.auth.getSession();
      currentAuthUser = data && data.session ? data.session.user : null;
      return currentAuthUser;
    } catch (e) {
      return null;
    }
  },

  async signIn(email, password) {
    const client = this.getClient();
    if (!client) throw new Error("يرجى ضبط رابط ومفتاح Supabase أولاً.");
    const { data, error } = await client.auth.signInWithPassword({ email, password });
    if (error) throw error;
    currentAuthUser = data.user;
    return data.user;
  },

  async signOut() {
    const client = this.getClient();
    if (client) await client.auth.signOut();
    currentAuthUser = null;
  },

  async init(onStatus, silent = false) {
    const table = localStorage.getItem("sb_table") || DEFAULT_TABLE_NAME;
    const client = this.getClient();

    if (client) {
      await this.restoreSession();
      try {
        if (!silent && onStatus) {
          onStatus(`جاري الاتصال بقاعدة البيانات <strong>${this.escapeText(table)}</strong>...`);
        }
        let fetchedAll = [];
        let from = 0;
        const step = 1000;
        let keepFetching = true;

        while (keepFetching) {
          const { data, error } = await client
            .from(table)
            .select("*")
            .range(from, from + step - 1);
          if (error) throw error;
          if (data && data.length > 0) {
            fetchedAll = fetchedAll.concat(data);
            from += step;
            if (data.length < step) keepFetching = false;
          } else {
            keepFetching = false;
          }
        }

        if (fetchedAll.length > 0) {
          rawDbRecords = fetchedAll;
          allSpecies = this.normalize(fetchedAll);
          lastSyncTime = new Date();
          dataSourceInfo = `Supabase (${table}) — ${allSpecies.length} سجل`;
          this.subscribeRealtime(table);
          return { ok: true, source: "supabase" };
        }
      } catch (err) {
        console.error("Supabase fetch error:", err);
      }
    }

    try {
      const res = await fetch("species.json", { cache: "no-store" });
      if (res.ok) {
        const jsonData = await res.json();
        if (Array.isArray(jsonData) && jsonData.length > 0) {
          rawDbRecords = jsonData;
          allSpecies = this.normalize(jsonData);
          lastSyncTime = new Date();
          dataSourceInfo = `ملف احتياطي (species.json) — ${allSpecies.length} سجل`;
          return { ok: true, source: "json" };
        }
      }
    } catch (err) {}

    rawDbRecords = FALLBACK_DATA.slice();
    allSpecies = this.normalize(FALLBACK_DATA);
    dataSourceInfo = "بيانات تجريبية";
    return { ok: false, source: "fallback" };
  },

  subscribeRealtime(table) {
    const client = this.getClient();
    if (!client || !client.channel) return;
    if (realtimeChannel) {
      client.removeChannel(realtimeChannel);
      realtimeChannel = null;
    }
    realtimeChannel = client
      .channel("wiki-species-changes")
      .on("postgres_changes", { event: "*", schema: "public", table }, () => {
        WikiApp.refreshSilent();
      })
      .subscribe();
  },

  cleanField(val) {
    if (val === null || val === undefined) return UNDEFINED_LABEL;
    const str = String(val).trim();
    return str === "" ? UNDEFINED_LABEL : str;
  },

  normalize(rows) {
    if (!Array.isArray(rows)) return [];
    return rows.map((r, idx) => {
      const arRaw = r.arabic_name ?? r.name_ar ?? r.ar_name ?? r.name ?? r.title;
      const sciRaw = r.scientific_name ?? r.sci_name ?? r.latin_name ?? r.species;
      const kingRaw = r.kingdom ?? r.kingdom_ar;
      const groupRaw = r.taxon_group ?? r.class_name ?? r.class ?? r.group ?? r.category ?? r.type;
      const statusRaw = r.status ?? r.iucn ?? r.iucn_status ?? r.conservation_status;
      const descRaw = r.description ?? r.desc ?? r.bio ?? r.notes ?? r.summary ?? r.discretion;
      const imgRaw = r.image ?? r.image_url ?? "";
      const imgStr = imgRaw ? String(imgRaw).trim() : "";

      const kingdomNorm = this.mapKingdomName(this.cleanField(kingRaw));
      const groupNorm = this.mapGroupName(this.cleanField(groupRaw));
      const statusClean = this.cleanField(statusRaw);
      const statusNorm = statusClean === UNDEFINED_LABEL ? "DD" : statusClean.toUpperCase();

      return {
        id: r.id !== undefined ? r.id : idx + 1,
        arabic_name: this.cleanField(arRaw),
        scientific_name: this.cleanField(sciRaw),
        kingdom: kingdomNorm,
        taxon_group: groupNorm,
        status: statusNorm,
        description: this.cleanField(descRaw),
        image: imgStr,
        image_url: imgStr,
        image_credit: r.image_credit ? String(r.image_credit).trim() : "",
        image_source_url: r.image_source_url ? String(r.image_source_url).trim() : ""
      };
    });
  },

  mapKingdomName(k) {
    const map = {
      animalia: "الحيوانات", animals: "الحيوانات",
      plantae: "النباتات", plants: "النباتات",
      fungi: "الفطريات", protista: "الطلائعيات",
      monera: "البدائيات", bacteria: "البدائيات"
    };
    return map[k.toLowerCase()] || k;
  },

  mapGroupName(g) {
    const map = {
      aves: "الطيور", birds: "الطيور",
      mammalia: "الثدييات", mammals: "الثدييات",
      reptilia: "الزواحف", reptiles: "الزواحف",
      amphibia: "البرمائيات", amphibians: "البرمائيات",
      pisces: "الأسماك", actinopterygii: "الأسماك", fish: "الأسماك",
      insecta: "الحشرات", insects: "الحشرات",
      arachnida: "العنكبيات"
    };
    return map[g.toLowerCase()] || g;
  },

  async insertSpecies(payload) {
    const client = this.getClient();
    const table = localStorage.getItem("sb_table") || DEFAULT_TABLE_NAME;
    await this.restoreSession();
    if (!client || !currentAuthUser) throw new Error("يجب تسجيل الدخول أولاً.");
    const { data, error } = await client.from(table).insert([payload]).select().single();
    if (error) throw error;
    await this.init(null, true);
    return data;
  },

  async updateSpecies(id, payload) {
    const client = this.getClient();
    const table = localStorage.getItem("sb_table") || DEFAULT_TABLE_NAME;
    await this.restoreSession();
    if (!client || !currentAuthUser) throw new Error("يجب تسجيل الدخول أولاً.");
    const { error } = await client.from(table).update(payload).eq("id", id);
    if (error) throw error;
    await this.init(null, true);
  },

  async deleteSpecies(id) {
    const client = this.getClient();
    const table = localStorage.getItem("sb_table") || DEFAULT_TABLE_NAME;
    await this.restoreSession();
    if (!client || !currentAuthUser) throw new Error("يجب تسجيل الدخول أولاً.");
    const { error } = await client.from(table).delete().eq("id", id);
    if (error) throw error;
    await this.init(null, true);
  },

  exportToJson(filename = "species.json", customData = null) {
    const format = localStorage.getItem("export_format") || "normalized";
    const data = customData || (format === "raw" ? rawDbRecords : allSpecies);
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  },

  escapeText(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }
};
