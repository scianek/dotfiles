import type GdkPixbuf from "gi://GdkPixbuf?version=2.0";
import Gtk from "gi://Gtk?version=3.0";
import { Gdk } from "astal/gtk3";
import Card, { type CardProps } from "../Card";
import { cairoColor } from "../../utils/color";
import { ensureStyles, scopedStyle } from "../../utils/css";
import { exec } from "../../utils/exec";
import { formatTime, truncate } from "../../utils/format";
import { poll } from "../../utils/poll";
import { createCoverPath, loadCover, readPlayer } from "./player";
import styles from "./style.css";

export interface MediaCardProps extends Omit<CardProps, "class" | "css" | "children"> {
    accent?: string;
    accentHover?: string;
    trackColor?: string;
    titleColor?: string;
    artistColor?: string;
    timeColor?: string;
    controlColor?: string;
    coverSize?: number;
    coverRadius?: number;
}

const ROOT = "media-card";

export default function MediaCard(props: MediaCardProps) {
    const {
        accent = "#cb94ff",
        accentHover = "#d8adff",
        trackColor = "rgba(255, 255, 255, 0.08)",
        titleColor = "#ffffff",
        artistColor = "rgba(255, 255, 255, 0.55)",
        timeColor = "rgba(255, 255, 255, 0.45)",
        controlColor = "rgba(255, 255, 255, 0.7)",
        coverSize = 64,
        coverRadius = 16,
        ...layout
    } = props;

    let isDragging = false;
    let currentCover: GdkPixbuf.Pixbuf | null = null;
    let lastArtUrl = "";
    const coverPath = createCoverPath();

    const scrubber = new Gtk.Scale({
        orientation: Gtk.Orientation.HORIZONTAL,
        draw_value: false,
        hexpand: true,
        visible: true,
    });
    scrubber.get_style_context().add_class("media-scale");

    scrubber.connect("button-press-event", () => {
        isDragging = true;
        return false;
    });

    scrubber.connect("button-release-event", () => {
        isDragging = false;
        exec(["playerctl", "position", scrubber.get_value().toFixed(1)]);
        return false;
    });

    const cover = new Gtk.DrawingArea({
        width_request: coverSize,
        height_request: coverSize,
        valign: Gtk.Align.CENTER,
        halign: Gtk.Align.CENTER,
        visible: true,
    });

    cover.connect("draw", (widget, cr) => {
        const width = widget.get_allocated_width();
        const height = widget.get_allocated_height();
        const radius = coverRadius;

        cr.newSubPath();
        cr.arc(width - radius, radius, radius, -Math.PI / 2, 0);
        cr.arc(width - radius, height - radius, radius, 0, Math.PI / 2);
        cr.arc(radius, height - radius, radius, Math.PI / 2, Math.PI);
        cr.arc(radius, radius, radius, Math.PI, (3 * Math.PI) / 2);
        cr.closePath();
        cr.clip();

        if (currentCover) {
            Gdk.cairo_set_source_pixbuf(cr, currentCover, 0, 0);
            cr.paint();
        } else {
            cr.setSourceRGBA(...cairoColor(accent, 0.15));
            cr.paint();
        }

        return false;
    });

    const fallbackIcon = (
        <label
            class="album-fallback-icon"
            label="󰎆"
            halign={Gtk.Align.CENTER}
            valign={Gtk.Align.CENTER}
        />
    ) as Gtk.Label;

    const albumCover = new Gtk.Overlay({
        valign: Gtk.Align.CENTER,
        halign: Gtk.Align.CENTER,
        visible: true,
    });
    albumCover.add(cover);
    albumCover.add_overlay(fallbackIcon);

    const title = (<label class="media-title" label="Not Playing" xalign={0} />) as Gtk.Label;
    const artist = (
        <label class="media-artist" label="No active player" xalign={0} />
    ) as Gtk.Label;
    const elapsed = (
        <label class="media-time-text" label="0:00 / 0:00" xalign={1} />
    ) as Gtk.Label;

    const playIcon = (<label label="󰐊" halign={Gtk.Align.CENTER} valign={Gtk.Align.CENTER} />) as Gtk.Label;
    playIcon.get_style_context().add_class("play-icon-paused");

    const controlButton = (icon: string, onClicked: () => void) => {
        const button = new Gtk.Button({ relief: Gtk.ReliefStyle.NONE, visible: true });
        button.get_style_context().add_class("media-ctrl-btn");
        button.add(new Gtk.Label({ label: icon, visible: true }));
        button.connect("clicked", onClicked);
        return button;
    };

    const previousButton = controlButton("󰒮", () => exec(["playerctl", "previous"]));
    const nextButton = controlButton("󰒭", () => exec(["playerctl", "next"]));

    const playButton = new Gtk.Button({ relief: Gtk.ReliefStyle.NONE, visible: true });
    playButton.get_style_context().add_class("media-play-btn");
    playButton.add(playIcon);
    playButton.connect("clicked", () => exec(["playerctl", "play-pause"]));

    const setPlaying = (playing: boolean) => {
        playIcon.set_label(playing ? "󰏤" : "󰐊");
        playIcon.get_style_context().remove_class(
            playing ? "play-icon-paused" : "play-icon-playing",
        );
        playIcon.get_style_context().add_class(
            playing ? "play-icon-playing" : "play-icon-paused",
        );
    };

    const resetCover = () => {
        if (lastArtUrl === "") return;
        lastArtUrl = "";
        currentCover = null;
        fallbackIcon.visible = true;
        cover.queue_draw();
    };

    poll(1000, async () => {
        const player = await readPlayer();

        if (!player) {
            title.set_label("Not Playing");
            artist.set_label("No active player");
            setPlaying(false);
            resetCover();
            if (!isDragging) {
                scrubber.set_range(0, 100);
                scrubber.set_value(0);
            }
            elapsed.set_label("0:00 / 0:00");
            return;
        }

        title.set_label(player.title ? truncate(player.title, 25) : "Unknown");
        artist.set_label(player.artist ? truncate(player.artist, 29) : "Unknown Artist");
        setPlaying(player.playing);

        if (player.artUrl !== lastArtUrl) {
            lastArtUrl = player.artUrl;
            currentCover = await loadCover(player.artUrl, coverSize, coverPath);
            fallbackIcon.visible = currentCover === null;
            cover.queue_draw();
        }

        if (player.length > 0) {
            if (!isDragging) {
                scrubber.set_range(0, player.length);
                scrubber.set_value(player.position);
            }
            elapsed.set_label(
                `${formatTime(player.position)} / ${formatTime(player.length)}`,
            );
        } else {
            if (!isDragging) {
                scrubber.set_range(0, 100);
                scrubber.set_value(0);
            }
            elapsed.set_label("Live");
        }
    });

    ensureStyles(styles);

    const scope = scopedStyle([
        [".media-title", { color: titleColor }],
        [".media-artist", { color: artistColor }],
        [".media-time-text", { color: timeColor }],
        [".album-fallback-icon", { color: accent }],
        ["scale.media-scale trough", { backgroundColor: trackColor }],
        ["scale.media-scale highlight", { backgroundColor: accent }],
        [".media-ctrl-btn", { color: controlColor }],
        [".media-play-btn", { backgroundColor: accent }],
        [".media-play-btn:hover", { backgroundColor: accentHover }],
    ]);

    return (
        <Card class={`${ROOT} ${scope}`} spacing={16} {...layout}>
            {albumCover}
            <box vertical hexpand valign={Gtk.Align.CENTER} spacing={8}>
                <box>
                    <box vertical hexpand valign={Gtk.Align.CENTER}>
                        {title}
                        {artist}
                    </box>
                    <box spacing={8} valign={Gtk.Align.CENTER}>
                        {previousButton}
                        {playButton}
                        {nextButton}
                    </box>
                </box>
                <box vertical spacing={3}>
                    {scrubber}
                    {elapsed}
                </box>
            </box>
        </Card>
    );
}
