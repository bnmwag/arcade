import { type Frame, type Rect, text } from "tui"

import type { Hex } from "./palette.theme.ts"

/** One piece of confetti, described by how it was launched. Where it is follows from the time. */
export interface IConfettiPiece {
	/** Launch point, in screen cells. */
	x: number
	y: number
	/** Launch speed, in cells per second. Rows are about twice as tall as columns are wide. */
	speedX: number
	speedY: number
	/** How far and how fast it sways from side to side as it falls. */
	sway: number
	swaySpeed: number
	phase: number
	glyphs: string
	color: Hex
}

/** Rows per second squared. */
const gravity = 26
/** How long the confetti may fly, in seconds. */
export const confettiDuration = 3.5

const shapes = ["▪•▪•", "▴▸▾◂", "▖▘▝▗", "╱─╲│"]
const colors: Hex[] = ["#52a8ff", "#62c073", "#ff6166", "#f5c542", "#ff7ab6", "#a78bfa"]

/** A random value between two bounds. */
const between = (random: () => number, low: number, high: number) => low + random() * (high - low)

/** Confetti fired from both bottom corners of a screen, aimed up and toward the middle. */
export const createConfetti = (screen: Rect, random: () => number = Math.random, count = 140): IConfettiPiece[] =>
	Array.from({ length: count }, (_, index) => {
		const fromLeft = index % 2 === 0
		// High enough to reach the top third of the screen at the peak: height = speed² / (2g).
		const peak = between(random, 0.55, 0.95) * screen.rows
		const speedX = between(random, 0.3, 1.05) * screen.columns
		return {
			x: fromLeft ? screen.x : screen.x + screen.columns - 1,
			y: screen.y + screen.rows - 1,
			speedX: fromLeft ? speedX : -speedX,
			speedY: -Math.sqrt(2 * gravity * peak),
			sway: between(random, 0.5, 2),
			swaySpeed: between(random, 4, 9),
			phase: between(random, 0, Math.PI * 2),
			glyphs: shapes[Math.floor(random() * shapes.length)] ?? "▪",
			color: colors[Math.floor(random() * colors.length)] ?? "#52a8ff",
		}
	})

/** Where a piece is, `seconds` after launch. Horizontal speed fades so pieces flutter down. */
export const getPiecePosition = (piece: IConfettiPiece, seconds: number) => {
	const drift = piece.speedX * (1 - Math.exp(-1.5 * seconds)) / 1.5
	const sway = seconds > 0.6 ? Math.sin(seconds * piece.swaySpeed + piece.phase) * piece.sway : 0
	return {
		x: Math.round(piece.x + drift + sway),
		y: Math.round(piece.y + piece.speedY * seconds + 0.5 * gravity * seconds * seconds),
	}
}

/**
 * Draws the confetti `seconds` after launch, over whatever is on the screen. Returns whether any
 * piece is still in flight, so the caller knows to ask for another frame.
 */
export const drawConfetti = (frame: Frame, pieces: readonly IConfettiPiece[], seconds: number) => {
	if (seconds > confettiDuration) {
		return false
	}
	const { rect } = frame
	let flying = false
	for (const piece of pieces) {
		const { x, y } = getPiecePosition(piece, seconds)
		if (y > rect.y + rect.rows) {
			continue
		}
		flying = true
		if (y < rect.y || x < rect.x || x >= rect.x + rect.columns) {
			continue
		}
		const glyph = piece.glyphs[Math.floor(seconds * 8 + piece.phase) % piece.glyphs.length] ?? "▪"
		text(frame, x, y, glyph, { fg: piece.color })
	}
	return flying
}
