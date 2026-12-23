import { Astal, type Gdk } from "astal/gtk3";
import ClockCard, { type ClockCardProps } from "./widgets/ClockCard";
import SystemCard, { type SystemCardProps } from "./widgets/SystemCard";
import MediaCard, { type MediaCardProps } from "./widgets/MediaCard";
import NetworkCard, { type NetworkCardProps } from "./widgets/NetworkCard";
import UpdatesCard, { type UpdatesCardProps } from "./widgets/UpdatesCard";
import DevicesCard, { type DevicesCardProps } from "./widgets/DevicesCard";
import WeatherCard, { type WeatherCardProps } from "./widgets/WeatherCard";
import CalendarCard, { type CalendarCardProps } from "./widgets/CalendarCard";
import { scopedStyle } from "./utils/css";

export interface DesktopLayout {
    /** Card width, used as the default for every card. */
    width?: number;
    /** Spacing between the cards of one column. */
    gap?: number;
    top?: number;
    left?: number;
    right?: number;
}

export interface DesktopWidgetProps {
    monitor: Gdk.Monitor;
    layout?: DesktopLayout;
    clock?: ClockCardProps;
    system?: SystemCardProps;
    media?: MediaCardProps;
    network?: NetworkCardProps;
    updates?: UpdatesCardProps;
    devices?: DevicesCardProps;
    weather?: WeatherCardProps;
    calendar?: CalendarCardProps;
}

export default function DesktopWidget(props: DesktopWidgetProps) {
    const { monitor, layout = {} } = props;
    const { width = 536, gap = 18, top = 60, left = 48, right = 48 } = layout;
    const { TOP, LEFT, RIGHT } = Astal.WindowAnchor;

    const leftColumn = scopedStyle([["&", { marginTop: top, marginLeft: left }]]);
    const rightColumn = scopedStyle([["&", { marginTop: top, marginRight: right }]]);

    const leftWindow = (
        <window
            name="desktop-widget-left"
            namespace="ags-desktop-widget"
            class="desktop-window"
            gdkmonitor={monitor}
            layer={Astal.Layer.BOTTOM}
            exclusivity={Astal.Exclusivity.IGNORE}
            keymode={Astal.Keymode.NONE}
            anchor={TOP | LEFT}
            visible
        >
            <box class={`bento-container-left ${leftColumn}`} vertical spacing={gap}>
                <ClockCard width={width} {...props.clock} />
                <SystemCard width={width} {...props.system} />
                <MediaCard width={width} {...props.media} />
                <NetworkCard width={width} {...props.network} />
                <UpdatesCard width={width} {...props.updates} />
            </box>
        </window>
    );

    // Keyboard focus is on demand so the weather city entry can be typed into.
    const rightWindow = (
        <window
            name="desktop-widget-right"
            namespace="ags-desktop-widget"
            class="desktop-window"
            gdkmonitor={monitor}
            layer={Astal.Layer.BOTTOM}
            exclusivity={Astal.Exclusivity.IGNORE}
            keymode={Astal.Keymode.ON_DEMAND}
            anchor={TOP | RIGHT}
            visible
        >
            <box class={`bento-container-right ${rightColumn}`} vertical spacing={gap}>
                <DevicesCard width={width} {...props.devices} />
                <WeatherCard width={width} {...props.weather} />
                <CalendarCard width={width} {...props.calendar} />
            </box>
        </window>
    );

    return [leftWindow, rightWindow];
}
