const CACHE = "py3-handbook-v3";
const ASSETS = [
  "./", "./index.html", "./styles.css", "./app.js", "./manifest.webmanifest",
  "./data/lessons.js",
  "./assets/icons/icon-180.png", "./assets/icons/icon-192.png", "./assets/icons/icon-512.png",
  "./assets/images/hero.webp",
  "./assets/images/tstring.webp", "./assets/images/lazy-import.webp",
  "./assets/images/comprehension-unpack.webp", "./assets/images/frozendict.webp",
  "./assets/images/sentinel.webp", "./assets/images/typeddict-closed.webp",
  "./assets/images/except-finally.webp", "./assets/images/deferred-annotations.webp",
  "./assets/images/match-case.webp", "./assets/images/union-generics.webp",
  "./assets/images/exception-group.webp", "./assets/images/fstring.webp",
  "./assets/images/generics-type.webp", "./assets/images/task-group.webp",
  "./assets/images/self-override.webp", "./assets/images/dataclass-slots.webp",
  "./assets/images/walrus-merge.webp", "./assets/images/generator.webp",
  "./assets/images/context-manager.webp", "./assets/images/decorator-cache.webp",
  "./assets/images/bas-variables.webp", "./assets/images/bas-numbers.webp",
  "./assets/images/bas-string.webp", "./assets/images/bas-list.webp",
  "./assets/images/bas-tuple.webp", "./assets/images/bas-dict.webp",
  "./assets/images/bas-set.webp", "./assets/images/bas-if.webp",
  "./assets/images/bas-loop.webp", "./assets/images/bas-function.webp",
  "./assets/images/bas-class.webp", "./assets/images/bas-exception.webp",
  "./assets/images/bas-module.webp",
  "./assets/images/lib-pathlib.webp", "./assets/images/lib-json.webp",
  "./assets/images/lib-datetime.webp", "./assets/images/lib-collections.webp",
  "./assets/images/lib-itertools.webp", "./assets/images/lib-re.webp",
  "./assets/images/lib-logging.webp", "./assets/images/lib-sqlite3.webp",
  "./assets/images/lib-requests.webp", "./assets/images/lib-numpy.webp",
  "./assets/images/lib-pandas.webp", "./assets/images/lib-pydantic.webp",
  "./assets/images/lib-pytest.webp", "./assets/images/lib-fastapi.webp",
  "./assets/images/lib-rich.webp"
];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((keys) =>
    Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))
  ).then(() => self.clients.claim()));
});
self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET") return;
  e.respondWith(caches.match(e.request).then((hit) => hit || fetch(e.request)));
});
