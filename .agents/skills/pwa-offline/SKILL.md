---
name: pwa-offline
description: Правила PWA для Tactum на GitHub Pages. Использовать перед правкой манифеста, service worker, иконок, base path и деплоя.
---

# Навык: PWA и офлайн на GitHub Pages

## База

- Приложение живёт по пути `/tactum/`. `vite.config.ts`: `base: "/tactum/"`. В манифесте `start_url` и `scope` - `/tactum/`.
- `vite-plugin-pwa`: `registerType: "autoUpdate"`, `injectRegister: "auto"`. SW собирается только в `vite build`, в dev не мешает.
- Все ассеты, включая wav-сэмплы, попадают в precache (`globPatterns`). Сетевых запросов после загрузки нет, поэтому стратегия только cache-first.
- Обновление: новая версия ставится при следующем открытии, открытая вкладка не ломается. Не включать `skipWaiting` вслепую, если появится состояние, которое нельзя терять.

## Манифест

- `name`: "Tactum: Precision Metronome", `short_name`: "Tactum".
- `display`: "standalone", `theme_color` и `background_color` совпадают с фоном тёмной темы.
- Иконки: 192 и 512 PNG, плюс `purpose: "maskable"` для Android. SVG только дополнительно, основными считать PNG.
- Метатеги iOS: `apple-mobile-web-app-capable`, `apple-mobile-web-app-status-bar-style`, `apple-touch-icon`.
- Установка должна проходить из Lighthouse PWA (installable).

## Проверка

- После `npm run build && npm run preview`: открыть `/tactum/`, дождаться активации SW, перейти в offline в DevTools, перезагрузить - приложение грузится из кэша.
- SW регистрируется без ошибок в консоли, `manifest.webmanifest` доступен по своему пути с учётом base.
- Прямые ссылки на `/tactum/` отдают index (SPA fallback не нужен, маршрутов нет).
- Кэш версий: после деплоя старый клиент получает новую версию при следующем открытии; проверить `git log` деплоя и номер сборки.
