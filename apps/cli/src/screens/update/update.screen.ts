import { type Frame, type Key, text, wrap } from "tui"

import { goTo, appStore } from "../../app/app.store.ts"
import { getInstallLine, isReleaseBuild } from "../../services/update.service.ts"
import { getPalette } from "../../ui/palette.theme.ts"
import { drawHints, drawTitle, getPanel } from "../../ui/panel.view.ts"

/** Shows why this version can't play anymore and how to update. */
export const openUpdateScreen = (reason: string) => {
	appStore.updateReason = reason
	goTo("update")
}

/** Stops the app so the install line can run in the terminal. A dev build can't update itself. */
export const requestUpdate = () => {
	if (!isReleaseBuild()) {
		return false
	}
	appStore.updateRequested = true
	appStore.app.stop()
	return true
}

export const drawUpdateScreen = (frame: Frame) => {
	const palette = getPalette(frame.background)
	const panel = getPanel(frame, 12)
	drawTitle(frame, panel, palette, "update needed")
	const lines = wrap(appStore.updateReason, panel.columns)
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
		appStore.app.stop()
		return true
	}
	return false
}
