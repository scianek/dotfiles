import Gtk from "gi://Gtk?version=3.0";
import GLib from "gi://GLib?version=2.0";
import Card, { type CardProps } from "../Card";
import { ensureStyles, scopedStyle, type Declarations } from "../../utils/css";
import { exec } from "../../utils/exec";
import { truncate } from "../../utils/format";
import { clearChildren } from "../../utils/gtk";
import { poll } from "../../utils/poll";
import { readUpdates, type PackageUpdate, type UpdateSummary } from "./updates";
import styles from "./style.css";

export interface UpdatesCardProps extends Omit<CardProps, "class" | "css" | "children"> {
    title?: string;
    accent?: string;
    nameColor?: string;
    versionColor?: string;
    /** Colour used for repositories missing from `repoColors`. */
    repoColor?: string;
    repoColors?: Record<string, string>;
    listHeight?: number;
    intervalMs?: number;
    /** Command run by the update button; it must open its own terminal. */
    updateCommand?: string[];
}

const ROOT = "updates-card";

const DEFAULT_REPO_COLORS: Record<string, string> = {
    aur: "#fec2a4",
    core: "#92b2fe",
    extra: "#69ddf5",
    multilib: "#cb94ff",
    community: "#6ef0c7",
};

function UpdateRow(props: { update: PackageUpdate }): Gtk.Widget {
    const { update } = props;
    const repo = update.repo.toLowerCase();

    return (
        <box spacing={10} valign={Gtk.Align.CENTER}>
            <label class="update-name" label={truncate(update.name, 22)} width_request={200} xalign={0} />
            <label
                class={`update-repo ${repo ? `update-repo-${repo}` : ""}`}
                label={repo.toUpperCase()}
                width_request={56}
                xalign={0}
                visible={repo !== ""}
            />
            <label
                class="update-version"
                label={truncate(`${update.from} → ${update.to}`, 28)}
                xalign={1}
                hexpand
            />
        </box>
    ) as Gtk.Widget;
}

export default function UpdatesCard(props: UpdatesCardProps) {
    const {
        title = "PACKAGE UPDATES",
        accent = "#fec2a4",
        nameColor = "rgba(255, 255, 255, 0.85)",
        versionColor = "rgba(255, 255, 255, 0.45)",
        repoColor = "rgba(255, 255, 255, 0.35)",
        repoColors = DEFAULT_REPO_COLORS,
        listHeight = 180,
        intervalMs = 3_600_000,
        updateCommand = ["ghostty", "-e", "yay", "-Syu"],
        ...layout
    } = props;

    const count = (<label class="update-count" label="" visible={false} />) as Gtk.Label;
    const list = (<box vertical spacing={8} />) as Gtk.Box;

    const status = new Gtk.Box({ visible: false, spacing: 8, valign: Gtk.Align.CENTER });
    status.add(
        <label class="update-status-icon" label="󰄬" /> as Gtk.Label,
    );
    status.add(
        <label class="update-status-text" label="Everything is up to date" /> as Gtk.Label,
    );

    const runButton = new Gtk.Button({
        visible: true,
        relief: Gtk.ReliefStyle.NONE,
        label: "UPDATE",
        valign: Gtk.Align.CENTER,
    });
    runButton.get_style_context().add_class("update-run");
    runButton.set_tooltip_text("Run yay -Syu in a terminal");

    const refreshButton = new Gtk.Button({
        visible: true,
        relief: Gtk.ReliefStyle.NONE,
    });
    refreshButton.get_style_context().add_class("update-refresh");
    refreshButton.set_tooltip_text("Check for updates now");
    refreshButton.add(new Gtk.Label({ label: "󰑐", visible: true }));

    const scroll = new Gtk.ScrolledWindow({
        visible: true,
        hscrollbar_policy: Gtk.PolicyType.NEVER,
        vscrollbar_policy: Gtk.PolicyType.AUTOMATIC,
        min_content_height: listHeight,
        propagate_natural_height: false,
    });
    scroll.get_style_context().add_class("update-scroll");
    scroll.add(list);

    const header = (
        <box spacing={8} valign={Gtk.Align.CENTER}>
            <label class="card-caption" label={title} xalign={0} hexpand />
            {count}
            {runButton}
            {refreshButton}
        </box>
    );

    ensureStyles(styles);

    const scope = scopedStyle([
        [".update-status-icon", { color: accent }],
        [".update-run", {
            color: accent,
            backgroundColor: `alpha(${accent}, 0.15)`,
        }],
        [".update-run:hover", {
            backgroundColor: `alpha(${accent}, 0.25)`,
        }],
        [".update-name", { color: nameColor }],
        [".update-version", { color: versionColor }],
        [".update-repo", { color: repoColor }],
        // Declared after the fallback so the repository color wins.
        ...Object.entries(repoColors).map(
            ([repo, color]): [string, Declarations] => [
                `.update-repo-${repo.toLowerCase()}`,
                { color },
            ],
        ),
    ]);

    const card = Card({
        class: `${ROOT} ${scope}`,
        vertical: true,
        spacing: 10,
        visible: false,
        ...layout,
        children: [header, scroll, status],
    });

    const render = (summary: UpdateSummary) => {
        // AUR first: those are the ones that need yay rather than pacman.
        const packages = [...summary.packages].sort(
            (a, b) =>
                Number(b.repo === "aur") - Number(a.repo === "aur") ||
                a.name.localeCompare(b.name),
        );

        const total = packages.length;

        count.set_label(String(total));
        count.set_visible(total > 0);
        runButton.set_visible(total > 0);
        scroll.set_visible(total > 0);
        status.set_visible(total === 0);
        refreshButton.set_tooltip_text(
            `Last checked ${GLib.DateTime.new_now_local().format("%H:%M")}. Click to check again.`,
        );

        clearChildren(list);
        for (const update of packages) list.add(UpdateRow({ update }));

        // Stay on screen when clean so the up-to-date state is visible too.
        card.set_visible(true);
    };

    let running = false;

    const load = async () => {
        if (running) return;
        running = true;
        try {
            render(await readUpdates());
        } finally {
            running = false;
        }
    };

    let updating = false;

    const upgrade = async () => {
        if (updating) return;
        updating = true;
        runButton.set_sensitive(false);
        runButton.set_label("UPDATING");

        try {
            await exec(updateCommand);
        } finally {
            updating = false;
            runButton.set_label("UPDATE");
            runButton.set_sensitive(true);
            await load();
        }
    };

    runButton.connect("clicked", () => upgrade());
    refreshButton.connect("clicked", () => load());
    poll(intervalMs, load);

    return card;
}
