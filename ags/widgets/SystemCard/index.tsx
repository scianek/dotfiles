import Gtk from "gi://Gtk?version=3.0";
import { ensureStyles, scopedStyle } from "../../utils/css";
import { clearChildren } from "../../utils/gtk";
import { poll } from "../../utils/poll";
import Card, { type CardProps } from "../Card";
import { createCpuReader, readDisks, readGpu, readRam, type DiskUsage } from "./stats";
import styles from "./style.css";

export interface SystemCardColors {
    cpu?: string;
    ram?: string;
    gpu?: string;
    vram?: string;
    disk?: string;
}

export interface SystemCardProps
    extends Omit<CardProps, "class" | "css" | "children"> {
    colors?: SystemCardColors;
    trackColor?: string;
    captionColor?: string;
    labelColor?: string;
    valueColor?: string;
    mutedColor?: string;
    /** Vertical gap between the metric rows, also used between the card sections. */
    rowGap?: number;
}

interface DiskRow {
    bar: Gtk.ProgressBar;
    used: Gtk.Label;
    total: Gtk.Label;
    free: Gtk.Label;
    badge: Gtk.Label;
}

const ROOT = "system-card";

function systemBar(name: string): Gtk.ProgressBar {
    const bar = new Gtk.ProgressBar({ hexpand: true, visible: true });
    bar.get_style_context().add_class("sys-bar");
    bar.get_style_context().add_class(name);
    return bar;
}

function MetricRow(props: {
    tag: string;
    bar: Gtk.ProgressBar;
    value: Gtk.Widget;
}): Gtk.Widget {
    return (
        <box vertical spacing={2}>
            <box>
                <label
                    class="bar-tag"
                    label={props.tag}
                    hexpand
                    xalign={0}
                    valign={Gtk.Align.BASELINE}
                />
                {props.value}
            </box>
            {props.bar}
        </box>
    ) as Gtk.Widget;
}

function formatTotalGib(gib: number): string {
    return Number(gib.toFixed(1)).toString();
}

export default function SystemCard(props: SystemCardProps) {
    const {
        colors = {},
        trackColor = "rgba(255, 255, 255, 0.08)",
        captionColor = "rgba(255, 255, 255, 0.45)",
        labelColor = "rgba(255, 255, 255, 0.45)",
        valueColor = "rgba(255, 255, 255, 0.92)",
        mutedColor = "rgba(255, 255, 255, 0.55)",
        rowGap = 24,
        ...layout
    } = props;

    const {
        cpu = "#fec2a4",
        ram = "#92b2fe",
        gpu = "#6ef0c7",
        vram = "#cb94ff",
        disk = "#69ddf5",
    } = colors;

    const cpuBar = systemBar("cpu-bar");
    const ramBar = systemBar("ram-bar");
    const gpuBar = systemBar("gpu-bar");
    const vramBar = systemBar("vram-bar");

    const cpuText = (
        <label
            class="sys-text"
            label="0%"
            xalign={1}
            valign={Gtk.Align.BASELINE}
        />
    ) as Gtk.Label;
    const gpuText = (
        <label
            class="sys-text"
            label="0%"
            xalign={1}
            valign={Gtk.Align.BASELINE}
        />
    ) as Gtk.Label;

    const ramUsed = (
        <label
            class="sys-text"
            label="0.0"
            xalign={1}
            valign={Gtk.Align.BASELINE}
        />
    ) as Gtk.Label;
    const ramTotal = (
        <label
            class="sys-muted"
            label="/ 0 GiB"
            xalign={1}
            valign={Gtk.Align.BASELINE}
        />
    ) as Gtk.Label;
    const ramValue = (
        <box class="sys-readout" spacing={4} valign={Gtk.Align.BASELINE}>
            {ramUsed}
            {ramTotal}
        </box>
    ) as Gtk.Widget;

    const vramUsed = (
        <label
            class="sys-text"
            label="0.0"
            xalign={1}
            valign={Gtk.Align.BASELINE}
        />
    ) as Gtk.Label;
    const vramTotal = (
        <label
            class="sys-muted"
            label="/ 0 GiB"
            xalign={1}
            valign={Gtk.Align.BASELINE}
        />
    ) as Gtk.Label;
    const vramValue = (
        <box class="sys-readout" spacing={4} valign={Gtk.Align.BASELINE}>
            {vramUsed}
            {vramTotal}
        </box>
    ) as Gtk.Widget;

    const diskList = (<box vertical spacing={rowGap} />) as Gtk.Box;
    const diskRows = new Map<string, DiskRow>();
    let diskKey = "";

    const renderDisks = (disks: DiskUsage[]) => {
        const key = disks.map((disk) => `${disk.mount}\0${disk.name}`).join("\n");
        if (key !== diskKey) {
            diskKey = key;
            clearChildren(diskList);
            diskRows.clear();
            for (const disk of disks) {
                const bar = systemBar("disk-bar");
                const used = (
                    <label
                        class="sys-text"
                        label={`${disk.usedGb.toFixed(1)} GB`}
                        xalign={1}
                        valign={Gtk.Align.BASELINE}
                    />
                ) as Gtk.Label;
                const total = (
                    <label
                        class="sys-muted"
                        label={`/ ${disk.totalGb.toFixed(0)} GB`}
                        xalign={1}
                        valign={Gtk.Align.BASELINE}
                    />
                ) as Gtk.Label;
                const separator = (
                    <label
                        class="sys-muted"
                        label="·"
                        xalign={1}
                        valign={Gtk.Align.BASELINE}
                    />
                ) as Gtk.Label;
                const free = (
                    <label
                        class="sys-text"
                        label={`${disk.freeGb.toFixed(1)} GB`}
                        xalign={1}
                        valign={Gtk.Align.BASELINE}
                    />
                ) as Gtk.Label;
                const freeLabel = (
                    <label
                        class="sys-muted"
                        label="free"
                        xalign={1}
                        valign={Gtk.Align.BASELINE}
                    />
                ) as Gtk.Label;
                const badge = (
                    <label
                        class="sys-badge"
                        label={`${Math.round(disk.pct * 100)}%`}
                        valign={Gtk.Align.BASELINE}
                    />
                ) as Gtk.Label;
                const value = (
                    <box
                        class="sys-readout"
                        spacing={4}
                        valign={Gtk.Align.BASELINE}
                    >
                        {used}
                        {total}
                        {separator}
                        {free}
                        {freeLabel}
                        {badge}
                    </box>
                ) as Gtk.Widget;

                diskRows.set(disk.mount, { bar, used, total, free, badge });
                diskList.add(MetricRow({ tag: disk.name, bar, value }));
            }
        }

        for (const disk of disks) {
            const row = diskRows.get(disk.mount);
            if (!row) continue;
            row.bar.set_fraction(disk.pct);
            row.used.set_label(`${disk.usedGb.toFixed(1)} GB`);
            row.total.set_label(`/ ${disk.totalGb.toFixed(0)} GB`);
            row.free.set_label(`${disk.freeGb.toFixed(1)} GB`);
            row.badge.set_label(`${Math.round(disk.pct * 100)}%`);
        }
    };

    const readCpu = createCpuReader();

    poll(2000, async () => {
        const cpuUsage = readCpu();
        const ramUsage = readRam();
        const gpuUsage = await readGpu();
        const disks = readDisks();

        cpuBar.set_fraction(cpuUsage.pct);
        cpuText.set_label(cpuUsage.label);

        ramBar.set_fraction(ramUsage.pct);
        ramUsed.set_label(ramUsage.usedGib.toFixed(1));
        ramTotal.set_label(`/ ${formatTotalGib(ramUsage.totalGib)} GiB`);

        gpuBar.set_fraction(gpuUsage.gpuPct);
        gpuText.set_label(gpuUsage.gpuLabel);

        if (gpuUsage.vram) {
            vramBar.set_fraction(gpuUsage.vram.pct);
            vramUsed.set_label(gpuUsage.vram.usedGib.toFixed(1));
            vramTotal.set_label(
                `/ ${formatTotalGib(gpuUsage.vram.totalGib)} GiB`,
            );
        } else {
            vramBar.set_fraction(0);
            vramUsed.set_label("N/A");
            vramTotal.set_label("");
        }

        renderDisks(disks);
    });

    ensureStyles(styles);

    const scope = scopedStyle([
        [".card-caption", { color: captionColor }],
        [".bar-tag", { color: labelColor }],
        [".sys-text", { color: valueColor }],
        [".sys-muted", { color: mutedColor }],
        ["progressbar.sys-bar trough", { backgroundColor: trackColor }],
        ["progressbar.cpu-bar progress", { backgroundColor: cpu }],
        ["progressbar.ram-bar progress", { backgroundColor: ram }],
        ["progressbar.gpu-bar progress", { backgroundColor: gpu }],
        ["progressbar.vram-bar progress", { backgroundColor: vram }],
        ["progressbar.disk-bar progress", { backgroundColor: disk }],
    ]);

    return (
        <Card class={`${ROOT} ${scope}`} vertical spacing={rowGap} {...layout}>
            <label
                class="card-caption"
                label="SYSTEM ACTIVITY & STORAGE"
                xalign={0}
            />
            <box spacing={24} hexpand>
                <box vertical spacing={rowGap} hexpand>
                    <MetricRow tag="CPU" bar={cpuBar} value={cpuText} />
                    <MetricRow tag="RAM" bar={ramBar} value={ramValue} />
                </box>
                <box vertical spacing={rowGap} hexpand>
                    <MetricRow tag="GPU" bar={gpuBar} value={gpuText} />
                    <MetricRow tag="VRAM" bar={vramBar} value={vramValue} />
                </box>
            </box>
            {diskList}
        </Card>
    );
}
