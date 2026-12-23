import Gio from "gi://Gio?version=2.0";
import GioUnix from "gi://GioUnix?version=2.0";
import GLib from "gi://GLib?version=2.0";
import { exec } from "../../utils/exec";

export interface Usage {
    pct: number;
    label: string;
}

export interface MemoryUsage {
    pct: number;
    usedGib: number;
    totalGib: number;
}

export interface StorageUsage {
    pct: number;
    usedGb: number;
    totalGb: number;
    freeGb: number;
}

export interface DiskUsage extends StorageUsage {
    mount: string;
    /** "ROOT STORAGE (/)" for root, otherwise the mountpoint's last segment. */
    name: string;
}

export interface GpuUsage {
    gpuPct: number;
    gpuLabel: string;
    vram: MemoryUsage | null;
}

const GIB = 1024 * 1024 * 1024;
const GB = 1000 * 1000 * 1000;

function readUsage(mount: string): StorageUsage {
    try {
        const info = Gio.File.new_for_path(mount).query_filesystem_info(
            "filesystem::size,filesystem::free",
            null,
        );
        const size = info.get_attribute_uint64("filesystem::size");
        const free = info.get_attribute_uint64("filesystem::free");

        if (size > 0) {
            const used = size - free;
            const pct = used / size;
            return {
                pct,
                usedGb: used / GB,
                totalGb: size / GB,
                freeGb: free / GB,
            };
        }
    } catch {
        // fall through to the empty reading
    }

    return { pct: 0, usedGb: 0, totalGb: 0, freeGb: 0 };
}

/** Boot/EFI partitions are system plumbing rather than storage worth showing. */
function isBootMount(mount: string): boolean {
    return mount === "/efi" || mount === "/boot" || mount.startsWith("/boot/");
}

function mountName(mount: string): string {
    if (mount === "/") return "ROOT STORAGE (/)";
    const trimmed = mount.replace(/\/+$/, "");
    return trimmed.slice(trimmed.lastIndexOf("/") + 1) || mount;
}

function readMountPoints(): string[] {
    const mounts = new Map<string, true>();

    try {
        // 2.84+ API, with the older helper as a fallback.
        const [entries] =
            typeof GioUnix.mount_entries_get === "function"
                ? GioUnix.mount_entries_get()
                : GioUnix.mounts_get();

        for (const entry of entries) {
            const device = entry.get_device_path();
            const mount = entry.get_mount_path();
            const root = entry.get_root_path() ?? "/";

            if (!device.startsWith("/dev/")) continue;
            if (device.startsWith("/dev/loop")) continue;
            if (isBootMount(mount)) continue;
            // Bind mounts and btrfs subvolumes repeat a partition already shown.
            if (root !== "/") continue;

            mounts.set(mount, true);
        }
    } catch {
        // fall through to root-only below
    }

    return [...mounts.keys()].sort((a, b) => {
        if (a === "/") return -1;
        if (b === "/") return 1;
        return a < b ? -1 : 1;
    });
}

export function readDisks(): DiskUsage[] {
    const mounts = readMountPoints();
    if (!mounts.includes("/")) mounts.unshift("/");

    return mounts.map((mount) => ({
        mount,
        name: mountName(mount),
        ...readUsage(mount),
    }));
}

export function readRam(): MemoryUsage {
    try {
        const [, contents] = GLib.file_get_contents("/proc/meminfo");
        const text = new TextDecoder().decode(contents);
        const total = parseInt(text.match(/MemTotal:\s+(\d+)/)?.[1] ?? "0", 10);
        const available = parseInt(
            text.match(/MemAvailable:\s+(\d+)/)?.[1] ?? "0",
            10,
        );

        if (total > 0) {
            const used = total - available;
            return {
                pct: used / total,
                usedGib: used / 1024 / 1024,
                totalGib: total / 1024 / 1024,
            };
        }
    } catch {
        // fall through to the empty reading
    }

    return { pct: 0, usedGib: 0, totalGib: 0 };
}

/** Cpu usage is a delta between two reads, so each card keeps its own pair. */
export function createCpuReader(): () => Usage {
    let previousIdle = 0;
    let previousTotal = 0;

    return () => {
        try {
            const [, contents] = GLib.file_get_contents("/proc/stat");
            const line = new TextDecoder().decode(contents).split("\n")[0];
            const parts = line.trim().split(/\s+/).slice(1).map(Number);
            const idle = parts[3] + (parts[4] ?? 0);
            const total = parts.reduce((sum, value) => sum + value, 0);

            const deltaIdle = idle - previousIdle;
            const deltaTotal = total - previousTotal;
            previousIdle = idle;
            previousTotal = total;

            if (deltaTotal === 0) return { pct: 0, label: "0%" };

            const pct = Math.max(0, Math.min(1, (deltaTotal - deltaIdle) / deltaTotal));
            return { pct, label: `${Math.round(pct * 100)}%` };
        } catch {
            return { pct: 0, label: "0%" };
        }
    };
}

function isNvidiaSuspended(): boolean {
    let enumerator: Gio.FileEnumerator | null = null;

    try {
        const dir = Gio.File.new_for_path("/sys/bus/pci/devices");
        enumerator = dir.enumerate_children(
            "standard::name",
            Gio.FileQueryInfoFlags.NONE,
            null,
        );

        for (let info = enumerator.next_file(null); info; info = enumerator.next_file(null)) {
            const base = `/sys/bus/pci/devices/${info.get_name()}`;
            const vendorFile = `${base}/vendor`;
            if (!GLib.file_test(vendorFile, GLib.FileTest.EXISTS)) continue;

            const [, vendorBytes] = GLib.file_get_contents(vendorFile);
            const vendor = new TextDecoder().decode(vendorBytes).trim().toLowerCase();
            if (vendor !== "0x10de") continue;

            const classFile = `${base}/class`;
            if (!GLib.file_test(classFile, GLib.FileTest.EXISTS)) continue;

            const [, classBytes] = GLib.file_get_contents(classFile);
            const deviceClass = new TextDecoder().decode(classBytes).trim().toLowerCase();
            if (!deviceClass.startsWith("0x03")) continue;

            const statusFile = `${base}/power/runtime_status`;
            if (!GLib.file_test(statusFile, GLib.FileTest.EXISTS)) continue;

            const [, statusBytes] = GLib.file_get_contents(statusFile);
            const status = new TextDecoder().decode(statusBytes).trim();
            if (status === "suspended") return true;
        }
    } catch {
        // Fall through and let nvidia-smi report availability.
    } finally {
        enumerator?.close(null);
    }

    return false;
}

export async function readGpu(): Promise<GpuUsage> {
    const idle: GpuUsage = { gpuPct: 0, gpuLabel: "N/A", vram: null };

    if (!isNvidiaSuspended()) {
        try {
            const out = await exec([
                "nvidia-smi",
                "--query-gpu=utilization.gpu,memory.used,memory.total",
                "--format=csv,noheader,nounits",
            ]);

            if (out && !out.includes("failed")) {
                const [util, used, total] = out
                    .split(",")
                    .map((value) => parseFloat(value.trim()));

                if (!isNaN(util) && !isNaN(used) && !isNaN(total) && total > 0) {
                    const vramPct = Math.min(1, Math.max(0, used / total));
                    return {
                        gpuPct: Math.min(1, Math.max(0, util / 100)),
                        gpuLabel: `${Math.round(util)}%`,
                        vram: {
                            pct: vramPct,
                            usedGib: used / 1024,
                            totalGib: total / 1024,
                        },
                    };
                }
            }
        } catch {
            // amdgpu fallback below
        }
    }

    try {
        for (const card of ["card0", "card1"]) {
            const base = `/sys/class/drm/${card}/device`;
            const busyFile = `${base}/gpu_busy_percent`;
            if (!GLib.file_test(busyFile, GLib.FileTest.EXISTS)) continue;

            const [, busyBytes] = GLib.file_get_contents(busyFile);
            const util = parseFloat(new TextDecoder().decode(busyBytes).trim()) || 0;

            let vram: MemoryUsage | null = null;
            const usedFile = `${base}/mem_info_vram_used`;
            const totalFile = `${base}/mem_info_vram_total`;

            if (
                GLib.file_test(usedFile, GLib.FileTest.EXISTS) &&
                GLib.file_test(totalFile, GLib.FileTest.EXISTS)
            ) {
                const [, usedBytes] = GLib.file_get_contents(usedFile);
                const [, totalBytes] = GLib.file_get_contents(totalFile);
                const used = parseFloat(new TextDecoder().decode(usedBytes).trim()) || 0;
                const total = parseFloat(new TextDecoder().decode(totalBytes).trim()) || 1;

                vram = {
                    pct: Math.min(1, Math.max(0, used / total)),
                    usedGib: used / GIB,
                    totalGib: total / GIB,
                };
            }

            return {
                gpuPct: Math.min(1, Math.max(0, util / 100)),
                gpuLabel: `${Math.round(util)}%`,
                vram,
            };
        }
    } catch {
        // report the card as unavailable
    }

    return idle;
}
