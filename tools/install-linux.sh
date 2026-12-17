#!/usr/bin/env bash
# Copy Model Behavior to ~/Games/ModelBehavior and add it to the app launcher (Linux, freedesktop launchers).
set -euo pipefail
here="$(cd "$(dirname "$0")/.." && pwd)"
dest="$HOME/Games/ModelBehavior"
apps="$HOME/.local/share/applications"
icons="$HOME/.local/share/icons/hicolor"
[ -f "$here/model-behavior.html" ] || { echo "model-behavior.html missing: run npm run build first" >&2; exit 1; }
mkdir -p "$dest" "$apps" "$icons/scalable/apps" "$icons/512x512/apps"
install -m 644 "$here/model-behavior.html" "$dest/model-behavior.html"
install -m 644 "$here/icon/model-behavior.svg" "$icons/scalable/apps/model-behavior-game.svg"
install -m 644 "$here/icon/model-behavior-512.png" "$icons/512x512/apps/model-behavior-game.png"
browser="$(command -v google-chrome || command -v chromium || command -v chromium-browser || true)"
if [ -n "$browser" ]; then exec_line="$browser --app=file://$dest/model-behavior.html --start-maximized"; else exec_line="xdg-open $dest/model-behavior.html"; fi
cat > "$apps/model-behavior-game.desktop" <<DESKTOP
[Desktop Entry]
Type=Application
Name=Model Behavior
GenericName=Software supply chain puzzle game
Comment=A Red Hat 3D puzzle game: collect every commit, take the signed release, exit through the deploy gate
Exec=$exec_line
Icon=model-behavior-game
Terminal=false
Categories=Game;LogicGame;
Keywords=game;puzzle;supply chain;signing;Red Hat;
DESKTOP
cat > "$apps/model-behavior-booth.desktop" <<DESKTOP
[Desktop Entry]
Type=Application
Name=Model Behavior Booth
GenericName=Model Behavior in kiosk mode
Comment=Full-screen kiosk mode for events: attract mode, Booth Run, high scores, idle reset. Leave with Alt+F4; admin menu Ctrl+Shift+A
Exec=${browser:-google-chrome} --kiosk "--app=file://$dest/model-behavior.html#kiosk=1"
Icon=model-behavior-game
Terminal=false
Categories=Game;LogicGame;
Keywords=game;puzzle;booth;kiosk;event;Red Hat;
DESKTOP
command -v update-desktop-database >/dev/null && update-desktop-database "$apps" || true
command -v gtk-update-icon-cache >/dev/null && gtk-update-icon-cache -f -t "$icons" 2>/dev/null || true
echo "Installed to $dest. Look for Model Behavior and Model Behavior Booth in your app launcher."
