import Gtk from "gi://Gtk?version=3.0";
import Card, { type CardProps } from "../Card";
import { ensureStyles, scopedStyle } from "../../utils/css";
import { clearChildren } from "../../utils/gtk";
import { poll } from "../../utils/poll";
import { readBatteryDevices, type BatteryDevice } from "./devices";
import styles from "./style.css";

export interface DevicesCardProps extends Omit<CardProps, "class" | "css" | "children"> {
    title?: string;
    badgeLabel?: string;
    accent?: string;
    nameColor?: string;
    pctColor?: string;
    trackColor?: string;
}

const ROOT = "devices-card";

function DeviceRow(props: { device: BatteryDevice }): Gtk.Widget {
    const { device } = props;

    const bar = new Gtk.ProgressBar({
        hexpand: true,
        fraction: device.pct,
        visible: true,
    });
    bar.get_style_context().add_class("device-bar");

    return (
        <box spacing={12} valign={Gtk.Align.CENTER}>
            <label class="device-icon" label={device.icon} width_request={24} />
            <label class="device-name" label={device.name} width_request={140} xalign={0} />
            {bar}
            <label class="device-pct" label={device.label} width_request={40} xalign={1} />
        </box>
    ) as Gtk.Widget;
}

export default function DevicesCard(props: DevicesCardProps) {
    const {
        title = "CONNECTED DEVICES",
        badgeLabel = "BLUETOOTH",
        accent = "#6ef0c7",
        nameColor = "rgba(255, 255, 255, 0.85)",
        pctColor = "rgba(255, 255, 255, 0.65)",
        trackColor = "rgba(255, 255, 255, 0.08)",
        ...layout
    } = props;

    const list = (<box vertical spacing={8} />) as Gtk.Box;

    const header = (
        <box spacing={8}>
            <label class="card-caption" label={title} xalign={0} hexpand />
            <label class="device-badge" label={badgeLabel} />
        </box>
    );

    ensureStyles(styles);

    const scope = scopedStyle([
        [".device-badge", {
            color: accent,
            backgroundColor: `alpha(${accent}, 0.12)`,
        }],
        [".device-icon", { color: accent }],
        [".device-name", { color: nameColor }],
        [".device-pct", { color: pctColor }],
        ["progressbar.device-bar trough", { backgroundColor: trackColor }],
        ["progressbar.device-bar progress", { backgroundColor: accent }],
    ]);

    const card = Card({
        class: `${ROOT} ${scope}`,
        vertical: true,
        spacing: 8,
        visible: false,
        ...layout,
        children: [header, list],
    });

    poll(15000, async () => {
        const devices = await readBatteryDevices();
        if (devices.length === 0) {
            card.set_visible(false);
            return;
        }

        card.set_visible(true);
        clearChildren(list);
        for (const device of devices) list.add(DeviceRow({ device }));
    });

    return card;
}
