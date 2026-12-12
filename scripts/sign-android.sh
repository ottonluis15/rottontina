#!/usr/bin/env bash
# A chave só existe durante a assinatura. Nunca a copie para o diretório do projeto.
set -euo pipefail
if [[ -z "${ANDROID_KEYSTORE_BASE64:-}" || -z "${ANDROID_KEYSTORE_PASSWORD:-}" ]]; then
  echo "Configure ANDROID_KEYSTORE_BASE64 e ANDROID_KEYSTORE_PASSWORD nos secrets do Actions." >&2
  exit 1
fi
umask 077
key="$(mktemp "$RUNNER_TEMP/rottontina.XXXXXXXX")"
trap 'rm -f -- "$key"' EXIT
printf '%s' "$ANDROID_KEYSTORE_BASE64" | base64 --decode > "$key"
unset ANDROID_KEYSTORE_BASE64
tools="$ANDROID_HOME/build-tools/35.0.0"
unsigned=android/app/build/outputs/apk/release/app-release-unsigned.apk
mkdir -p release
apk="release/Rottontina-${GITHUB_REF_NAME#v}.apk"
"$tools/zipalign" -f -P 16 4 "$unsigned" "$RUNNER_TEMP/aligned.apk"
"$tools/apksigner" sign --ks "$key" --ks-type PKCS12 --ks-key-alias rottontina \
  --ks-pass env:ANDROID_KEYSTORE_PASSWORD --key-pass env:ANDROID_KEYSTORE_PASSWORD \
  --out "$apk" "$RUNNER_TEMP/aligned.apk"
unset ANDROID_KEYSTORE_PASSWORD
"$tools/apksigner" verify --verbose --print-certs "$apk"
"$tools/zipalign" -c -P 16 4 "$apk"
