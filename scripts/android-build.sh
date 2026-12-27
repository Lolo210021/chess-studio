#!/usr/bin/env bash
# Construit l'APK Android de Chess Studio à partir du build web.
# Chaîne : assets ONNX + build web (dist/) → sync Capacitor → assembleDebug.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

# Java 17 est requis par le projet Android local. Ne pas écraser une valeur
# fournie par l'utilisateur ; proposer le JDK Homebrew seulement sur macOS.
if [[ -z "${JAVA_HOME:-}" && "$(uname -s)" == "Darwin" && -d /opt/homebrew/opt/openjdk@17/libexec/openjdk.jdk/Contents/Home ]]; then
  export JAVA_HOME=/opt/homebrew/opt/openjdk@17/libexec/openjdk.jdk/Contents/Home
fi
if [[ -z "${ANDROID_HOME:-}" ]]; then
  if [[ "$(uname -s)" == "Darwin" ]]; then
    export ANDROID_HOME="$HOME/Library/Android/sdk"
  else
    export ANDROID_HOME="$HOME/Android/Sdk"
  fi
fi

npm run build
# capacitor.config.ts utilise directement dist/ : aucune copie www/ obsolète.
npx cap sync android

# Capacitor 9 peut régénérer ces fichiers avec Java 21 ; le projet reste en 17.
if [[ "$(uname -s)" == "Darwin" ]]; then
  sed -i '' 's/JavaVersion.VERSION_21/JavaVersion.VERSION_17/g' \
    android/app/capacitor.build.gradle \
    android/capacitor-cordova-android-plugins/build.gradle
else
  sed -i 's/JavaVersion.VERSION_21/JavaVersion.VERSION_17/g' \
    android/app/capacitor.build.gradle \
    android/capacitor-cordova-android-plugins/build.gradle
fi

cd android
./gradlew :app:assembleDebug
echo "APK : $ROOT/android/app/build/outputs/apk/debug/app-debug.apk"
