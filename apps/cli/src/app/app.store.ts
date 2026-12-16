import { loadName } from "../services/profile.service.ts"

export type Screen = "name" | "menu" | "lobby" | "race" | "update"

/** What the running app gives the screens: a way to draw again and to stop. */
interface IAppHandle {
	redraw: () => void
	stop: () => void
}

const savedName = loadName()

/** State every screen shares. Each screen keeps its own state next to its drawing code. */
export const appStore = {
	screen: (savedName ? "menu" : "name") as Screen,
	name: savedName ?? "",
	/** A line the menu shows under the game list until the next key. */
	notice: "",
	/** A room to join once the player has a name, from `arcade join <code>`. */
	pendingCode: "",
	/** A newer release than this one, once the check at startup found it. */
	latestVersion: "",
	/** Why the update screen shows: the server's message when it turned this version away. */
	updateReason: "",
	/** Set when the player chose to update: the app stops, then the install line runs. */
	updateRequested: false,
	app: { redraw: () => {}, stop: () => {} } as IAppHandle,
}

/** Hands the screens the running app, so network events can redraw and quit can stop it. */
export const attachApp = (handle: IAppHandle) => {
	appStore.app = handle
}

/** Switches to another screen. */
export const goTo = (screen: Screen) => {
	appStore.screen = screen
}
