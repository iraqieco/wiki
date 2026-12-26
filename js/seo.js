// js/seo.js
const WikiSEO = {
  updateHome() {
    document.title = "موسوعة الكائنات الحية في العراق";
    this.setMetaDescription("موسوعة علمية لتوثيق الكائنات الحية في العراق حسب الممالك والأقسام وحالة الحفظ.");
    this.setJsonLd({
      "@context": "https://schema.org",
      "@type": "WebSite",
      "name": "موسوعة الكائنات الحية في العراق",
      "url": window.location.origin + window.location.pathname
    });
  },

  updateGroup(kingdom, group, count) {
    document.title = `${group} (${kingdom}) — موسوعة الكائنات الحية في العراق`;
    this.setMetaDescription(`قائمة الأنواع المسجلة ضمن ${group} في مملكة ${kingdom} (${count} نوع).`);
  },

  updateSpecies(sp) {
    document.title = `${sp.arabic_name} (${sp.scientific_name}) — موسوعة الكائنات الحية في العراق`;
    this.setMetaDescription(sp.description || `${sp.arabic_name} - ${sp.scientific_name}`);
    this.setJsonLd({
      "@context": "https://schema.org",
      "@type": "Taxon",
      "name": sp.arabic_name,
      "scientificName": sp.scientific_name,
      "description": sp.description
    });
  },

  setMetaDescription(content) {
    let meta = document.querySelector('meta[name="description"]');
    if (!meta) {
      meta = document.createElement("meta");
      meta.name = "description";
      document.head.appendChild(meta);
    }
    meta.content = content;
  },

  setJsonLd(obj) {
    let script = document.getElementById("jsonld-schema");
    if (!script) {
      script = document.createElement("script");
      script.type = "application/ld+json";
      script.id = "jsonld-schema";
      document.head.appendChild(script);
    }
    script.textContent = JSON.stringify(obj);
  },

  downloadSitemap() {
    const base = window.location.origin + window.location.pathname.replace(/index\.html$/, "");
    const urls = [`  <url><loc>${base}</loc><changefreq>hourly</changefreq></url>`];
    allSpecies.forEach(sp => {
      const slug = encodeURIComponent(sp.scientific_name !== UNDEFINED_LABEL ? sp.scientific_name : sp.id);
      urls.push(`  <url><loc>${base}#/wiki/species/${slug}</loc><changefreq>weekly</changefreq></url>`);
    });
    const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join("\n")}\n</urlset>`;
    const blob = new Blob([xml], { type: "application/xml;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "sitemap.xml";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
};
