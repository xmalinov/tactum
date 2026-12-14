# Tactum: Precision Metronome

Бесплатный PWA-метроном. Точный тайминг, офлайн, два языка, установка на домашний экран.

Сайт: https://xmalinov.github.io/tactum/

## Разработка

```bash
npm ci
npm run dev
```

Гейты перед коммитом:

```bash
npm run typecheck
npm run lint
npm test
npm run build
npx playwright install chromium   # один раз
npm run test:e2e
```

## Структура

- `SPEC.md` - требования, источник истины.
- `PLAN.md` - план задач, `PROGRESS.md` - журнал состояния.
- `docs/design.md` - спецификация визуального стиля Circular & Kinetic UI и архитектуры экрана.
- `src/ui/app.tsx` - композиция экрана: состояние, обработчики, сборка зон.
- `src/ui/components/` - TopBar, BeatOrbs, TempoWheel, TempoDisplay, StepButtons, SettingsCapsules, Transport, IconButton.
- `src/ui/hooks/` - поведение интерфейса: tap tempo, удержание кнопок, клавиатура.
- `src/ui/lib/` - чистые функции: темпы, паттерн долей, геометрия колеса.
- `src/hooks/useMetronomeAudio.ts` - `ClickScheduler` на `AudioContext.currentTime`, синтез Wood/Pulse/Click, сэмплы тембра Sample, Wake Lock.
- `public/audio/` - встроенные сэмплы кликов: `PrimaryClick.wav` (акцент) и `SecondaryClick.wav` (обычный клик).
- `src/styles/tokens.css` - CSS-токены палитры `#09090B` / `#FF5500` и кинетические анимации.
- `public/icons/` - иконки PWA 192/512 и maskable.
- `AGENTS.md` - правила работы ИИ-агентов, гейты, протокол итерации.
- `opencode.json` - агенты OpenCode: plan, build, reviewer, designer, design-refiner.
- `ralph.sh` - автономный цикл по `PLAN.md` (запуск из Git Bash или WSL, логи в `.ralph-logs/`); ручные задачи T-12 и T-14 в цикл не входят.
- `docs/guardrails.md` - журнал тупиков.

Тесты лежат рядом с кодом: чистая логика в node, компоненты Preact в `happy-dom`. Правило "сначала тест" описано в `AGENTS.md`.

## Деплой

Пуш в `main` запускает CI и публикацию на GitHub Pages. В настройках репозитория источник Pages должен быть "GitHub Actions".

## Лицензия

MIT, см. `LICENSE`.
