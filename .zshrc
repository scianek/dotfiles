# Zinit 
ZINIT_HOME="${XDG_DATA_HOME:-${HOME}/.local/share}/zinit/zinit.git"
[ ! -d "$ZINIT_HOME" ] && mkdir -p "$(dirname "$ZINIT_HOME")"
[ ! -d "$ZINIT_HOME/.git" ] && git clone https://github.com/zdharma-continuum/zinit.git "$ZINIT_HOME"
source "${ZINIT_HOME}/zinit.zsh"

# Env vars
export EDITOR="nvim"
export MANPAGER="nvim +Man!"

typeset -U path
add_to_path() {
    [ -d "$1" ] && path+=("$1")
}

add_to_path "$HOME/.cargo/bin"
add_to_path "$HOME/.local/bin"
add_to_path "$HOME/scripts"

# History
HISTFILE=~/.zsh_history
HISTSIZE=10000
SAVEHIST=10000
setopt sharehistory hist_ignore_space hist_ignore_all_dups hist_find_no_dups

# Prompt
eval "$(oh-my-posh init zsh --config "$HOME/.config/ohmyposh/prompt.toml")"

# Completions
autoload -Uz compinit && compinit
eval "$(dircolors)"

zstyle ':completion:*' matcher-list 'm:{a-z}={A-Za-z}'
zstyle ':completion:*' list-colors "${(s.:.)LS_COLORS}"
zstyle ':completion:*' menu no
zstyle ':completion:*:descriptions' format '[%d]'
zstyle ':completion:*:*:*:*:processes' command "ps -u $USER -o pid,user,comm -w -w"

# Tools
eval "$(zoxide init zsh --cmd cd)"

export FZF_DEFAULT_COMMAND='fd --hidden --strip-cwd-prefix'
export FZF_DEFAULT_OPTS="
  --ansi
  --layout=reverse
  --color=16
  --color=fg:-1,bg:-1,hl:3:bold
  --color=fg+:-1,bg+:0,hl+:3:bold:reverse
  --color=info:4,prompt:2,pointer:5,marker:2,spinner:4,header:4
  --color=border:8,preview-border:8
  --bind='?:toggle-preview'
"
export FZF_CTRL_T_COMMAND="$FZF_DEFAULT_COMMAND"
export FZF_ALT_C_COMMAND="fd --type d --hidden --strip-cwd-prefix --exclude .git"
export FZF_CTRL_R_OPTS="--no-preview"
source <(fzf --zsh)

# fzf-tab
zstyle ':fzf-tab:*' use-fzf-default-opts yes
zstyle ':fzf-tab:*' fzf-flags \
  '--height=45%' \
  '--layout=reverse' \
  '--border=rounded' \
  '--info=inline'
zstyle ':fzf-tab:*' switch-group ',' '.'
zstyle ':fzf-tab:*' continuous-trigger '/'
zstyle ':fzf-tab:complete:(kill|ps):argument-rest' fzf-preview \
  '[[ $group == "[process ID]" ]] && ps --pid=$word -o cmd --no-headers -w -w'

# Plugins
zinit light Aloxaf/fzf-tab

zinit ice wait lucid
zinit light dominik-schwabe/zsh-fnm

zinit ice wait lucid atload"_zsh_autosuggest_start"
zinit light zsh-users/zsh-autosuggestions

OMZ_plugins=(aws docker-compose git history kubectl sudo terraform)
for plugin in "${OMZ_plugins[@]}"; do
    zinit ice wait lucid
    zinit snippet "OMZP::$plugin"
done
SHOW_AWS_PROMPT=false

zinit ice wait lucid atinit"zicdreplay"
zinit light zsh-users/zsh-syntax-highlighting

# Aliases
alias ls="eza"
alias nv="nvim"
alias lg="lazygit"
alias y="yazi"
alias yd="yt-dlp -o '%(title)s.%(ext)s'"
alias imv="imv-dir"
