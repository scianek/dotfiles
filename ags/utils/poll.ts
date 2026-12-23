import GLib from "gi://GLib?version=2.0";

/**
 * Runs `update` immediately and then every `intervalMs`, never overlapping
 * a slow async update with the next tick.
 */
export function poll(
    intervalMs: number,
    update: () => void | Promise<void>,
): void {
    let busy = false;

    const tick = () => {
        if (busy) return GLib.SOURCE_CONTINUE;
        busy = true;
        Promise.resolve()
            .then(update)
            .catch((error) => console.error(`poll (${intervalMs}ms):`, error))
            .finally(() => {
                busy = false;
            });
        return GLib.SOURCE_CONTINUE;
    };

    tick();
    GLib.timeout_add(GLib.PRIORITY_DEFAULT, intervalMs, tick);
}
