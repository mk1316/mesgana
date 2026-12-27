# Shortcuts for testing on an Android phone or emulator. Use: . e2e/device.sh
#   AGENT_DEVICE  the agent-device command tied to the phone
#   SERIAL        the phone's adb name (default emulator-5554)
: "${AGENT_DEVICE:?set AGENT_DEVICE to the agent-device command for the phone}"
SERIAL=${SERIAL:-emulator-5554}
SHOTS=${SHOTS:-e2e/results/shots}
WAIT=${WAIT:-6} # seconds to wait for something before calling it missing
mkdir -p "$SHOTS"

adbx() { "${ADB:-$HOME/Android/Sdk/platform-tools/adb}" -s "$SERIAL" "$@"; }
tree() { "$AGENT_DEVICE" snapshot --force-full 2>&1; }

# wait_for <pattern>: go on as soon as it is on the screen, instead of sleeping
wait_for() {
  local end=$((SECONDS + WAIT))
  until tree | grep -qE -- "$1"; do
    [ $SECONDS -ge $end ] && { echo "NOT SEEN after ${WAIT}s: $1"; return 1; }
    sleep 0.3
  done
}

# tap <label>: press the first control whose label starts with this
tap() {
  local ref end=$((SECONDS + WAIT))
  while :; do
    ref=$(tree | grep -E '\[(button|radiobutton|text-field|switch|group)\]' | grep -F -- "] \"$1" |
      head -1 | grep -oE '@e[0-9]+(-s[0-9]+)?' | head -1)
    [ -n "$ref" ] && break
    [ $SECONDS -ge $end ] && { echo "NOT FOUND: $1"; return 1; }
    sleep 0.3
  done
  "$AGENT_DEVICE" press "$ref" >/dev/null
}

shot() { "$AGENT_DEVICE" screenshot "$SHOTS/$1.png" >/dev/null 2>&1 || echo "NO SCREENSHOT: $1"; }
open_link() { "$AGENT_DEVICE" open com.mesgana.app "mesgana://$1" --no-snapshot >/dev/null; }
open_hymn() { open_link "hymn/$1" && wait_for "(current hymn |አሁን ያለው መዝሙር )$1\""; }

# sheet <name> <shot>...: several screenshots side by side, to look over at once
sheet() {
  local name=$1 files=(); shift
  for s in "$@"; do files+=("$SHOTS/$s.png"); done
  magick montage -label '%t' "${files[@]}" -tile "${#files[@]}x1" -geometry x1100+8+8 "$SHOTS/sheet-$name.png"
}

SCALES="window_animation_scale transition_animation_scale animator_duration_scale"
# Animations only cost time in most sections. Look at the hymn page and singing with them on.
animations_off() {
  [ -e "$SHOTS/../animations" ] && return # already off: keep the values noted the first time
  for s in $SCALES; do echo "$s $(adbx shell settings get global $s | tr -d '\r')"; done >"$SHOTS/../animations"
  for s in $SCALES; do adbx shell settings put global "$s" 0; done
}
animations_back() {
  [ -e "$SHOTS/../animations" ] || return 0
  while read -r s value; do
    if [ "$value" = null ]; then adbx shell settings delete global "$s" </dev/null >/dev/null
    else adbx shell settings put global "$s" "$value" </dev/null; fi
  done <"$SHOTS/../animations"
  rm "$SHOTS/../animations"
}
