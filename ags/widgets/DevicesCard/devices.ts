import { exec } from "../../utils/exec";
import { truncate } from "../../utils/format";

export interface BatteryDevice {
    name: string;
    icon: string;
    pct: number;
    label: string;
}

export async function readBatteryDevices(): Promise<BatteryDevice[]> {
    try {
        const paths = (await exec(["upower", "-e"]))
            .split("\n")
            .filter(
                (path) =>
                    path.includes("keyboard") ||
                    path.includes("mouse") ||
                    path.includes("headset") ||
                    path.includes("dev_"),
            );

        const devices: BatteryDevice[] = [];

        for (const path of paths) {
            const info = await exec(["upower", "-i", path]);
            if (!info.includes("percentage:")) continue;

            const name = info.match(/model:\s+(.*)/i)?.[1]?.trim() ?? "Bluetooth Device";
            const pct = parseInt(info.match(/percentage:\s+(\d+)%/i)?.[1] ?? "0", 10);
            const iconName = (info.match(/icon-name:\s+['"]?(.*?)['"]?$/m)?.[1] ?? "").toLowerCase();
            const lowerName = name.toLowerCase();

            let icon = "󰂯";
            if (
                iconName.includes("headset") ||
                iconName.includes("headphone") ||
                iconName.includes("audio") ||
                lowerName.includes("wh-") ||
                lowerName.includes("buds") ||
                lowerName.includes("airpods")
            ) {
                icon = "󰋋";
            } else if (
                iconName.includes("mouse") ||
                lowerName.includes("mouse") ||
                lowerName.includes("master")
            ) {
                icon = "󰍽";
            } else if (
                iconName.includes("keyboard") ||
                lowerName.includes("keyboard") ||
                lowerName.includes("keychron")
            ) {
                icon = "󰌌";
            }

            devices.push({
                name: truncate(name, 19),
                icon,
                pct: pct / 100,
                label: `${pct}%`,
            });
        }

        return devices;
    } catch {
        return [];
    }
}
