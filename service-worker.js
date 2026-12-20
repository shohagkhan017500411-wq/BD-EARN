
const CACHE_NAME = "bd-earn-pwa-v2";

const APP_FILES = [
  "./",
  "./index.html",
  "./manifest.json"
];

self.addEventListener("install", event => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => cache.addAll(APP_FILES))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", event => {
  event.waitUntil(
    caches.keys()
      .then(keys =>
        Promise.all(
          keys
            .filter(key => key !== CACHE_NAME)
            .map(key => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

// Incoming meeting push notification
self.addEventListener("push", event => {
  let data = {};

  try {
    data = event.data ? event.data.json() : {};
  } catch (error) {
    data = {};
  }

  const meetingCode = String(data.meetingCode || "");
  const target = new URL(
    data.url || "./meeting.html",
    self.location.origin
  );

  if (meetingCode) {
    target.searchParams.set("code", meetingCode);
  }

  event.waitUntil(
    self.registration.showNotification(
      data.title || "BD EARN – Meeting Call",
      {
        body: data.body || "আপনার মিটিং শুরু হয়েছে।",
        icon: "./bd-earn-512.png",
        badge: "./bd-earn-512.png",
        tag: "bd-earn-meeting-" + (meetingCode || "call"),
        renotify: true,
        requireInteraction: true,
        vibrate: [500, 300, 500, 300, 800],
        actions: [
          { action: "accept", title: "ACCEPT" },
          { action: "decline", title: "DECLINE" }
        ],
        data: {
          url: target.href
        }
      }
    )
  );
});

// Accept / Decline buttons
self.addEventListener("notificationclick", event => {
  event.notification.close();

  if (event.action === "decline") {
    return;
  }

  const targetUrl =
    event.notification.data?.url ||
    new URL("./meeting.html", self.location.origin).href;

  event.waitUntil(
    (async () => {
      const windows = await self.clients.matchAll({
        type: "window",
        includeUncontrolled: true
      });

      for (const client of windows) {
        if ("focus" in client) {
          await client.navigate(targetUrl);
          return client.focus();
        }
      }

      return self.clients.openWindow(targetUrl);
    })()
  );
});

// Normal website caching
self.addEventListener("fetch", event => {
  const request = event.request;
  const url = new URL(request.url);

  if (request.method !== "GET") return;
  if (url.origin !== self.location.origin) return;
  if (url.pathname.includes("/api/")) return;

  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request)
        .then(response => {
          const copy = response.clone();

          caches.open(CACHE_NAME)
            .then(cache => cache.put("./index.html", copy));

          return response;
        })
        .catch(() => caches.match("./index.html"))
    );

    return;
  }

  event.respondWith(
    caches.match(request)
      .then(cached => cached || fetch(request))
  );
});
