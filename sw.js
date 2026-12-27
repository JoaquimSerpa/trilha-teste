/* Offline do aplicativo (item 6, 27/12/2026).
   Estrategia: rede primeiro, copia guardada como reserva.
   - Com internet, a pagina sempre vem nova da rede e a copia
     guardada e atualizada na mesma visita. Versao velha nao
     fica presa: nao existe caminho que sirva a copia guardada
     tendo rede.
   - Sem internet, abre a ultima copia guardada da pagina, que
     ja traz as 220 questoes dentro dela.
   - So pedidos do mesmo endereco entram aqui. Conta, nuvem e
     Firebase sao de outro endereco e passam direto, sem cache
     e sem interceptacao.
   - O progresso da pessoa fica guardado no aparelho, fora
     deste cache: atualizar o aplicativo nao apaga progresso.
   Ao publicar versao nova, trocar o numero da versao abaixo
   limpa as copias antigas na ativacao. */
var VERSAO = "trilha-teste-v3";
var COPIA = VERSAO + "-copia";
var GUARDAR = ["./", "./manifest.webmanifest",
  "./icone-app.svg", "./icone-app-maskable.svg"];

self.addEventListener("install", function (evento) {
  evento.waitUntil(
    caches.open(COPIA).then(function (cache) {
      return Promise.all(GUARDAR.map(function (url) {
        return fetch(url, { cache: "reload" }).then(function (resposta) {
          if (resposta.ok) return cache.put(url, resposta);
        }).catch(function () {});
      }));
    }).then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener("activate", function (evento) {
  evento.waitUntil(
    caches.keys().then(function (nomes) {
      return Promise.all(nomes.map(function (nome) {
        if (nome !== COPIA) return caches.delete(nome);
      }));
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener("fetch", function (evento) {
  var pedido = evento.request;
  if (pedido.method !== "GET") return;
  var url = new URL(pedido.url);
  if (url.origin !== self.location.origin) return;
  evento.respondWith(
    fetch(pedido).then(function (resposta) {
      if (resposta.ok) {
        var copia = resposta.clone();
        var chave = pedido.mode === "navigate" ? "./" : pedido;
        caches.open(COPIA).then(function (cache) {
          cache.put(chave, copia);
        }).catch(function () {});
      }
      return resposta;
    }).catch(function () {
      return caches.open(COPIA).then(function (cache) {
        return cache.match(pedido.mode === "navigate" ? "./" : pedido,
          { ignoreSearch: true });
      }).then(function (guardada) {
        if (guardada) return guardada;
        return new Response(
          "Sem internet e ainda sem copia guardada neste aparelho. " +
          "Abra o aplicativo uma vez com internet para guardar a copia.",
          { status: 503, headers: { "Content-Type": "text/plain; charset=utf-8" } });
      });
    })
  );
});
