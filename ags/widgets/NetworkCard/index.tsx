import Gtk from "gi://Gtk?version=3.0";
import Card, { type CardProps } from "../Card";
import { cairoColor } from "../../utils/color";
import { ensureStyles, scopedStyle } from "../../utils/css";
import { formatSpeed } from "../../utils/format";
import { poll } from "../../utils/poll";
import { createNetReader } from "./net";
import styles from "./style.css";

export interface NetworkCardProps extends Omit<CardProps, "class" | "css" | "children"> {
    downloadColor?: string;
    uploadColor?: string;
    gridColor?: string;
    badgeColor?: string;
    badgeBackground?: string;
    graphHeight?: number;
    samples?: number;
}

const ROOT = "network-card";

export default function NetworkCard(props: NetworkCardProps) {
    const {
        downloadColor = "#69ddf5",
        uploadColor = "#cb94ff",
        gridColor = "rgba(255, 255, 255, 0.05)",
        badgeColor = "rgba(255, 255, 255, 0.6)",
        badgeBackground = "rgba(255, 255, 255, 0.08)",
        graphHeight = 72,
        samples = 38,
        ...layout
    } = props;

    const points = Math.max(2, samples);
    const rxHistory = new Array<number>(points).fill(0);
    const txHistory = new Array<number>(points).fill(0);

    const ifaceBadge = (<label class="net-iface-badge" label="NET" />) as Gtk.Label;
    const download = (<label class="net-stat-dl" label="󰇚 0 B/s" />) as Gtk.Label;
    const upload = (<label class="net-stat-ul" label="󰕒 0 B/s" />) as Gtk.Label;

    const graph = new Gtk.DrawingArea({
        height_request: graphHeight,
        hexpand: true,
        visible: true,
    });

    graph.connect("draw", (widget, cr) => {
        const width = widget.get_allocated_width();
        const height = widget.get_allocated_height();
        const step = width / (points - 1);
        const max = Math.max(10 * 1024, ...rxHistory, ...txHistory);

        cr.setSourceRGBA(...cairoColor(gridColor));
        cr.setLineWidth(1);
        cr.setDash([3, 4], 0);
        cr.moveTo(0, height * 0.33);
        cr.lineTo(width, height * 0.33);
        cr.stroke();
        cr.moveTo(0, height * 0.66);
        cr.lineTo(width, height * 0.66);
        cr.stroke();
        cr.setDash([], 0);

        const y = (value: number) => height - (value / max) * (height - 6) - 2;

        cr.newPath();
        cr.moveTo(0, height);
        for (let i = 0; i < points; i++) cr.lineTo(i * step, y(rxHistory[i]));
        cr.lineTo(width, height);
        cr.closePath();
        cr.setSourceRGBA(...cairoColor(downloadColor, 0.16));
        cr.fillPreserve();
        cr.setSourceRGBA(...cairoColor(downloadColor, 0.9));
        cr.setLineWidth(2);
        cr.stroke();

        cr.newPath();
        cr.moveTo(0, y(txHistory[0]));
        for (let i = 1; i < points; i++) cr.lineTo(i * step, y(txHistory[i]));
        cr.setSourceRGBA(...cairoColor(uploadColor, 0.9));
        cr.setLineWidth(2);
        cr.stroke();

        return false;
    });

    const readNet = createNetReader();

    poll(1000, () => {
        const net = readNet();

        ifaceBadge.set_label(net.iface);
        download.set_label(`󰇚 ${formatSpeed(net.rx)}`);
        upload.set_label(`󰕒 ${formatSpeed(net.tx)}`);

        rxHistory.shift();
        rxHistory.push(net.rx);
        txHistory.shift();
        txHistory.push(net.tx);

        graph.queue_draw();
    });

    ensureStyles(styles);

    const scope = scopedStyle([
        [".net-iface-badge", {
            color: badgeColor,
            backgroundColor: badgeBackground,
        }],
        [".net-stat-dl", { color: downloadColor }],
        [".net-stat-ul", { color: uploadColor }],
    ]);

    return (
        <Card class={`${ROOT} ${scope}`} vertical spacing={8} {...layout}>
            <box>
                <box spacing={8} valign={Gtk.Align.CENTER}>
                    <label class="card-caption" label="NETWORK TRAFFIC" />
                    {ifaceBadge}
                </box>
                <box hexpand />
                <box spacing={14} valign={Gtk.Align.CENTER}>
                    {download}
                    {upload}
                </box>
            </box>
            {graph}
        </Card>
    );
}
