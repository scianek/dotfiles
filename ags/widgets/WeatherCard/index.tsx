import Gtk from "gi://Gtk?version=3.0";
import Gdk from "gi://Gdk?version=3.0";
import Card, { type CardProps } from "../Card";
import { cairoColor } from "../../utils/color";
import { ensureStyles, scopedStyle } from "../../utils/css";
import { clearChildren } from "../../utils/gtk";
import { poll } from "../../utils/poll";
import { cityFromTimezone, loadSavedCity, saveCity } from "./location";
import {
    fetchWeather,
    type DailyForecast,
    type HourlyForecast,
    type Weather,
} from "./weather";
import styles from "./style.css";

export interface WeatherCardProps extends Omit<CardProps, "class" | "css" | "children"> {
    accent?: string;
    textColor?: string;
    secondaryColor?: string;
    dimColor?: string;
    nameColor?: string;
    dividerColor?: string;
    rangeTrackColor?: string;
}

const ROOT = "weather-card";

function HourRow(props: { hour: HourlyForecast }): Gtk.Widget {
    return (
        <box vertical spacing={4} width_request={80} halign={Gtk.Align.CENTER}>
            <label class="weather-hourly-time" label={props.hour.label} />
            <label class="weather-hourly-icon" label={props.hour.icon} />
            <label class="weather-hourly-temp" label={`${props.hour.temp}°`} />
        </box>
    ) as Gtk.Widget;
}

function DayRow(props: {
    day: DailyForecast;
    minPct: number;
    maxPct: number;
    accent: string;
    trackColor: string;
}): Gtk.Widget {
    const { day, minPct, maxPct, accent, trackColor } = props;

    const range = new Gtk.DrawingArea({
        height_request: 5,
        hexpand: true,
        valign: Gtk.Align.CENTER,
        visible: true,
    });

    range.connect("draw", (widget, cr) => {
        const width = widget.get_allocated_width();
        const height = widget.get_allocated_height();
        const radius = height / 2;

        cr.setSourceRGBA(...cairoColor(trackColor));
        cr.newSubPath();
        cr.arc(width - radius, radius, radius, -Math.PI / 2, Math.PI / 2);
        cr.arc(radius, radius, radius, Math.PI / 2, (3 * Math.PI) / 2);
        cr.closePath();
        cr.fill();

        let start = minPct * width;
        let end = Math.max(start + 10, maxPct * width);
        if (end > width) {
            end = width;
            start = Math.max(0, Math.min(start, end - 10));
        }
        const span = end - start;

        cr.setSourceRGBA(...cairoColor(accent, 0.85));
        cr.newSubPath();
        cr.arc(start + span - radius, radius, radius, -Math.PI / 2, Math.PI / 2);
        cr.arc(start + radius, radius, radius, Math.PI / 2, (3 * Math.PI) / 2);
        cr.closePath();
        cr.fill();

        return false;
    });

    return (
        <box spacing={12} valign={Gtk.Align.CENTER}>
            <label class="weather-daily-name" label={day.label} width_request={54} xalign={0} />
            <label class="weather-daily-icon" label={day.icon} width_request={28} />
            <label class="weather-daily-min" label={`${day.min}°`} width_request={32} xalign={1} />
            {range}
            <label class="weather-daily-max" label={`${day.max}°`} width_request={32} xalign={0} />
        </box>
    ) as Gtk.Widget;
}

export default function WeatherCard(props: WeatherCardProps) {
    const {
        accent = "#69ddf5",
        textColor = "#ffffff",
        secondaryColor = "rgba(255, 255, 255, 0.55)",
        dimColor = "rgba(255, 255, 255, 0.5)",
        nameColor = "rgba(255, 255, 255, 0.85)",
        dividerColor = "rgba(255, 255, 255, 0.08)",
        rangeTrackColor = "rgba(255, 255, 255, 0.08)",
        ...layout
    } = props;

    let requested = loadSavedCity();
    let labelCity = requested ?? "";

    const cityText = (
        <label
            class="weather-city-label"
            label={(labelCity || "LOCATING").toUpperCase()}
            xalign={0}
        />
    ) as Gtk.Label;

    const cityButton = new Gtk.Button({
        relief: Gtk.ReliefStyle.NONE,
        visible: true,
        xalign: 0,
    });
    cityButton.get_style_context().add_class("weather-city-button");
    cityButton.add(cityText);
    cityButton.set_tooltip_text("Click to change city (leave empty for auto)");

    const cityEntry = new Gtk.Entry({ visible: false, width_request: 170 });
    cityEntry.get_style_context().add_class("weather-city-entry");
    cityEntry.set_placeholder_text("City, empty for auto");

    const cityRow = (
        <box>
            {cityButton}
            {cityEntry}
        </box>
    );

    const currentTemp = (
        <label class="weather-current-temp" label="--°" xalign={0} />
    ) as Gtk.Label;
    const topIcon = (
        <label class="weather-top-icon" label="󰖐" valign={Gtk.Align.CENTER} />
    ) as Gtk.Label;
    const description = (
        <label class="weather-main-desc" label="Checking forecast" xalign={1} />
    ) as Gtk.Label;
    const highLow = (
        <label class="weather-high-low" label="H: --°  L: --°" xalign={1} />
    ) as Gtk.Label;

    const hourly = (<box spacing={12} halign={Gtk.Align.CENTER} />) as Gtk.Box;
    const daily = (<box vertical spacing={6} />) as Gtk.Box;

    const applyWeather = (weather: Weather) => {
        currentTemp.set_label(`${weather.temp}°`);
        description.set_label(weather.description);
        topIcon.set_label(weather.icon);
        highLow.set_label(`H:${weather.high}°  L:${weather.low}°`);

        clearChildren(hourly);
        for (const hour of weather.hourly) hourly.add(HourRow({ hour }));

        clearChildren(daily);
        const min = Math.min(...weather.days.map((day) => day.min));
        const max = Math.max(...weather.days.map((day) => day.max));
        const span = Math.max(1, max - min);

        for (const day of weather.days) {
            daily.add(
                DayRow({
                    day,
                    minPct: (day.min - min) / span,
                    maxPct: (day.max - min) / span,
                    accent,
                    trackColor: rangeTrackColor,
                }),
            );
        }
    };

    const updateCityLabel = () => {
        cityText.set_label((labelCity || "LOCATING").toUpperCase());
    };

    const refresh = async () => {
        const weather = await fetchWeather(requested ?? undefined);
        if (weather) {
            labelCity = requested ?? weather.area;
            updateCityLabel();
            applyWeather(weather);
            return;
        }

        if (requested) return;

        // Auto location failed: retry with the timezone city before giving up.
        const inferred = cityFromTimezone();
        if (!inferred) return;

        const fallback = await fetchWeather(inferred);
        if (!fallback) return;

        labelCity = inferred;
        updateCityLabel();
        applyWeather(fallback);
    };

    const stopEditing = () => {
        cityEntry.visible = false;
        cityButton.visible = true;
    };

    cityButton.connect("clicked", () => {
        cityEntry.set_text(requested ?? "");
        cityButton.visible = false;
        cityEntry.visible = true;
        cityEntry.grab_focus();
        cityEntry.select_region(0, -1);
    });

    cityEntry.connect("activate", () => {
        const value = cityEntry.get_text().trim();
        stopEditing();

        saveCity(value || null);
        requested = value || null;
        labelCity = value;
        updateCityLabel();
        refresh();
    });

    cityEntry.connect("key-press-event", (_entry, event) => {
        if (event.keyval !== Gdk.KEY_Escape) return false;
        stopEditing();
        return true;
    });

    cityEntry.connect("focus-out-event", () => {
        stopEditing();
        return false;
    });

    poll(15 * 60 * 1000, refresh);

    ensureStyles(styles);

    const scope = scopedStyle([
        [".weather-city-label", { color: dimColor }],
        [".weather-city-entry", { borderColor: `alpha(${accent}, 0.4)` }],
        [".weather-city-entry:focus", { borderColor: accent }],
        [".weather-current-temp", { color: textColor }],
        [".weather-top-icon", { color: accent }],
        [".weather-main-desc", { color: textColor }],
        [".weather-high-low", { color: secondaryColor }],
        [".weather-divider", { backgroundColor: dividerColor }],
        [".weather-hourly-time", { color: dimColor }],
        [".weather-hourly-icon", { color: accent }],
        [".weather-hourly-temp", { color: textColor }],
        [".weather-daily-name", { color: nameColor }],
        [".weather-daily-icon", { color: accent }],
        [".weather-daily-min", { color: dimColor }],
        [".weather-daily-max", { color: textColor }],
    ]);

    return (
        <Card class={`${ROOT} ${scope}`} vertical spacing={12} {...layout}>
            <box>
                <box vertical>
                    {cityRow}
                    {currentTemp}
                </box>
                <box hexpand />
                <box vertical valign={Gtk.Align.CENTER}>
                    <box spacing={8} halign={Gtk.Align.END}>
                        {topIcon}
                        {description}
                    </box>
                    {highLow}
                </box>
            </box>

            <box class="weather-divider" />
            {hourly}
            <box class="weather-divider" />
            {daily}
        </Card>
    );
}
