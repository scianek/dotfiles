import type { Node } from "gnim";
import Gtk from "gi://Gtk?version=3.0";
import { ensureStyles, scopedStyle } from "../../utils/css";
import styles from "./style.css";

export interface CardProps {
    /** Layout, forwarded to the card's box. */
    width?: number;
    height?: number;
    spacing?: number;
    vertical?: boolean;
    visible?: boolean;

    /** Chrome, overrides the values from style.css. */
    padding?: string;
    radius?: number;
    background?: string;
    border?: string;

    /** Extra class names for this one instance. */
    class?: string;

    children?: Node;
}

export const CARD_CLASS = "bento-card";

export default function Card(props: CardProps): Gtk.Widget {
    ensureStyles(styles);

    const scope = scopedStyle([
        ["&", {
            padding: props.padding,
            borderRadius: props.radius,
            backgroundColor: props.background,
            border: props.border,
        }],
    ]);

    const classes = [CARD_CLASS, props.class, scope].filter(Boolean).join(" ");

    return (
        <box
            class={classes}
            width_request={props.width}
            height_request={props.height}
            spacing={props.spacing}
            vertical={props.vertical}
            visible={props.visible ?? true}
        >
            {props.children}
        </box>
    ) as Gtk.Widget;
}
