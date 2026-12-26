#!/bin/sh
# Setzt die Version hinter alle eigenen Dateien, damit Browser nach einem Update nichts Altes mischen.
# Aufruf aus games/tischdrift: sh tools/version.sh 0.4
[ -n "$1" ] || { echo "Version fehlt"; exit 1; }
sed -i -E "s#((from |import\()'\.\.?/(shared/)?[a-z]+\.js)(\?v=[0-9.]+)?'#\1?v=$1'#g" shared/*.js werkstatt/*.js
sed -i -E "s#(\./(stil\.css|app\.js|gegenstaende\.js|strecken\.js))(\?v=[0-9.]+)?\"#\1?v=$1\"#g" werkstatt/*.html
