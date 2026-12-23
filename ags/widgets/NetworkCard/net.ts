import GLib from "gi://GLib?version=2.0";

export interface NetSpeed {
    rx: number;
    tx: number;
    iface: string;
}

/** Speeds are deltas between two reads, so each card keeps its own baseline. */
export function createNetReader(): () => NetSpeed {
    let previousRx = 0;
    let previousTx = 0;
    let previousTime = GLib.get_monotonic_time();

    return () => {
        try {
            const [, contents] = GLib.file_get_contents("/proc/net/dev");
            const lines = new TextDecoder().decode(contents).split("\n");

            let totalRx = 0;
            let totalTx = 0;
            let activeIface = "NET";

            for (const line of lines) {
                const trimmed = line.trim();
                if (
                    !trimmed ||
                    trimmed.startsWith("Inter-") ||
                    trimmed.startsWith("face") ||
                    trimmed.startsWith("lo:")
                )
                    continue;

                const parts = trimmed.split(/\s+/);
                const iface = parts[0].replace(":", "");
                if (
                    !iface.startsWith("wl") &&
                    !iface.startsWith("en") &&
                    !iface.startsWith("eth")
                )
                    continue;

                const rx = parseInt(parts[1], 10) || 0;
                const tx = parseInt(parts[9], 10) || 0;

                if (rx === 0 && tx === 0) continue;

                totalRx += rx;
                totalTx += tx;

                if (activeIface === "NET") {
                    activeIface = iface.toUpperCase();
                }
            }

            const now = GLib.get_monotonic_time();
            const delta = (now - previousTime) / 1_000_000;

            let rx = 0;
            let tx = 0;
            if (previousRx > 0 && delta > 0) {
                rx = Math.max(0, (totalRx - previousRx) / delta);
                tx = Math.max(0, (totalTx - previousTx) / delta);
            }

            previousRx = totalRx;
            previousTx = totalTx;
            previousTime = now;

            return { rx, tx, iface: activeIface };
        } catch {
            return { rx: 0, tx: 0, iface: "NET" };
        }
    };
}
