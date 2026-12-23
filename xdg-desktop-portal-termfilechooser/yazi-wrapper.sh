#!/usr/bin/env sh
set -eu

multiple="$1"
directory="$2"
save="$3"
path="$4"
out="$5"
debug="${6:-0}"

[ "$debug" = "1" ] && set -x

if [ -n "${TERMCMD:-}" ]; then
    set -- $TERMCMD
else
    set -- ghostty --class=yazi.picker -e
fi

if [ "$directory" = "1" ]; then
    "$@" zsh -i -c 'exec yazi --chooser-file="$1" --cwd-file="$1.1" "$2"' _ "$out" "$path"
    if [ ! -s "$out" ] && [ -s "${out}.1" ]; then
        cat "${out}.1" > "$out"
    fi
    rm -f "${out}.1"
else
    "$@" zsh -i -c 'exec yazi --chooser-file="$1" "$2"' _ "$out" "$path"
fi
