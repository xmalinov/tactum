# PROGRESS.md - журнал состояния

> Внешняя память между сессиями. Новая запись сверху.

## 2026-12-11. Инициализация окружения

- Создан каркас: `AGENTS.md`, `SPEC.md` (черновик), `PLAN.md` (T-01..T-14), `opencode.json` (plan, build, reviewer, designer, design-refiner), `ralph.sh`, `docs/guardrails.md`, `docs/design.md` (заглушка).
- Скиллы: `code-review`, `web-audio-timing`, `pwa-offline`.
- Каркас приложения: Vite + Preact + TS, ESLint, Vitest, Playwright, vite-plugin-pwa, base path `/tactum/`.
- CI: гейты, e2e (когда есть спеки), деплой на GitHub Pages из `main`.
- Гейты проверены локально: typecheck, lint, test, build.
- Не сделано: рабочий код метронома, иконки PWA, тема (ждёт промт владельца).
- Следующий шаг: T-01.
