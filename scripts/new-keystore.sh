#!/usr/bin/env bash
# Creates an upload keystore and (optionally) stores it in this repo's GitHub
# secrets so the "Build Android App Bundle" workflow can sign.
#
# Usage:  scripts/new-keystore.sh            -> shared key for all apps (UPLOAD_*)
#         scripts/new-keystore.sh arrow_exit -> per-app override (ARROW_EXIT_*)
#
# Needs: keytool (comes with Java), and optionally the GitHub CLI `gh`
# (logged in) to set the secrets automatically.
#
# BACK UP the .jks file and passwords it prints (e.g. password manager +
# Google Drive). With Play App Signing, a lost upload key can be reset by
# Google support, but that takes days.
set -euo pipefail

app="${1:-upload}"
prefix=$(echo "$app" | tr '[:lower:]' '[:upper:]')
out_dir="${KEYSTORE_DIR:-$HOME/mav-keystores}"
mkdir -p "$out_dir"
jks="$out_dir/$app-upload.jks"

if [ -e "$jks" ]; then
  echo "Keystore already exists: $jks (delete it first if you really want a new one)" >&2
  exit 1
fi

pass=$(LC_ALL=C tr -dc 'A-Za-z0-9' </dev/urandom | head -c 24)
alias=upload

keytool -genkeypair -v \
  -keystore "$jks" -alias "$alias" \
  -keyalg RSA -keysize 2048 -validity 10000 \
  -storepass "$pass" -keypass "$pass" \
  -dname "CN=MavDevelopment, O=MavDevelopment"

echo
echo "Keystore: $jks"
echo "Alias:    $alias"
echo "Password: $pass   (store and key use the same password)"
echo

if command -v gh >/dev/null && gh auth status >/dev/null 2>&1; then
  read -r -p "Store these as GitHub secrets ${prefix}_* in this repo now? [y/N] " ok
  if [ "${ok:-n}" = y ]; then
    base64 < "$jks" | tr -d '\n' | gh secret set "${prefix}_KEYSTORE_BASE64"
    printf '%s' "$pass"  | gh secret set "${prefix}_KEYSTORE_PASSWORD"
    printf '%s' "$alias" | gh secret set "${prefix}_KEY_ALIAS"
    printf '%s' "$pass"  | gh secret set "${prefix}_KEY_PASSWORD"
    echo "Secrets set."
    exit 0
  fi
fi

echo "Add these 4 secrets at GitHub → repo Settings → Secrets and variables → Actions:"
echo "  ${prefix}_KEYSTORE_BASE64   = (contents of $jks.base64.txt)"
echo "  ${prefix}_KEYSTORE_PASSWORD = $pass"
echo "  ${prefix}_KEY_ALIAS         = $alias"
echo "  ${prefix}_KEY_PASSWORD      = $pass"
base64 < "$jks" | tr -d '\n' > "$jks.base64.txt"
echo "Wrote $jks.base64.txt — delete it after pasting the secret."
