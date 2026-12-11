#!/usr/bin/env bash
set -euo pipefail

# Автономный цикл (Ralph Loop) для OpenCode. Запускать из Git Bash или WSL.
# Каждая итерация - новый процесс с чистым контекстом: состояние живёт в файлах и git.
MAX_ITERATIONS=${MAX_ITERATIONS:-15}
AGENT_NAME=${AGENT_NAME:-"build"}
SLEEP_SECONDS=${SLEEP_SECONDS:-2}
# Три итерации без коммита означают, что модель повторяет одну и ту же попытку.
MAX_NO_PROGRESS=${MAX_NO_PROGRESS:-3}

cd "$(dirname "$0")"

PROMPT="Выполни ровно одну следующую незавершенную задачу из PLAN.md строго по протоколу из AGENTS.md. Если все задачи в PLAN.md отмечены [x], выведи слово DONE_ALL_TASKS и заверши работу."

echo "Запуск автономного цикла OpenCode: итераций не больше $MAX_ITERATIONS, агент $AGENT_NAME"

no_progress=0

for ((i=1; i<=MAX_ITERATIONS; i++)); do
  echo ""
  echo "--------------------------------------------------"
  echo "Итерация $i из $MAX_ITERATIONS ($(date '+%Y-%m-%d %H:%M:%S'))"
  echo "--------------------------------------------------"

  if ! grep -q "\- \[ \]" PLAN.md 2>/dev/null; then
    echo "В PLAN.md не осталось незавершенных задач."
    exit 0
  fi

  BEFORE=$(git rev-parse --verify HEAD 2>/dev/null || echo "no-commit")

  OUTPUT_FILE=$(mktemp)
  if ! opencode run --agent "$AGENT_NAME" --archived --auto "$PROMPT" | tee "$OUTPUT_FILE"; then
    echo "OpenCode завершился с ошибкой на итерации $i."
    rm -f "$OUTPUT_FILE"
    exit 1
  fi

  if grep -q "DONE_ALL_TASKS" "$OUTPUT_FILE"; then
    echo "Агент подтвердил выполнение всех задач из PLAN.md."
    rm -f "$OUTPUT_FILE"
    exit 0
  fi

  AFTER=$(git rev-parse --verify HEAD 2>/dev/null || echo "no-commit")
  if [ "$BEFORE" = "$AFTER" ]; then
    no_progress=$((no_progress + 1))
    echo "Нового коммита нет ($no_progress из $MAX_NO_PROGRESS)."
    if [ "$no_progress" -ge "$MAX_NO_PROGRESS" ]; then
      {
        echo ""
        echo "### $(date '+%Y-%m-%d %H:%M'). Цикл остановлен: $no_progress итераций без коммита"
        echo "- В PLAN.md могла остаться невыполненная задача, смотрите PROGRESS.md и последнюю сессию."
        echo "- Что проверяли и почему не вышло: допишите вручную после разбора."
      } >> docs/guardrails.md
      rm -f "$OUTPUT_FILE"
      exit 1
    fi
  else
    no_progress=0
  fi

  rm -f "$OUTPUT_FILE"
  sleep "$SLEEP_SECONDS"
done

echo ""
echo "Достигнут лимит итераций ($MAX_ITERATIONS). Смотрите PROGRESS.md и docs/guardrails.md."
exit 1
