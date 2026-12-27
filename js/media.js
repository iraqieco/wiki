// js/media.js
const WikiMedia = {
  cache: {},
  STORAGE_KEY: "iraqi_wiki_media_cache_v1",

  BLOCK_REGEX: /(map|range|distribution|icon|logo|flag|stamp|cladogram|audio|ogg|mp3|wav|skull|skeleton|bone|bones|fossil|fossils|specimen|museum|taxidermy|mounted|xray|x-ray|jaw|teeth|tooth|femur|pelvis|horn|horns|antler|antlers|anatomy|diagram|illustration|drawing|painting|engraving|chart|graph|habitat|landscape|aerial|satellite|flock|colony|nest|tracks|footprint|scat|droppings|egg|eggs)/i,

  GOOD_REGEX: /(portrait|close-?up|macro|wildlife|wild|perched|standing|feeding|head|face|in_situ)/i,

  loadPersistentCache() {
    try {
      const raw = localStorage.getItem(this.STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === "object") {
          this.cache = Object.assign({}, parsed, this.cache);
        }
      }
    } catch (e) {}
  },

  savePersistentCache() {
    try {
      localStorage.setItem(this.STORAGE_KEY, JSON.stringify(this.cache));
    } catch (e) {}
  },

  getCacheKey(sp) {
    if (sp && sp.id !== undefined && sp.id !== null) return `id:${sp.id}`;
    const sci = sp && sp.scientific_name ? String(sp.scientific_name).trim().toLowerCase() : "";
    return sci ? `sci:${sci}` : "";
  },

  async getSpeciesMedia(sp, options = {}) {
    this.loadPersistentCache();

    const rawDbImage = sp ? (sp.image || sp.image_url || "") : "";
    const dbImage = String(rawDbImage).trim();
    if (dbImage && !options.ignoreDbImage) {
      const credit = sp.image_credit && String(sp.image_credit).trim()
        ? String(sp.image_credit).trim()
        : "عراقي إيكو";
      return {
        url: dbImage,
        sourceName: "قاعدة البيانات",
        credit,
        pageUrl: sp.image_source_url && String(sp.image_source_url).trim()
          ? String(sp.image_source_url).trim()
          : dbImage,
        licenseShort: "عراقي إيكو",
        isPD: false,
        fromDb: true
      };
    }

    const sci = sp && sp.scientific_name ? String(sp.scientific_name).trim() : "";
    if (!sci || sci === UNDEFINED_LABEL) return null;

    const key = this.getCacheKey(sp);
    if (!options.forceRefresh) {
      if (key && this.cache[key]) return this.cache[key];
      if (this.cache[sci]) return this.cache[sci];
    }

    let result = await this.fetchFromWikimedia(sci, options.excludeUrls || []);
    if (!result) result = await this.fetchFromINaturalist(sci, options.excludeUrls || []);
    if (!result) result = await this.fetchFromGBIF(sci, options.excludeUrls || []);

    if (result) {
      if (key) this.cache[key] = result;
      this.cache[sci] = result;
      this.savePersistentCache();
    }
    return result || null;
  },

  scoreSubject(text, isResearchGrade = false, isPD = false, width = 0, height = 0) {
    let score = 0;
    if (this.GOOD_REGEX.test(text)) score += 25;
    if (isResearchGrade) score += 20;
    if (width >= 600 && height >= 400) score += 10;
    if (isPD) score += 4;
    return score;
  },

  async fetchFromWikimedia(sciName, excludeUrls = []) {
    try {
      const queries = [`"${sciName}"`, sciName];
      for (const q of queries) {
        const endpoint = `https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrsearch=${encodeURIComponent(q)}&gsrnamespace=6&gsrlimit=20&prop=imageinfo&iiprop=url|size|extmetadata&iiurlwidth=800&format=json&origin=*`;
        const res = await fetch(endpoint);
        const data = await res.json();
        if (!data.query || !data.query.pages) continue;

        const candidates = [];
        for (const page of Object.values(data.query.pages)) {
          if (!page.imageinfo || !page.imageinfo[0]) continue;
          const info = page.imageinfo[0];
          const url = info.thumburl || info.url;
          if (!url || !/\.(jpg|jpeg|png|webp)$/i.test(url)) continue;
          if (excludeUrls.includes(url)) continue;

          const meta = info.extmetadata || {};
          const desc = this.stripHtml(meta.ImageDescription ? meta.ImageDescription.value : "");
          const combinedText = `${page.title || ""} ${desc}`;
          if (this.BLOCK_REGEX.test(combinedText)) continue;

          const licenseShort = meta.LicenseShortName ? meta.LicenseShortName.value : "Wikimedia Commons";
          const artist = this.stripHtml(meta.Artist ? meta.Artist.value : UNDEFINED_LABEL).replace(/\s+/g, " ").trim() || UNDEFINED_LABEL;
          const isPD = /public domain|cc0|pd-/i.test(licenseShort);

          candidates.push({
            url,
            sourceName: "Wikimedia Commons",
            credit: `Wikimedia Commons (${artist}), ${licenseShort}`,
            pageUrl: info.descriptionurl || info.url,
            licenseShort,
            isPD,
            score: this.scoreSubject(combinedText, false, isPD, info.width || 0, info.height || 0)
          });
        }

        if (candidates.length > 0) {
          candidates.sort((a, b) => b.score - a.score);
          return candidates[0];
        }
      }
      return null;
    } catch (e) {
      return null;
    }
  },

  async fetchFromINaturalist(sciName, excludeUrls = []) {
    try {
      const url = `https://api.inaturalist.org/v1/observations?taxon_name=${encodeURIComponent(sciName)}&photos=true&quality_grade=research&per_page=10`;
      const res = await fetch(url);
      const data = await res.json();
      if (!data.results) return null;

      const candidates = [];
      for (const obs of data.results) {
        const photo = obs.photos && obs.photos[0];
        if (!photo || !photo.url) continue;

        const desc = `${obs.description || ""} ${photo.attribution || ""}`;
        if (this.BLOCK_REGEX.test(desc)) continue;

        const imgUrl = photo.url.replace("square", "large");
        if (excludeUrls.includes(imgUrl)) continue;

        const license = (photo.license_code || "CC").toUpperCase();
        const user = (obs.user && (obs.user.name || obs.user.login)) || UNDEFINED_LABEL;
        const isPD = license === "CC0";

        candidates.push({
          url: imgUrl,
          sourceName: "iNaturalist",
          credit: `iNaturalist (${user}), ${license}`,
          pageUrl: `https://www.inaturalist.org/observations/${obs.id}`,
          licenseShort: license,
          isPD,
          score: this.scoreSubject(desc, obs.quality_grade === "research", isPD, 800, 600)
        });
      }

      if (candidates.length > 0) {
        candidates.sort((a, b) => b.score - a.score);
        return candidates[0];
      }
      return null;
    } catch (e) {
      return null;
    }
  },

  async fetchFromGBIF(sciName, excludeUrls = []) {
    try {
      const spRes = await fetch(`https://api.gbif.org/v1/species/match?name=${encodeURIComponent(sciName)}`);
      const spData = await spRes.json();
      if (!spData || !spData.usageKey) return null;

      const mediaRes = await fetch(`https://api.gbif.org/v1/occurrence/search?taxonKey=${spData.usageKey}&mediaType=StillImage&limit=10`);
      const mediaData = await mediaRes.json();
      if (!mediaData.results) return null;

      const candidates = [];
      for (const occ of mediaData.results) {
        const m = (occ.media || []).find(item => item.type === "StillImage" && item.identifier);
        if (!m || excludeUrls.includes(m.identifier)) continue;

        const text = `${m.title || ""} ${m.description || ""} ${occ.basisOfRecord || ""}`;
        if (this.BLOCK_REGEX.test(text) || /PRESERVED_SPECIMEN|FOSSIL_SPECIMEN/i.test(occ.basisOfRecord || "")) continue;

        const rights = m.rightsHolder || m.creator || UNDEFINED_LABEL;
        const license = m.license || "GBIF";
        const isPD = /public domain|cc0/i.test(license);

        candidates.push({
          url: m.identifier,
          sourceName: "GBIF",
          credit: `GBIF (${rights}), ${license}`,
          pageUrl: `https://www.gbif.org/occurrence/${occ.key}`,
          licenseShort: license,
          isPD,
          score: this.scoreSubject(text, occ.basisOfRecord === "HUMAN_OBSERVATION", isPD, m.width || 0, m.height || 0)
        });
      }

      if (candidates.length > 0) {
        candidates.sort((a, b) => b.score - a.score);
        return candidates[0];
      }
      return null;
    } catch (e) {
      return null;
    }
  },

  stripHtml(html) {
    const tmp = document.createElement("div");
    tmp.innerHTML = html;
    return tmp.textContent || tmp.innerText || "";
  }
};
