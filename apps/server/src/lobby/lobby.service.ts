import { createPuzzle, countCorrect, type Difficulty, type IPuzzle, isBoardOf } from "@arcade/core/games/sudoku"
import {
	type ClientMessage,
	formatName,
	isRoomCode,
	parseRoomCode,
	type RaceEndReason,
	roomCodeAlphabet,
	roomCodeLength,
	type ServerMessage,
} from "@arcade/core/protocol"

/** One connected client. */
export interface IPlayer {
	name: string
	send: (message: ServerMessage) => void
}

interface IRoom {
	code: string
	difficulty: Difficulty
	players: IPlayer[]
	phase: "waiting" | "playing" | "over"
	puzzle: IPuzzle | null
	startedAt: number
	rematch: Set<IPlayer>
}

interface ILobbyOptions {
	now?: () => number
	random?: () => number
}

/**
 * Rooms and the races in them. The server keeps each puzzle's solution, so clients only ever
 * see the clues and the opponent's progress.
 */
export const createLobby = ({ now = Date.now, random = Math.random }: ILobbyOptions = {}) => {
	const rooms = new Map<string, IRoom>()
	const roomOf = new Map<IPlayer, IRoom>()

	const getOpponent = (room: IRoom, player: IPlayer) => room.players.find((other) => other !== player)

	const createCode = () => {
		for (;;) {
			let code = ""
			for (let i = 0; i < roomCodeLength; i++) {
				code += roomCodeAlphabet[Math.floor(random() * roomCodeAlphabet.length)]
			}
			if (!rooms.has(code)) {
				return code
			}
		}
	}

	const startRace = (room: IRoom) => {
		const puzzle = createPuzzle(room.difficulty, random)
		room.puzzle = puzzle
		room.phase = "playing"
		room.startedAt = now()
		room.rematch.clear()
		for (const player of room.players) {
			player.send({
				type: "sudoku/start",
				code: room.code,
				difficulty: room.difficulty,
				givens: puzzle.givens,
				opponent: getOpponent(room, player)?.name ?? "",
			})
		}
	}

	const finishRace = (room: IRoom, winner: IPlayer, reason: RaceEndReason) => {
		room.phase = "over"
		const time = now() - room.startedAt
		for (const player of room.players) {
			player.send({ type: "sudoku/over", result: player === winner ? "won" : "lost", reason, time })
		}
	}

	const leaveRoom = (player: IPlayer) => {
		const room = roomOf.get(player)
		if (!room) {
			return
		}
		roomOf.delete(player)
		room.players = room.players.filter((other) => other !== player)
		room.rematch.delete(player)
		const opponent = room.players[0]
		if (!opponent) {
			rooms.delete(room.code)
			return
		}
		if (room.phase === "playing") {
			finishRace(room, opponent, "left")
		} else if (room.phase === "over") {
			opponent.send({ type: "opponent/left" })
		}
	}

	const createRoom = (player: IPlayer, name: string, difficulty: Difficulty) => {
		player.name = formatName(name)
		if (!player.name) {
			player.send({ type: "error", message: "Pick a name first." })
			return
		}
		leaveRoom(player)
		const room: IRoom = {
			code: createCode(),
			difficulty,
			players: [player],
			phase: "waiting",
			puzzle: null,
			startedAt: 0,
			rematch: new Set(),
		}
		rooms.set(room.code, room)
		roomOf.set(player, room)
		player.send({ type: "room/waiting", code: room.code, difficulty })
	}

	const joinRoom = (player: IPlayer, name: string, rawCode: string) => {
		player.name = formatName(name)
		const code = parseRoomCode(rawCode)
		if (!player.name) {
			player.send({ type: "error", message: "Pick a name first." })
			return
		}
		if (!isRoomCode(code)) {
			player.send({ type: "error", message: `Room codes are ${roomCodeLength} letters.` })
			return
		}
		const room = rooms.get(code)
		if (!room) {
			player.send({ type: "error", message: `No room with the code ${code}.` })
			return
		}
		if (room.players.includes(player)) {
			return
		}
		if (room.phase !== "waiting" || room.players.length >= 2) {
			player.send({ type: "error", message: "That room already has two players." })
			return
		}
		leaveRoom(player)
		room.players.push(player)
		roomOf.set(player, room)
		startRace(room)
	}

	const updateBoard = (player: IPlayer, values: number[]) => {
		const room = roomOf.get(player)
		if (!room?.puzzle || room.phase !== "playing" || !isBoardOf(values, room.puzzle.givens)) {
			return
		}
		const correct = countCorrect(values, room.puzzle.solution)
		getOpponent(room, player)?.send({ type: "sudoku/progress", correct })
		if (correct === 81) {
			finishRace(room, player, "solved")
		}
	}

	const requestRematch = (player: IPlayer) => {
		const room = roomOf.get(player)
		const opponent = room && getOpponent(room, player)
		if (!room || !opponent || room.phase !== "over") {
			return
		}
		room.rematch.add(player)
		if (room.rematch.has(opponent)) {
			startRace(room)
		} else {
			opponent.send({ type: "rematch/requested" })
		}
	}

	/** Acts on one message from a player. */
	const handleMessage = (player: IPlayer, message: ClientMessage) => {
		switch (message.type) {
			case "room/create":
				return createRoom(player, message.name, message.difficulty)
			case "room/join":
				return joinRoom(player, message.name, message.code)
			case "room/leave":
				return leaveRoom(player)
			case "sudoku/board":
				return updateBoard(player, message.values)
			case "rematch":
				return requestRematch(player)
		}
	}

	return {
		handleMessage,
		/** Takes a player out of their room when their connection goes away. */
		handleDisconnect: leaveRoom,
		/** How many rooms are open, for logs and tests. */
		getRoomCount: () => rooms.size,
	}
}

/** The lobby the socket router hands messages to. */
export type ILobby = ReturnType<typeof createLobby>
