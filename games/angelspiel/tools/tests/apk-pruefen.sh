#!/bin/bash
# wartet auf den APK-Bau des aktuellen Commits, lädt und prüft
cd "$(dirname "$0")/../../../.."; R0=$(pwd); S=$(git rev-parse HEAD)
for i in $(seq 1 55); do R=$(curl -s "https://api.github.com/repos/SoyandSoul/Soy-Soul/actions/runs?per_page=6&head_sha=$S" | python3 -c "import json,sys;print(' '.join(r['name'].replace(' ','_')+':'+r['status']+':'+str(r['conclusion']) for r in json.load(sys.stdin).get('workflow_runs',[])))" 2>/dev/null)
 case "$R" in *APK:completed*) break;; esac; sleep 10; done; echo "$R"
mkdir -p /tmp/apk; cd /tmp/apk && curl -sL -o Angelspiel.apk https://github.com/SoyandSoul/Soy-Soul/releases/download/angelspiel-latest/Angelspiel.apk; ls -la Angelspiel.apk
for f in play.js shared/world.js shared/theme.css shared/fishdata.js; do p=$(unzip -l Angelspiel.apk | awk '{print $4}' | grep "/$f$" | head -1); git -C $R0 show HEAD:games/angelspiel/$f | cmp - <(unzip -p Angelspiel.apk "$p") && echo "$f gleich"; done
