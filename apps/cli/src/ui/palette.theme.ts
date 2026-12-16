import { defaultTheme, type Theme } from "tui"

export type Hex = `#${string}`

/** Colors for one terminal background, light or dark. */
export interface IPalette {
	background: Hex
	ink: Hex
	muted: Hex
	faint: Hex
	grid: Hex
	/** Thin lines between cells and heavy lines between boxes. */
	line: Hex
	lineStrong: Hex
	same: Hex
	cursor: Hex
	overlay: Hex
	blue: Hex
	red: Hex
	green: Hex
}

export const theme: Theme = {
	...defaultTheme,
	primary: { fg: "#52a8ff", bold: true },
	heading: { bold: true },
}

const parseHex = (hex: Hex) => {
	const value = Number.parseInt(hex.slice(1), 16)
	return [(value >> 16) & 255, (value >> 8) & 255, value & 255]
}

/** A color part of the way from one hex color to another. */
export const mixColors = (from: Hex, to: Hex, amount: number): Hex => {
	const a = parseHex(from)
	const b = parseHex(to)
	const channels = a.map((channel, i) => Math.round(channel + ((b[i] ?? 0) - channel) * amount))
	return `#${channels.map((channel) => channel.toString(16).padStart(2, "0")).join("")}`
}

const isLightColor = (hex: Hex) => {
	const [r = 0, g = 0, b = 0] = parseHex(hex)
	return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255 > 0.5
}

let paletteCache: { background: Hex; palette: IPalette } | null = null

/** A palette built on the terminal's own background, so tints sit right on any theme. */
export const getPalette = (reported: string | null) => {
	const background: Hex = reported?.startsWith("#") ? (reported as Hex) : "#0a0a0a"
	if (paletteCache?.background === background) {
		return paletteCache.palette
	}
	const light = isLightColor(background)
	const ink: Hex = light ? "#171717" : "#ededed"
	const blue: Hex = light ? "#0068d6" : "#52a8ff"
	const palette: IPalette = {
		background,
		ink,
		muted: mixColors(background, ink, 0.6),
		faint: mixColors(background, ink, 0.28),
		grid: mixColors(background, ink, 0.2),
		line: mixColors(background, ink, 0.22),
		lineStrong: mixColors(background, ink, 0.6),
		same: mixColors(background, blue, 0.2),
		cursor: mixColors(background, blue, 0.38),
		overlay: mixColors(background, ink, 0.07),
		blue,
		red: light ? "#d93036" : "#ff6166",
		green: light ? "#2a8f43" : "#62c073",
	}
	paletteCache = { background, palette }
	return palette
}
