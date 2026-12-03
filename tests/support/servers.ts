import type { Server } from 'node:http'

const servers: Server[] = []

/** Register a loopback server so the shared cleanup closes it. */
export function trackMockServer(server: Server): void {
  servers.push(server)
}

/** Close every tracked server opened since the last call; run from each spec's afterEach. */
export async function closeMockGateways(): Promise<void> {
  await Promise.all(servers.splice(0).map(server => new Promise(resolve => {
    server.closeAllConnections()
    server.close(resolve)
  })))
}
