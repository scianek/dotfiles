local M = {}

function M.move_to_empty_workspace()
    local id = 1
    while hl.get_workspace(tostring(id)) ~= nil do
        id = id + 1
    end
    hl.dispatch(hl.dsp.window.move({ workspace = id }))
end

function M.colorpicker()
    local script = [[
        color=$(hyprpicker)
        if [ -n "$color" ]; then
            wl-copy "$color"
            convert -size 100x100 "xc:$color" /tmp/color.png
            notify-send -i /tmp/color.png "$color copied to clipboard" -t 3000
        fi
    ]]

    os.execute("bash -c '" .. script .. "' &")
end

return M
