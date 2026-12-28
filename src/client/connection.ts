import { ColyseusSDK } from '@colyseus/sdk'

/** Serwer gry stoi pod tym samym adresem co strona. */
export const client = new ColyseusSDK(window.location.origin)
