import Gtk from "gi://Gtk?version=3.0";

export function clearChildren(container: Gtk.Container): void {
    for (const child of container.get_children()) child.destroy();
}
