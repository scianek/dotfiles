#!/bin/bash

root=$(tmux list-panes -sF "#{pane_id}" | xargs -I{} tmux show-option -pv -t {} @project_root 2>/dev/null | head -1)

if [ -n "$root" ] && [ -d "$root" ]; then
    echo "$root"
else
    tmux display-message -p "#{pane_current_path}"
fi
