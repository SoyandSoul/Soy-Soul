#!/bin/bash
# wartet auf den APK-Bau des aktuellen Commits, lädt und prüft
cd "$(dirname "$0")/../../../.."; R0=$(pwd); S=$(git rev-parse HEAD)
for i in $(seq 1 55); do R=$(curl -s "https://api.github.com/repos/SoyandSoul/Soy-Soul/actions/runs?per_page=6&head_sha=$S" | python3 -c "import json,sys;print(' '.join(r['name'].replace(' ','_')+':'+r['status']+':'+str(r['conclusion']) for r in json.load(sys.stdin).get('workflow_runs',[])))" 2>/dev/null)
 case "$R" in *APK:completed*) break;; esac; sleep 10; done; echo "$R"
mkdir -p /tmp/apk; cd /tmp/apk; A=Angelspiel-v$(sed -nE "s/^export const VERSION = '([0-9.]+)';.*/\1/p" $R0/games/angelspiel/shared/version.js).apk
curl -sfL -o $A https://github.com/SoyandSoul/Soy-Soul/releases/download/angelspiel-latest/$A || { echo "$A fehlt im Release"; exit 1; }; ls -la $A
for f in play.js shared/version.js shared/world.js shared/theme.css shared/fishdata.js; do p=$(unzip -l $A | awk '{print $4}' | grep "/$f$" | head -1); git -C $R0 show HEAD:games/angelspiel/$f | cmp - <(unzip -p $A "$p") && echo "$f gleich"; done
unzip -l $A | grep -q "shared/admin.js" && echo "FEHLER: Testmodus steckt in der normalen App"
B=Angelspiel-Admin-${A#Angelspiel-}; curl -sfL -o $B https://github.com/SoyandSoul/Soy-Soul/releases/download/angelspiel-admin/$B || { echo "$B fehlt im Release"; exit 1; }; ls -la $B
unzip -l $B | grep -q "shared/admin.js" && unzip -p $B assets/public/index.html | grep -o '<body[^>]*>'
