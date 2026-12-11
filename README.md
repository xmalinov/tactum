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
- `AGENTS.md` - правила работы ИИ-агентов, гейты, протокол итерации.
- `opencode.json` - агенты OpenCode: plan, build, reviewer, designer, design-refiner.
- `docs/guardrails.md` - журнал тупиков.

## Деплой

Пуш в `main` запускает CI и публикацию на GitHub Pages. В настройках репозитория источник Pages должен быть "GitHub Actions".

## Лицензия

MIT, см. `LICENSE`.
