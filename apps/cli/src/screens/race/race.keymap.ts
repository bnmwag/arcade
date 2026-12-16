import { createKeymap, type KeyHelpEntry } from "tui"

import { canEdit } from "./race.store.ts"

/** The race's keys. Each action name is handled in `race.screen.ts`. */
export const raceKeymap = createKeymap([
	{ keys: ["up", "k"], action: "up" },
	{ keys: ["down", "j"], action: "down" },
	{ keys: ["left", "h"], action: "left" },
	{ keys: ["right", "l"], action: "right" },
	{ keys: "shift+up", action: "box-up" },
	{ keys: "shift+down", action: "box-down" },
	{ keys: "shift+left", action: "box-left" },
	{ keys: "shift+right", action: "box-right" },
	{ keys: ["w", "tab"], action: "next-empty", description: "next empty" },
	{ keys: ["b", "shift+tab"], action: "previous-empty", description: "previous empty" },
	...[1, 2, 3, 4, 5, 6, 7, 8, 9].map((digit) => ({
		keys: String(digit),
		action: `place-${digit}`,
		when: canEdit,
	})),
	{ keys: ["backspace", "delete", "x", "0"], action: "erase", description: "erase", when: canEdit },
	{ keys: "u", action: "undo", description: "undo", when: canEdit },
	{ keys: "ctrl+r", action: "redo", description: "redo", when: canEdit },
	{ keys: "escape", action: "menu", description: "menu" },
	{ keys: ["?", "shift+?"], action: "keys", description: "keys" },
])

/** The help entries the footer shows; the keys dialog shows all of them. */
export const footerActions = ["place", "erase", "undo", "keys", "menu"]

const keyLabels: Record<string, string | null> = {
	up: "↑",
	down: "↓",
	left: "←",
	right: "→",
	escape: "esc",
	backspace: "⌫",
	delete: "del",
	"shift+tab": "⇧tab",
	"shift+?": null,
}

/** Shortcut names as they read in help: arrows as arrows, duplicates and aliases left out. */
const formatKeys = (keys: readonly string[]) => {
	const labels = keys
		.map((key) => (key in keyLabels ? keyLabels[key] : key))
		.filter((label): label is string => Boolean(label))
	return [...new Set(labels)]
}

/** Every help entry that applies right now, grouped entries first. */
export const getRaceHelp = (): KeyHelpEntry[] => {
	const grouped: KeyHelpEntry[] = [
		{ action: "move", keys: ["←↑↓→", "hjkl"], description: "move" },
		{ action: "jump", keys: ["⇧ arrows"], description: "jump a box" },
	]
	if (canEdit()) {
		grouped.push({ action: "place", keys: ["1-9"], description: "place" })
	}
	return [...grouped, ...raceKeymap.help()].map((entry) => ({ ...entry, keys: formatKeys(entry.keys) }))
}
