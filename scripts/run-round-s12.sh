#!/bin/bash
# 스터디룸 S12 한 회차: 게이트(types·vitest·tokens) → next build → next start(고유 포트) → 걷기 → local-done-check → 서버 종료.
# 규칙(/mnt/hdd/.cache-114/dedu-devserver-rule.md 23:5x·00:2x): 운영 모드만, 포트 3212, BFF_STRIP_SECURE_FOR_LOCAL=1 은 걷기 서버에만.
# 실행: set -a; . mvph-staging-smoke.env; set +a; bash ~/.claude/harness/bin/heavy-slot.sh bash scripts/run-round-s12.sh
set -u
cd "$(dirname "$0")/.."
REPO="$(cd .. && pwd)"
PORT="${PORT:-3212}"
LOGDIR="${LOGDIR:-/tmp/studyroom-round}"
mkdir -p "$LOGDIR"
export NEXT_PUBLIC_MVPH_SHELL=on NEXT_PUBLIC_MVPH_SLICE1=on MVP_H_EVIDENCE_PHASE=on
export NEXT_PUBLIC_BACKEND_API_URL=https://apidev.hongong.today/api BACKEND_API_URL=https://apidev.hongong.today/api

if [ "${SKIP_BUILD:-0}" != 1 ]; then
[ "${SKIP_GATES:-0}" = 1 ] || npx tsc --noEmit > "$LOGDIR/tsc.log" 2>&1; echo "시험 tsc --noEmit EXIT=$? 로그=$LOGDIR/tsc.log"
[ "${SKIP_GATES:-0}" = 1 ] || npx vitest run src/tests src/features > "$LOGDIR/vitest.log" 2>&1; echo "시험 vitest EXIT=$? 로그=$LOGDIR/vitest.log"
[ "${SKIP_GATES:-0}" = 1 ] || node scripts/check-design-tokens.mjs > "$LOGDIR/tokens.log" 2>&1; echo "시험 check-design-tokens EXIT=$? 로그=$LOGDIR/tokens.log"

npx next build > "$LOGDIR/build.log" 2>&1; BUILD=$?; echo "시험 next build EXIT=$BUILD 로그=$LOGDIR/build.log"
[ "$BUILD" = 0 ] || exit 3

fi

BFF_STRIP_SECURE_FOR_LOCAL=1 npx next start -p "$PORT" -H 127.0.0.1 > "$LOGDIR/start.log" 2>&1 &
SERVER_PID=$!
echo "서버 기동 $(date +%H:%M:%S) pid=$SERVER_PID port=$PORT"
cleanup() {
  for child in $(pgrep -P "$SERVER_PID" 2>/dev/null); do
    for grand in $(pgrep -P "$child" 2>/dev/null); do kill "$grand" 2>/dev/null; done
    kill "$child" 2>/dev/null
  done
  kill "$SERVER_PID" 2>/dev/null
  echo "서버 종료 $(date +%H:%M:%S) pid=$SERVER_PID"
}
trap cleanup EXIT
timeout 900 bash -c "until curl -s -o /dev/null -m 5 http://localhost:$PORT/login; do sleep 2; done" || { echo "서버가 안 떴다"; exit 4; }

python3 -I scripts/local-flow-s12.py "http://localhost:$PORT" "$LOGDIR/s12-flow.json"
node ~/.claude/harness/bin/local-flow-walk.mjs "$REPO" "$LOGDIR/s12-flow.json" --pw "$PWD/node_modules/playwright" > "$LOGDIR/walk.log" 2>&1
echo "걷기 EXIT=$? 로그=$LOGDIR/walk.log"
python3 -I ~/.claude/harness/bin/local-done-check.py "$REPO" S12 --json > "$LOGDIR/done-check.json" 2>&1
echo "local-done-check S12 EXIT=$? 로그=$LOGDIR/done-check.json"
python3 -I scripts/local-flow-s12.py "http://localhost:$PORT" "$LOGDIR/s12m-flow.json" 390 S12m
node ~/.claude/harness/bin/local-flow-walk.mjs "$REPO" "$LOGDIR/s12m-flow.json" --pw "$PWD/node_modules/playwright" > "$LOGDIR/walk390.log" 2>&1
echo "걷기(390) EXIT=$? 로그=$LOGDIR/walk390.log"
python3 -I ~/.claude/harness/bin/local-done-check.py "$REPO" S12m --json > "$LOGDIR/done-check390.json" 2>&1
echo "local-done-check S12m EXIT=$? 로그=$LOGDIR/done-check390.json"
