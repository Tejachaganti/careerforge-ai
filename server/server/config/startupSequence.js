'use strict'

async function startAfterDatabase(connect, listen) {
  await connect()
  return listen()
}

module.exports = { startAfterDatabase }
