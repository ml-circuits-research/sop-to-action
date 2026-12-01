#!/usr/bin/env bash
# run-worker.sh — lansează un worker DeepSeek (vibe -p) care supraviețuiește erorilor
# tranzitorii de API (502/520/timeout). La fiecare eșec relansează cu backoff;
# worker-ul își scrie progresul în .tasks/<task>.progress.md și relansarea
# îi spune explicit să îl citească și să continue de unde a rămas.
#
# Usage: tools/dev/run-worker.sh .tasks/deepseek-<name>.md [max-attempts]
set -u
TASK_FILE="${1:?usage: run-worker.sh .tasks/<name>.md [max-attempts]}"
MAX_ATTEMPTS="${2:-6}"
MAX_TURNS="${3:-40}"
WORKDIR="$(cd "$(dirname "$0")/../.." && pwd)"
cd "$WORKDIR"

[ -f "$TASK_FILE" ] || { echo "task not found: $TASK_FILE" >&2; exit 2; }
PROGRESS_FILE="${TASK_FILE%.md}.progress.md"

attempt=1
while [ "$attempt" -le "$MAX_ATTEMPTS" ]; do
  echo "[run-worker] attempt $attempt/$MAX_ATTEMPTS for $TASK_FILE (progress: $PROGRESS_FILE)"
  vibe -p "Your full task is in ${TASK_FILE} — read it first, then execute it exactly. IMPORTANT: if ${PROGRESS_FILE} exists, read it FIRST — a previous run may have been interrupted; verify the current state of the files/tree against it, then resume from the first unfinished step instead of redoing completed work. As you complete each step, update ${PROGRESS_FILE} with a checklist of steps marked done/pending so an interrupted run can resume. Do not git commit; the supervisor commits." \
    --model deepseek-v4-1-flash-1017 --auto-approve --max-turns "$MAX_TURNS" --output text \
    --workdir "$WORKDIR" 2>&1 | tail -80
  rc=${PIPESTATUS[0]}
  if [ "$rc" -eq 0 ]; then
    echo "[run-worker] attempt $attempt finished OK"
    exit 0
  fi
  echo "[run-worker] attempt $attempt exited rc=$rc — likely transient API error; relaunching"
  attempt=$((attempt + 1))
  sleep $((attempt * 20))
done
echo "[run-worker] giving up after $MAX_ATTEMPTS attempts for $TASK_FILE" >&2
exit 1
