import Gtk from "gi://Gtk?version=3.0";
import GLib from "gi://GLib?version=2.0";

export interface MonthGridOptions {
    year: number;
    month: number;
    cellWidth: number;
    cellHeight: number;
    spacing: number;
    weekdays?: string[];
}

export function buildMonthGrid(container: Gtk.Container, options: MonthGridOptions): void {
    for (const child of container.get_children()) child.destroy();

    const { year, month } = options;
    const weekdays = options.weekdays ?? ["MO", "TU", "WE", "TH", "FR", "SA", "SU"];

    const now = GLib.DateTime.new_now_local();
    const isCurrentMonth =
        now.get_year() === year && now.get_month() === month;
    const today = isCurrentMonth ? now.get_day_of_month() : -1;

    const firstDay = GLib.DateTime.new_local(year, month, 1, 0, 0, 0);
    const offset = firstDay.get_day_of_week() - 1;

    const nextMonth =
        month === 12
            ? GLib.DateTime.new_local(year + 1, 1, 1, 0, 0, 0)
            : GLib.DateTime.new_local(year, month + 1, 1, 0, 0, 0);
    const daysInMonth = nextMonth.add_days(-1)!.get_day_of_month();
    const daysInPreviousMonth = firstDay.add_days(-1)!.get_day_of_month();

    const header = new Gtk.Box({
        spacing: options.spacing,
        halign: Gtk.Align.CENTER,
        visible: true,
    });

    for (const weekday of weekdays) {
        const label = new Gtk.Label({
            label: weekday,
            visible: true,
            width_request: options.cellWidth,
            xalign: 0.5,
            yalign: 0.5,
        });
        label.get_style_context().add_class("cal-header-cell");
        header.add(label);
    }
    container.add(header);

    let dayNumber = 1;
    let nextMonthDay = 1;

    // Always render six week rows so browsing months never changes the card height.
    for (let row = 0; row < 6; row++) {
        const week = new Gtk.Box({
            spacing: options.spacing,
            halign: Gtk.Align.CENTER,
            visible: true,
        });

        for (let column = 0; column < 7; column++) {
            const index = row * 7 + column;
            const cell = new Gtk.Box({
                width_request: options.cellWidth,
                height_request: options.cellHeight,
                halign: Gtk.Align.CENTER,
                valign: Gtk.Align.CENTER,
                visible: true,
            });
            cell.get_style_context().add_class("cal-cell");

            const label = new Gtk.Label({
                visible: true,
                hexpand: true,
                vexpand: true,
                xalign: 0.5,
                yalign: 0.5,
            });

            if (index < offset) {
                label.set_label(String(daysInPreviousMonth - offset + index + 1));
                label.get_style_context().add_class("cal-dim-day");
            } else if (dayNumber <= daysInMonth) {
                label.set_label(String(dayNumber));
                if (dayNumber === today) {
                    cell.get_style_context().add_class("cal-today-cell");
                    label.get_style_context().add_class("cal-today-text");
                } else {
                    label.get_style_context().add_class("cal-num-text");
                }
                dayNumber++;
            } else {
                label.set_label(String(nextMonthDay++));
                label.get_style_context().add_class("cal-dim-day");
            }

            cell.add(label);
            week.add(cell);
        }

        container.add(week);
    }
}
