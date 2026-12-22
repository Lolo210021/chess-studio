#!/usr/bin/env bash
# Construit l'APK Android de Chess Studio à partir du build web.
# Chaîne : build web → copie vers www/ → sync Capacitor → correctif Java 17
# (les fichiers générés par Capacitor 9 forcent Java 21 ; le JDK local est 17)
# → assembleDebug.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

JAVA_HOME="${JAVA_HOME:-/opt/homebrew/opt/openjdk@17/libexec/openjdk.jdk/Contents/Home}"
export JAVA_HOME
ANDROID_HOME="${ANDROID_HOME:-$HOME/Library/Android/sdk}"
export ANDROID_HOME

npm run build
rm -rf www && mkdir www && cp -R dist/. www/

npx cap sync android

# Correctif Java 17 sur les fichiers régénérés par Capacitor.
sed -i '' 's/JavaVersion.VERSION_21/JavaVersion.VERSION_17/g' \
  android/app/capacitor.build.gradle \
  android/capacitor-cordova-android-plugins/build.gradle

cd android
./gradlew :app:assembleDebug
echo "APK : $ROOT/android/app/build/outputs/apk/debug/app-debug.apk"
