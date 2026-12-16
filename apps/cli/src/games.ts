/** A game in the arcade menu. Only available ones can be picked. */
export interface IGameEntry {
	id: string
	title: string
	description: string
	available: boolean
}

export const games: readonly IGameEntry[] = [
	{
		id: "sudoku",
		title: "Sudoku race",
		description: "Same puzzle for both. First to solve it wins.",
		available: true,
	},
	{
		id: "connect-four",
		title: "Connect four",
		description: "Drop discs, get four in a row. Not built yet.",
		available: false,
	},
	{
		id: "battleship",
		title: "Battleship",
		description: "Hide your fleet, sink theirs. Not built yet.",
		available: false,
	},
	{
		id: "tron",
		title: "Tron",
		description: "Light cycles. Don't hit a wall. Not built yet.",
		available: false,
	},
	{
		id: "pong",
		title: "Pong",
		description: "You know this one. Not built yet.",
		available: false,
	},
]
