hl.monitor({
	output = "",
	mode = "preferred",
	position = "auto",
	scale = 1.25,
})

hl.env("XDG_CURRENT_DESKTOP", "Hyprland")
hl.env("XDG_SESSION_TYPE", "wayland")
hl.env("XDG_SESSION_DESKTOP", "Hyprland")
hl.env("QT_AUTO_SCREEN_SCALE_FACTOR", "1")
hl.env("QT_WAYLAND_DISABLE_WINDOWDECORATION", "1")
hl.env("QT_QPA_PLATFORMTHEME", "qt5ct")

hl.config({
	general = {
		gaps_in = 8,
		gaps_out = 12,
		border_size = 2,
		col = {
			active_border = "#1C2F54",
			inactive_border = "#1C2F5477",
		},
		layout = "dwindle",
	},
	decoration = {
		rounding = 12,
		rounding_power = 4.0,
		dim_special = 0.3,

		shadow = {
			enabled = true,
			range = 25,
			render_power = 4,
			color = "rgba(00000035)",
		},

		blur = {
			enabled = true,
			size = 12,
			passes = 4,
			brightness = 1.1,
			contrast = 1.3,
			vibrancy = 0.3,
			vibrancy_darkness = 0.1,
			ignore_opacity = true,
			noise = 0.02,
		},
	},
	animations = {
		enabled = true,
	},
	dwindle = {
		preserve_split = true,
		force_split = 2,
	},
	master = {
		new_on_top = true,
	},
	misc = {
		disable_hyprland_logo = true,
		animate_manual_resizes = true,
		animate_mouse_windowdragging = true,
		focus_on_activate = true,
	},
	xwayland = {
		force_zero_scaling = true,
	},
	input = {
		kb_layout = "pl",
		kb_variant = "",
		kb_model = "",
		kb_options = "ctrl:nocaps",
		kb_rules = "",
		follow_mouse = 1,
		touchpad = {
			natural_scroll = true,
			middle_button_emulation = true,
		},
	},
})

hl.curve("smooth", { type = "bezier", points = { { 0.05, 0.7 }, { 0.1, 1 } } })
hl.curve("overshot", { type = "bezier", points = { { 0.05, 0.9 }, { 0.1, 1.1 } } })

hl.animation({ leaf = "windows", enabled = true, speed = 5, bezier = "overshot", style = "popin 60%" })
hl.animation({ leaf = "windowsOut", enabled = true, speed = 5, bezier = "default", style = "slide" })
hl.animation({ leaf = "border", enabled = true, speed = 10, bezier = "default" })
hl.animation({ leaf = "fade", enabled = true, speed = 7, bezier = "default" })
hl.animation({ leaf = "workspaces", enabled = true, speed = 2.5, bezier = "smooth", style = "slidefade 15%" })
hl.animation({ leaf = "specialWorkspace", enabled = true, speed = 3, bezier = "smooth", style = "slidevert" })

hl.layer_rule({
	name = "vicinae-blur",
	match = { namespace = "vicinae" },
	blur = true,
})

hl.window_rule({
	name = "yazi-picker",
	match = { class = "^yazi.picker$" },
	float = true,
	size = "1280 720",
	center = true,
})

hl.layer_rule({
	name = "ags-desktop-widgets",
	match = { namespace = "^ags-desktop-widget$" },
	blur = true,
	ignore_alpha = 0.25,
})

require("autostart")
require("binds")
