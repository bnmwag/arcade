import { type Frame, type Key, text, wrap } from "tui"

import { drawHints, drawTitle, getPanel } from "../chrome.ts"
import { getPalette } from "../palette.ts"
import { goTo, store } from "../store.ts"
import { getInstallLine, isReleaseBuild } from "../updates.ts"

/** Shows why this version can't play anymore and how to update. */
export const openUpdateScreen = (reason: string) => {
	store.updateReason = reason
	goTo("update")
}

/** Stops the app so the install line can run in the terminal. A dev build can't update itself. */
export const requestUpdate = () => {
	if (!isReleaseBuild()) {
		return false
	}
	store.updateRequested = true
	store.app.stop()
	return true
}

export const drawUpdateScreen = (frame: Frame) => {
	const palette = getPalette(frame.background)
	const panel = getPanel(frame, 12)
	drawTitle(frame, panel, palette, "update needed")
	const lines = wrap(store.updateReason, panel.columns)
	lines.forEach((line, i) => text(frame, panel.x, panel.y + 2 + i, line, { fg: palette.ink }))

	const y = panel.y + 3 + lines.length
	if (isReleaseBuild()) {
		text(frame, panel.x, y, "Press u to update now, or run:", { fg: palette.muted })
	} else {
		text(frame, panel.x, y, "This is a dev build: pull and restart instead.", { fg: palette.muted })
		text(frame, panel.x, y + 1, "Players run:", { fg: palette.muted })
	}
	const lineY = isReleaseBuild() ? y + 1 : y + 2
	wrap(getInstallLine(process.platform), panel.columns).forEach((line, i) => {
		text(frame, panel.x, lineY + i, line, { fg: palette.ink, bold: true })
	})
	drawHints(frame, palette, isReleaseBuild() ? ["u update", "q quit"] : ["q quit"])
}

export const handleUpdateKey = (key: Key) => {
	if (key.text === "u") {
		return requestUpdate()
	}
	if (key.text === "q" || key.name === "escape") {
		store.app.stop()
		return true
	}
	return false
}
