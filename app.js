/* Mapa OOH por cidade — app.js (Google Maps)
 * Fonte de dados: data.js (OOH_DATA), extraído de Roteiro_OOH_Lite.xlsx.
 * Requer API key do Google Maps em config.js (veja README.md).
 * Regra central: cada marcador, popup, badge e item de lista sempre exibe o
 * formato vindo da MESMA linha da planilha (p.formatoOriginal), nunca inferido.
 */
(function () {
  "use strict";

  const D = OOH_DATA;

  // ---- Cores fixas por formato (consistentes em legenda, marcador, badge) ----
  const PALETTE = ["#2563eb", "#dc2626", "#059669", "#d97706", "#7c3aed", "#0891b2", "#db2777", "#4d7c0f", "#b45309", "#334155"];
  const FORMAT_COLORS = {};
  D.formatos.forEach((f, i) => { FORMAT_COLORS[f] = PALETTE[i % PALETTE.length]; });
  const colorOf = (f) => FORMAT_COLORS[f] || "#334155";

  // ---- Estado ----
  const state = {
    city: "ALL",
    formats: new Set(D.formatos),
    search: ""
  };

  let map = null;
  let infoWindow = null;
  let markers = [];           // marcadores google atualmente no mapa
  const markerById = {};      // id do ponto -> { marker, group }

  // ---- Agrupamento por coordenada (popup com múltiplos pontos) ----
  const coordKey = (p) => p.latitude.toFixed(6) + "," + p.longitude.toFixed(6);

  // ---- Filtro ----
  function filtered() {
    const q = state.search.trim().toLowerCase();
    return D.pontos.filter((p) =>
      (state.city === "ALL" || p.cidade === state.city) &&
      state.formats.has(p.formatoNormalizado) &&
      (!q || p.endereco.toLowerCase().includes(q) || (p.bairro || "").toLowerCase().includes(q))
    );
  }

  function cityPoints() {
    return state.city === "ALL" ? D.pontos : D.pontos.filter((p) => p.cidade === state.city);
  }

  // ---- HTML helpers ----
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  }

  function badge(p) {
    return '<span class="badge" style="background:' + colorOf(p.formatoNormalizado) + '">' + esc(p.formatoOriginal) + "</span>";
  }

  function pointBlock(p) {
    return (
      '<h4>' + esc(p.endereco) + "</h4>" +
      '<div class="p-city">' + esc(p.bairro ? p.bairro + " · " : "") + esc(p.cidade) + " – " + esc(p.uf) + "</div>" +
      '<div class="p-fmt">' + badge(p) + "</div>" +
      '<div class="p-coords">lat ' + p.latitude + " · lon " + p.longitude + "</div>" +
      '<div class="p-raw">Linha ' + p.sourceRow + " da planilha (aba ROTEIRO)</div>"
    );
  }

  function popupHtml(pointsAtCoord, mainId) {
    const main = pointsAtCoord.find((p) => p.id === mainId) || pointsAtCoord[0];
    let html = '<div class="popup">' + pointBlock(main);
    const others = pointsAtCoord.filter((p) => p.id !== main.id);
    if (others.length) {
      html += '<div class="multi"><div class="multi-title">+' + others.length +
        " ponto(s) na mesma coordenada</div>";
      others.forEach((p) => { html += '<div style="margin-bottom:8px">' + pointBlock(p) + "</div>"; });
      html += "</div>";
    }
    return html + "</div>";
  }

  // ---- Ícone SVG do pino (cor por formato; número quando há vários pontos) ----
  function pinIcon(color, count) {
    const label = count > 1 ? '<text x="14" y="17" text-anchor="middle" font-family="Arial" font-size="11" font-weight="bold" fill="#fff">' + count + "</text>" : '<circle cx="14" cy="13" r="4" fill="#fff"/>';
    const svg =
      '<svg xmlns="http://www.w3.org/2000/svg" width="28" height="38" viewBox="0 0 28 38">' +
      '<path d="M14 1C7 1 1.5 6.5 1.5 13.5 1.5 23 14 37 14 37s12.5-14 12.5-23.5C26.5 6.5 21 1 14 1z" ' +
      'fill="' + color + '" stroke="#fff" stroke-width="2"/>' + label + "</svg>";
    return {
      url: "data:image/svg+xml;charset=UTF-8," + encodeURIComponent(svg),
      scaledSize: new google.maps.Size(28, 38),
      anchor: new google.maps.Point(14, 37)
    };
  }

  // ---- Renderização dos marcadores ----
  function render() {
    renderSidebar(filtered());
    renderLegend();
    renderChips();
    renderSubtitle();
    if (!map) return; // UI funciona mesmo antes de o Google Maps carregar

    const pts = filtered();
    markers.forEach((m) => m.setMap(null));
    markers = [];
    Object.keys(markerById).forEach((k) => delete markerById[k]);

    const groups = {};
    pts.forEach((p) => {
      const k = coordKey(p);
      (groups[k] = groups[k] || []).push(p);
    });

    Object.values(groups).forEach((g) => {
      const p = g[0];
      const m = new google.maps.Marker({
        position: { lat: p.latitude, lng: p.longitude },
        map: map,
        icon: pinIcon(colorOf(p.formatoNormalizado), g.length),
        title: p.endereco + " — " + g.map((x) => x.formatoOriginal).join(" / ")
      });
      m.addListener("click", () => {
        infoWindow.setContent(popupHtml(g, p.id));
        infoWindow.open({ map: map, anchor: m });
      });
      markers.push(m);
      g.forEach((x) => { markerById[x.id] = { marker: m, group: g }; });
    });

    fitView(pts);
  }

  function fitView(pts) {
    if (!map) return;
    if (!pts.length) { map.setCenter({ lat: -22.9, lng: -43.4 }); map.setZoom(9); return; }
    if (pts.length === 1) { map.setCenter({ lat: pts[0].latitude, lng: pts[0].longitude }); map.setZoom(16); return; }
    const b = new google.maps.LatLngBounds();
    pts.forEach((p) => b.extend({ lat: p.latitude, lng: p.longitude }));
    map.fitBounds(b, 40);
  }

  // ---- Sidebar ----
  function renderSubtitle() {
    document.getElementById("subtitle").textContent =
      D.pontosValidos + " pontos · " + D.cidades.length + " cidades · " + D.formatos.length + " formatos — fonte: " + D.fonte;
  }

  function renderSidebar(pts) {
    const cpts = cityPoints();
    document.getElementById("summary-title").textContent =
      state.city === "ALL" ? "Todas as cidades" : state.city;

    const counters = document.getElementById("counters");
    const cityFmtSet = new Set(cpts.map((p) => p.formatoNormalizado));
    counters.innerHTML =
      counter(D.pontosValidos, "pontos total") +
      counter(D.cidades.length, "cidades") +
      counter(cityFmtSet.size, state.city === "ALL" ? "formatos" : "formatos na cidade") +
      counter(cpts.length, state.city === "ALL" ? "pontos (todas)" : "pontos na cidade") +
      counter(pts.length, "exibidos (filtro)");

    const fc = {};
    cpts.forEach((p) => { fc[p.formatoNormalizado] = (fc[p.formatoNormalizado] || 0) + 1; });
    document.getElementById("format-counts").innerHTML = Object.keys(fc).sort((a, b) => fc[b] - fc[a])
      .map((f) => '<div class="fc-row"><span class="dot" style="background:' + colorOf(f) + '"></span>' +
        esc(f) + '<span class="n">' + fc[f] + "</span></div>").join("");

    document.getElementById("list-title").textContent = "Pontos (" + pts.length + ")";
    const ul = document.getElementById("point-list");
    ul.innerHTML = pts.map((p) =>
      '<li class="point-item">' +
      '<div class="addr">' + esc(p.endereco) + "</div>" +
      '<div class="meta">' + esc(p.bairro ? p.bairro + " · " : "") + esc(p.cidade) +
      ' · <span title="lat, lon">' + p.latitude.toFixed(5) + ", " + p.longitude.toFixed(5) + "</span></div>" +
      '<div class="row2">' + badge(p) +
      '<button class="btn-goto" data-id="' + p.id + '">Ver no mapa</button></div></li>'
    ).join("");
  }

  function counter(n, label) {
    return '<div class="counter"><b>' + n + "</b><span>" + label + "</span></div>";
  }

  // ---- Legenda: todos os formatos presentes na cidade selecionada ----
  function renderLegend() {
    const cpts = cityPoints();
    const fmts = D.formatos.filter((f) => cpts.some((p) => p.formatoNormalizado === f));
    document.getElementById("legend-items").innerHTML = fmts.map((f) =>
      '<div class="legend-item"><span class="dot" style="background:' + colorOf(f) + '"></span>' + esc(f) + "</div>"
    ).join("");
  }

  // ---- Chips de formato (filtro) ----
  function renderChips() {
    const cpts = cityPoints();
    const counts = {};
    cpts.forEach((p) => { counts[p.formatoNormalizado] = (counts[p.formatoNormalizado] || 0) + 1; });
    const fmts = D.formatos.filter((f) => counts[f]);
    document.getElementById("format-chips").innerHTML = fmts.map((f) =>
      '<span class="chip' + (state.formats.has(f) ? "" : " off") + '" data-fmt="' + esc(f) + '">' +
      '<span class="dot" style="background:' + colorOf(f) + '"></span>' + esc(f) +
      '<span class="count">' + counts[f] + "</span></span>"
    ).join("");
  }

  // ---- Interações ----
  document.getElementById("format-chips").addEventListener("click", (e) => {
    const chip = e.target.closest(".chip");
    if (!chip) return;
    const f = chip.getAttribute("data-fmt");
    if (state.formats.has(f)) state.formats.delete(f); else state.formats.add(f);
    render();
  });

  document.getElementById("point-list").addEventListener("click", (e) => {
    const btn = e.target.closest(".btn-goto");
    if (!btn) return;
    const id = btn.getAttribute("data-id");
    const entry = markerById[id];
    if (!entry || !map) return;
    const p = D.pontos.find((x) => x.id === id);
    map.setCenter({ lat: p.latitude, lng: p.longitude });
    map.setZoom(17);
    infoWindow.setContent(popupHtml(entry.group, id));
    infoWindow.open({ map: map, anchor: entry.marker });
  });

  const citySelect = document.getElementById("city-select");
  citySelect.innerHTML = '<option value="ALL">Todas as cidades (' + D.pontosValidos + ")</option>" +
    D.cidades.map((c) => '<option value="' + esc(c) + '">' + esc(c) + " (" + D.citySummary[c].totalPontos + ")</option>").join("");
  citySelect.addEventListener("change", () => {
    state.city = citySelect.value;
    state.formats = new Set(D.formatos);
    render();
  });

  let searchTimer;
  document.getElementById("search-input").addEventListener("input", (e) => {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => { state.search = e.target.value; render(); }, 200);
  });

  document.getElementById("btn-reset").addEventListener("click", () => {
    state.city = "ALL";
    state.formats = new Set(D.formatos);
    state.search = "";
    citySelect.value = "ALL";
    document.getElementById("search-input").value = "";
    render();
  });

  // ---- Exportações ----
  function download(name, content, type) {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([content], { type: type }));
    a.download = name;
    a.click();
    URL.revokeObjectURL(a.href);
  }

  document.getElementById("btn-csv").addEventListener("click", () => {
    const pts = filtered();
    const cols = ["id", "uf", "cidade", "bairro", "endereco", "formatoOriginal", "latitude", "longitude", "sourceRow"];
    const csvEsc = (v) => { v = String(v == null ? "" : v); return /[";,\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
    const csv = cols.join(";") + "\n" + pts.map((p) => cols.map((c) => csvEsc(p[c])).join(";")).join("\n");
    download("ooh-filtrado.csv", "﻿" + csv, "text/csv;charset=utf-8");
  });

  document.getElementById("btn-geojson").addEventListener("click", () => {
    const gj = {
      type: "FeatureCollection",
      features: filtered().map((p) => ({
        type: "Feature",
        geometry: { type: "Point", coordinates: [p.longitude, p.latitude] },
        properties: { id: p.id, uf: p.uf, cidade: p.cidade, bairro: p.bairro, endereco: p.endereco, formato: p.formatoOriginal, sourceRow: p.sourceRow }
      }))
    };
    download("ooh-filtrado.geojson", JSON.stringify(gj, null, 1), "application/geo+json");
  });

  document.getElementById("btn-copy").addEventListener("click", () => {
    const cpts = cityPoints();
    const fc = {};
    cpts.forEach((p) => { fc[p.formatoNormalizado] = (fc[p.formatoNormalizado] || 0) + 1; });
    const title = state.city === "ALL" ? "Todas as cidades" : state.city;
    const text = "Resumo OOH — " + title + "\nTotal de pontos: " + cpts.length + "\n" +
      Object.keys(fc).sort((a, b) => fc[b] - fc[a]).map((f) => "- " + f + ": " + fc[f]).join("\n");
    navigator.clipboard.writeText(text).then(
      () => alert("Resumo copiado:\n\n" + text),
      () => prompt("Copie o resumo:", text)
    );
  });

  // ---- Carregamento do Google Maps ----
  function showMapMessage(html) {
    document.getElementById("map").innerHTML =
      '<div style="display:flex;height:100%;align-items:center;justify-content:center;padding:32px;text-align:center;color:#6b7280;font-size:14px;line-height:1.6;background:#eef0f3">' +
      "<div>" + html + "</div></div>";
  }

  window.__initOOHMap = function () {
    map = new google.maps.Map(document.getElementById("map"), {
      center: { lat: -23.2, lng: -44.9 },
      zoom: 7,
      mapTypeControl: true,
      streetViewControl: true,
      fullscreenControl: true,
      clickableIcons: false
    });
    infoWindow = new google.maps.InfoWindow({ maxWidth: 340 });
    render();
  };

  window.gm_authFailure = function () {
    showMapMessage("<b>Falha de autenticação do Google Maps.</b><br>Verifique se a API key em <code>config.js</code> é válida, se a <i>Maps JavaScript API</i> está ativada no projeto e se o faturamento está habilitado no Google Cloud.<br>Veja o passo a passo no README.md.");
  };

  function loadGoogleMaps() {
    const key = (typeof GOOGLE_MAPS_API_KEY !== "undefined") ? GOOGLE_MAPS_API_KEY : "";
    if (!key || key === "COLE_SUA_CHAVE_AQUI") {
      showMapMessage("<b>API key do Google Maps não configurada.</b><br>Abra o arquivo <code>config.js</code> e cole a sua chave na linha <code>GOOGLE_MAPS_API_KEY</code>.<br>O passo a passo para criar a chave (gratuita) está no README.md.<br><br>Filtros, contadores, lista e exportações continuam funcionando normalmente.");
      return;
    }
    const s = document.createElement("script");
    s.src = "https://maps.googleapis.com/maps/api/js?key=" + encodeURIComponent(key) +
      "&callback=__initOOHMap&language=pt-BR&region=BR&loading=async";
    s.async = true;
    s.onerror = () => showMapMessage("<b>Não foi possível carregar o Google Maps.</b><br>Verifique a conexão com a internet e a API key em <code>config.js</code>.");
    document.head.appendChild(s);
  }

  // ---- Inicialização ----
  render();          // sidebar/legenda/chips funcionam mesmo sem o mapa
  loadGoogleMaps();
})();
