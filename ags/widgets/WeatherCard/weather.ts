import GLib from "gi://GLib?version=2.0";
import { exec } from "../../utils/exec";

export interface HourlyForecast {
    label: string;
    icon: string;
    temp: number;
}

export interface DailyForecast {
    label: string;
    icon: string;
    min: number;
    max: number;
}

export interface Weather {
    /** Nearest area name reported by wttr.in, used for the inferred location. */
    area: string;
    temp: number;
    description: string;
    icon: string;
    high: number;
    low: number;
    hourly: HourlyForecast[];
    days: DailyForecast[];
}

export function weatherIcon(description: string): string {
    const text = description.toLowerCase();
    if (text.includes("thunder") || text.includes("lightning")) return "󰙾";
    if (text.includes("snow") || text.includes("ice") || text.includes("sleet")) return "󰖘";
    if (text.includes("rain") || text.includes("drizzle") || text.includes("shower")) return "󰖖";
    if (text.includes("fog") || text.includes("mist") || text.includes("haze")) return "󰖑";
    if (text.includes("clear") || text.includes("sunny")) return "󰖙";
    if (text.includes("partly") || text.includes("sun")) return "󰖕";
    if (text.includes("cloud") || text.includes("overcast")) return "󰖐";
    return "󰖐";
}

export async function fetchWeather(city?: string): Promise<Weather | null> {
    const location = city ? `/${encodeURIComponent(city)}` : "/";
    const raw = await exec([
        "curl",
        "-s",
        "--max-time",
        "4",
        `wttr.in${location}?format=j1`,
    ]);

    if (!raw.startsWith("{")) return null;

    try {
        const data = JSON.parse(raw);
        const current = data.current_condition?.[0];
        const today = data.weather?.[0];
        if (!current || !today) return null;

        const description = current.weatherDesc?.[0]?.value ?? "Clear";

        const allHourly = [...(today.hourly ?? []), ...(data.weather?.[1]?.hourly ?? [])];
        const nowTime = GLib.DateTime.new_now_local().get_hour() * 100;
        let start = allHourly.findIndex(
            (hour: any) => parseInt(hour.time, 10) >= nowTime,
        );
        if (start === -1) start = today.hourly?.length ?? 0;

        const hourly: HourlyForecast[] = allHourly
            .slice(start, start + 5)
            .map((hour: any, index: number) => {
                const hours = Math.floor(parseInt(hour.time, 10) / 100);
                return {
                    label: index === 0 ? "Now" : `${hours < 10 ? "0" : ""}${hours}:00`,
                    icon: weatherIcon(hour.weatherDesc?.[0]?.value ?? ""),
                    temp: parseInt(hour.tempC, 10),
                };
            });

        const dayNames = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
        const days: DailyForecast[] = (data.weather ?? [])
            .slice(0, 3)
            .map((day: any, index: number) => {
                let label = "Today";
                if (index > 0) {
                    const [year, month, date] = day.date.split("-").map(Number);
                    const dateTime = GLib.DateTime.new_local(year, month, date, 12, 0, 0);
                    label = dayNames[dateTime.get_day_of_week() % 7];
                }

                return {
                    label,
                    icon: weatherIcon(day.hourly?.[4]?.weatherDesc?.[0]?.value ?? ""),
                    min: parseInt(day.mintempC, 10),
                    max: parseInt(day.maxtempC, 10),
                };
            });

        return {
            area: data.nearest_area?.[0]?.areaName?.[0]?.value ?? "",
            temp: parseInt(current.temp_C, 10),
            description,
            icon: weatherIcon(description),
            high: parseInt(today.maxtempC, 10),
            low: parseInt(today.mintempC, 10),
            hourly,
            days,
        };
    } catch {
        return null;
    }
}
