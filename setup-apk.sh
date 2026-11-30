#!/data/data/com.termux/files/usr/bin/bash
# Siapkan build APK Komikita (TWA) lewat GitHub Actions, dikendalikan dari Termux.
# Jalankan dari root repo:  bash setup-apk.sh
set -e

URL="https://komikita-seven.vercel.app"
HOST="komikita-seven.vercel.app"
PKG="id.komikita.app"
GH_REPO="risadalfarisi837-ops/Komikita"
KEYDIR="${KEYDIR:-$HOME/komikita-keys}"
KS="$KEYDIR/komikita.keystore"

[ -f package.json ] || { echo "GAGAL: jalankan dari root repo (folder yang ada package.json)."; exit 1; }

command -v keytool >/dev/null 2>&1 || pkg install -y openjdk-17
command -v gh >/dev/null 2>&1 || pkg install -y gh
command -v node >/dev/null 2>&1 || pkg install -y nodejs

mkdir -p "$KEYDIR" twa .github/workflows public/.well-known

# 1. Keystore (disimpan DI LUAR repo, jangan sampai hilang / ter-commit)
if [ ! -f "$KS" ]; then
  read -rsp "Bikin password keystore (min 6 karakter, CATAT!): " PW; echo
  keytool -genkeypair -keystore "$KS" -alias komikita -keyalg RSA -keysize 2048 -validity 10000 \
    -storepass "$PW" -keypass "$PW" -dname "CN=Komikita, O=Komikita, C=ID"
  printf '%s' "$PW" > "$KEYDIR/password.txt"; chmod 600 "$KEYDIR/password.txt"
else
  PW="$(cat "$KEYDIR/password.txt")"
  echo "Keystore lama dipakai: $KS"
fi
FP="$(keytool -list -v -keystore "$KS" -alias komikita -storepass "$PW" | grep -m1 'SHA256:' | sed 's/.*SHA256: *//')"
[ -n "$FP" ] || { echo "GAGAL baca fingerprint"; exit 1; }
echo "Fingerprint: $FP"

# 2. twa-manifest.json
cat > twa/twa-manifest.json <<EOF
{
  "packageId": "$PKG",
  "host": "$HOST",
  "name": "Komikita",
  "launcherName": "Komikita",
  "display": "standalone",
  "themeColor": "#1B1A20",
  "themeColorDark": "#1B1A20",
  "navigationColor": "#1B1A20",
  "navigationColorDark": "#1B1A20",
  "navigationDividerColor": "#1B1A20",
  "navigationDividerColorDark": "#1B1A20",
  "backgroundColor": "#1B1A20",
  "enableNotifications": false,
  "startUrl": "/",
  "iconUrl": "$URL/icon-512.png",
  "maskableIconUrl": "$URL/icon-maskable-512.png",
  "splashScreenFadeOutDuration": 300,
  "signingKey": { "path": "./komikita.keystore", "alias": "komikita" },
  "appVersionName": "1.0.0",
  "appVersionCode": 1,
  "shortcuts": [],
  "generatorApp": "bubblewrap-cli",
  "webManifestUrl": "$URL/manifest.json",
  "fallbackType": "customtabs",
  "features": {},
  "alphaDependencies": { "enabled": false },
  "enableSiteSettingsShortcut": true,
  "isChromeOSOnly": false,
  "isMetaQuest": false,
  "fullScopeUrl": "$URL/",
  "minSdkVersion": 21,
  "orientation": "default"
}
EOF

# 3. Workflow GitHub Actions
cat > /dev/null <<'EOF'
name: Build APK
on:
  workflow_dispatch:
jobs:
  apk:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-java@v4
        with:
          distribution: temurin
          java-version: 17
      - uses: actions/setup-node@v4
        with:
          node-version: 20
      - name: Siapkan keystore
        env:
          KEYSTORE_B64: ${{ secrets.KEYSTORE_B64 }}
        run: echo "$KEYSTORE_B64" | base64 -d > twa/komikita.keystore
      - name: Terima lisensi Android SDK
        shell: bash {0}
        run: yes | "$ANDROID_HOME/cmdline-tools/latest/bin/sdkmanager" --licenses > /dev/null || true
      - name: Install Bubblewrap
        run: npm i -g @bubblewrap/cli
      - name: Config Bubblewrap
        run: |
          mkdir -p ~/.bubblewrap
          echo "{\"jdkPath\":\"$JAVA_HOME\",\"androidSdkPath\":\"$ANDROID_HOME\"}" > ~/.bubblewrap/config.json
      - name: Build APK
        working-directory: twa
        env:
          BUBBLEWRAP_KEYSTORE_PASSWORD: ${{ secrets.KEYSTORE_PASSWORD }}
          BUBBLEWRAP_KEY_PASSWORD: ${{ secrets.KEYSTORE_PASSWORD }}
        run: |
          printf 'y\ny\ny\ny\ny\n' | bubblewrap update --skipVersionUpgrade --manifest=./twa-manifest.json || true
          printf 'y\ny\ny\ny\ny\n' | bubblewrap build --skipPwaValidation --manifest=./twa-manifest.json
      - uses: actions/upload-artifact@v4
        with:
          name: komikita-apk
          path: |
            twa/app-release-signed.apk
            twa/app-release-bundle.aab
EOF

# 4. assetlinks.json: tambah statement baru, yang lama (Komiku) dipertahankan
PKG="$PKG" FP="$FP" node -e '
const fs=require("fs"),p="public/.well-known/assetlinks.json";
let a=[]; try{a=JSON.parse(fs.readFileSync(p,"utf8"));}catch(e){}
const pkg=process.env.PKG, fp=process.env.FP;
a=a.filter(x=>!(x&&x.target&&x.target.package_name===pkg));
a.push({relation:["delegate_permission/common.handle_all_urls"],target:{namespace:"android_app",package_name:pkg,sha256_cert_fingerprints:[fp]}});
fs.writeFileSync(p,JSON.stringify(a,null,2)+"\n");
console.log("assetlinks.json diperbarui ("+a.length+" aplikasi)");
'

# 5. Jangan pernah commit keystore
touch .gitignore
grep -qxF '*.keystore' .gitignore || printf '\n*.keystore\n*.jks\ntwa/build/\ntwa/app/\n' >> .gitignore

# 6. Simpan keystore + password ke GitHub Secrets
if gh auth status >/dev/null 2>&1; then
  base64 -w0 "$KS" | gh secret set KEYSTORE_B64 -R "$GH_REPO"
  printf '%s' "$PW" | gh secret set KEYSTORE_PASSWORD -R "$GH_REPO"
  echo "Secrets tersimpan di GitHub."
else
  echo
  echo "BELUM login GitHub CLI. Jalankan:  gh auth login   (pilih HTTPS, tempel token)"
  echo "lalu jalankan script ini lagi."
  exit 1
fi

echo
echo "Selesai. Lanjut:"
echo "  git add . && git commit -m 'tambah build APK' && git push origin main"
echo "  gh workflow run build-apk.yml -R $GH_REPO"
