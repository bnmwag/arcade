import { loadName } from "./profile.ts"

export type Screen = "name" | "menu" | "lobby" | "race"

/** What the running app gives the screens: a way to draw again and to stop. */
interface IAppHandle {
	redraw: () => void
	stop: () => void
}

const savedName = loadName()

/** State every screen shares. Each screen keeps its own state next to its drawing code. */
export const store = {
	screen: (savedName ? "menu" : "name") as Screen,
	name: savedName ?? "",
	/** A line the menu shows under the game list until the next key. */
	notice: "",
	/** A room to join once the player has a name, from `arcade join <code>`. */
	pendingCode: "",
	app: { redraw: () => {}, stop: () => {} } as IAppHandle,
}

/** Hands the screens the running app, so network events can redraw and quit can stop it. */
export const attachApp = (handle: IAppHandle) => {
	store.app = handle
}

/** Switches to another screen. */
export const goTo = (screen: Screen) => {
	store.screen = screen
}
