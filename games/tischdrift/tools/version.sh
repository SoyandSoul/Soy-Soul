#!/bin/sh
# Setzt die Version hinter alle eigenen Dateien, damit Browser nach einem Update nichts Altes mischen.
# Aufruf aus games/tischdrift: sh tools/version.sh 0.3
[ -n "$1" ] || { echo "Version fehlt"; exit 1; }
sed -i -E "s#(from '\./(parts|car|props|physics|buehne|fahren|testfahrt|speicher|konto)\.js|from '\.\./shared/[a-z]+\.js)(\?v=[0-9.]+)?'#\1?v=$1'#" shared/*.js werkstatt/*.js
sed -i -E "s#(\./(stil\.css|app\.js|gegenstaende\.js))(\?v=[0-9.]+)?\"#\1?v=$1\"#" werkstatt/*.html
