import { type Frame, type Key, text } from "tui"

import { formatName, nameMaxLength } from "@arcade/core/protocol"

import { goTo, appStore } from "../../app/app.store.ts"
import { getDefaultName, saveName } from "../../services/profile.service.ts"
import { getTypedText } from "../../ui/key-input.schema.ts"
import { getPalette } from "../../ui/palette.theme.ts"
import { drawHints, drawTitle, getPanel } from "../../ui/panel.view.ts"
import { joinRoom } from "../lobby/lobby.screen.ts"

const state = {
	value: appStore.name || getDefaultName(),
	error: "",
}

/** Opens the screen that asks for the player's name, filled with the current one. */
export const openNameScreen = () => {
	state.value = appStore.name || getDefaultName()
	state.error = ""
	goTo("name")
}

const submit = () => {
	const name = formatName(state.value)
	if (!name) {
		state.error = "Type at least one character."
		return
	}
	appStore.name = name
	const error = saveName(name)
	if (error) {
		appStore.notice = `Name not saved for next time: ${error}`
	}
	if (appStore.pendingCode) {
		const code = appStore.pendingCode
		appStore.pendingCode = ""
		joinRoom(code)
		return
	}
	goTo("menu")
}

export const drawNameScreen = (frame: Frame) => {
	const palette = getPalette(frame.background)
	const panel = getPanel(frame, 7)
	drawTitle(frame, panel, palette)
	text(frame, panel.x, panel.y + 2, "What should your opponent call you?", { fg: palette.ink })

	const y = panel.y + 4
	let x = text(frame, panel.x, y, "› ", { fg: palette.blue, bold: true })
	x = text(frame, x, y, state.value, { fg: palette.ink, bold: true })
	text(frame, x, y, "█", { fg: palette.blue })

	if (state.error) {
		text(frame, panel.x, panel.y + 6, state.error, { fg: palette.red })
	}
	drawHints(frame, palette, ["enter save", appStore.name ? "esc back" : "ctrl+c quit"])
}

export const handleNameKey = (key: Key) => {
	if (key.name === "enter") {
		submit()
		return true
	}
	if (key.name === "escape") {
		if (appStore.name) {
			goTo("menu")
		}
		return true
	}
	if (key.name === "backspace") {
		state.value = [...state.value].slice(0, -1).join("")
		state.error = ""
		return true
	}
	const typed = getTypedText(key)
	if (!typed) {
		return false
	}
	state.value = [...(state.value + typed)].slice(0, nameMaxLength).join("")
	state.error = ""
	return true
}
