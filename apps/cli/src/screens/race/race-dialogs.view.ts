import { center, Dialog, type Frame, inset, Listbox, type ListboxItem, text, truncate, widthOf } from "tui"

import { formatTime } from "./race-hud.view.ts"
import { leaveRace, requestRematch } from "./race.actions.ts"
import { getRaceHelp } from "./race.keymap.ts"
import { raceStore } from "./race.store.ts"

import type { IPalette } from "../../ui/palette.theme.ts"
import type { IRace } from "./race.model.ts"

const getDialogTheme = (palette: IPalette) => ({
	border: { fg: palette.grid },
	heading: { fg: palette.ink, bold: true },
})

const getListTheme = (palette: IPalette) => ({
	highlight: { fg: palette.ink, bg: palette.cursor, bold: true, inverse: false },
})

/** The menu behind Escape: keep playing, or leave and lose. */
export const drawMenuDialog = (frame: Frame, palette: IPalette) => {
	const items: ListboxItem[] = [
		{ value: "resume", label: "Resume" },
		{ value: "leave", label: "Leave the race (you lose)" },
	]
	const box = center(frame.rect, 34, items.length + 4)
	const surface = { bg: palette.overlay }

	Dialog.Root(
		frame,
		{
			id: "menu",
			label: "Menu",
			open: raceStore.menuOpen,
			title: "menu",
			style: surface,
			theme: getDialogTheme(palette),
			onOpenChange: (open) => {
				if (!open) {
					raceStore.menuOpen = false
				}
			},
		},
		(root) =>
			Dialog.Content(root, box, (content) => {
				Listbox.Root(
					frame,
					{
						id: "menu-items",
						label: "Menu items",
						items,
						highlighted: raceStore.menuHighlight,
						style: surface,
						theme: getListTheme(palette),
						onHighlight: (value) => {
							raceStore.menuHighlight = value
						},
						onValueChange: (value) => {
							raceStore.menuOpen = false
							if (value === "leave") {
								leaveRace()
							}
						},
					},
					(listbox) => Listbox.Content(listbox, inset(content.rect, [1, 1])),
				)
			}),
	)
}

/** The result's title and the lines under it. */
const getResultText = (race: IRace) => {
	if (race.disconnected) {
		return { title: "connection lost", lines: ["The server went away mid-race."] }
	}
	const { end, opponent } = race
	if (!end) {
		return { title: "", lines: [] }
	}
	const lines: string[] = []
	if (end.reason === "left") {
		lines.push(`${opponent} left the race.`)
	} else if (end.result === "won") {
		lines.push(`Solved in ${formatTime(end.time)}.`)
	} else {
		lines.push(`${opponent} solved it in ${formatTime(end.time)}.`)
	}
	if (race.opponentLeft && end.reason !== "left") {
		lines.push(`${opponent} left the room.`)
	} else if (race.rematch === "asked") {
		lines.push(`Waiting for ${opponent}…`)
	} else if (race.rematch === "offered") {
		lines.push(`${opponent} wants a rematch.`)
	}
	return { title: end.result === "won" ? "you won" : "you lost", lines }
}

const getResultItems = (race: IRace): ListboxItem[] => {
	const items: ListboxItem[] = []
	if (!race.disconnected && !race.opponentLeft && race.rematch !== "asked") {
		items.push({ value: "rematch", label: race.rematch === "offered" ? "Accept the rematch" : "Rematch" })
	}
	items.push({ value: "back", label: "Back to the menu" })
	return items
}

/** Who won, then rematch or back to the menu. It stays until the player picks one. */
export const drawResultDialog = (frame: Frame, race: IRace, palette: IPalette) => {
	const { title, lines } = getResultText(race)
	const items = getResultItems(race)
	if (!items.some((item) => item.value === raceStore.resultHighlight)) {
		raceStore.resultHighlight = items[0]?.value ?? "back"
	}
	const box = center(frame.rect, 38, lines.length + items.length + 5)
	const surface = { bg: palette.overlay }

	Dialog.Root(
		frame,
		{
			id: "result",
			label: "Result",
			open: Boolean(race.end) || race.disconnected,
			title,
			style: surface,
			theme: getDialogTheme(palette),
			// Escape doesn't close it: the player has to pick what's next.
			onOpenChange: () => {},
		},
		(root) =>
			Dialog.Content(root, box, (content) => {
				const inner = inset(content.rect, [1, 1])
				lines.forEach((line, i) => {
					text(frame, inner.x + 1, inner.y + i, truncate(line, inner.columns - 2), { ...surface, fg: palette.muted })
				})
				const list = { ...inner, y: inner.y + lines.length + 1, rows: items.length }
				Listbox.Root(
					frame,
					{
						id: "result-items",
						label: "What next",
						items,
						highlighted: raceStore.resultHighlight,
						style: surface,
						theme: getListTheme(palette),
						onHighlight: (value) => {
							raceStore.resultHighlight = value
						},
						onValueChange: (value) => {
							if (value === "rematch") {
								requestRematch(race)
							} else {
								leaveRace()
							}
						},
					},
					(listbox) => Listbox.Content(listbox, list),
				)
			}),
	)
}

/** Every key of the race, behind "?". */
export const drawKeysDialog = (frame: Frame, palette: IPalette) => {
	const entries = getRaceHelp()
	const labels = entries.map((entry) => entry.keys.join("  "))
	const keyWidth = Math.max(...labels.map((label) => widthOf(label)))
	const descriptionWidth = Math.max(...entries.map((entry) => widthOf(entry.description)))
	const box = center(frame.rect, keyWidth + descriptionWidth + 9, entries.length + 4)
	const surface = { bg: palette.overlay }

	Dialog.Root(
		frame,
		{
			id: "keys",
			label: "Keys",
			open: raceStore.keysOpen,
			title: "keys",
			style: surface,
			theme: getDialogTheme(palette),
			keys: (key) => {
				if (key.text === "?" || key.text === "q") {
					raceStore.keysOpen = false
					return true
				}
				return false
			},
			onOpenChange: (open) => {
				if (!open) {
					raceStore.keysOpen = false
				}
			},
		},
		(root) =>
			Dialog.Content(root, box, (content) => {
				const inner = inset(content.rect, [1, 3])
				entries.forEach((entry, i) => {
					const y = inner.y + i
					text(frame, inner.x, y, labels[i] ?? "", { ...surface, fg: palette.ink, bold: true })
					text(frame, inner.x + keyWidth + 3, y, entry.description, { ...surface, fg: palette.muted })
				})
			}),
	)
}
