import { type IRace, isRacing } from "./race.model.ts"

import type { IConfettiPiece } from "../../ui/confetti.view.ts"
import type { IRaceLayout } from "./race.layout.ts"

/** Everything the race screen keeps besides the board: the cursor, open dialogs, the confetti. */
export const raceStore = {
	race: null as IRace | null,
	/** The cell under the cursor, 0 to 80. */
	cursor: 40,
	menuOpen: false,
	menuHighlight: "resume",
	resultHighlight: "rematch",
	keysOpen: false,
	/** Confetti for a win: null when there is none, empty until the next frame launches it. */
	confetti: null as IConfettiPiece[] | null,
	/** Frame time the confetti launched at. NaN until the next frame stamps it. */
	confettiAt: Number.NaN,
	/** Where things sat on the last frame, for clicks. */
	layout: null as IRaceLayout | null,
}

/** Whether the player can still change the board. */
export const canEdit = () => raceStore.race !== null && isRacing(raceStore.race)

/** Whether the race clock still ticks, so the app knows to redraw it. */
export const isRaceClockRunning = () => raceStore.race !== null && raceStore.race.endedAt === null
