#!/usr/bin/env bash
set -euo pipefail

# Автономный цикл (Ralph Loop) для OpenCode. Запускать из Git Bash или WSL.
# Каждая итерация - новый процесс с чистым контекстом: состояние живёт в файлах и git.
MAX_ITERATIONS=${MAX_ITERATIONS:-15}
AGENT_NAME=${AGENT_NAME:-"build"}
SLEEP_SECONDS=${SLEEP_SECONDS:-2}
MAX_NO_PROGRESS=${MAX_NO_PROGRESS:-3}
ITERATION_TIMEOUT=${ITERATION_TIMEOUT:-1800}

cd "$(dirname "$0")"

LOG_DIR=".ralph-logs"
RUN_ID=$(date '+%Y%m%d-%H%M%S')

if ! git rev-parse --is-inside-work-tree >/dev/null 2>&1; then
  echo "Каталог не является git-репозиторием."
  exit 1
fi

if [ ! -f PLAN.md ] || [ ! -f AGENTS.md ]; then
  echo "Не найдены PLAN.md или AGENTS.md."
  exit 1
fi

if [ -n "$(git status --porcelain)" ]; then
  echo "Рабочее дерево не чистое. Закоммитьте или уберите лишние изменения перед запуском цикла."
  exit 1
fi

mkdir -p "$LOG_DIR"

PROMPT="Выполни ровно одну следующую незавершенную задачу из PLAN.md строго по протоколу из AGENTS.md. Если все задачи в PLAN.md отмечены [x], выведи слово DONE_ALL_TASKS и заверши работу."

count_done_tasks() {
  grep -Ec '^[[:space:]]*- \[[xX]\]' PLAN.md || true
}

has_open_tasks() {
  grep -Eq '^[[:space:]]*- \[ \]' PLAN.md
}

run_opencode() {
  local prompt="$1"
  if command -v timeout >/dev/null 2>&1; then
    timeout "$ITERATION_TIMEOUT" opencode run --agent "$AGENT_NAME" --archived --auto "$prompt"
  elif command -v gtimeout >/dev/null 2>&1; then
    gtimeout "$ITERATION_TIMEOUT" opencode run --agent "$AGENT_NAME" --archived --auto "$prompt"
  else
    echo "timeout/gtimeout не найден: итерация выполняется без ограничения по времени."
    opencode run --agent "$AGENT_NAME" --archived --auto "$prompt"
  fi
}

echo "Запуск автономного цикла OpenCode: итераций не больше $MAX_ITERATIONS, агент $AGENT_NAME, таймаут итерации ${ITERATION_TIMEOUT} с"
echo "Логи: $LOG_DIR/$RUN_ID-iter-*.log"

no_progress=0

for ((i=1; i<=MAX_ITERATIONS; i++)); do
  echo ""
  echo "--------------------------------------------------"
  echo "Итерация $i из $MAX_ITERATIONS ($(date '+%Y-%m-%d %H:%M:%S'))"
  echo "--------------------------------------------------"

  if ! has_open_tasks; then
    echo "В PLAN.md не осталось незавершенных задач."
    exit 0
  fi

  BEFORE=$(git rev-parse --verify HEAD 2>/dev/null || echo "no-commit")
  DONE_BEFORE=$(count_done_tasks)
  LOG_FILE="$LOG_DIR/$RUN_ID-iter-$i.log"

  set +e
  run_opencode "$PROMPT" 2>&1 | tee "$LOG_FILE"
  rc=${PIPESTATUS[0]}
  set -e

  if [ "$rc" -ne 0 ]; then
    if [ "$rc" -eq 124 ]; then
      echo "Итерация прервана по таймауту ($ITERATION_TIMEOUT с). Лог: $LOG_FILE"
    else
      echo "opencode run завершился с кодом $rc. Лог: $LOG_FILE"
    fi
  fi

  if [ "$rc" -eq 0 ] && grep -q "DONE_ALL_TASKS" "$LOG_FILE" && ! has_open_tasks; then
    echo ""
    echo "Агент подтвердил выполнение всех задач из PLAN.md."
    exit 0
  fi

  AFTER=$(git rev-parse --verify HEAD 2>/dev/null || echo "no-commit")
  DONE_AFTER=$(count_done_tasks)

  # Прогресс засчитывается только при новом коммите и закрытой задаче [x]:
  # WIP-коммит или коммит без закрытой задачи не должен сбрасывать лимит.
  if [ "$BEFORE" != "$AFTER" ] && [ "$DONE_AFTER" -gt "$DONE_BEFORE" ]; then
    no_progress=0
  else
    no_progress=$((no_progress + 1))
    echo "Прогресса нет: новый коммит и закрытая задача [x] не зафиксированы ($no_progress из $MAX_NO_PROGRESS)."
    if [ "$no_progress" -ge "$MAX_NO_PROGRESS" ]; then
      mkdir -p docs
      {
        echo ""
        echo "### $(date '+%Y-%m-%d %H:%M'). Цикл остановлен: $no_progress итераций без прогресса"
        echo "- Лог последней итерации: $LOG_FILE"
        echo "- В PLAN.md могла остаться невыполненная задача, смотрите PROGRESS.md и последнюю сессию."
        echo "- Что проверяли и почему не вышло: допишите вручную после разбора."
      } >> docs/guardrails.md
      exit 1
    fi
  fi

  if [ "$i" -lt "$MAX_ITERATIONS" ]; then
    sleep "$SLEEP_SECONDS"
  fi
done

echo ""
echo "Достигнут лимит итераций ($MAX_ITERATIONS). Смотрите PROGRESS.md и docs/guardrails.md."
exit 1
