#!/bin/sh
# Setzt die Version hinter alle eigenen Dateien, damit Browser nach einem Update nichts Altes mischen.
# Aufruf aus games/tischdrift: sh tools/version.sh 0.4
[ -n "$1" ] || { echo "Version fehlt"; exit 1; }
sed -i -E "s#(\./karte3d\.(css|js))(\?v=[0-9.]+)?\"#\1?v=$1\"#g" werkstatt/karte3d.html
sed -i -E "s#((from |import\()'\.\.?/(shared/|shared/strecken/|werkstatt/)?[a-z]+\.js)(\?v=[0-9.]+)?'#\1?v=$1'#g" shared/*.js werkstatt/*.js spiel/*.js
sed -i -E "s#(\./(werkstatt/|spiel/)?(stil\.css|spiel\.css|app\.js|gegenstaende\.js|modelle\.js|strecken\.js|spiel\.js))(\?v=[0-9.]+)?\"#\1?v=$1\"#g" werkstatt/*.html index.html
sed -i -E "s#(new URL\('\./[a-z]+\.js)(\?v=[0-9.]+)?'#\1?v=$1'#g" werkstatt/wertung.js
echo "export const VERSION = '$1';" > shared/version.js
