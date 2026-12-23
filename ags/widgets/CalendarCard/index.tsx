import Gtk from "gi://Gtk?version=3.0";
import Gdk from "gi://Gdk?version=3.0";
import GLib from "gi://GLib?version=2.0";
import Card, { type CardProps } from "../Card";
import { ensureStyles, scopedStyle } from "../../utils/css";
import { poll } from "../../utils/poll";
import { buildMonthGrid } from "./grid";
import styles from "./style.css";

export interface CalendarCardProps extends Omit<CardProps, "class" | "css" | "children"> {
    accent?: string;
    todayTextColor?: string;
    titleColor?: string;
    badgeColor?: string;
    headerColor?: string;
    dayColor?: string;
    dimColor?: string;
    cellWidth?: number;
    cellHeight?: number;
    spacing?: number;
}

const ROOT = "calendar-card";

/** How far the picker and the arrows may reach from today, in years. */
const YEARS_BACK = 100;
const YEARS_AHEAD = 25;
const YEAR_PAGE = 12;
const YEAR_PAGES = Math.ceil((YEARS_BACK + YEARS_AHEAD + 1) / YEAR_PAGE);

export default function CalendarCard(props: CalendarCardProps) {
    const {
        accent = "#fc7ead",
        todayTextColor = "#121318",
        titleColor = "#ffffff",
        badgeColor = "rgba(255, 255, 255, 0.5)",
        headerColor = "rgba(255, 255, 255, 0.4)",
        dayColor = "rgba(255, 255, 255, 0.85)",
        dimColor = "rgba(255, 255, 255, 0.18)",
        cellWidth = 54,
        cellHeight = cellWidth,
        spacing = 8,
        ...layout
    } = props;

    let offset = 0;
    let scrollAccumulator = 0;
    let shown = GLib.DateTime.new_now_local();

    const monthLabel = new Gtk.Label({ visible: true });
    const yearLabel = new Gtk.Label({ visible: true });

    const titleButton = (label: Gtk.Label, tooltip: string) => {
        const button = new Gtk.Button({
            visible: true,
            relief: Gtk.ReliefStyle.NONE,
        });
        button.get_style_context().add_class("big-cal-title");
        button.set_tooltip_text(tooltip);
        button.add(label);
        return button;
    };

    const monthButton = titleButton(monthLabel, "Pick a month");
    const yearButton = titleButton(yearLabel, "Pick a year");

    const weekBadge = (<label class="big-cal-week-badge" label="" />) as Gtk.Label;

    const todayButton = new Gtk.Button({
        relief: Gtk.ReliefStyle.NONE,
        visible: true,
        label: "TODAY",
        valign: Gtk.Align.CENTER,
    });
    todayButton.get_style_context().add_class("big-cal-today");
    todayButton.set_tooltip_text("Back to the current month");
    todayButton.connect("clicked", () => {
        hidePanels();
        if (offset === 0) return;

        offset = 0;
        render();
    });

    const navButton = (icon: string, step: number) => {
        const button = new Gtk.Button({ relief: Gtk.ReliefStyle.NONE, visible: true });
        button.get_style_context().add_class("calendar-nav");
        button.add(new Gtk.Label({ label: icon, visible: true }));
        button.connect("clicked", () => {
            hidePanels();
            shiftMonth(step);
        });
        return button;
    };

    const grid = (<box vertical spacing={spacing} halign={Gtk.Align.CENTER} />) as Gtk.Box;

    const monthGrid = new Gtk.Grid({
        visible: true,
        column_spacing: 4,
        row_spacing: 4,
    });

    let yearPage = 0;

    const yearGrid = new Gtk.Grid({
        visible: true,
        column_spacing: 4,
        row_spacing: 4,
    });

    const yearRangeLabel = new Gtk.Label({ visible: true, hexpand: true });
    yearRangeLabel.get_style_context().add_class("cal-picker-range");

    const yearPageButton = (icon: string, step: number) => {
        const button = new Gtk.Button({
            visible: true,
            relief: Gtk.ReliefStyle.NONE,
        });
        button.get_style_context().add_class("calendar-nav");
        button.add(new Gtk.Label({ label: icon, visible: true }));
        button.connect("clicked", () => {
            const next = Math.max(0, Math.min(YEAR_PAGES - 1, yearPage + step));
            if (next === yearPage) return;

            yearPage = next;
            updateYearPicker();
        });
        return button;
    };

    const yearPrev = yearPageButton("󰅁", -1);
    const yearNext = yearPageButton("󰅂", 1);

    const yearHeader = new Gtk.Box({ visible: true, spacing: 4 });
    yearHeader.add(yearPrev);
    yearHeader.add(yearRangeLabel);
    yearHeader.add(yearNext);

    // The pickers are overlay panels inside the card rather than popovers: a
    // popover is a separate surface, and its redraws wait for pointer motion.
    const pickerPanel = () => {
        const panel = new Gtk.Box({
            visible: false,
            orientation: Gtk.Orientation.VERTICAL,
            spacing: 6,
        });
        panel.get_style_context().add_class("cal-picker");
        panel.set_halign(Gtk.Align.START);
        panel.set_valign(Gtk.Align.START);
        panel.set_margin_top(6);
        return panel;
    };

    const monthPanel = pickerPanel();
    monthPanel.add(monthGrid);

    const yearPanel = pickerPanel();
    yearPanel.add(yearHeader);
    yearPanel.add(yearGrid);

    const dismiss = new Gtk.EventBox({ visible: false });
    dismiss.get_style_context().add_class("cal-picker-dismiss");
    dismiss.connect("button-press-event", () => {
        hidePanels();
        return true;
    });

    const overlay = new Gtk.Overlay({ visible: true });
    overlay.add(grid);
    overlay.add_overlay(dismiss);
    overlay.add_overlay(monthPanel);
    overlay.add_overlay(yearPanel);

    const hidePanels = () => {
        for (const panel of [monthPanel, yearPanel]) panel.set_visible(false);
        dismiss.set_visible(false);
    };

    /** Left edge of `button` in the overlay's coordinates, clamped to fit the panel. */
    const panelLeft = (panel: Gtk.Widget, button: Gtk.Widget) => {
        const [ok, x] = overlay.translate_coordinates(button, 0, 0) as [
            boolean,
            number,
            number,
        ];
        const width = panel.get_preferred_width()[1];
        const left = ok ? -x : 0;

        return Math.max(0, Math.min(left, overlay.get_allocated_width() - width));
    };

    const openPanel = (panel: Gtk.Box, button: Gtk.Widget, update: () => void) => {
        const open = !panel.get_visible();
        hidePanels();
        if (!open) return;

        update();
        panel.set_margin_start(panelLeft(panel, button));
        panel.set_visible(true);
        dismiss.set_visible(true);
    };

    const clampOffset = (months: number) => {
        const now = GLib.DateTime.new_now_local();
        const min = -YEARS_BACK * 12 + 1 - now.get_month();
        const max = YEARS_AHEAD * 12 + 12 - now.get_month();
        return Math.max(min, Math.min(max, months));
    };

    const shiftMonth = (step: number) => {
        const next = clampOffset(offset + step);
        if (next === offset) return;

        offset = next;
        render();
    };

    const pick = (year: number, month: number) => {
        const now = GLib.DateTime.new_now_local();
        const target = (year - now.get_year()) * 12 + (month - now.get_month());
        offset = clampOffset(target);
        render();
    };

    const pickerButton = () => {
        const button = new Gtk.Button({
            visible: true,
            relief: Gtk.ReliefStyle.NONE,
            width_request: 58,
            height_request: 30,
        });

        button.get_style_context().add_class("cal-picker-item");
        button.add(new Gtk.Label({ label: "", visible: true }));
        return button;
    };

    const setPickerLabel = (button: Gtk.Button, label: string) => {
        (button.get_child() as Gtk.Label).set_label(label);
    };

    const setPickerActive = (button: Gtk.Button, active: boolean) => {
        const context = button.get_style_context();
        if (active) context.add_class("cal-picker-active");
        else context.remove_class("cal-picker-active");
    };

    // Cells are created once and only relabelled, so paging never rebuilds the
    // panel contents mid-draw.
    const monthCells: Gtk.Button[] = [];
    for (let month = 1; month <= 12; month++) {
        const button = pickerButton();
        monthGrid.attach(button, (month - 1) % 3, Math.floor((month - 1) / 3), 1, 1);
        button.connect("clicked", () => {
            pick(shown.get_year(), month);
            hidePanels();
        });
        monthCells.push(button);
    }

    const yearCells: Gtk.Button[] = [];
    const yearValues = new Array<number>(YEAR_PAGE).fill(0);

    for (let index = 0; index < YEAR_PAGE; index++) {
        const button = pickerButton();
        yearGrid.attach(button, index % 4, Math.floor(index / 4), 1, 1);
        button.connect("clicked", () => {
            const year = yearValues[index];
            if (!year) return;

            pick(year, shown.get_month());
            hidePanels();
        });
        yearCells.push(button);
    }

    const updateMonthPicker = () => {
        const now = GLib.DateTime.new_now_local();

        for (let month = 1; month <= 12; month++) {
            const date = GLib.DateTime.new_local(now.get_year(), month, 1, 0, 0, 0);
            const button = monthCells[month - 1];

            setPickerLabel(button, date.format("%b")!.toUpperCase());
            setPickerActive(button, shown.get_month() === month);
        }
    };

    const updateYearPicker = () => {
        const firstYear = GLib.DateTime.new_now_local().get_year() - YEARS_BACK;
        const lastYear = firstYear + YEARS_BACK + YEARS_AHEAD;
        const start = firstYear + yearPage * YEAR_PAGE;
        const end = Math.min(start + YEAR_PAGE - 1, lastYear);

        yearRangeLabel.set_label(`${start} – ${end}`);
        yearPrev.set_sensitive(yearPage > 0);
        yearNext.set_sensitive(yearPage < YEAR_PAGES - 1);

        for (let index = 0; index < YEAR_PAGE; index++) {
            const year = start + index;
            const button = yearCells[index];
            const empty = year > lastYear;

            // Empty slots stay in the grid so the panel keeps its size.
            yearValues[index] = empty ? 0 : year;
            button.set_opacity(empty ? 0 : 1);
            button.set_sensitive(!empty);
            setPickerLabel(button, empty ? "" : String(year));
            setPickerActive(button, year === shown.get_year());
        }
    };

    monthButton.connect("clicked", () => openPanel(monthPanel, monthButton, updateMonthPicker));
    yearButton.connect("clicked", () => {
        const firstYear = GLib.DateTime.new_now_local().get_year() - YEARS_BACK;
        yearPage = Math.max(
            0,
            Math.min(YEAR_PAGES - 1, Math.floor((shown.get_year() - firstYear) / YEAR_PAGE)),
        );
        openPanel(yearPanel, yearButton, updateYearPicker);
    });

    const render = () => {
        const now = GLib.DateTime.new_now_local();
        const base = GLib.DateTime.new_local(
            now.get_year(),
            now.get_month(),
            1,
            0,
            0,
            0,
        );
        shown = base.add_months(offset) ?? base;

        monthLabel.set_label(shown.format("%B")!.toUpperCase());
        yearLabel.set_label(String(shown.get_year()));
        weekBadge.set_label(`WEEK ${now.format("%V")}`);

        buildMonthGrid(grid, {
            year: shown.get_year(),
            month: shown.get_month(),
            cellWidth,
            cellHeight,
            spacing,
        });
    };

    const scroll = (_widget: Gtk.Widget, event: Gdk.EventScroll) => {
        if (monthPanel.get_visible() || yearPanel.get_visible()) {
            hidePanels();
            return true;
        }

        let step = 0;

        switch (event.direction) {
            case Gdk.ScrollDirection.UP:
            case Gdk.ScrollDirection.LEFT:
                scrollAccumulator = 0;
                step = -1;
                break;
            case Gdk.ScrollDirection.DOWN:
            case Gdk.ScrollDirection.RIGHT:
                scrollAccumulator = 0;
                step = 1;
                break;
            case Gdk.ScrollDirection.SMOOTH: {
                scrollAccumulator +=
                    Math.abs(event.delta_y) >= Math.abs(event.delta_x)
                        ? event.delta_y
                        : event.delta_x;

                if (Math.abs(scrollAccumulator) < 1) return true;

                step = scrollAccumulator > 0 ? 1 : -1;
                scrollAccumulator = 0;
                break;
            }
            default:
                return false;
        }

        shiftMonth(step);
        return true;
    };

    ensureStyles(styles);

    const scope = scopedStyle([
        [".big-cal-title", { color: titleColor }],
        [".big-cal-week-badge", { color: badgeColor }],
        [".big-cal-today", {
            color: accent,
            backgroundColor: `alpha(${accent}, 0.15)`,
        }],
        [".big-cal-today:hover", {
            backgroundColor: `alpha(${accent}, 0.25)`,
        }],
        [".cal-picker-active", {
            color: todayTextColor,
            backgroundColor: accent,
        }],
        [".cal-header-cell", { color: headerColor }],
        [".cal-today-cell", { backgroundColor: accent }],
        [".cal-today-text", { color: todayTextColor }],
        [".cal-num-text", { color: dayColor }],
        [".cal-dim-day", { color: dimColor }],
    ]);

    const card = Card({
        class: `${ROOT} ${scope}`,
        vertical: true,
        spacing: 12,
        ...layout,
        children: [
            <box spacing={10} valign={Gtk.Align.CENTER}>
                <box spacing={2} valign={Gtk.Align.CENTER}>
                    {monthButton}
                    {yearButton}
                </box>
                {todayButton}
                <box hexpand />
                <box spacing={6} valign={Gtk.Align.CENTER}>
                    {navButton("󰅁", -1)}
                    {weekBadge}
                    {navButton("󰅂", 1)}
                </box>
            </box>,
            overlay,
        ],
    });

    const scroller = new Gtk.EventBox({ visible: true });
    scroller.get_style_context().add_class("calendar-scroll");
    scroller.add(card);
    scroller.connect("scroll-event", scroll);

    poll(60_000, () => {
        if (offset === 0) render();
    });

    return scroller;
}
