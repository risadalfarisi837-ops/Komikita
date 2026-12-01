#!/data/data/com.termux/files/usr/bin/bash
# Login gh (pakai token) + setup + push + build + unduh APK. Jalankan:  bash bangun-apk.sh
cd ~/Komikita/komikita || { echo "Folder repo nggak ketemu"; exit 1; }
R=risadalfarisi837-ops/Komikita

if ! gh auth status >/dev/null 2>&1; then
  read -rsp "Paste token GitHub lalu Enter: " GH_TOKEN </dev/tty; echo
  export GH_TOKEN
fi
gh auth status || { echo "GAGAL: token ditolak / kadaluarsa. Buat token baru lalu ulangi."; exit 1; }

[ -f setup-apk.sh ] || { echo "GAGAL: setup-apk.sh belum ada di folder ini."; exit 1; }
bash setup-apk.sh || exit 1

git add .
git commit -m "update apk" || true
git push origin main || exit 1

gh workflow run build-apk.yml -R "$R" || exit 1
sleep 8
ID=$(gh run list -R "$R" --workflow build-apk.yml --limit 1 --json databaseId -q '.[0].databaseId')
gh run watch "$ID" -R "$R" --exit-status || { echo "Build gagal. Kirim hasil: gh run view --log-failed -R $R"; exit 1; }
gh run download "$ID" -n komikita-apk -R "$R" -D ~/apk || exit 1
cp ~/apk/app-release-signed.apk /sdcard/Download/Komikita.apk && echo "SELESAI: APK ada di Download/Komikita.apk"
