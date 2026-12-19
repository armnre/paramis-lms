#!/usr/bin/env bash
# Full BigBlueButton test from the LMS server. Usage: sudo bash test-bbb.sh
set -uo pipefail
set -a; . /etc/sites/paramis-lms.env; set +a
cd /srv/sites/paramis-lms/current
ok(){ echo -e "\033[32m✔ $*\033[0m"; }; bad(){ echo -e "\033[31m✘ $*\033[0m"; FAIL=1; }; FAIL=0
[ -n "$BBB_SERVER_URL" ] && [ -n "$BBB_SHARED_SECRET" ] && ok "BBB env set" || { bad "BBB_SERVER_URL / BBB_SHARED_SECRET empty in /etc/sites/paramis-lms.env"; exit 1; }
curl -fsS --max-time 8 "${BBB_SERVER_URL%/}/api" | grep -q SUCCESS && ok "BBB API reachable" || bad "BBB API not reachable"
npx tsx scripts/bbb-smoke.mts && ok "create/join/end smoke test" || bad "smoke test"
curl -s -o /dev/null -w "%{http_code}" -X POST https://lms.paramistech.ir/api/v1/bbb/analytics | grep -q 401 && ok "analytics callback endpoint live (rejects unsigned)" || bad "analytics callback endpoint"
command -v bbb-conf >/dev/null && { bbb-conf --check | tail -20; }
[ $FAIL = 0 ] && ok "ALL BBB TESTS PASSED" || bad "Some tests failed"
