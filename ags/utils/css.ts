import Gtk from "gi://Gtk?version=3.0";
import Gdk from "gi://Gdk?version=3.0";

export type Declarations = Record<string, string | number | undefined>;

const registered = new Set<string>();
let instanceCount = 0;

/**
 * Registers a component stylesheet once for the whole app.
 *
 * Gtk3 style providers added to a widget only style that widget, they are not
 * inherited by its children, so component sheets are added to the screen and
 * kept apart by prefixing every rule with the component's root class.
 */
export function ensureStyles(css: string): void {
    if (registered.has(css)) return;
    registered.add(css);
    addProvider(css, Gtk.STYLE_PROVIDER_PRIORITY_APPLICATION);
}

/**
 * Registers css for a single component instance under a generated class name
 * and returns that class. Put the class on the component root; rules are
 * matched below it, and "&" targets the root element itself.
 *
 * Instance rules use a higher priority than the component stylesheet, so props
 * always win over the defaults in style.css.
 */
export function scopedStyle(
    rules: Array<[selector: string, declarations: Declarations]>,
): string {
    const scope = `instance-${++instanceCount}`;

    const css = rules
        .map(([selector, declarations]) =>
            rule(
                selector.includes("&")
                    ? selector.replace(/&/g, `.${scope}`)
                    : `.${scope} ${selector}`,
                declarations,
            ),
        )
        .join("");

    addProvider(css, Gtk.STYLE_PROVIDER_PRIORITY_USER);
    return scope;
}

function addProvider(css: string, priority: number): void {
    const screen = Gdk.Screen.get_default();
    if (!screen || css.trim() === "") return;

    const provider = new Gtk.CssProvider();
    provider.load_from_data(new TextEncoder().encode(css));
    Gtk.StyleContext.add_provider_for_screen(screen, provider, priority);
}

function rule(selector: string, declarations: Declarations): string {
    const body = Object.entries(declarations)
        .filter(([, value]) => value !== undefined)
        .map(([property, value]) => `${kebabCase(property)}: ${cssValue(value)};`)
        .join(" ");

    return body ? `${selector} { ${body} }\n` : "";
}

function cssValue(value: string | number | undefined): string {
    return typeof value === "number" ? `${value}px` : String(value);
}

function kebabCase(property: string): string {
    return property.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);
}
