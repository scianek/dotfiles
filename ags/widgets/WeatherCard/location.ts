import GLib from "gi://GLib?version=2.0";

const STATE_DIR = GLib.build_filenamev([GLib.get_user_state_dir(), "ags"]);
const STATE_FILE = GLib.build_filenamev([STATE_DIR, "weather.json"]);

export function loadSavedCity(): string | null {
    try {
        if (!GLib.file_test(STATE_FILE, GLib.FileTest.EXISTS)) return null;

        const [, contents] = GLib.file_get_contents(STATE_FILE);
        const saved = JSON.parse(new TextDecoder().decode(contents));
        if (typeof saved.city !== "string") return null;

        const city = saved.city.trim();
        return city === "" ? null : city;
    } catch (error) {
        console.error("weather: could not read saved city", error);
        return null;
    }
}

/** Passing null removes the override, falling back to automatic location. */
export function saveCity(city: string | null): void {
    try {
        if (!city) {
            if (GLib.file_test(STATE_FILE, GLib.FileTest.EXISTS)) GLib.unlink(STATE_FILE);
            return;
        }

        GLib.mkdir_with_parents(STATE_DIR, 0o755);
        GLib.file_set_contents(STATE_FILE, `${JSON.stringify({ city }, null, 2)}\n`);
    } catch (error) {
        console.error("weather: could not save city", error);
    }
}

/** Guesses a city wttr.in understands from the system timezone. */
export function cityFromTimezone(): string {
    try {
        const identifier = GLib.DateTime.new_now_local().get_timezone().get_identifier();
        if (!identifier.includes("/")) return "";
        return identifier.split("/").pop()!.replace(/_/g, " ");
    } catch {
        return "";
    }
}
