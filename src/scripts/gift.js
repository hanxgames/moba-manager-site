// @ts-nocheck
/* /gift: New Year draw scene (code comments are in Turkish: the script is shared with the studio's other draw page).
   Yılbaşı kurası sahnesi. Veri tek yerden: durumAl() → {durum:"yakinda|acik|bitti", bitis:ISO, katilan:n,
   isimler:[{k,ad}], kazananlar:[{k,ad}]}. Adlar dışarıdan gelir: yalnız textContent ile basılır (temiz()).
   ?demo=1 sahte adlar · ?demo=kura 10 sn sonra kura · ?demo=bitti sonuç · ?demo=yakinda başlamadan önce ·
   ?demo=uzun / uzunbitti uzun adlar · ?demo=bos hiç katılan olmadan bitti · ?demo=kisi&n=5 az katılımcı (&kazanan=3) · ?demo=bekle süre doldu, sonuç 15 sn sonra · ?demo=kopuk hiç veri gelmiyor · ?demo=kesinti ilk listeden sonra kesiliyor.
   Metinler src/i18n/<dil>/gift.json; sayfa onları #giftMetin içinde verir. Sunucu: oyunun özel deposunda hediye_sunucu/. */
(function () {
  "use strict";
  var UC = "https://moba-hediye.hanxgames.net/durum";     // canlı liste ve sonuç; adres yalnız burada
  var BASLANGIC = /^(localhost|127\.0\.0\.1)$/.test(location.hostname) && /[?&]demo=yakinda/.test(location.search) ? new Date(Date.now() + 36e5).toISOString() : "2026-12-25T11:00:00Z", BITIS = "2026-12-30T18:00:00Z";

  var $ = function (i) { return document.getElementById(i); };
  var govde = $("gift"); if (!govde) return;
  var sahne = $("sahne"), adlar = $("adlar"), kutuIc = $("kutuIc"), liste = $("kazananlar");
  var P = new URLSearchParams(location.search), T = JSON.parse($("giftMetin").textContent), dil = T.dil;
  var sakin = matchMedia("(prefers-reduced-motion: reduce)").matches;
  var veri = null, evre = "", demo = /^(localhost|127\.0\.0\.1)$/.test(location.hostname) ? P.get("demo") : null;   // deneme modları yalnız yerelde
  function canli() { return evre === "acik" || evre === "bekle"; }

  /* ---------------------------------------------------------------- veri */
  var DEMO_AD = ["kar_tanesi", "NightOwl42", "雪だるま", "نجم الشمال", "Pofuduk", "TundraFox", "demirkapı", "LaternePaul", "çaylak komutan", "Winterlicht", "mavi_kaplumbağa", "Sir Waffles",
    "Kuzey Rüzgârı", "pixelpatates", "夜の狐", "ElZorroGris", "tatlı_bela", "FrostByte", "Son Tren 23.40", "caféolé", "قمر الشتاء", "BisküviCanavarı", "OtterSpace", "GölgeSüvari",
    "lunetta", "kestane kebap", "SnowPlow3000", "Тихий Лис", "Zeytin", "RadioNova", "ÇokUzunBirKullanıcıAdıBuradaOlur", "mint_tea", "karakış", "Midnight Express", "はるかぜ", "Papatya", "IronTeapot",
    "nehir07", "Capybara General", "dondurma", "Zimowy Kot", "uykusuz", "NovaFalke", "limonata", "ThePolarBean", "bozuk pusula", "Astra", "çınaraltı", "MapleGhost", "눈사람", "sessizdağ", "QuietHarbor",
    "Tarçın", "vagabundo", "gece vardiyası", "SleepyPanzer", "ay ışığı", "Pinecone", "tost makinesi", "Ögri", "KızılTilki", "BlueLantern"];
  var DEMO_YENI = ["buz_dağı", "PaperCrane", "سحابة", "Mandalina", "NorthStar88", "ゆきひめ", "kahveci", "Drizzle", "yıldız tozu", "OwlPost", "leylek", "Frostine"];
  if (/^uzun/.test(demo || "")) DEMO_AD = ["mavi_kaplumbağa", "çaylak komutan", "ÇokUzunBirKullanıcıAdıBuradaOlur", "Karlı Dağların Ardındaki Komutan", "TheQuietHarborNightWatch_2031", "نجم الشمال فوق الجبال البيضاء", "雪だるまと夜の狐の長い長い冬の物語はまだ続いています",
    "aaaaaaaabbbbbbbbccccccccdddddddd", "Lord Waffleton of Winterlicht", "gece vardiyası sorumlusu", "xX_FrostByte_Commander_Xx", "눈사람과 겨울밤의 여우 이야기", "Тихий Лис Северного Ветра", "WWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWW", "kar_tanesi", "Pofuduk", "Zeytin", "sessiz.dağ.yolu.bekçisi"];
  var demoBas = Date.now(), demoN = demo === "kisi" ? Math.max(0, +P.get("n") || 0) : 999, demoSoru = 0;
  var demoBitis = new Date(demo === "kura" ? demoBas + 10900 : demo === "bekle" ? demoBas + 4000 : /bitti$|^bos$/.test(demo || "") ? demoBas - 6e5 : Date.parse(BITIS)).toISOString();
  function demoDurum() {
    var gecen = Date.now() - demoBas, yeni = demo === "1" ? Math.min(DEMO_YENI.length, Math.floor((gecen + 3000) / 7000)) : 0;
    var i = demo === "yakinda" || demo === "bos" ? [] : DEMO_AD.slice(0, demoN).concat(DEMO_YENI.slice(0, yeni)).map(function (a, n) { return { k: "d" + n, ad: a }; });
    if (demo === "kisi" && P.get("artan")) i = DEMO_AD.slice(0, demoN + Math.floor(gecen / 4000)).map(function (a, n) { return { k: "d" + n, ad: a }; });
    var son = Date.parse(demoBitis), bitti = /bitti$|^bos$/.test(demo || "") || (demo === "kura" && Date.now() >= son) || (demo === "bekle" && Date.now() >= son + 15000);
    return { durum: demo === "yakinda" ? "yakinda" : bitti ? "bitti" : "acik", bitis: demoBitis, katilan: i.length, isimler: i,
      kazananlar: bitti ? (/^uzun/.test(demo) ? [0, 1, 2, 3, 4, 5, 6, 7, 8, 13] : [4, 13, 2, 25, 38, 3, 17, 46, 30, 54]).slice(0, +P.get("kazanan") || 10).map(function (n) { return i[n]; }).filter(Boolean) : [] };
  }
  function yerelDurum() { return { durum: Date.now() < Date.parse(BASLANGIC) ? "yakinda" : "acik", bitis: BITIS, katilan: 0, isimler: [], kazananlar: [] }; }
  function durumAl() {
    if (demo === "kopuk" || (demo === "kesinti" && demoSoru++)) return Promise.reject(new Error("demo"));
    if (demo) return Promise.resolve(demoDurum());
    // düz GET: özel başlık ekleme, yoksa her sorgu bir de OPTIONS isteği doğurur
    if (!UC) return Promise.resolve(yerelDurum());
    var c = new AbortController(), z = setTimeout(function () { c.abort(); }, 8000);
    return fetch(UC, { signal: c.signal, cache: "no-store", credentials: "omit" }).then(function (r) { if (!r.ok) throw r.status; return r.json(); }).finally(function () { clearTimeout(z); });
  }
  // görünmez/yön değiştiren denetim karakterleri atılır, 32 harfle sınırlanır (Discord'un üst sınırı)
  function temiz(s) { return Array.from(String(s == null ? "" : s).replace(/[\u0000-\u001f\u007f-\u009f\u200b\u200e\u200f\u202a-\u202e\u2060-\u206f\ufeff]/g, "").trim()).slice(0, 32).join("") || "?"; }
  function kisiler(d) { return (Array.isArray(d) ? d : []).filter(function (x) { return x && x.k != null; }).map(function (x) { return { k: String(x.k), ad: temiz(x.ad) }; }); }

  /* ---------------------------------------------------------------- metin */
  function zaman(iso) {                               // ziyaretçinin kendi saat diliminde
    var t = new Date(iso);
    if (dil === "tr") {
      var g = t.toLocaleDateString("tr", { day: "numeric", month: "long" }), sa = t.getHours(), dk = t.getMinutes(), n = dk || sa;
      var ek = n % 10 ? ["", "de", "de", "te", "te", "te", "da", "de", "de", "da"][n % 10] : { 0: "da", 10: "da", 20: "de", 30: "da", 40: "ta", 50: "de" }[n];
      return g + " " + (sa < 10 ? "0" : "") + sa + "." + (dk < 10 ? "0" : "") + dk + "'" + ek + (t.getTimezoneOffset() === -180 ? "" : " (yerel saatin)");
    }
    return t.toLocaleString(T.intl, { month: "long", day: "numeric", hour: "numeric", minute: "2-digit", timeZoneName: "short" });
  }
  function yaz() {                                    // değişmeyen metinler sayfada hazır; burada yalnız ziyaretçinin saati
    var z = $("zaman"); if (z) z.textContent = zaman(BITIS);
    haneler = Array.prototype.slice.call(govde.querySelectorAll(".g-hane b")); son = [];
    if (evre) evreYaz();
  }
  // Türkçe büyük harfte "DİSCORD" olmasın: marka adı İngilizce sayılır
  function marka(s) { return s.split(/(Discord)/).map(function (x) { if (x !== "Discord") return x; var e = document.createElement("span"); e.lang = "en"; e.textContent = x; return e; }); }
  function evreYaz() {
    $("alt").replaceChildren.apply($("alt"), (evre === "kura" ? T.cekiliyor : evre === "bitti" ? !liste.children.length ? T.bos : T.kazanan[liste.children.length === 1 ? 0 : 1].replace("{n}", liste.children.length) : T.alt).match(/[^.!?]+[.!?]*/g).map(function (x) { return x.trim(); }).filter(Boolean).reduce(function (o, c) {
      var e = document.createElement("span"); e.textContent = c; return o.concat(o.length ? [" ", e] : [e]); }, []));
    $("sayacAd").textContent = evre === "yakinda" ? T.baslamaya : evre === "bekle" ? T.hazir : T.kuraya;
    $("dugmeYazi").replaceChildren.apply($("dugmeYazi"), marka(evre === "bitti" ? T.dugmeBitti : T.dugme));
    $("kisi").textContent = veri && veri.katilan > 0 ? T.kisi.replace("{n}", Number(veri.katilan).toLocaleString(T.intl)) : evre === "acik" && !bilinmiyor ? T.ilk : "";
    saniye();
  }
  function evreGec(e) { evre = e; govde.setAttribute("data-durum", e); evreYaz(); }
  var haneler = [], son = [];
  function saniye() {
    if (!veri || (evre !== "acik" && evre !== "yakinda")) return;
    var k = Math.max(0, Math.floor((Date.parse(evre === "yakinda" ? BASLANGIC : veri.bitis) - Date.now()) / 1000));
    [Math.floor(k / 86400), Math.floor(k / 3600) % 24, Math.floor(k / 60) % 60, k % 60].forEach(function (v, i) { var s = (v < 10 ? "0" : "") + v; if (son[i] !== s) { son[i] = s; haneler[i].textContent = s; } });
    if (evre === "acik" && Date.now() - Date.parse(veri.bitis) > 3500) evreGec("bekle");
    // başlangıç saati geldi ama uç yanıt vermiyor: takvime göre aç
    if (evre === "yakinda" && !demo && hata && Date.now() >= Date.parse(BASLANGIC)) { veri = yerelDurum(); bilinmiyor = true; evreGec("acik"); }
  }

  /* ---------------------------------------------------------------- adı tam sığdırma: önce küçült, sonra sözcük sınırından böl,
     sözcük ortasından bölmek en son çare. Döner: {satir:[...], f: yazı boyu} */
  var olcu = document.createElement("canvas").getContext("2d"), yazi = getComputedStyle(adlar).fontFamily;
  function harfler(s) { return window.Intl && Intl.Segmenter ? Array.from(new Intl.Segmenter().segment(s), function (x) { return x.segment; }) : Array.from(s); }
  function sigdir(ad, gen, f0, satirMax, oran) {
    var h = harfler(ad), n = h.length, CJK = /[\u3040-\u30ff\u3400-\u9fff\uac00-\ud7af]/, w = function (a, b) { return olcu.measureText(h.slice(a, b).join("").trim()).width; };
    olcu.font = "600 100px " + yazi;
    var iyi = [], hepsi = [];
    for (var i = 1; i < n; i++) {
      hepsi.push(i);
      if (/[\s_\-.\/|·~]/.test(h[i - 1]) || /\s/.test(h[i]) || (/\p{Ll}/u.test(h[i - 1]) && /\p{Lu}/u.test(h[i])) || CJK.test(h[i - 1]) || CJK.test(h[i])) iyi.push(i);
    }
    function bol(L, K) {                              // en dar bölünüş: en uzun satırı en kısa olan
      if (L === 1) return { g: w(0, n), s: [0, n] };
      var en = null;
      K.forEach(function (a) {
        if (L === 2) { var g = Math.max(w(0, a), w(a, n)); if (!en || g < en.g) en = { g: g, s: [0, a, n] }; return; }
        K.forEach(function (b) { if (b <= a) return; var g = Math.max(w(0, a), w(a, b), w(b, n)); if (!en || g < en.g) en = { g: g, s: [0, a, b, n] }; });
      });
      return en;
    }
    var dene = [[1, 1], [1, .88], [2, .88], [2, .76], [3, .76], [3, .66]].filter(function (x) { return x[0] <= satirMax; }), son = null;
    for (var tur = 0; tur < 2; tur++) for (i = 0; i < dene.length; i++) {
      var r = bol(dene[i][0], tur ? hepsi : iyi); if (!r) continue;
      var f = f0 * dene[i][1] * (oran || 1), dolu = r.g * f / 100;
      if (dolu <= gen) return { satir: kes(r.s), f: f };
      if (!son || r.g < son.g) son = { g: r.g, s: r.s };
    }
    function kes(s) { return s.slice(1).map(function (b, j) { return h.slice(s[j], b).join("").trim(); }).filter(Boolean); }
    return { satir: kes(son.s), f: Math.floor(gen / son.g * 1000) / 10 };
  }
  function adYaz(e, s) { e.style.fontSize = s.f.toFixed(1) + "px"; e.replaceChildren.apply(e, s.satir.map(function (x) { var a = document.createElement("span"); a.dir = "auto"; a.textContent = x; return a; })); }

  /* ---------------------------------------------------------------- yörünge: halkalar üst üste binmez (aralık > 2·ry), halkada adlar eşit açılı.
     Az kişide tek büyük halka; kişi arttıkça halkalar yumuşakça açılır. */
  var H = {}, yuva = [], kuyruk = [], bilinen = {}, faz = [0, 0, 0, 0], hiz = 1, cek = 0, G = 0, Y = 0;
  function dagit(n, dar) {
    var L = dar ? 4 : 3;
    if (n <= (dar ? 5 : 6)) return [n];
    var t = []; for (var i = 0; i < L; i++) t.push(Math.floor(n / L));
    var sira = dar ? [1, 2, 0, 3] : [1, 0, 2]; for (i = 0; i < n % L; i++) t[sira[i]]++;
    return t;
  }
  function olc(yumusak) {
    G = sahne.clientWidth; Y = sahne.clientHeight;
    var dar = G < 760, adw = dar ? Math.min(118, G * .31) : 190, adf = dar ? 17 : 23, degisti = adw !== H.adw || adf !== H.adf, y;
    H.adw = adw; H.adf = adf; H.fiyonk = kutuIc.offsetWidth * (dar ? .38 : .40);
    var kisi = yuva.filter(function (y) { return y.kim && !y.git; }).length + kuyruk.length;
    H.ust = azalt ? (dar ? 12 : 21) : dar ? 18 : 36;
    var n = Math.min(H.ust, kisi), tek = dagit(n, dar), L = tek.length;
    H.halka = L; H.tek = tek;
    H.ara = L === 1 ? 0 : Y * (dar ? .222 : .285); H.ry = L === 1 ? Y * (dar ? .39 : .41) : H.ara * .40;
    H.rx = dar ? (G - adw) / 2 - 6 : Math.min(G * .40, L === 1 ? 460 : 640);
    var var_ = yuva.filter(function (y) { return !y.git; });
    while (var_.length < n) {
      var e = document.createElement("div"); e.className = "g-ad"; adlar.appendChild(e);
      y = { e: e, kim: null, g: 0, op: 0, on: null, taze: 0, gir: 1, yeni: true }; yuva.push(y); var_.push(y);
    }
    while (var_.length > n) { y = var_.pop(); y.git = true; }
    // halkadaki sıra, adların o anki açısına göre: yeniden dizilirken adlar birbirinin içinden geçmez
    var i = 0, orta = (L - 1) / 2;
    tek.forEach(function (m, h) {
      for (var j = 0; j < m; j++, i++) {
        y = var_[i]; var f = y.yeni ? null : faz[y.h] + y.aS;
        y.h = h; y.a = j / m * Math.PI * 2 + h * 1.13; y.yh = (h - orta) * H.ara;
        if (y.yeni || !yumusak) { y.aS = y.a; y.yS = y.yh; } else { y.aS = f - faz[h]; y.a += Math.round((y.aS - y.a) / (Math.PI * 2)) * Math.PI * 2; }
        y.yeni = false;
      }
    });
    if (!yumusak || H.ryS == null) { H.ryS = H.ry; H.rxS = H.rx; }
    doldur(); if (degisti) yuva.forEach(function (y) { if (y.kim) sigAd(y); });
    if (!yumusak) kartSigdir();
    tuvalOlc();
    if (sakin) ciz(0);
  }
  function sigAd(y) { adYaz(y.e, sigdir(y.kim.ad, H.adw - 8, H.adf, 3)); y.w = 0; }
  function koy(y, kim, taze) {
    y.kim = kim; sigAd(y); y.g = 0; y.taze = taze ? 9 : 0; y.e.classList.toggle("taze", !!taze); y.gir = taze ? 0 : 1; y.sonra = null;
  }
  function doldur() { yuva.forEach(function (y) { if (!y.kim && !y.git && kuyruk.length) koy(y, kuyruk.shift()); }); }
  function aciBul(y) { return faz[y.h] + y.aS; }
  // sıradaki ad en arkadaki (en soluk) adın yerine geçer; yeni katılan öne gelmekte olan bir yere girer
  function degistir(kim, taze) {
    var bos = yuva.filter(function (y) { return !y.kim && !y.git; })[0];
    var y = bos || yuva.filter(function (y) { return y.taze <= 0 && !y.sonra && !y.git && (!taze || Math.cos(aciBul(y)) > .5); })
      .sort(function (a, b) { var A = Math.sin(aciBul(a)), B = Math.sin(aciBul(b)); return taze ? Math.abs(A - .2) - Math.abs(B - .2) : A - B; })[0];
    if (!y) { kuyruk.unshift(kim); return; }
    if (bos || sakin) { if (y.kim) kuyruk.push(y.kim); koy(y, kim, taze); } else y.sonra = [kim, taze];   // eski ad önce söner
  }
  var yeniler = [], yeniZ = 0;
  function yeniGoster() {
    if (yeniZ || !yeniler.length || !canli()) return;
    var kim = yeniler.shift(), p = $("yeni"), b = document.createElement("bdi"), parca = T.katildi.split("{ad}");
    if (yuva.filter(function (y) { return !y.git; }).length < H.ust) { kuyruk.unshift(kim); var once = yuva.length; olc(true); var y = yuva[yuva.length - 1]; if (yuva.length > once && y.kim === kim) { y.taze = 9; y.gir = 0; y.e.classList.add("taze"); } }
    else degistir(kim, true);
    b.textContent = kim.ad; p.replaceChildren(parca[0], b, parca[1]); p.classList.add("acik");
    yeniZ = setTimeout(function () { p.classList.remove("acik"); yeniZ = setTimeout(function () { yeniZ = 0; yeniGoster(); }, 700); }, 3200);
  }
  function adlariIsle(d, ilk) {
    var L = kisiler(d.isimler), simdi = {}, degisti = false;
    L.forEach(function (x) {
      simdi[x.k] = x.ad;
      if (bilinen[x.k]) return;
      if (ilk) kuyruk.push(x); else if (yeniler.length < 6) yeniler.push(x); else { kuyruk.push(x); degisti = true; }
      bilinen[x.k] = x.ad;
    });
    // tepkisini geri çeken ya da adı kaldırılan sayfadan da çıkar (sunucu listeyi kısaltıp göndermediyse); adını değiştirenin adı yenilenir
    if (!ilk && L.length >= (Number(d.katilan) || 0)) {
      var kal = function (x) { return simdi.hasOwnProperty(x.k); };
      kuyruk = kuyruk.filter(kal); yeniler = yeniler.filter(kal);
      yuva.forEach(function (y) { if (y.sonra && !kal(y.sonra[0])) y.sonra = null; if (y.kim && !y.git && !kal(y.kim)) { y.git = true; degisti = true; } });
      Object.keys(bilinen).forEach(function (k) { if (!simdi.hasOwnProperty(k)) delete bilinen[k]; });
    }
    Object.keys(simdi).forEach(function (k) { if (bilinen[k] !== simdi[k]) { bilinen[k] = simdi[k]; [kuyruk, yeniler].forEach(function (q) { q.forEach(function (x) { if (x.k === k) x.ad = simdi[k]; }); }); yuva.forEach(function (y) { if (y.kim && y.kim.k === k) { y.kim.ad = simdi[k]; sigAd(y); } }); } });
    if (ilk) olc(); else if (degisti) olc(true);
    if (!ilk) yeniGoster();
  }
  var degisZ = 0;
  function ciz(dt) {
    var dar = G < 760, orta = (H.halka - 1) / 2, sira = [], i, y, yum = dt ? Math.min(1, dt * 1.6) : 1;
    for (i = 0; i < 4; i++) faz[i] += dt * .115 * hiz * (i % 2 ? 1 : .86);
    H.ryS += (H.ry - H.ryS) * yum; H.rxS += (H.rx - H.rxS) * yum;
    for (i = yuva.length - 1; i >= 0; i--) {
      y = yuva[i];
      if (y.git && (y.op < .03 || !y.kim)) { y.e.remove(); yuva.splice(i, 1); continue; }
      if (!y.kim) { if (y.op) { y.e.style.opacity = y.op = 0; } continue; }
      if (y.sonra && y.op < .04) { kuyruk.push(y.kim); koy(y, y.sonra[0], y.sonra[1]); }
      if (!y.w) { y.w = y.e.offsetWidth; y.b = y.e.offsetHeight; }   // yalnız ad değişince ölçülür
      if (y.gir < 1) y.gir = Math.min(1, y.gir + (sakin ? 1 : dt / 1.7));
      if (y.g < 1) y.g = Math.min(1, y.g + (dt || 1) / 1.1);
      if (y.taze > 0 && (y.taze -= dt || 1) <= 0) y.e.classList.remove("taze");
      y.aS += (y.a - y.aS) * yum; y.yS += (y.yh - y.yS) * yum;
      var z = Math.sin(aciBul(y)), d = (z + 1) / 2, k = 1 - Math.pow(1 - y.gir, 3), c = 1 - cek;
      y.x = Math.cos(aciBul(y)) * H.rxS * (dar ? 1 : 1 - Math.abs(y.h - orta) * .07) * k * c;
      y.y = (y.yS + z * H.ryS) * k * c - cek * 20;
      y.z = z; y.s = ((dar ? .74 : .64) + d * (dar ? .31 : .42)) * (1 - cek * .7);
      y.hed = (y.taze > 0 ? Math.max(.85, .36 + d * .64) : .36 + d * .64) * y.g * (1 - cek * cek);
      if (y.sonra || y.git) y.hed = 0;
      else if (H.halka > 1 && y.h === 0 && z > 0) y.hed *= Math.min(1, Math.max(0, (Math.abs(y.x) - H.fiyonk) / 40));   // üst halka fiyongun önünden geçerken söner
      sira.push(y);
    }
    // yakındaki ad öncelikli: ona değen uzaktaki ad söner, adlar birbirinin üstünde okunmaz
    sira.sort(function (a, b) { return (b.taze > 0) - (a.taze > 0) || b.z - a.z; });
    for (i = 0; i < sira.length; i++) {
      y = sira[i]; var gen = y.w * y.s / 2, boy = y.b * y.s / 2;
      if (hiz < 2) for (var j = 0; j < i; j++) { var o = sira[j]; if (o.acik && Math.abs(o.x - y.x) < gen + o.w * o.s / 2 + 2 && Math.abs(o.y - y.y) < boy + o.b * o.s / 2 - 2) { y.hed = 0; break; } }
      y.acik = y.hed > 0;
      y.op += (y.hed - y.op) * (dt ? Math.min(1, dt * 6) : 1);
      y.e.style.opacity = y.op.toFixed(3);
      y.e.style.transform = "translate3d(" + (y.x - y.w / 2).toFixed(1) + "px," + (y.y - y.b / 2).toFixed(1) + "px,0) scale(" + y.s.toFixed(3) + ")";
      var on = y.z > 0; if (on !== y.on) { y.on = on; y.e.style.zIndex = on ? 20 : 2; }
    }
    degisZ += dt || 0;
    if (degisZ > 1.6 && kuyruk.length && canli() && hiz < 1.5) { degisZ = 0; degistir(kuyruk.shift()); }
  }

  /* ---------------------------------------------------------------- kar (tek tuval; kura anında kutudan altın zerreler) */
  var tv = $("kar"), cx = tv.getContext("2d"), tane = [], zerre = [], TW = 0, TH = 0, azalt = false;
  function tuvalOlc() {
    TW = govde.clientWidth; TH = govde.clientHeight; var o = TW < 760 ? 1 : .8;
    if (tv.width !== Math.round(TW * o) || tv.height !== Math.round(TH * o)) { tv.width = Math.round(TW * o); tv.height = Math.round(TH * o); }
    cx.setTransform(o, 0, 0, o, 0, 0);
    var n = azalt ? 24 : TW < 760 ? 46 : 110;
    while (tane.length < n) { var d = Math.random(); tane.push({ x: Math.random(), y: Math.random(), r: .7 + d * d * 2.3, v: .018 + d * .045, f: Math.random() * 6.3, o: .25 + d * .5 }); }
    tane.length = n;
    if (sakin) karCiz(0);
  }
  var zam = 0;
  function karCiz(dt) {
    zam += dt; cx.clearRect(0, 0, TW, TH); cx.fillStyle = "#e9f0ff";
    tane.forEach(function (p) {
      p.y += p.v * dt; if (p.y > 1.02) { p.y = -.02; p.x = Math.random(); }
      cx.globalAlpha = p.o; cx.beginPath(); cx.arc((p.x + Math.sin(zam * .5 + p.f) * .012) * TW, p.y * TH, p.r, 0, 6.3); cx.fill();
    });
    cx.fillStyle = "#ffcf6e";
    for (var i = zerre.length - 1; i >= 0; i--) {
      var z = zerre[i]; z.t += dt; if (z.t > z.o) { zerre.splice(i, 1); continue; }
      z.x += z.vx * dt; z.y += z.vy * dt; z.vy += 26 * dt; var u = z.t / z.o;
      cx.globalAlpha = Math.min(1, u * 6) * (1 - u) * .85; cx.beginPath(); cx.arc(z.x + Math.sin(z.t * 2 + z.f) * 6, z.y, z.r, 0, 6.3); cx.fill();
    }
    cx.globalAlpha = 1;
  }
  function agiz() { var r = kutuIc.getBoundingClientRect(); return { x: r.left + r.width * .5, y: r.top + r.height * .36, g: r.width }; }
  function zerreSac(n) {
    if (sakin) return; var a = agiz(), kok = govde.getBoundingClientRect(); a.x -= kok.left; a.y -= kok.top;
    for (var i = 0; i < n && zerre.length < 90; i++) zerre.push({ x: a.x + (Math.random() - .5) * a.g * .5, y: a.y + 8, vx: (Math.random() - .5) * 90, vy: -60 - Math.random() * 90, r: 1 + Math.random() * 1.8, t: 0, o: 2 + Math.random() * 1.6, f: Math.random() * 6 });
  }

  /* ---------------------------------------------------------------- kare döngüsü: sekme gizliyken durur, yavaş cihazda sadeleşir */
  var onceki = 0, dongu = 0, agir = 0, kare = 0, titre = 0;
  function adim(t) {
    dongu = requestAnimationFrame(adim);
    var ms = t - onceki; onceki = t; if (ms > 250) return;
    kare++; if (kare > 30 && !azalt) { agir += ((ms > 30 ? 1 : 0) - agir) * .02; if (agir > .6) { azalt = true; olc(); } }
    var dt = Math.min(ms, 50) / 1000;
    if (evre !== "bitti") ciz(dt);
    karCiz(dt);
    if (titre) kutuIc.style.transform = "rotate(" + (Math.sin(t * .034) * titre * 1.5).toFixed(2) + "deg) translateY(" + (-Math.abs(Math.sin(t * .017)) * titre * 5).toFixed(1) + "px)";
  }
  function calis() { if (!dongu && !document.hidden && !sakin) { onceki = performance.now(); dongu = requestAnimationFrame(adim); } }
  function dur() { cancelAnimationFrame(dongu); dongu = 0; }

  /* ---------------------------------------------------------------- kura */
  function bekle(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  function gecis(ms, f) { return new Promise(function (r) { var b = performance.now(); (function g(t) { var u = Math.min(1, Math.max(0, (t - b) / ms)); f(u); if (u < 1) requestAnimationFrame(g); else r(); })(b); }); }
  function kartlar() {
    liste.replaceChildren.apply(liste, kisiler(veri.kazananlar).slice(0, 10).map(function (k) { var l = document.createElement("li"), s = document.createElement("div"); l._ad = k.ad; l.appendChild(s); return l; }));
    return Array.prototype.slice.call(liste.children);
  }
  function kartSigdir() { Array.prototype.forEach.call(liste.children, function (l) { if (l.clientWidth) adYaz(l.firstChild, sigdir(l._ad, l.clientWidth - (G < 760 ? 18 : 26), G < 760 ? 17 : 20, G < 760 ? 2 : 3, 1)); }); }
  function sonuc() { var k = kartlar(); evreGec("bitti"); G = sahne.clientWidth; kartSigdir(); adlar.style.display = "none"; $("yeni").classList.remove("acik");
    if (!k.length) { govde.classList.add("bos"); return; }
    kutuIc.parentNode.classList.add("acildi"); k.forEach(function (l) { l.classList.add("cikti"); }); }
  async function kura() {
    var k = kartlar(); evreGec("kura"); $("yeni").classList.remove("acik"); olc();
    var kutu = kutuIc.parentNode;
    if (sakin) {
      await bekle(1200); adlar.style.display = "none"; kutu.classList.add("acildi");
      for (var i = 0; i < k.length; i++) { k[i].animate([{ opacity: 0 }, { opacity: 1 }], { duration: 700 }); k[i].classList.add("cikti"); await bekle(1100); }
      evreGec("bitti"); return;
    }
    await gecis(4200, function (u) { hiz = 1 + 15 * u * u; titre = Math.max(0, u - .25) * 1.33; });
    await gecis(900, function (u) { cek = u * u * (3 - 2 * u); });
    adlar.style.display = "none"; titre = 0; kutuIc.style.transform = "";
    kutu.classList.add("acildi"); zerreSac(26); await bekle(1100);
    for (var n = 0; n < k.length; n++) {
      var l = k[n], r = l.getBoundingClientRect(), s = sahne.getBoundingClientRect(), a = agiz(), dar = G < 760;
      var mx = r.left + r.width / 2, my = r.top + r.height / 2, bx = a.x - mx, by = a.y - my, ox = innerWidth / 2 - mx, oy = Math.min(a.y - (dar ? 60 : 96), s.top + s.height * .52) - my, b = dar ? 1.45 : 1.75;
      var yer = function (x, y, o) { return "translate(" + x + "px," + y + "px) scale(" + o + ")"; };
      l.style.zIndex = 5; zerreSac(8);
      var an = l.animate([{ transform: yer(bx, by, .25), opacity: 0, easing: "cubic-bezier(.2,.8,.25,1)" }, { transform: yer(ox, oy, b), opacity: 1, offset: .32 }, { transform: yer(ox, oy, b), opacity: 1, offset: .68, easing: "cubic-bezier(.5,0,.2,1)" }, { transform: "none", opacity: 1 }], { duration: 1750, fill: "backwards" });
      l.classList.add("cikti"); await an.finished; l.style.zIndex = "";
    }
    await bekle(500); evreGec("bitti");
  }

  /* ---------------------------------------------------------------- yoklama */
  // Veri gelmezse sayfa boş kalmaz: son bilinen liste (bu sekmede saklanır) ya da takvim; sessizce yeniden denenir.
  // Günlük istek kotası çok oyunculu sunucuyla ortak, o yüzden seyrek: 60 sn'de bir; son 60 sn'de ve sonuç beklerken 5 sn'de bir
  // (kuradan 10 dk sonra yine 60 sn); hatada aralık ikiye katlanır (en çok 5 dk); sekme gizliyken ve sonuç gelince hiç.
  var yz = 0, mesgul = false, hata = 0, sonraki = 0, donus = false, bilinmiyor = false, uctan = false, SAKLA = "mm_gift" + (demo || "");
  function bitik() { return evre === "kura" || evre === "bitti"; }
  function yokla(ms) { clearTimeout(yz); sonraki = Date.now() + ms; yz = setTimeout(getir, ms); }
  function aralik() {
    if (demo) return 1000;
    var kalan = Date.parse(evre === "yakinda" ? BASLANGIC : veri.bitis) - Date.now();
    var sik = evre !== "yakinda" && kalan <= 6e4 && kalan > -6e5, ms = (sik ? 5000 : 6e4 + Math.random() * 4000) * Math.pow(2, Math.min(hata, 6));
    if (!hata && !sik && evre !== "yakinda" && kalan > 6e4) ms = Math.min(ms, Math.max(5000, kalan - 6e4));   // son dakikaya geç girme
    if (kalan > 0) ms = Math.min(ms, kalan + 500 + Math.random() * 1500);                                      // tam saatinde bir kez sor
    return Math.min(ms, 3e5);
  }
  function gecerli(d) { return d && /^(yakinda|acik|bitti)$/.test(d.durum) && Array.isArray(d.isimler) && !(Number(d.katilan) > 0 && !d.isimler.length && d.durum === "acik"); }
  function isle(d) {
    var ilk = !uctan, eski = donus; veri = d; donus = false; bilinmiyor = false;
    if (isNaN(Date.parse(veri.bitis))) veri.bitis = BITIS;
    var kazanan = kisiler(d.kazananlar).length;
    if (d.durum === "bitti" && (kazanan || !(Number(d.katilan) > 0))) {
      // sayfa açık beklerken bittiyse kura oynar; sonradan giren ya da gizli sekmeden dönen doğrudan sonucu görür; hiç katılan yoksa sade bitiş
      if (kazanan && !ilk && !eski) kura(); else sonuc();
      return;
    }
    var bekliyor = d.durum === "bitti" || (d.durum === "acik" && Date.now() - Date.parse(veri.bitis) > 3500);
    var erken = d.durum === "yakinda" && Date.now() < Date.parse(BASLANGIC);
    if (d.durum === "yakinda" && !erken) bilinmiyor = true;
    evreGec(erken ? "yakinda" : bekliyor ? "bekle" : "acik");
    adlariIsle(d, !Object.keys(bilinen).length); evreYaz();
  }
  // uçtan yanıt gelene kadar (ya da gelmezse) gösterilen: bu sekmede saklı son liste, yoksa takvim
  function eldeki() {
    var s = null; try { s = JSON.parse(sessionStorage.getItem(SAKLA)); } catch (e) { /* yok */ }
    isle(gecerli(s) ? s : yerelDurum());
    if (!gecerli(s)) { bilinmiyor = true; evreYaz(); }    // liste bilinmiyor: "ilk sen ol" deme
  }
  function getir() {
    clearTimeout(yz);
    if (mesgul || document.hidden || bitik()) return;
    mesgul = true;
    durumAl().then(function (d) {
      if (!gecerli(d)) throw new Error("veri");
      hata = 0; isle(d); uctan = true;
      try { sessionStorage.setItem(SAKLA, JSON.stringify({ durum: d.durum, bitis: d.bitis, katilan: d.katilan, isimler: d.isimler.slice(0, 200), kazananlar: d.kazananlar })); } catch (e) { /* saklanmazsa da olur */ }
    }).catch(function () {
      hata++;
      if (!veri) eldeki();
    }).finally(function () { mesgul = false; if (!bitik()) yokla(aralik()); });
  }
  document.addEventListener("visibilitychange", function () {
    if (document.hidden) { clearTimeout(yz); dur(); return; }
    calis(); saniye(); if (mesgul || bitik()) return;
    if (Date.now() >= sonraki) { donus = true; getir(); } else yokla(sonraki - Date.now());
  });
  var oz = 0; addEventListener("resize", function () { clearTimeout(oz); oz = setTimeout(function () { olc(); }, 150); });
  setInterval(function () { if (!document.hidden) { saniye(); if (sakin && canli() && kuyruk.length && ++degisZ > 3) { degisZ = 0; degistir(kuyruk.shift()); } if (sakin && canli()) ciz(0); } }, 1000);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { yuva.forEach(function (y) { if (y.kim) sigAd(y); }); kartSigdir(); });

  yaz(); if (!demo) eldeki(); getir(); calis();
})();
