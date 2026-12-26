// js/media.js
const WikiMedia = {
  cache: {},

  async getSpeciesMedia(sp) {
    if (sp.image_url) {
      return {
        url: sp.image_url,
        sourceName: "قاعدة البيانات",
        credit: sp.image_credit || "صورة موثقة من قاعدة البيانات",
        pageUrl: sp.image_source_url || sp.image_url,
        licenseShort: "قاعدة البيانات",
        isPD: false
      };
    }

    const sci = sp.scientific_name;
    if (!sci || sci === UNDEFINED_LABEL) return null;

    if (this.cache[sci] !== undefined) return this.cache[sci];

    let result = await this.fetchFromWikimedia(sci);
    if (!result) result = await this.fetchFromINaturalist(sci);
    if (!result) result = await this.fetchFromGBIF(sci);

    this.cache[sci] = result || null;
    return result;
  },

  async fetchFromWikimedia(sciName) {
    try {
      const queries = [`"${sciName}"`, sciName];
      for (const q of queries) {
        const endpoint = `https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrsearch=${encodeURIComponent(q)}&gsrnamespace=6&gsrlimit=15&prop=imageinfo&iiprop=url|extmetadata&iiurlwidth=500&format=json&origin=*`;
        const res = await fetch(endpoint);
        const data = await res.json();
        if (!data.query || !data.query.pages) continue;

        const candidates = [];
        for (const page of Object.values(data.query.pages)) {
          if (!page.imageinfo || !page.imageinfo[0]) continue;
          const info = page.imageinfo[0];
          const url = info.thumburl || info.url;
          if (!url || !/\.(jpg|jpeg|png|webp)$/i.test(url)) continue;
          if (/map|range|distribution|icon|logo|flag|stamp|cladogram|audio|ogg|mp3|wav/i.test(page.title)) continue;

          const meta = info.extmetadata || {};
          const licenseShort = meta.LicenseShortName ? meta.LicenseShortName.value : "Wikimedia Commons";
          const artist = this.stripHtml(meta.Artist ? meta.Artist.value : UNDEFINED_LABEL).replace(/\s+/g, " ").trim() || UNDEFINED_LABEL;
          const isPD = /public domain|cc0|pd-/i.test(licenseShort);

          candidates.push({
            url,
            sourceName: "Wikimedia Commons",
            credit: `Wikimedia Commons (${artist}), ${licenseShort}`,
            pageUrl: info.descriptionurl || info.url,
            licenseShort,
            isPD
          });
        }
        if (candidates.length > 0) {
          return candidates.find(c => c.isPD) || candidates[0];
        }
      }
      return null;
    } catch (e) {
      return null;
    }
  },

  async fetchFromINaturalist(sciName) {
    try {
      const url = `https://api.inaturalist.org/v1/observations?taxon_name=${encodeURIComponent(sciName)}&photos=true&per_page=5`;
      const res = await fetch(url);
      const data = await res.json();
      if (!data.results) return null;

      for (const obs of data.results) {
        const photo = obs.photos && obs.photos[0];
        if (!photo || !photo.url) continue;
        const imgUrl = photo.url.replace("square", "medium");
        const license = (photo.license_code || "CC").toUpperCase();
        const user = (obs.user && (obs.user.name || obs.user.login)) || UNDEFINED_LABEL;
        return {
          url: imgUrl,
          sourceName: "iNaturalist",
          credit: `iNaturalist (${user}), ${license}`,
          pageUrl: `https://www.inaturalist.org/observations/${obs.id}`,
          licenseShort: license,
          isPD: license === "CC0"
        };
      }
      return null;
    } catch (e) {
      return null;
    }
  },

  async fetchFromGBIF(sciName) {
    try {
      const spRes = await fetch(`https://api.gbif.org/v1/species/match?name=${encodeURIComponent(sciName)}`);
      const spData = await spRes.json();
      if (!spData || !spData.usageKey) return null;

      const mediaRes = await fetch(`https://api.gbif.org/v1/occurrence/search?taxonKey=${spData.usageKey}&mediaType=StillImage&limit=5`);
      const mediaData = await mediaRes.json();
      if (!mediaData.results) return null;

      for (const occ of mediaData.results) {
        const m = (occ.media || []).find(item => item.type === "StillImage" && item.identifier);
        if (!m) continue;
        const rights = m.rightsHolder || m.creator || UNDEFINED_LABEL;
        const license = m.license || "GBIF";
        return {
          url: m.identifier,
          sourceName: "GBIF",
          credit: `GBIF (${rights}), ${license}`,
          pageUrl: `https://www.gbif.org/occurrence/${occ.key}`,
          licenseShort: license,
          isPD: /public domain|cc0/i.test(license)
        };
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
