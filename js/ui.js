// js/ui.js
const WikiUI = {
  currentList: [],
  currentTitle: "",
  currentPage: 1,
  perPage: 50,

  buildSidebar() {
    document.getElementById("totalCount").textContent = allSpecies.length;
    const tree = {};
    allSpecies.forEach(sp => {
      tree[sp.kingdom] = tree[sp.kingdom] || {};
      tree[sp.kingdom][sp.taxon_group] = (tree[sp.kingdom][sp.taxon_group] || 0) + 1;
    });

    let html = "";
    for (const [kingdom, groups] of Object.entries(tree)) {
      html += `<div class="sidebar-section"><div class="sidebar-title">مملكة ${WikiDB.escapeText(kingdom)}</div><ul>`;
      for (const [grp, cnt] of Object.entries(groups)) {
        html += `<li><a onclick="WikiUI.renderGroup('${this.escJs(kingdom)}','${this.escJs(grp)}',true)"><span>${WikiDB.escapeText(grp)}</span><span class="count-pill">${cnt}</span></a></li>`;
      }
      html += "</ul></div>";
    }
    document.getElementById("taxonomyMenu").innerHTML = html;
  },

  updateSyncBadge() {
    const el = document.getElementById("syncBadge");
    if (!el) return;
    const t = lastSyncTime ? lastSyncTime.toLocaleTimeString("ar-IQ") : "--";
    el.textContent = `تحديث: ${t}`;
  },

  renderHome(pushBrowser = true) {
    this.closeMobileSidebar();
    WikiRouter.push({ view: "home" }, pushBrowser);
    WikiSEO.updateHome();

    const tree = {};
    allSpecies.forEach(sp => {
      tree[sp.kingdom] = tree[sp.kingdom] || {};
      tree[sp.kingdom][sp.taxon_group] = (tree[sp.kingdom][sp.taxon_group] || 0) + 1;
    });

    let portals = '<div class="kingdom-grid">';
    for (const [kingdom, groups] of Object.entries(tree)) {
      const total = Object.values(groups).reduce((a, b) => a + b, 0);
      portals += `
        <div class="portal-box">
          <div class="portal-header"><span>مملكة ${WikiDB.escapeText(kingdom)}</span><span>${total} نوع</span></div>
          <div class="portal-body">
            ${Object.entries(groups).map(([grp, cnt]) =>
              `<a onclick="WikiUI.renderGroup('${this.escJs(kingdom)}','${this.escJs(grp)}',true)"><span>◂ ${WikiDB.escapeText(grp)}</span><span class="count-pill">${cnt}</span></a>`
            ).join("")}
          </div>
        </div>`;
    }
    portals += "</div>";

    document.getElementById("mainView").innerHTML = `
      <div class="wiki-tabs">
        <div class="tab-group">
          <button class="wiki-tab active" onclick="WikiUI.renderHome(true)">الصفحة الرئيسية</button>
          <button class="wiki-tab" onclick="WikiUI.renderAllList(true)">فهرس الكائنات (${allSpecies.length})</button>
        </div>
      </div>
      <div class="db-banner">
        <span><strong>المصدر:</strong> ${WikiDB.escapeText(dataSourceInfo)}</span>
        <div style="display:flex;gap:6px;flex-wrap:wrap;">
          <button class="btn-action" style="padding:3px 9px;font-size:12px;" onclick="WikiDB.exportToJson()">⬇️ JSON</button>
          <button class="btn-action" style="padding:3px 9px;font-size:12px;" onclick="WikiSEO.downloadSitemap()">🗺️ Sitemap</button>
        </div>
      </div>
      <div class="article-header">
        <div class="article-header-right"><h1>موسوعة الكائنات الحية في العراق</h1></div>
      </div>
      <p>مرجع تصنيفي وموسوعي مفتوح لتوثيق التنوع الأحيائي العراقي مع تحديث تلقائي ومهيأ للأرشفة في محركات البحث.</p>
      <h2>الأقسام والممالك</h2>
      ${portals}
    `;
  },

  renderGroup(kingdom, group, pushBrowser = true) {
    this.closeMobileSidebar();
    WikiRouter.push({ view: "group", kingdom, group }, pushBrowser);
    const list = allSpecies.filter(s => s.kingdom === kingdom && s.taxon_group === group);
    WikiSEO.updateGroup(kingdom, group, list.length);
    this.renderTable(`مملكة ${kingdom} / ${group}`, list, 1);
  },

  renderAllList(pushBrowser = true) {
    this.closeMobileSidebar();
    WikiRouter.push({ view: "all" }, pushBrowser);
    this.renderTable("جميع الكائنات الحية المسجلة", allSpecies, 1);
  },

  renderSearch(query, pushBrowser = true) {
    const q = String(query || "").trim().toLowerCase();
    if (!q) return this.renderHome(pushBrowser);
    WikiRouter.push({ view: "search", query }, pushBrowser);
    const res = allSpecies.filter(s =>
      s.arabic_name.toLowerCase().includes(q) ||
      s.scientific_name.toLowerCase().includes(q) ||
      s.kingdom.toLowerCase().includes(q) ||
      s.taxon_group.toLowerCase().includes(q) ||
      s.description.toLowerCase().includes(q)
    );
    this.renderTable(`نتائج البحث: "${query}"`, res, 1);
  },

  renderTable(title, list, page = 1) {
    this.currentTitle = title;
    this.currentList = list;
    this.currentPage = page;

    const totalPages = Math.max(1, Math.ceil(list.length / this.perPage));
    const start = (page - 1) * this.perPage;
    const slice = list.slice(start, start + this.perPage);

    const rows = slice.map((sp, i) => `
      <tr>
        <td>${start + i + 1}</td>
        <td class="thumb-cell"><img class="list-thumb" id="thumb-${sp.id}" src="${WikiDB.escapeText(sp.image_url || "")}" alt="" loading="lazy"></td>
        <td><a class="wiki-link" onclick="WikiUI.renderSpecies(${JSON.stringify(sp.id)},true)">${WikiDB.escapeText(sp.arabic_name)}</a></td>
        <td style="direction:ltr;text-align:left;font-style:italic;">${WikiDB.escapeText(sp.scientific_name)}</td>
        <td>${WikiDB.escapeText(sp.taxon_group)}</td>
        <td><span class="iucn-badge ${WikiDB.escapeText(sp.status)}">${WikiDB.escapeText(sp.status)}</span></td>
      </tr>
    `).join("");

    let pager = "";
    if (totalPages > 1) {
      pager = '<div class="pagination">';
      for (let p = 1; p <= totalPages; p++) {
        pager += `<button class="page-btn ${p === page ? "active" : ""}" onclick="WikiUI.renderTable(WikiUI.currentTitle,WikiUI.currentList,${p})">${p}</button>`;
      }
      pager += "</div>";
    }

    document.getElementById("mainView").innerHTML = `
      <div class="wiki-tabs">
        <div class="tab-group">
          <button class="wiki-tab btn-back-tab" onclick="WikiRouter.goBack()">↩ رجوع</button>
          <button class="wiki-tab" onclick="WikiUI.renderHome(true)">الرئيسية</button>
          <button class="wiki-tab active">القائمة (${list.length})</button>
        </div>
      </div>
      <div class="breadcrumb"><span onclick="WikiUI.renderHome(true)">الرئيسية</span> &laquo; ${WikiDB.escapeText(title)}</div>
      <div class="article-header">
        <div class="article-header-right"><h1>${WikiDB.escapeText(title)}</h1></div>
      </div>
      <div class="table-responsive">
        <table class="wiki-table">
          <thead>
            <tr><th>#</th><th>صورة</th><th>الاسم العربي</th><th style="text-align:left;">الاسم اللاتيني</th><th>الصنف</th><th>الحفظ</th></tr>
          </thead>
          <tbody>${rows || '<tr><td colspan="6">لا توجد نتائج.</td></tr>'}</tbody>
        </table>
      </div>
      ${pager}
    `;
    this.loadListThumbs(slice);
  },

  async loadListThumbs(items) {
    for (const sp of items) {
      if (sp.image_url) continue;
      const el = document.getElementById(`thumb-${sp.id}`);
      if (!el) continue;
      const media = await WikiMedia.getSpeciesMedia(sp);
      if (media && media.url && document.getElementById(`thumb-${sp.id}`)) {
        document.getElementById(`thumb-${sp.id}`).src = media.url;
      }
    }
  },

  async renderSpecies(id, pushBrowser = true) {
    this.closeMobileSidebar();
    const sp = allSpecies.find(s => String(s.id) === String(id));
    if (!sp) return;
    WikiRouter.push({ view: "species", id: sp.id }, pushBrowser);
    WikiSEO.updateSpecies(sp);

    const statusMap = {
      EX: "منقرض (EX)", EW: "منقرض في البرية (EW)", CR: "مهدد بخطر انقراض أقصى (CR)",
      EN: "مهدد بالانقراض (EN)", VU: "معرض للخطر (VU)", NT: "قريب من التهديد (NT)",
      LC: "غير مهدد (LC)", DD: "نقص البيانات (DD)"
    };

    document.getElementById("mainView").innerHTML = `
      <div class="wiki-tabs">
        <div class="tab-group">
          <button class="wiki-tab btn-back-tab" onclick="WikiRouter.goBack()">↩ رجوع</button>
          <button class="wiki-tab active">مقالة</button>
          <button class="wiki-tab" onclick="WikiUI.renderGroup('${this.escJs(sp.kingdom)}','${this.escJs(sp.taxon_group)}',true)">${WikiDB.escapeText(sp.taxon_group)}</button>
        </div>
      </div>
      <div class="breadcrumb">
        <span onclick="WikiUI.renderHome(true)">الرئيسية</span> &laquo;
        <span onclick="WikiUI.renderGroup('${this.escJs(sp.kingdom)}','${this.escJs(sp.taxon_group)}',true)">${WikiDB.escapeText(sp.taxon_group)}</span> &laquo;
        ${WikiDB.escapeText(sp.arabic_name)}
      </div>
      <div class="article-header">
        <div class="article-header-right">
          <h1>${WikiDB.escapeText(sp.arabic_name)}</h1>
          <span style="font-style:italic;color:var(--text-muted);">${WikiDB.escapeText(sp.scientific_name)}</span>
        </div>
        <div class="more-menu-wrap">
          <button class="btn-more" onclick="WikiApp.toggleMoreMenu(event)" title="خيارات">⋮</button>
          <div class="more-dropdown" id="speciesMoreMenu">
            <button onclick="WikiApp.openEditFlow(${JSON.stringify(sp.id)})">✏️ تعديل / حذف (للمخول)</button>
            <button onclick="WikiApp.downloadSpecies(${JSON.stringify(sp.id)})">⬇️ تنزيل بيانات النوع</button>
            <button onclick="WikiApp.shareSpecies(${JSON.stringify(sp.id)})">🔗 مشاركة الرابط</button>
          </div>
        </div>
      </div>

      <div class="article-layout">
        <div class="article-body">
          <div class="toc-box">
            <strong>المحتويات</strong>
            <ul>
              <li><a href="#sec-intro">مقدمة</a></li>
              <li><a href="#sec-desc">الوصف والبيئة</a></li>
            </ul>
          </div>
          <p id="sec-intro"><strong>${WikiDB.escapeText(sp.arabic_name)}</strong> (الاسم اللاتيني: <em>${WikiDB.escapeText(sp.scientific_name)}</em>) ضمن مملكة <strong>${WikiDB.escapeText(sp.kingdom)}</strong> وصنف <strong>${WikiDB.escapeText(sp.taxon_group)}</strong>.</p>
          <h2 id="sec-desc">الوصف والبيئة</h2>
          <p>${WikiDB.escapeText(sp.description)}</p>
        </div>

        <table class="infobox">
          <tr><th colspan="2">${WikiDB.escapeText(sp.arabic_name)}</th></tr>
          <tr><td colspan="2" class="img-cell" id="taxoboxMedia">جاري جلب الصورة...</td></tr>
          <tr><th colspan="2">حالة الحفظ</th></tr>
          <tr><td colspan="2" class="status-box"><span class="iucn-badge ${WikiDB.escapeText(sp.status)}">${statusMap[sp.status] || WikiDB.escapeText(sp.status)}</span></td></tr>
          <tr><th colspan="2">التصنيف</th></tr>
          <tr><td><strong>المملكة:</strong></td><td>${WikiDB.escapeText(sp.kingdom)}</td></tr>
          <tr><td><strong>الصنف:</strong></td><td>${WikiDB.escapeText(sp.taxon_group)}</td></tr>
          <tr><td><strong>الاسم اللاتيني:</strong></td><td style="direction:ltr;text-align:left;font-style:italic;">${WikiDB.escapeText(sp.scientific_name)}</td></tr>
        </table>
      </div>
    `;
    window.scrollTo({ top: 0, behavior: "smooth" });
    this.loadArticleMedia(sp);
  },

  async loadArticleMedia(sp) {
    const box = document.getElementById("taxoboxMedia");
    if (!box) return;
    const media = await WikiMedia.getSpeciesMedia(sp);
    if (!media || !media.url) {
      box.innerHTML = '<div style="padding:14px;color:#777;font-size:12.5px;">لا تتوفر صورة لهذا النوع حالياً.</div>';
      return;
    }
    box.innerHTML = `
      <img src="${WikiDB.escapeText(media.url)}" alt="${WikiDB.escapeText(sp.arabic_name)}">
      <div class="img-caption"><strong>المصدر:</strong> ${WikiDB.escapeText(media.sourceName)}<br><strong>الحقوق:</strong> ${WikiDB.escapeText(media.credit)}</div>
      <a href="${WikiDB.escapeText(media.pageUrl)}" target="_blank" rel="noopener" class="btn-img-source">🔗 رابط الصورة والمصدر</a>
    `;
  },

  closeMobileSidebar() {
    if (window.innerWidth <= 768) {
      document.getElementById("sidebarPanel").classList.remove("open");
    }
  },

  escJs(s) {
    return String(s).replace(/'/g, "\\'");
  }
};
