#!/bin/bash
# 교무실·수업노트 로컬 실서버 시험을 한 번에: 개발 서버 기동 → 흐름 E2E → 시안 구조·클릭 판정(S14) → 서버 종료.
# D-EDU 는 개발 서버를 한 번에 한 대만 둔다(/mnt/hdd/.cache-114/dedu-devserver-rule.md). 반드시 이렇게 실행한다:
#   flock -w 3600 /mnt/hdd/.cache-114/dedu-devserver.lock bash scripts/run-local-studyroom.sh
# 환경: MVPH_TEACHER_EMAIL, MVPH_STUDENT_EMAIL, MVPH_PASSWORD (mvph-staging-smoke.env 를 set -a 로 읽어 둔다)
#   FLOW_OUT(캡처·증거 줄 폴더), LOGDIR, S14_DIR(.goal/accept 폴더), PORT(기본 3099)
set -u
cd "$(dirname "$0")/.."
PORT="${PORT:-3099}"
LOGDIR="${LOGDIR:-/tmp/studyroom-local}"
FLOW_OUT="${FLOW_OUT:-$LOGDIR/local-flow}"
mkdir -p "$LOGDIR" "$FLOW_OUT"
export NEXT_PUBLIC_MVPH_SHELL=on NEXT_PUBLIC_MVPH_SLICE1=on MVP_H_EVIDENCE_PHASE=on
export NEXT_PUBLIC_BACKEND_API_URL=https://apidev.hongong.today/api BACKEND_API_URL=https://apidev.hongong.today/api

npx next dev --turbopack --hostname 127.0.0.1 --port "$PORT" > "$LOGDIR/dev.log" 2>&1 &
SERVER_PID=$!
echo "서버 기동 $(date +%H:%M:%S) pid=$SERVER_PID port=$PORT"
cleanup() {
  # 서버 프로세스 트리를 pid 로 내린다.
  for child in $(pgrep -P "$SERVER_PID" 2>/dev/null); do
    for grand in $(pgrep -P "$child" 2>/dev/null); do kill "$grand" 2>/dev/null; done
    kill "$child" 2>/dev/null
  done
  kill "$SERVER_PID" 2>/dev/null
  echo "서버 종료 $(date +%H:%M:%S) pid=$SERVER_PID"
}
trap cleanup EXIT

timeout 600 bash -c "until grep -q 'Ready' '$LOGDIR/dev.log'; do sleep 2; done" || { echo "서버가 안 떴다"; exit 3; }
# 첫 요청이 컴파일 대기로 시간 초과 나지 않게 데운다.
for p in login dashboard/teacher study-rooms/759/homework study-rooms/759/notice study-rooms/759/lesson; do
  curl -s -o /dev/null -m 120 "http://127.0.0.1:$PORT/$p"
done

rm -f "$FLOW_OUT/evidence.txt"
FLOW_OUT="$FLOW_OUT" E2E_BASE_URL="http://127.0.0.1:$PORT" npx playwright test -c playwright.studyroom.config.ts > "$LOGDIR/e2e.log" 2>&1
E2E_EXIT=$?
echo "E2E EXIT=$E2E_EXIT 로그=$LOGDIR/e2e.log"

S14_EXIT=skip
if [ -n "${S14_DIR:-}" ]; then
  (cd "$S14_DIR" && BASE="http://127.0.0.1:$PORT" FRONT="$(cd - >/dev/null && pwd)" S14_ONLY=t.room,t.lesson S14_OUT="$LOGDIR/s14run" node S14.mjs > "$LOGDIR/s14.log" 2>&1)
  S14_EXIT=$?
  echo "S14 EXIT=$S14_EXIT 로그=$LOGDIR/s14.log"
fi
WALK_EXIT=skip
if [ -n "${WALK_REPO:-}" ]; then
  python3 -I scripts/local-flow-s12.py "http://127.0.0.1:$PORT" "$LOGDIR/s12-flow.json"
  ~/.claude/harness/bin/heavy-slot.sh node ~/.claude/harness/bin/local-flow-walk.mjs "$WALK_REPO" "$LOGDIR/s12-flow.json" --pw "$PWD/node_modules/playwright" > "$LOGDIR/walk.log" 2>&1
  python3 -I ~/.claude/harness/bin/local-done-check.py "$WALK_REPO" S12 > "$LOGDIR/done-check.log" 2>&1
  WALK_EXIT=$?
  echo "local-done-check S12 EXIT=$WALK_EXIT 로그=$LOGDIR/done-check.log"
fi
echo "결과 e2e=$E2E_EXIT s14=$S14_EXIT walk=$WALK_EXIT"
[ "$E2E_EXIT" = 0 ]
