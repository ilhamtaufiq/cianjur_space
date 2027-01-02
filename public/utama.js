// Interaksi situs: tampilan terang/gelap, menu ponsel, tab studi kasus,
// dan FAQ. Tanpa berkas ini halaman tetap utuh: semua panel studi kasus
// dan jawaban FAQ tampil, tautan aplikasi tetap bisa diakses. CSP hanya
// mengizinkan skrip dari origin sendiri (script-src 'self').
(function () {
  "use strict";
  document.documentElement.classList.add("js");
  var root = document.documentElement;

  // ---------- Tampilan terang/gelap ----------
  var tema = null;
  try {
    tema = localStorage.getItem("cianjur-space-tema");
  } catch (e) {
    // Penyimpanan tidak tersedia: ikuti sistem saja.
  }
  if (tema !== "dark" && tema !== "light") {
    tema =
      window.matchMedia &&
      window.matchMedia("(prefers-color-scheme: dark)").matches
        ? "dark"
        : "light";
  }
  root.setAttribute("data-theme", tema);

  var themeBtn = document.getElementById("themeBtn");
  if (themeBtn) {
    themeBtn.addEventListener("click", function () {
      var berikut = root.getAttribute("data-theme") === "dark" ? "light" : "dark";
      root.setAttribute("data-theme", berikut);
      try {
        localStorage.setItem("cianjur-space-tema", berikut);
      } catch (e) {
        // Abaikan: tema cukup berlaku untuk kunjungan ini.
      }
    });
  }

  // ---------- Menu ponsel ----------
  var menuBtn = document.getElementById("menuBtn");
  var mobileNav = document.getElementById("mobileNav");
  if (menuBtn && mobileNav) {
    var tutupMenu = function () {
      mobileNav.classList.remove("open");
      menuBtn.setAttribute("aria-expanded", "false");
      menuBtn.textContent = "☰";
    };
    menuBtn.addEventListener("click", function () {
      var open = mobileNav.classList.toggle("open");
      menuBtn.setAttribute("aria-expanded", open ? "true" : "false");
      menuBtn.textContent = open ? "✕" : "☰";
    });
    mobileNav.addEventListener("click", function (e) {
      if (e.target.closest("a")) tutupMenu();
    });
  }

  // ---------- Tab studi kasus ----------
  var tabs = Array.prototype.slice.call(document.querySelectorAll(".case-tab"));
  function pilihKasus(nama, fokus) {
    tabs.forEach(function (tab) {
      var aktif = tab.getAttribute("data-case") === nama;
      tab.setAttribute("aria-selected", aktif ? "true" : "false");
      tab.tabIndex = aktif ? 0 : -1;
      var panel = document.getElementById("panel-" + tab.getAttribute("data-case"));
      if (panel) panel.hidden = !aktif;
      if (aktif && fokus) tab.focus();
    });
  }
  if (tabs.length) {
    tabs.forEach(function (tab, i) {
      tab.addEventListener("click", function () {
        pilihKasus(tab.getAttribute("data-case"), false);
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
          pilihKasus(tujuan.getAttribute("data-case"), true);
        }
      });
    });
    // Baris registri di hero memilih tab lalu menggulir ke catatannya.
    document.querySelectorAll("[data-case-link]").forEach(function (el) {
      el.addEventListener("click", function () {
        pilihKasus(el.getAttribute("data-case-link"), false);
        var bagian = document.getElementById("studi-kasus");
        if (bagian) bagian.scrollIntoView({ behavior: "smooth", block: "start" });
      });
    });
    pilihKasus(tabs[0].getAttribute("data-case"), false);
  }

  // ---------- FAQ ----------
  document.querySelectorAll(".faq-item").forEach(function (item) {
    var q = item.querySelector(".faq-q");
    if (!q) return;
    q.addEventListener("click", function () {
      var open = item.classList.toggle("open");
      q.setAttribute("aria-expanded", open ? "true" : "false");
    });
  });
})();
