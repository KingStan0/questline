import { execFile, spawn } from 'node:child_process'
import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import process from 'node:process'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'

import { RunnerService } from '../electron/runner-service.mjs'

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..')
const gamesDirectory = await fs.mkdtemp(path.join(os.tmpdir(), 'questline-test-'))
const runnerPath = path.join(root, 'resources', 'runner.exe')
const events = []

const service = new RunnerService({
  gamesDirectory,
  runnerPath,
  onEvent: (event) => events.push(event),
})

const gameId = '700136079562375258'
const executableName = 'win64/valorant-win64-shipping.exe'
const execFileAsync = promisify(execFile)
let decoyPid = null

function assert(condition, message) {
  if (!condition) throw new Error(message)
}

async function processAlive(pid) {
  try {
    const { stdout } = await execFileAsync(
      'tasklist.exe',
      ['/FI', `PID eq ${pid}`, '/NH'],
      { windowsHide: true, timeout: 5000 },
    )
    return stdout.includes(String(pid))
  } catch {
    return false
  }
}

async function waitForProcess(pid) {
  for (let attempt = 0; attempt < 25; attempt++) {
    if (await processAlive(pid)) return
    await new Promise((resolve) => setTimeout(resolve, 200))
  }
  throw new Error('The decoy process did not start.')
}

try {
  const installed = await service.install({ gameId, executableName })
  assert(installed.installed, 'The runner was not installed.')

  const status = await fs.stat(installed.path)
  assert(status.size > 0, 'The installed runner is empty.')

  const launched = await service.launch({
    gameId,
    gameName: 'VALORANT',
    executableName,
  })
  assert(launched.pid > 0, 'The runner did not return a process id.')

  await new Promise((resolve) => setTimeout(resolve, 1200))

  const running = await service.listRunning()
  assert(
    running.some((session) => session.gameId === gameId),
    'The runner was not discovered in the process list.',
  )

  const stopped = await service.stop({ gameId, executableName })
  assert(stopped.stopped >= 1, 'The runner was not stopped.')

  await new Promise((resolve) => setTimeout(resolve, 400))
  const remaining = await service.listRunning()
  assert(remaining.length === 0, 'The runner is still running after stop.')

  // A fresh service (as after an app restart) must adopt a runner that is
  // already running and stop it through the discovered pid.
  const recoveryExecutable = 'win64/recovery-test.exe'
  const recovery = await service.launch({
    gameId,
    gameName: 'Recovery test',
    executableName: recoveryExecutable,
  })
  assert(recovery.pid > 0, 'The recovery runner did not start.')
  await new Promise((resolve) => setTimeout(resolve, 1200))

  const restarted = new RunnerService({
    gamesDirectory,
    runnerPath,
    onEvent: (event) => events.push(event),
  })
  const recovered = await restarted.listRunning()
  assert(
    recovered.some((session) => session.pid === recovery.pid),
    'A restarted service did not discover the running runner.',
  )
  const recoveredStop = await restarted.stop({
    gameId,
    executableName: recoveryExecutable,
  })
  assert(recoveredStop.stopped >= 1, 'The discovered runner was not stopped.')
  assert((await service.listRunning()).length === 0, 'The stopped runner was still listed.')

  // A real program placed in a numeric game folder must never be treated as a
  // Questline session or killed by Stop all. This is the process-safety guard.
  const decoyGameId = '123456789012345678'
  const decoyPath = path.join(gamesDirectory, decoyGameId, 'decoy.exe')
  await fs.mkdir(path.dirname(decoyPath), { recursive: true })
  await fs.copyFile(
    path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'ping.exe'),
    decoyPath,
  )

  const decoy = spawn(decoyPath, ['-n', '60', '127.0.0.1'], {
    stdio: 'ignore',
    detached: true,
    windowsHide: true,
  })
  decoyPid = decoy.pid
  assert(decoyPid > 0, 'The decoy process did not start.')
  decoy.unref()
  await waitForProcess(decoyPid)

  const listedDecoy = (await service.listRunning()).some(
    (session) => session.gameId === decoyGameId,
  )
  assert(!listedDecoy, 'A non-runner process was listed as a session.')

  const decoyStop = await service.stop({
    gameId: decoyGameId,
    executableName: 'decoy.exe',
  })
  assert(decoyStop.stopped === 0, 'stop() killed a non-runner process.')
  assert(await processAlive(decoyPid), 'The decoy was killed by stop().')

  await service.stopAll()
  assert(await processAlive(decoyPid), 'The decoy was killed by stopAll().')

  console.log('Runner smoke test passed.')
  console.log(`  Install: ${installed.path}`)
  console.log(`  Launch:  pid ${launched.pid}`)
  console.log(`  Stop:    ${stopped.stopped} process(es)`)
  console.log('  Safety:  non-runner process was ignored')
} finally {
  if (decoyPid) {
    await execFileAsync('taskkill.exe', ['/PID', String(decoyPid), '/T', '/F'], {
      windowsHide: true,
    }).catch(() => undefined)
  }
  await service.stopAll()
  await fs.rm(gamesDirectory, { recursive: true, force: true })
}
