import Gdk from "gi://Gdk?version=3.0";

/** Converts a css color into cairo's rgba tuple. */
export function cairoColor(
    color: string,
    alpha = 1,
): [number, number, number, number] {
    const rgba = new Gdk.RGBA();
    if (!rgba.parse(color)) return [1, 1, 1, alpha];
    return [rgba.red, rgba.green, rgba.blue, rgba.alpha * alpha];
}
