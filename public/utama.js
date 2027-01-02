// Interaksi landing: tab direktori aplikasi dan tombol tampilan.
// Tanpa berkas ini halaman tetap utuh: semua panel tampil bertumpuk dan
// tautan Buka aplikasi tetap bisa diakses. CSP hanya mengizinkan skrip
// dari origin sendiri (script-src 'self'), jadi tidak ada skrip inline.
(function () {
  "use strict";
  document.documentElement.classList.add("js");

  // ---------- Tampilan: sistem -> terang -> gelap ----------
  var URUTAN_TEMA = ["sistem", "terang", "gelap"];
  var tombolTema = document.querySelector("[data-tombol-tema]");
  var labelTema = document.querySelector("[data-label-tema]");

  function terapkanTema(tema) {
    document.documentElement.setAttribute("data-tema", tema);
    if (labelTema) labelTema.textContent = tema;
    try {
      localStorage.setItem("cianjur-space-tema", tema);
    } catch (e) {
      // Penyimpanan tidak tersedia: tema cukup berlaku untuk kunjungan ini.
    }
  }

  var temaAwal = "sistem";
  try {
    var tersimpan = localStorage.getItem("cianjur-space-tema");
    if (URUTAN_TEMA.indexOf(tersimpan) !== -1) temaAwal = tersimpan;
  } catch (e) {
    // Abaikan: pakai sistem.
  }
  terapkanTema(temaAwal);

  if (tombolTema) {
    tombolTema.addEventListener("click", function () {
      var kini = document.documentElement.getAttribute("data-tema");
      var berikut = URUTAN_TEMA[(URUTAN_TEMA.indexOf(kini) + 1) % URUTAN_TEMA.length];
      terapkanTema(berikut);
    });
  }

  // ---------- Tab direktori ----------
  var tabs = Array.prototype.slice.call(document.querySelectorAll("[data-tab]"));
  var panels = Array.prototype.slice.call(document.querySelectorAll("[data-panel]"));
  if (!tabs.length || !panels.length) return;

  function pilih(tab, fokus) {
    tabs.forEach(function (t) {
      var aktif = t === tab;
      t.setAttribute("aria-selected", aktif ? "true" : "false");
      t.tabIndex = aktif ? 0 : -1;
    });
    panels.forEach(function (p) {
      p.hidden = p.getAttribute("data-panel") !== tab.getAttribute("data-tab");
    });
    if (fokus) tab.focus();
  }

  tabs.forEach(function (tab, i) {
    tab.addEventListener("click", function () {
      pilih(tab, false);
    });
    tab.addEventListener("keydown", function (e) {
      var tujuan = null;
      if (e.key === "ArrowRight" || e.key === "ArrowDown") {
        tujuan = tabs[(i + 1) % tabs.length];
      } else if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
        tujuan = tabs[(i - 1 + tabs.length) % tabs.length];
      } else if (e.key === "Home") {
        tujuan = tabs[0];
      } else if (e.key === "End") {
        tujuan = tabs[tabs.length - 1];
      }
      if (tujuan) {
        e.preventDefault();
        pilih(tujuan, true);
      }
    });
  });

  pilih(tabs[0], false);
})();
