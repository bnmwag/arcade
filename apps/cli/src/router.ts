import type { Frame, Key } from "tui"

import type { ServerMessage } from "@arcade/core/protocol"

import {
	drawLobbyScreen,
	handleLobbyKey,
	showConnectionLost,
	showLobbyError,
	showWaiting,
} from "./screens/lobby-screen.ts"
import { drawMenuScreen, handleMenuKey } from "./screens/menu-screen.ts"
import { drawNameScreen, handleNameKey } from "./screens/name-screen.ts"
import {
	drawRaceScreen,
	endRace,
	handleRaceKey,
	markDisconnected,
	markOpponentLeft,
	offerRematch,
	setOpponentProgress,
	startRace,
} from "./screens/race-screen.ts"
import { drawUpdateScreen, handleUpdateKey, openUpdateScreen } from "./screens/update-screen.ts"
import { store } from "./store.ts"

/** Draws the screen the player is on. */
export const view = (frame: Frame) => {
	switch (store.screen) {
		case "name":
			return drawNameScreen(frame)
		case "menu":
			return drawMenuScreen(frame)
		case "lobby":
			return drawLobbyScreen(frame)
		case "race":
			return drawRaceScreen(frame)
		case "update":
			return drawUpdateScreen(frame)
	}
}

/** Hands a key to the screen the player is on. Returns whether it took it. */
export const keys = (key: Key, frame: Frame) => {
	switch (store.screen) {
		case "name":
			return handleNameKey(key)
		case "menu":
			return handleMenuKey(key)
		case "lobby":
			return handleLobbyKey(key, frame)
		case "race":
			return handleRaceKey(key)
		case "update":
			return handleUpdateKey(key)
	}
}

/** Routes a message from the server to the screen it's for. */
export const handleServerMessage = (message: ServerMessage) => {
	switch (message.type) {
		case "error":
			return message.update ? openUpdateScreen(message.message) : showLobbyError(message.message)
		case "room/waiting":
			return showWaiting(message.code)
		case "sudoku/start":
			return startRace(message)
		case "sudoku/progress":
			return setOpponentProgress(message.correct)
		case "sudoku/over":
			return endRace(message)
		case "rematch/requested":
			return offerRematch()
		case "opponent/left":
			return markOpponentLeft()
	}
}

/** Tells the current screen the connection closed. */
export const handleConnectionClose = (wasOpen: boolean) => {
	if (store.screen === "race") {
		markDisconnected()
	} else if (store.screen === "lobby") {
		showConnectionLost(wasOpen)
	}
}
