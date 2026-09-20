local scripts = require("scripts")

local mainMod = "SUPER"

local function run_ghostty_tmux(program)
	return hl.dsp.exec_cmd("ghostty -e tmux new-session " .. program)
end

hl.bind(mainMod .. " + C", hl.dsp.window.close())
hl.bind(mainMod .. " + Q", run_ghostty_tmux("zsh"))
hl.bind(mainMod .. " + N", run_ghostty_tmux("zsh -i -c nvim"))
hl.bind(mainMod .. " + F", run_ghostty_tmux("zsh -i -c yazi"))
hl.bind(mainMod .. " + grave", hl.dsp.workspace.toggle_special(""))
hl.bind(mainMod .. " + SHIFT + grave", hl.dsp.window.move({ workspace = "special" }))
hl.bind(mainMod .. " + SHIFT + F", hl.dsp.window.float({ action = "toggle" }))
hl.bind(mainMod .. " + S", hl.dsp.exec_cmd("~/.local/bin/shotsnap"))
hl.bind(mainMod .. " + M", scripts.move_to_empty_workspace)
hl.bind(mainMod .. " + T", hl.dsp.layout("togglesplit"))
hl.bind(mainMod .. " + I", hl.dsp.exec_cmd("hyprlock"))

hl.bind(mainMod .. " + Space", hl.dsp.exec_cmd("vicinae toggle"))
hl.bind(mainMod .. " + V", hl.dsp.exec_cmd("vicinae vicinae://launch/clipboard/history"))
hl.bind(mainMod .. " + W", hl.dsp.exec_cmd("vicinae vicinae://launch/wm/switch-windows"))
hl.bind(mainMod .. " + E", hl.dsp.exec_cmd("vicinae vicinae://launch/core/search-emojis"))
hl.bind(mainMod .. " + SLASH", hl.dsp.exec_cmd("vicinae vicinae://launch/files/search"))
hl.bind(mainMod .. " + T", hl.dsp.exec_cmd("vicinae vicinae://launch/browser-extension/browse-tabs"))
hl.bind(mainMod .. " + P", hl.dsp.exec_cmd("vicinae vicinae://launch/power"))

hl.bind("XF86AudioMute", hl.dsp.exec_cmd("wpctl set-mute @DEFAULT_AUDIO_SINK@ toggle"))
hl.bind("XF86AudioLowerVolume", hl.dsp.exec_cmd("wpctl set-volume @DEFAULT_AUDIO_SINK@ 5%-"), { repeating = true })
hl.bind("XF86AudioRaiseVolume", hl.dsp.exec_cmd("wpctl set-volume @DEFAULT_AUDIO_SINK@ 5%+"), { repeating = true })
hl.bind("XF86MonBrightnessDown", hl.dsp.exec_cmd("brillo -u 150000 -U 1"), { repeating = true })
hl.bind("XF86MonBrightnessUp", hl.dsp.exec_cmd("brillo -u 150000 -A 1"), { repeating = true })
hl.bind("XF86AudioPlay", hl.dsp.exec_cmd("playerctl play-pause"))
hl.bind("XF86AudioPrev", hl.dsp.exec_cmd("playerctl previous"))
hl.bind("XF86AudioNext", hl.dsp.exec_cmd("playerctl next"))

hl.bind(mainMod .. " + SHIFT + C", scripts.colorpicker)

hl.bind(mainMod .. " + H", hl.dsp.focus({ direction = "left" }))
hl.bind(mainMod .. " + J", hl.dsp.focus({ direction = "right" }))
hl.bind(mainMod .. " + K", hl.dsp.focus({ direction = "up" }))
hl.bind(mainMod .. " + L", hl.dsp.focus({ direction = "down" }))

for i = 1, 10 do
	local key = i % 10
	hl.bind(mainMod .. " + " .. key, hl.dsp.focus({ workspace = i }))
	hl.bind(mainMod .. " + SHIFT + " .. key, hl.dsp.window.move({ workspace = i }))
end

hl.bind(mainMod .. " + Z", hl.dsp.window.drag(), { mouse = true })
hl.bind(mainMod .. " + A", hl.dsp.window.resize(), { mouse = true })

hl.bind(mainMod .. " + mouse_down", hl.dsp.focus({ workspace = "e+1" }))
hl.bind(mainMod .. " + mouse_up", hl.dsp.focus({ workspace = "e-1" }))

hl.bind(mainMod .. " + mouse:272", hl.dsp.window.drag(), { mouse = true })
hl.bind(mainMod .. " + mouse:273", hl.dsp.window.resize(), { mouse = true })

hl.bind(mainMod .. " + Semicolon", hl.dsp.layout("splitratio -0.1"), { repeating = true })
hl.bind(mainMod .. " + Apostrophe", hl.dsp.layout("splitratio +0.1"), { repeating = true })
