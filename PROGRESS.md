# PROGRESS.md - журнал состояния

> Внешняя память между сессиями. Новая запись сверху.

## 2026-12-11. Атомарный UI и тесты компонентов

- `app.tsx` теперь только состояние и композиция. Разметка в `src/ui/components/` (TopBar, BeatOrbs, TempoWheel, TempoDisplay, StepButtons, SettingsCapsules, Transport, IconButton, icons), поведение в `src/ui/hooks/` (useTapTempo, useHoldRepeat, useKeyboardControls), чистые функции в `src/ui/lib/` (tempo, pattern, wheel).
- Тесты: чистая логика (tap tempo, акценты, мены, геометрия колеса, drag) в 3 файлах; компоненты - рендер и события на `happy-dom`; smoke `App` проверяет смену размера, стрелки и старт/стоп. Всего 55 тестов в 11 файлах.
- Правило "сначала тест" и структура UI закреплены в `AGENTS.md`; `happy-dom` записан в `SPEC.md`.
- По ревью: generation-токен в `ClickScheduler` не даёт задвоить интервал при start/stop/start во время `resume()`; ошибка старта пишется в консоль и освобождает Wake Lock; кнопка STOP больше не пересоздаётся каждый такт, фокус не теряется (проверено в Chromium). Цель нажатия `.popover-option` поднята до 44 px.
- В браузере проверено: смена метра, стрелки, старт/стоп, фокус на STOP после нескольких тактов, ошибок консоли нет.
- Не сделано: баннер ошибки старта в UI (T-06), e2e T-11, троттлинг таймеров в Safari/Firefox не проверен (в Chrome звучащая страница не троттлится), диапазон 20-300 в SPEC против 30-250 в коде, сброс счётчика долей при смене размера (REQ-03).
- Следующий шаг: T-01 или T-04.

## 2026-12-11. Звук, Wake Lock, PWA

- `src/hooks/useMetronomeAudio.ts` переписан: `ClickScheduler` на `AudioContext.currentTime`, окно 100 мс, шаг 25 мс, без `setTimeout` для расчёта звука.
- Тембры Wood, Pulse, Click синтезом: осциллятор + gain-огибающая, акцент выше и громче, поддоля тише. Смена тембра и bpm на ходу без перезапуска.
- `stop()` гасит осцилляторы, таймеры UI и очередь; после троттлинга фона планировщик перескакивает к `currentTime`, а не проигрывает пропуски.
- Wake Lock: запрос на старте, release на стопе и в фоне, повторный запрос при возврате. Тумблер в шапке подключён к хуку.
- PWA: иконки 192/512/maskable из favicon, manifest, `%BASE_URL%` для favicon и apple-touch-icon, theme/background `#09090b`. Офлайн-перезагрузка и installability проверены вручную в Chromium.
- Тесты: 10 в `useMetronomeAudio.test.ts` (интервалы, смена bpm без дрейфа, поддоли, акценты, стоп, троттлинг).
- Гейты: typecheck, lint, test, build зелёные. E2E не запускался: спек T-11 ещё нет.
- Не сделано: T-01 (отдельный `timing.ts`), mute/volume в UI, tap tempo по SPEC, i18n.
- Следующий шаг: T-01 или T-04.

## 2026-12-11. Кинетический мобильный интерфейс (Circular & Kinetic UI) и хук `useMetronomeAudio`

- Реализован мобильный интерфейс (`100dvh`, `overscroll-none`, `select-none`) в `src/ui/app.tsx` и `src/styles/tokens.css` по дизайн-спецификации владельца проекта.
- Палитра и токены переведены на `#09090B` (фон), `rgba(20, 20, 24, 0.8)` (стеклянные поверхности с рамкой `1px solid rgba(255, 255, 255, 0.08)`), `#FAFAFA` / `#71717A` (текст) и `#FF5500` (акцент со свечением).
- Верхняя зона: топ-бар с переключателями `Wake Lock` и `Screen Pulse` (периферийная виньетка на сильную долю), ряд `Beat Orbs` с переключением акцента каждой доли (`strong` -> `normal` -> `mute`) и вспышкой `scale-125`.
- Центральная зона: SVG-колесо регулятора темпа (30-250 BPM) с вращением через `Math.atan2` и накоплением дельты угла, расходящейся волной на каждый бит, индикатором BPM (`76px`, `tabular-nums`), итальянским названием темпа (`LARGO`..`PRESTO`), кнопками `-`/`+` с удержанием и 3 кнопками-капсулами (`Meter`, `Sub`, `Tone`).
- Нижняя зона: кнопка `TAP` (35% ширины, микро-волна, среднее по 4 нажатиям) и кнопка `START / STOP` (65% ширины).
- Создан изолированный хук `src/hooks/useMetronomeAudio.ts` (`start`, `stop`, `setBpm`, `setSubdivision`, `setSoundType`) с рабочим таймером анимации и модульными тестами `src/hooks/useMetronomeAudio.test.ts`.
- Обновлена документация в `docs/design.md`, `SPEC.md`, `PLAN.md`, `README.md`.
- Гейты проверены: `typecheck`, `lint`, `test`, `build`.

## 2026-12-11. Инициализация окружения

- Создан каркас: `AGENTS.md`, `SPEC.md` (черновик), `PLAN.md` (T-01..T-14), `opencode.json` (plan, build, reviewer, designer, design-refiner), `ralph.sh`, `docs/guardrails.md`, `docs/design.md` (заглушка).
- Скиллы: `code-review`, `web-audio-timing`, `pwa-offline`.
- Каркас приложения: Vite + Preact + TS, ESLint, Vitest, Playwright, vite-plugin-pwa, base path `/tactum/`.
- CI: гейты, e2e (когда есть спеки), деплой на GitHub Pages из `main`.
- Гейты проверены локально: typecheck, lint, test, build.
- Не сделано: рабочий код метронома, иконки PWA, тема (ждёт промт владельца).
- Следующий шаг: T-01.
