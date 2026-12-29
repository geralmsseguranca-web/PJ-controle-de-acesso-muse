/* PJ Controle de Acesso — service worker do PWA do morador (v1.49.18).
   Rede primeiro (o sistema é ao vivo); cache só como reserva offline da tela.
   Push: quando um servidor de push (VAPID) enviar, mostra a notificação mesmo
   com o aplicativo fechado. A chave privada nunca fica no cliente. */
var CACHE = "pj-controle-v1.49.18";
var ESSENCIAIS = ["./", "./index.html", "./manifest.webmanifest", "./icon-192.png", "./icon-512.png"];
self.addEventListener("install", function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) { return c.addAll(ESSENCIAIS); }).then(function () { return self.skipWaiting(); }).catch(function () { return self.skipWaiting(); }));
});
self.addEventListener("activate", function (e) {
  e.waitUntil(caches.keys().then(function (ks) {
    return Promise.all(ks.filter(function (k) { return k !== CACHE; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});
self.addEventListener("fetch", function (e) {
  if (e.request.method !== "GET") return;
  var url = new URL(e.request.url);
  if (url.origin !== self.location.origin) return; /* Firebase e demais serviços: direto na rede */
  e.respondWith(
    fetch(e.request).then(function (r) {
      if (!r.ok) { /* erro do servidor não vai para o cache */
        return caches.match(e.request).then(function (c) { return c || r; });
      }
      var copia = r.clone();
      caches.open(CACHE).then(function (c) { c.put(e.request, copia); }).catch(function () {});
      return r;
    }).catch(function () {
      return caches.match(e.request).then(function (r) { return r || (e.request.mode === "navigate" ? caches.match("./index.html") : Response.error()); });
    })
  );
});
self.addEventListener("push", function (e) {
  var d = {};
  try { d = e.data ? e.data.json() : {}; } catch (x) { d = { body: e.data ? e.data.text() : "" }; }
  var titulo = d.title || "📦 Encomenda na portaria";
  e.waitUntil(self.registration.showNotification(titulo, {
    body: d.body || "Você tem uma encomenda aguardando retirada.",
    icon: "icon-192.png",
    badge: "icon-192.png",
    tag: d.tag || "pj-encomenda",
    data: { url: d.url || "./index.html" }
  }));
});
self.addEventListener("notificationclick", function (e) {
  e.notification.close();
  var alvo = (e.notification.data && e.notification.data.url) || "./index.html";
  e.waitUntil(clients.matchAll({ type: "window", includeUncontrolled: true }).then(function (cs) {
    for (var i = 0; i < cs.length; i++) { if ("focus" in cs[i]) return cs[i].focus(); }
    return clients.openWindow(alvo);
  }));
});
