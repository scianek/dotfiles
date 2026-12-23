import Gtk from "gi://Gtk?version=3.0";
import GLib from "gi://GLib?version=2.0";
import Card, { type CardProps } from "../Card";
import { ensureStyles, scopedStyle } from "../../utils/css";
import { poll } from "../../utils/poll";
import styles from "./style.css";

export interface ClockCardProps extends Omit<CardProps, "class" | "css" | "children"> {
    accent?: string;
    timeColor?: string;
    weekdayColor?: string;
    greetingColor?: string;
    hostColor?: string;
}

const ROOT = "clock-card";

export default function ClockCard(props: ClockCardProps) {
    const {
        accent = "#fc7ead",
        timeColor = "#ffffff",
        weekdayColor = "rgba(255, 255, 255, 0.6)",
        greetingColor = "rgba(255, 255, 255, 0.35)",
        hostColor = "rgba(255, 255, 255, 0.25)",
        ...layout
    } = props;

    const month = (<label class="cal-month" label="JAN" />) as Gtk.Label;
    const day = (<label class="cal-day" label="1" />) as Gtk.Label;
    const clock = (<label class="clock-display" label="00:00" xalign={0} />) as Gtk.Label;
    const weekday = (<label class="weekday-display" label="Monday" xalign={0} />) as Gtk.Label;
    const greeting = (<label class="clock-greeting" label="DESKTOP" xalign={1} />) as Gtk.Label;
    const host = (
        <label
            class="clock-host"
            label={`${GLib.get_user_name()}@${GLib.get_host_name()}`}
            xalign={1}
        />
    ) as Gtk.Label;

    poll(1000, () => {
        const now = GLib.DateTime.new_now_local();
        const hour = now.get_hour();

        month.set_label(now.format("%b")!.toUpperCase());
        day.set_label(now.format("%d")!);
        clock.set_label(now.format("%H:%M")!);
        weekday.set_label(now.format("%A")!);
        greeting.set_label(
            hour < 12 ? "GOOD MORNING" : hour < 18 ? "GOOD AFTERNOON" : "GOOD EVENING",
        );
    });

    ensureStyles(styles);

    const scope = scopedStyle([
        [".cal-badge", {
            backgroundColor: `alpha(${accent}, 0.12)`,
            borderColor: `alpha(${accent}, 0.25)`,
        }],
        [".cal-month", { color: accent }],
        [".clock-display", { color: timeColor }],
        [".weekday-display", { color: weekdayColor }],
        [".clock-greeting", { color: greetingColor }],
        [".clock-host", { color: hostColor }],
    ]);

    return (
        <Card class={`${ROOT} ${scope}`} spacing={18} {...layout}>
            <box class="cal-badge" vertical valign={Gtk.Align.CENTER}>
                {month}
                {day}
            </box>
            <box vertical valign={Gtk.Align.CENTER}>
                {clock}
                {weekday}
            </box>
            <box hexpand />
            <box vertical valign={Gtk.Align.CENTER}>
                {greeting}
                {host}
            </box>
        </Card>
    );
}
