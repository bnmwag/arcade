/** Difficulty levels, from fewest to most empty cells. */
export const difficulties = ["easy", "medium", "hard", "expert"] as const

export type Difficulty = (typeof difficulties)[number]

/** How many clues a puzzle of each difficulty aims to keep. */
const clueTargets: Record<Difficulty, number> = {
	easy: 40,
	medium: 32,
	hard: 27,
	expert: 23,
}

/** A puzzle: its clues (0 for empty) and its one solution, both 81 cells, row by row. */
export interface IPuzzle {
	givens: number[]
	solution: number[]
}

/** The row, 0 to 8, of a cell index. */
export const getRow = (index: number) => Math.floor(index / 9)

/** The column, 0 to 8, of a cell index. */
export const getColumn = (index: number) => index % 9

/** The box, 0 to 8 left to right and top to bottom, of a cell index. */
export const getBox = (index: number) =>
	Math.floor(getRow(index) / 3) * 3 + Math.floor(getColumn(index) / 3)

/** The cell index at a row and column. */
export const getIndex = (row: number, column: number) => row * 9 + column

const cellIndexes = Array.from({ length: 81 }, (_, index) => index)

const rowUnits = Array.from({ length: 9 }, (_, row) => cellIndexes.filter((i) => getRow(i) === row))
const columnUnits = Array.from({ length: 9 }, (_, column) =>
	cellIndexes.filter((i) => getColumn(i) === column),
)
const boxUnits = Array.from({ length: 9 }, (_, box) => cellIndexes.filter((i) => getBox(i) === box))

const peerTable = cellIndexes.map((index) =>
	cellIndexes.filter(
		(other) =>
			other !== index &&
			(getRow(other) === getRow(index) ||
				getColumn(other) === getColumn(index) ||
				getBox(other) === getBox(index)),
	),
)

/** The 20 cells that share a row, column or box with a cell. */
export const getPeers = (index: number) => peerTable[index] ?? []

/** The row, column and box a cell is in, as lists of cell indexes. */
export const getUnitsOf = (index: number) => [
	rowUnits[getRow(index)] ?? [],
	columnUnits[getColumn(index)] ?? [],
	boxUnits[getBox(index)] ?? [],
]

/** The digits, as bits 1 to 9, that no peer of an empty cell holds. */
const getCandidates = (grid: readonly number[], index: number) => {
	let used = 0
	for (const peer of getPeers(index)) {
		used |= 1 << (grid[peer] ?? 0)
	}
	return ~used & 0b1111111110
}

const countBits = (mask: number) => {
	let count = 0
	for (let bits = mask; bits; bits &= bits - 1) {
		count++
	}
	return count
}

const shuffle = <T>(items: T[], random: () => number) => {
	for (let i = items.length - 1; i > 0; i--) {
		const j = Math.floor(random() * (i + 1))
		const swap = items[i] as T
		items[i] = items[j] as T
		items[j] = swap
	}
	return items
}

/** The digits in a bit mask, in random order. */
const getShuffledDigits = (mask: number, random: () => number) => {
	const digits: number[] = []
	for (let digit = 1; digit <= 9; digit++) {
		if (mask & (1 << digit)) {
			digits.push(digit)
		}
	}
	return shuffle(digits, random)
}

/** The empty cell with the fewest candidates, or -1 when the grid is full. 0 candidates wins at once. */
const findTightestCell = (grid: readonly number[]) => {
	let best = -1
	let bestMask = 0
	let bestCount = 10
	for (let index = 0; index < 81; index++) {
		if (grid[index] !== 0) {
			continue
		}
		const mask = getCandidates(grid, index)
		const count = countBits(mask)
		if (count < bestCount) {
			best = index
			bestMask = mask
			bestCount = count
			if (count <= 1) {
				break
			}
		}
	}
	return { index: best, mask: bestMask }
}

/**
 * Counts a grid's solutions, stopping once it reaches `limit`.
 * `countSolutions(grid, 2) === 1` means the puzzle has exactly one.
 */
export const countSolutions = (grid: readonly number[], limit = 2) => {
	const work = grid.slice()
	let count = 0

	const search = (): boolean => {
		const { index, mask } = findTightestCell(work)
		if (index === -1) {
			count++
			return count >= limit
		}
		for (let digit = 1; digit <= 9; digit++) {
			if (mask & (1 << digit)) {
				work[index] = digit
				if (search()) {
					return true
				}
			}
		}
		work[index] = 0
		return false
	}

	search()
	return count
}

/** A full, valid grid, different every time. */
export const createSolvedGrid = (random: () => number = Math.random) => {
	const grid = new Array<number>(81).fill(0)

	const fill = (): boolean => {
		const { index, mask } = findTightestCell(grid)
		if (index === -1) {
			return true
		}
		for (const digit of getShuffledDigits(mask, random)) {
			grid[index] = digit
			if (fill()) {
				return true
			}
		}
		grid[index] = 0
		return false
	}

	fill()
	return grid
}

/**
 * Makes a puzzle with exactly one solution. Clues come out in symmetric pairs, then one at a
 * time, until the difficulty's target is reached or no clue can go without a second solution.
 */
export const createPuzzle = (difficulty: Difficulty, random: () => number = Math.random): IPuzzle => {
	const solution = createSolvedGrid(random)
	const givens = solution.slice()
	const target = clueTargets[difficulty]
	let clues = 81

	for (const index of shuffle(cellIndexes.slice(0, 41), random)) {
		if (clues <= target) {
			break
		}
		const mirror = 80 - index
		givens[index] = 0
		givens[mirror] = 0
		if (countSolutions(givens, 2) === 1) {
			clues -= index === mirror ? 1 : 2
		} else {
			givens[index] = solution[index] ?? 0
			givens[mirror] = solution[mirror] ?? 0
		}
	}

	// Pairs ran out before the target: try single cells, giving up symmetry for difficulty.
	for (const index of shuffle(cellIndexes.slice(), random)) {
		if (clues <= target) {
			break
		}
		if (givens[index] === 0) {
			continue
		}
		givens[index] = 0
		if (countSolutions(givens, 2) === 1) {
			clues--
		} else {
			givens[index] = solution[index] ?? 0
		}
	}

	return { givens, solution }
}

/** For each cell, whether its digit also sits in one of its peers. */
export const getConflicts = (values: readonly number[]) =>
	cellIndexes.map((index) => {
		const value = values[index]
		return value !== 0 && getPeers(index).some((peer) => values[peer] === value)
	})

/** Whether a board is 81 digits from 0 to 9 that keeps every clue of the puzzle. */
export const isBoardOf = (values: readonly unknown[], givens: readonly number[]) =>
	values.length === 81 &&
	values.every(
		(value, index) =>
			Number.isInteger(value) &&
			(value as number) >= 0 &&
			(value as number) <= 9 &&
			(givens[index] === 0 || value === givens[index]),
	)

/** How many cells hold their solution, clues included. */
export const countCorrect = (values: readonly number[], solution: readonly number[]) =>
	values.filter((value, index) => value === solution[index]).length

/**
 * Whether every cell is filled and no digit repeats in a row, column or box. With a puzzle that
 * has one solution, that board is the solution.
 */
export const isComplete = (values: readonly number[]) =>
	values.every((value) => value !== 0) && getConflicts(values).every((conflict) => !conflict)
