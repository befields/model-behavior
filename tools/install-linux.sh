#!/usr/bin/env bash
# Copy Signed & Sealed to ~/Games/SignedAndSealed and add it to the app launcher (Linux, freedesktop launchers).
set -euo pipefail
here="$(cd "$(dirname "$0")/.." && pwd)"
dest="$HOME/Games/SignedAndSealed"
apps="$HOME/.local/share/applications"
icons="$HOME/.local/share/icons/hicolor"
[ -f "$here/signed-and-sealed.html" ] || { echo "signed-and-sealed.html missing: run npm run build first" >&2; exit 1; }
mkdir -p "$dest" "$apps" "$icons/scalable/apps" "$icons/512x512/apps"
install -m 644 "$here/signed-and-sealed.html" "$dest/signed-and-sealed.html"
install -m 644 "$here/icon/signed-and-sealed.svg" "$icons/scalable/apps/signed-and-sealed-game.svg"
install -m 644 "$here/icon/signed-and-sealed-512.png" "$icons/512x512/apps/signed-and-sealed-game.png"
browser="$(command -v google-chrome || command -v chromium || command -v chromium-browser || true)"
if [ -n "$browser" ]; then exec_line="$browser --app=file://$dest/signed-and-sealed.html --start-maximized"; else exec_line="xdg-open $dest/signed-and-sealed.html"; fi
cat > "$apps/signed-and-sealed-game.desktop" <<DESKTOP
[Desktop Entry]
Type=Application
Name=Signed & Sealed
GenericName=Software supply chain puzzle game
Comment=A Red Hat 3D puzzle game: collect every commit, take the signed release, exit through the deploy gate
Exec=$exec_line
Icon=signed-and-sealed-game
Terminal=false
Categories=Game;LogicGame;
Keywords=game;puzzle;supply chain;signing;Red Hat;
DESKTOP
cat > "$apps/signed-and-sealed-booth.desktop" <<DESKTOP
[Desktop Entry]
Type=Application
Name=Signed & Sealed Booth
GenericName=Signed & Sealed in kiosk mode
Comment=Full-screen kiosk mode for events: attract mode, Booth Run, high scores, idle reset. Leave with Alt+F4; admin menu Ctrl+Shift+A
Exec=${browser:-google-chrome} --kiosk "--app=file://$dest/signed-and-sealed.html#kiosk=1"
Icon=signed-and-sealed-game
Terminal=false
Categories=Game;LogicGame;
Keywords=game;puzzle;booth;kiosk;event;Red Hat;
DESKTOP
command -v update-desktop-database >/dev/null && update-desktop-database "$apps" || true
command -v gtk-update-icon-cache >/dev/null && gtk-update-icon-cache -f -t "$icons" 2>/dev/null || true
echo "Installed to $dest. Look for Signed & Sealed and Signed & Sealed Booth in your app launcher."
