#!/usr/bin/env bash
# Ξεκινά τους Firebase emulators (προσβάσιμους από το τηλέφωνο στο ίδιο Wi-Fi).
# Τα δεδομένα αποθηκεύονται στο firebase/emulator-data όταν κλείσεις τον emulator (Ctrl+C)
# και φορτώνονται ξανά στην επόμενη εκκίνηση.
set -euo pipefail
cd "$(dirname "$0")/../.."

export JAVA_HOME="${JAVA_HOME:-/opt/homebrew/opt/openjdk@21}"
export PATH="$JAVA_HOME/bin:$PATH"

npm --prefix firebase/functions run build --silent

args=(--project demo-frontistirio --export-on-exit=firebase/emulator-data)
if [ -f firebase/emulator-data/firebase-export-metadata.json ]; then
  args+=(--import=firebase/emulator-data)
fi
exec firebase emulators:start "${args[@]}"
