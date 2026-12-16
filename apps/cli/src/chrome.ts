import { type Frame, type Key, type Rect, text, truncate, widthOf } from "tui"

import type { Hex, IPalette } from "./palette.ts"

/** Width of the column the menu screens draw in. */
export const panelWidth = 46

/** A centered column for the menu screens, `rows` tall, or the whole screen when it's smaller. */
export const getPanel = (frame: Frame, rows: number): Rect => {
	const columns = Math.min(panelWidth, frame.rect.columns - 2)
	const height = Math.min(rows, frame.rect.rows - 1)
	return {
		x: frame.rect.x + Math.max(1, Math.floor((frame.rect.columns - columns) / 2)),
		y: frame.rect.y + Math.max(0, Math.floor((frame.rect.rows - 1 - height) / 2)),
		columns,
		rows: height,
	}
}

/** The "arcade" title on the left of a panel's first row, with an optional subtitle after it. */
export const drawTitle = (frame: Frame, panel: Rect, palette: IPalette, subtitle = "") => {
	const x = text(frame, panel.x, panel.y, "arcade", { fg: palette.blue, bold: true })
	if (subtitle) {
		text(frame, x, panel.y, ` · ${subtitle}`, { fg: palette.muted })
	}
}

/** Muted text against the right edge of a row. */
export const drawRight = (frame: Frame, rect: Rect, y: number, value: string, fg: Hex) => {
	const shown = truncate(value, rect.columns)
	text(frame, rect.x + rect.columns - widthOf(shown), y, shown, { fg })
}

/** Key hints centered on the bottom row of the screen, like "enter play · q quit". */
export const drawHints = (frame: Frame, palette: IPalette, hints: readonly string[]) => {
	const line = truncate(hints.join(" · "), frame.rect.columns - 2)
	const y = frame.rect.y + frame.rect.rows - 1
	const x = frame.rect.x + Math.max(1, Math.floor((frame.rect.columns - widthOf(line)) / 2))
	text(frame, x, y, line, { fg: palette.faint })
}

/** The printable text a key typed or pasted, or "" for every other key. */
export const getTypedText = (key: Key) => {
	if ((key.name !== "char" && key.name !== "paste") || key.ctrl || key.alt) {
		return ""
	}
	return [...key.text].filter((char) => char >= " " && char !== "\u007f").join("")
}
