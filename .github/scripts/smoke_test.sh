#!/usr/bin/env bash
# Installs a release .aab on the running emulator the way Play would, opens it
# and fails if it crashes, hangs or dies. Used by build-android.yml.
#
# Usage: smoke_test.sh <package> <aab> <output dir>
# Needs: adb (with a booted emulator), java, and BUNDLETOOL = path to the jar.
set -uo pipefail

package=$1 aab=$2 out=$3
mkdir -p "$out"
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT

fail() {
  echo "::error::$package: $1"
  adb logcat -d -b crash > "$out/crash.txt"
  adb logcat -d > "$out/logcat.txt"
  adb exec-out screencap -p > "$out/failure.png"
  grep -E 'FATAL EXCEPTION|Process:|Exception|Error|Caused by' "$out/crash.txt" | head -20
  exit 1
}

check_alive() {
  if adb logcat -d -b crash | grep -qF "$package"; then fail "crashed $1"; fi
  if adb logcat -d -b events | grep 'am_anr' | grep -qF "$package"; then fail "stopped responding $1"; fi
  adb shell pidof "$package" > /dev/null || fail "is not running $1"
  # The app itself (or an ad/consent screen it opened) must be on screen.
  adb shell dumpsys activity activities | grep -E 'ResumedActivity' | grep -qF "$package/" \
    || fail "is not on screen $1"
}

open_app() {
  adb shell am start -W -a android.intent.action.MAIN \
    -c android.intent.category.LAUNCHER -n "$1" > /dev/null
}

# A signing key only for this test install; the real bundle is not changed.
[ -f "$work/test.jks" ] || keytool -genkeypair -keystore "$work/test.jks" -storepass android \
  -keypass android -alias test -keyalg RSA -validity 30 -dname CN=SmokeTest 2> /dev/null
java -jar "$BUNDLETOOL" build-apks --bundle="$aab" --output="$work/app.apks" --mode=universal \
  --ks="$work/test.jks" --ks-pass=pass:android --ks-key-alias=test --key-pass=pass:android \
  || fail "bundletool could not build an APK"
unzip -qo "$work/app.apks" universal.apk -d "$work"

adb uninstall "$package" > /dev/null 2>&1
adb logcat -b all -c
adb install -r "$work/universal.apk" || fail "did not install"
activity=$(adb shell cmd package resolve-activity --brief -c android.intent.category.LAUNCHER "$package" | tail -1 | tr -d '\r')
case "$activity" in "$package"/*) ;; *) fail "has no launcher activity ($activity)";; esac

open_app "$activity"
sleep 20 # long enough for consent (UMP) and the ads SDK to start
check_alive "on first launch"
adb exec-out screencap -p > "$out/first-launch.png"

adb shell input keyevent KEYCODE_HOME
sleep 2
open_app "$activity"
sleep 4
check_alive "after coming back from the home screen"

adb shell am force-stop "$package"
open_app "$activity"
sleep 10
check_alive "on second launch"
adb exec-out screencap -p > "$out/second-launch.png"

adb logcat -d > "$out/logcat.txt"
adb uninstall "$package" > /dev/null 2>&1
echo "$package: opened 3 times, no crash."
