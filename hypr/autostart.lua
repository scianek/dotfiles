hl.on("hyprland.start", function()
	hl.exec_cmd("$HOME/scripts/import_env tmux")
	hl.exec_cmd("wayle shell")

	hl.exec_cmd("gsettings set org.gnome.desktop.interface gtk-theme 'Mojave-Dark'")
	hl.exec_cmd("gsettings set org.gnome.desktop.interface icon-theme 'WhiteSur'")
	hl.exec_cmd("gsettings set org.gnome.desktop.interface cursor-theme 'Breeze'")
	hl.exec_cmd("gsettings set org.gnome.desktop.interface font-name 'SF Pro Text'")
	hl.exec_cmd("gsettings set org.gnome.desktop.interface color-scheme 'prefer-dark'")

	hl.exec_cmd("hyprpm reload -n")
	hl.exec_cmd("hyprpaper")
	hl.exec_cmd("vicinae server")
end)
