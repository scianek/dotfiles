#!/bin/bash
set -euo pipefail

SCRIPTS_DIR="$HOME/.config/opencode/scripts"
if [ ! -f "$SCRIPTS_DIR/opencode-box" ] || [ ! -f "$SCRIPTS_DIR/Dockerfile" ]; then
    echo "Expected dotfiles to be linked at ~/.config/opencode first." >&2
    exit 1
fi

# Symlink opencode-box into ~/.local/bin
mkdir -p "$HOME/.local/bin"
ln -sf "$SCRIPTS_DIR/opencode-box" "$HOME/.local/bin/opencode-box"

# Symlink & enable the host notification relay
mkdir -p "$HOME/.config/systemd/user"
ln -sf "$SCRIPTS_DIR/opencode-notify-relay.service" \
    "$HOME/.config/systemd/user/opencode-notify-relay.service"

if command -v systemctl >/dev/null 2>&1; then
    systemctl --user daemon-reload
    systemctl --user enable opencode-notify-relay
    systemctl --user restart opencode-notify-relay
else
    echo "Warning: systemctl not found; skipping relay service." >&2
fi

# Build the opencode-box Docker image
if command -v docker >/dev/null 2>&1; then
    docker build -t opencode-box "$SCRIPTS_DIR"
else
    echo "Warning: docker not found; install docker and re-run to build opencode-box." >&2
fi

# Checks
case ":$PATH:" in
    *":$HOME/.local/bin:"*) ;;
    *) echo "Note: add \$HOME/.local/bin to your PATH to run opencode-box anywhere." ;;
esac
command -v notify-send >/dev/null 2>&1 || echo "Note: install libnotify for popup notifications."
command -v paplay >/dev/null 2>&1 || echo "Note: install libpulse for notification sounds."
