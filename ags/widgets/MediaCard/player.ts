import GdkPixbuf from "gi://GdkPixbuf?version=2.0";
import GLib from "gi://GLib?version=2.0";
import { exec } from "../../utils/exec";

export interface PlayerState {
    playing: boolean;
    title: string;
    artist: string;
    position: number;
    length: number;
    artUrl: string;
}

const FIELD_SEPARATOR = "\u001f";

export async function readPlayer(): Promise<PlayerState | null> {
    const out = await exec([
        "playerctl",
        "metadata",
        "--format",
        [
            "{{status}}",
            "{{title}}",
            "{{artist}}",
            "{{position}}",
            "{{mpris:length}}",
            "{{mpris:artUrl}}",
        ].join(FIELD_SEPARATOR),
    ]);

    if (!out) return null;

    const [status, title = "", artist = "", position = "", length = "", artUrl = ""] =
        out.split(FIELD_SEPARATOR).map((value) => value.trim());

    if (status !== "Playing" && status !== "Paused") return null;

    return {
        playing: status === "Playing",
        title,
        artist,
        position: (parseFloat(position) || 0) / 1_000_000,
        length: (parseFloat(length) || 0) / 1_000_000,
        artUrl,
    };
}

export function createCoverPath(): string {
    const dir = GLib.get_user_runtime_dir();
    const id = `${GLib.get_monotonic_time()}-${Math.random().toString(36).slice(2)}`;
    return `${dir}/ags-cover-${id}.jpg`;
}

export async function loadCover(
    artUrl: string,
    size: number,
    coverPath: string = createCoverPath(),
): Promise<GdkPixbuf.Pixbuf | null> {
    if (!artUrl) return null;

    let path = artUrl.trim().replace(/^["']|["']$/g, "");

    try {
        if (path.startsWith("data:") || path.includes("base64,")) {
            const base64 = path.includes("base64,") ? path.split("base64,")[1] : path;
            GLib.file_set_contents(coverPath, GLib.base64_decode(base64.trim()));
            path = coverPath;
        } else if (path.startsWith("file://")) {
            path = decodeURIComponent(path.replace(/^file:\/\//, ""));
        } else if (path.startsWith("http")) {
            await exec(["curl", "-s", "-L", "--max-time", "2", "-o", coverPath, path]);
            path = coverPath;
        }

        if (!GLib.file_test(path, GLib.FileTest.EXISTS)) return null;

        const pixbuf = GdkPixbuf.Pixbuf.new_from_file(path);
        const width = pixbuf.get_width();
        const height = pixbuf.get_height();
        if (width <= 0 || height <= 0) return null;

        const scale = size / Math.min(width, height);
        const scaledWidth = Math.max(size, Math.round(width * scale));
        const scaledHeight = Math.max(size, Math.round(height * scale));
        const scaled = pixbuf.scale_simple(
            scaledWidth,
            scaledHeight,
            GdkPixbuf.InterpType.BILINEAR,
        );
        if (!scaled) return null;

        const x = Math.floor((scaled.get_width() - size) / 2);
        const y = Math.floor((scaled.get_height() - size) / 2);
        return scaled.new_subpixbuf(x, y, size, size);
    } catch {
        return null;
    }
}
