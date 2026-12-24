#!/usr/bin/env bash
# Starts the application in the iPhone simulator, checks the reading of a barcode and the saved copy, takes pictures.
set -euo pipefail
cd "$(dirname "$0")/.."
mkdir -p captures
xcodebuild -project ios/App/App.xcodeproj -scheme App -configuration Debug -sdk iphonesimulator -destination 'generic/platform=iOS Simulator' -derivedDataPath build-sim CODE_SIGNING_ALLOWED=NO build | tail -4
app=build-sim/Build/Products/Debug-iphonesimulator/App.app
phone=$(xcrun simctl list devices available -j | python3 -c "import json,sys;l=[d for k,v in json.load(sys.stdin)['devices'].items() if 'iOS' in k for d in v if d['name'].startswith('iPhone')];print(l[-1]['udid']);print(l[-1]['name'],file=sys.stderr)")
xcrun simctl boot "$phone" || true
xcrun simctl bootstatus "$phone" -b >/dev/null
xcrun simctl install "$phone" "$app"
xcrun simctl launch "$phone" fr.renouvance.comptes
sleep 12; xcrun simctl io "$phone" screenshot captures/1-ouverture.png
xcrun simctl terminate "$phone" fr.renouvance.comptes
cp tools/simulator-check.js "$app/public/check.js"
sed -i '' 's#</head>#<script defer src="check.js"></script></head>#' "$app/public/index.html"
xcrun simctl install "$phone" "$app"
xcrun simctl launch "$phone" fr.renouvance.comptes
data=$(xcrun simctl get_app_container "$phone" fr.renouvance.comptes data)
for _ in $(seq 30); do [ -f "$data/Documents/essai.json" ] && break; sleep 1; done
xcrun simctl io "$phone" screenshot captures/2-essai.png
cat "$data/Documents/essai.json"; echo
python3 - "$data/Documents" <<'P'
import json,sys
r=json.load(open(sys.argv[1]+'/essai.json'));assert r['code']=='3760123450010',r;assert r['camera'],r
c=json.load(open(sys.argv[1]+'/comptes.json'));assert 'Essai' in c['ledger'];print('Simulateur : lecture du code et copie de secours justes.')
P
