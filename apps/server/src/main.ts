import { createServer } from "node:http"

import { handleHttpRequest } from "./http/http.router.ts"
import { createLobby } from "./lobby/lobby.service.ts"
import { attachSockets } from "./sockets/socket.router.ts"

const port = Number(process.env.PORT ?? 4791)

const httpServer = createServer(handleHttpRequest)
attachSockets(httpServer, createLobby())
httpServer.listen(port, () => console.info(`arcade server listening on port ${port}`))
