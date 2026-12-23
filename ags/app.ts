import { App } from "astal/gtk3";
import DesktopWidget, { type DesktopLayout } from "./DesktopWidget";
import style from "./style.css";

// The widget reads its look from here. Every value below is a prop on the
// component that uses it, so anything can be changed from this one place.
const palette = {
    pink: "#fc7ead",
    peach: "#fec2a4",
    blue: "#92b2fe",
    mint: "#6ef0c7",
    lilac: "#cb94ff",
    cyan: "#69ddf5",
    ink: "#121318",
    text: "#ffffff",
    surface: "rgba(20, 22, 28, 0.45)",
    hairline: "rgba(255, 255, 255, 0.12)",
    track: "rgba(255, 255, 255, 0.08)",
};

const width = 536;

const layout: DesktopLayout = { width, gap: 18, top: 60, left: 48, right: 48 };

const chrome = {
    width,
    background: palette.surface,
    border: `1px solid ${palette.hairline}`,
};

App.start({
    css: style,
    main() {
        for (const monitor of App.get_monitors()) {
            DesktopWidget({
                monitor,
                layout,
                clock: {
                    ...chrome,
                    height: 110,
                    accent: palette.pink,
                    timeColor: palette.text,
                },
                system: {
                    ...chrome,
                    height: 145,
                    colors: {
                        cpu: palette.peach,
                        ram: palette.blue,
                        gpu: palette.mint,
                        vram: palette.lilac,
                        disk: palette.cyan,
                    },
                    trackColor: palette.track,
                },
                media: {
                    ...chrome,
                    height: 110,
                    accent: palette.lilac,
                },
                network: {
                    ...chrome,
                    height: 140,
                    downloadColor: palette.cyan,
                    uploadColor: palette.lilac,
                },
                updates: {
                    ...chrome,
                    accent: palette.peach,
                },
                devices: {
                    ...chrome,
                    accent: palette.mint,
                },
                weather: {
                    ...chrome,
                    accent: palette.cyan,
                },
                calendar: {
                    ...chrome,
                    accent: palette.pink,
                    todayTextColor: palette.ink,
                },
            });
        }
    },
});
