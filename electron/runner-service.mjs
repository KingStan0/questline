import { execFile, spawn } from 'node:child_process'
import { existsSync } from 'node:fs'
import fs from 'node:fs/promises'
import path from 'node:path'
import { promisify } from 'node:util'

const execFileAsync = promisify(execFile)

const POWERSHELL = 'powershell.exe'
const POWERSHELL_ARGS = [
  '-NoProfile',
  '-NonInteractive',
  '-ExecutionPolicy',
  'Bypass',
  '-Command',
]

const PROCESS_QUERY = `
$ErrorActionPreference = 'SilentlyContinue'
$paths = @()
if ($env:QUESTLINE_PATHS) {
  $paths = @($env:QUESTLINE_PATHS | ConvertFrom-Json)
}
if ($paths.Count -eq 0) {
  Write-Output '[]'
  exit 0
}
$result = Get-CimInstance Win32_Process | Where-Object {
  $exe = $_.ExecutablePath
  $exe -and ($paths -contains $exe)
} | ForEach-Object {
  [PSCustomObject]@{
    ProcessId = [int]$_.ProcessId
    Path = [string]$_.ExecutablePath
    StartedAt = if ($_.CreationDate) { $_.CreationDate.ToUniversalTime().ToString('o') } else { $null }
  }
}
Write-Output (ConvertTo-Json -InputObject @($result) -Compress)
`

const ROOT_QUERY = `
$ErrorActionPreference = 'SilentlyContinue'
$root = [string]$env:QUESTLINE_ROOT
if (-not $root) {
  Write-Output '[]'
  exit 0
}
$root = $root.TrimEnd([System.IO.Path]::DirectorySeparatorChar) + [System.IO.Path]::DirectorySeparatorChar
$result = Get-CimInstance Win32_Process | Where-Object {
  $exe = $_.ExecutablePath
  if (-not $exe) { return $false }
  if (-not $exe.StartsWith($root, [System.StringComparison]::OrdinalIgnoreCase)) { return $false }
  $relative = $exe.Substring($root.Length)
  $separator = $relative.IndexOf([System.IO.Path]::DirectorySeparatorChar)
  $separator -gt 0 -and $relative.Substring(0, $separator) -match '^[0-9]{1,25}$'
} | ForEach-Object {
  [PSCustomObject]@{
    ProcessId = [int]$_.ProcessId
    Path = [string]$_.ExecutablePath
    StartedAt = if ($_.CreationDate) { $_.CreationDate.ToUniversalTime().ToString('o') } else { $null }
  }
}
Write-Output (ConvertTo-Json -InputObject @($result) -Compress)
`

const PROCESS_BY_PID = `
$ErrorActionPreference = 'SilentlyContinue'
$processId = [int]$env:QUESTLINE_PID
if ($processId -le 0) {
  Write-Output '[]'
  exit 0
}
$process = Get-CimInstance Win32_Process -Filter "ProcessId = $processId"
if (-not $process -or -not $process.ExecutablePath) {
  Write-Output '[]'
  exit 0
}
$result = [PSCustomObject]@{
  ProcessId = [int]$process.ProcessId
  Path = [string]$process.ExecutablePath
  StartedAt = if ($process.CreationDate) { $process.CreationDate.ToUniversalTime().ToString('o') } else { $null }
}
Write-Output (ConvertTo-Json -InputObject @($result) -Compress)
`

function isValidGameId(gameId) {
  return typeof gameId === 'string' && /^\d{1,25}$/.test(gameId)
}

function splitExecutableName(executableName) {
  if (typeof executableName !== 'string' || !executableName.trim()) {
    throw new Error('The game executable name is empty.')
  }

  const normalized = executableName.replace(/\//g, '\\')
  if (/^[a-zA-Z]:/.test(normalized) || normalized.startsWith('\\')) {
    throw new Error('Absolute executable paths are not allowed.')
  }

  const segments = normalized.split('\\').filter(Boolean)
  if (segments.length === 0) {
    throw new Error('The game executable name is invalid.')
  }

  for (const segment of segments) {
    if (segment === '.' || segment === '..') {
      throw new Error('Relative path segments are not allowed.')
    }
    if (/[<>:"|?*\u0000-\u001f]/.test(segment)) {
      throw new Error(`The executable path contains an invalid character: ${segment}`)
    }
    if (/[. ]$/.test(segment)) {
      throw new Error(`The executable path contains an invalid trailing character: ${segment}`)
    }
  }

  return segments
}

function pathKey(filePath) {
  return path.resolve(filePath).toLowerCase()
}

function canonicalExecutableName(executableName) {
  return String(executableName)
    .replace(/\//g, '\\')
    .split('\\')
    .filter(Boolean)
    .join('\\')
    .toLowerCase()
}

const RUNNER_SIGNATURE = Buffer.from('QuestlineRunnerWindow', 'utf16le')
const LOCK_ERROR_CODES = new Set(['EBUSY', 'EPERM', 'EACCES'])

function isPidAlive(pid) {
  if (!Number.isInteger(pid) || pid <= 0) return false
  try {
    process.kill(pid, 0)
    return true
  } catch (error) {
    // EPERM means the process exists but cannot be signalled by this user.
    return error?.code === 'EPERM'
  }
}

// Windows keeps a running executable mapped with write sharing disabled, so a
// write-open is a cheap and reliable "is this file running?" test. This avoids
// spawning PowerShell/Get-CimInstance, which costs over a second per call.
async function isFileLocked(filePath) {
  try {
    const handle = await fs.open(filePath, 'r+')
    await handle.close()
    return false
  } catch (error) {
    if (error?.code === 'ENOENT') return false
    return LOCK_ERROR_CODES.has(error?.code)
  }
}

async function isQuestlineRunner(filePath) {
  try {
    const handle = await fs.open(filePath, 'r')
    try {
      const { size } = await handle.stat()
      if (size <= 0 || size > 32 * 1024 * 1024) return false
      const buffer = Buffer.alloc(size)
      await handle.read(buffer, 0, size, 0)
      return buffer.includes(RUNNER_SIGNATURE)
    } finally {
      await handle.close()
    }
  } catch {
    return false
  }
}

async function runPowerShell(script, environment = {}) {
  const { stdout } = await execFileAsync(POWERSHELL, [...POWERSHELL_ARGS, script], {
    env: { ...process.env, ...environment },
    windowsHide: true,
    maxBuffer: 16 * 1024 * 1024,
    timeout: 30_000,
  })
  return stdout.trim()
}

function parseProcessList(output) {
  if (!output) return []
  try {
    const parsed = JSON.parse(output)
    const list = Array.isArray(parsed) ? parsed : [parsed]
    return list
      .filter((entry) => entry && Number.isInteger(entry.ProcessId) && entry.Path)
      .map((entry) => ({
        pid: entry.ProcessId,
        path: String(entry.Path),
        startedAt: entry.StartedAt || new Date().toISOString(),
      }))
  } catch {
    return []
  }
}

export class RunnerService {
  constructor({ gamesDirectory, runnerPath, onEvent = () => {} }) {
    this.gamesDirectory = path.resolve(gamesDirectory)
    this.runnerPath = runnerPath
    this.onEvent = onEvent
    this.sessions = new Map()
    this.rootReady = false
    this.discovered = false
    this.discoveryPromise = null
  }

  setGamesDirectory(directory) {
    this.gamesDirectory = path.resolve(directory)
    this.rootReady = false
    this.discovered = false
    this.discoveryPromise = null
  }

  sessionKey(gameId, executableName) {
    return `${gameId}::${canonicalExecutableName(executableName)}`
  }

  targetFor(gameId, executableName) {
    if (!isValidGameId(gameId)) {
      throw new Error('The game id is invalid.')
    }
    const segments = splitExecutableName(executableName)
    const filename = segments.pop()
    const folder = path.resolve(this.gamesDirectory, gameId, ...segments)
    const target = path.resolve(folder, filename)
    const relative = path.relative(path.resolve(this.gamesDirectory), target)
    if (
      !relative ||
      relative === '..' ||
      relative.startsWith(`..${path.sep}`) ||
      path.isAbsolute(relative)
    ) {
      throw new Error('The executable path escapes the games folder.')
    }
    return { target, folder, filename, executableName }
  }

  async ensureRoot() {
    if (this.rootReady) return
    await fs.mkdir(this.gamesDirectory, { recursive: true })
    this.rootReady = true
  }

  async inspectMany(games) {
    if (!Array.isArray(games)) throw new Error('Missing game data.')

    const groups = []
    for (const game of games) {
      if (!game || !isValidGameId(String(game.gameId))) continue
      const gameId = String(game.gameId)
      const rows = []
      for (const entry of Array.isArray(game.executables) ? game.executables : []) {
        if (!entry || typeof entry.name !== 'string') continue
        try {
          const { target } = this.targetFor(gameId, entry.name)
          rows.push({ executable: entry.name, target })
        } catch {
          // A malformed catalog entry should not hide the status of every other game.
        }
      }
      groups.push({ gameId, rows })
    }

    const result = {}
    await Promise.all(
      groups.map(async (group) => {
        const gameResult = {}
        await Promise.all(
          group.rows.map(async (row) => {
            const key = this.sessionKey(group.gameId, row.executable)
            const known = this.sessions.get(key)
            const installed = existsSync(row.target)
            const locked = installed ? await isFileLocked(row.target) : false
            let running = false
            let pid = null
            let startedAt = null

            if (known) {
              // A runner that is really alive keeps its file locked. Requiring
              // both prevents a recycled PID from being shown as a session.
              if (locked && isPidAlive(known.pid)) {
                running = true
                pid = known.pid
                startedAt = known.startedAt
              } else {
                this.sessions.delete(key)
              }
            }

            if (!running && locked) {
              // Only Questline's own runner copies count as running. A real game
              // living at the same path must never be presented as a session.
              running = await isQuestlineRunner(row.target)
            }

            gameResult[row.executable] = {
              installed,
              running,
              pid,
              startedAt,
              path: row.target,
            }
          }),
        )
        result[group.gameId] = gameResult
      }),
    )

    return result
  }

  async install({ gameId, executableName }) {
    const { target, folder } = this.targetFor(gameId, executableName)

    if (!existsSync(this.runnerPath)) {
      throw new Error(
        'The runner executable is missing. Run "npm run runner:build" to create it.',
      )
    }

    await fs.mkdir(folder, { recursive: true })

    // Never replace a real game file. Runners copied by Questline carry a
    // recognizable window-class signature, so upgrades can still overwrite them.
    if (existsSync(target)) {
      if (!(await isQuestlineRunner(target))) {
        throw new Error(
          `Refusing to replace an existing file that was not created by Questline: ${target}`,
        )
      }

      // Never overwrite a runner that is currently in use.
      if (!(await isFileLocked(target))) {
        await fs.copyFile(this.runnerPath, target)
      }
    } else {
      await fs.copyFile(this.runnerPath, target)
    }

    return { installed: true, path: target }
  }

  async launch({ gameId, gameName, executableName }) {
    const { target, folder, filename } = this.targetFor(gameId, executableName)
    const displayName =
      typeof gameName === 'string' && gameName.trim() ? gameName.trim() : filename
    const key = this.sessionKey(gameId, executableName)

    const known = this.sessions.get(key)
    if (known) {
      if (isPidAlive(known.pid) && existsSync(target) && (await isFileLocked(target))) {
        return { ...known, gameName: known.gameName || displayName, alreadyRunning: true }
      }
      this.sessions.delete(key)
    }

    // If the target is not locked, nothing is running from that path, so this
    // fast path avoids a full process enumeration before every launch.
    if (existsSync(target) && (await isFileLocked(target))) {
      if (!(await isQuestlineRunner(target))) {
        throw new Error(`Another program is already running from ${target}.`)
      }

      // Untracked runner (for example after a crash). Resolve its pid once.
      const existing = await this.findProcessesByPaths([target])
      const process = existing[0]
      if (process) {
        const session = this.remember({
          gameId,
          gameName: displayName,
          executableName,
          path: target,
          pid: process.pid,
          startedAt: process.startedAt,
        })
        return { ...session, alreadyRunning: true }
      }
    }

    await this.install({ gameId, executableName })

    const child = spawn(target, ['--title', displayName], {
      cwd: folder,
      detached: true,
      stdio: 'ignore',
      windowsHide: false,
    })

    if (!child.pid) {
      throw new Error('The runner process did not start.')
    }

    const session = this.remember({
      gameId,
      gameName: displayName,
      executableName,
      path: target,
      pid: child.pid,
      startedAt: new Date().toISOString(),
    })

    child.once('error', (error) => {
      this.forget(gameId, executableName)
      this.onEvent({ type: 'error', session, message: error.message })
    })

    child.once('exit', () => {
      const removed = this.forget(gameId, executableName)
      if (removed) {
        this.onEvent({ type: 'ended', session: removed })
      }
    })

    child.unref()

    return { ...session, alreadyRunning: false }
  }

  remember(session) {
    const value = {
      ...session,
      key: this.sessionKey(session.gameId, session.executableName),
    }
    this.sessions.set(value.key, value)
    return value
  }

  forget(gameId, executableName) {
    const key = this.sessionKey(gameId, executableName)
    const value = this.sessions.get(key)
    if (value) this.sessions.delete(key)
    return value
  }

  async stop({ gameId, executableName }) {
    const { target } = this.targetFor(gameId, executableName)
    const session = this.sessions.get(this.sessionKey(gameId, executableName))
    const locked = existsSync(target) ? await isFileLocked(target) : false
    let stopped = 0

    // Prefer the pid we already track: this is a single taskkill, no scan. The
    // lock test makes sure a recycled PID is never killed.
    if (session && locked) {
      if (await this.killPid(session.pid)) stopped++
    }

    // Only enumerate processes when the file is actually locked and the known
    // session could not stop it (for example an untracked runner after a crash).
    if (stopped === 0 && locked) {
      const processes = await this.findProcessesByPaths([target])
      for (const process of processes) {
        if (!session && !(await isQuestlineRunner(process.path))) continue
        if (await this.killPid(process.pid)) stopped++
      }
    }

    this.forget(gameId, executableName)
    if (stopped === 0 && session && locked) {
      // The path query can fail while the process is still alive. Verify the
      // PID still points at the expected runner before using the fallback.
      const current = await this.findProcessById(session.pid)
      if (current && pathKey(current.path) === pathKey(target)) {
        if (await this.killPid(session.pid)) stopped++
      }
    }

    return { stopped }
  }

  async stopAll() {
    await this.ensureRoot()
    let stopped = 0

    // listRunning only returns verified Questline runner copies. Never use a
    // broad path kill here: a user-chosen games folder can contain real games.
    let live = null
    try {
      live = await this.listRunning()
    } catch {
      live = null
    }

    if (live) {
      for (const session of live) {
        if (await this.killPid(session.pid)) stopped++
      }
    } else {
      for (const session of [...this.sessions.values()]) {
        const current = await this.findProcessById(session.pid)
        if (
          current &&
          pathKey(current.path) === pathKey(session.path) &&
          (await this.killPid(session.pid))
        ) {
          stopped++
        }
      }
    }

    const remaining = await this.listRunning().catch(() => null)
    const livePaths = remaining ? new Set(remaining.map((entry) => pathKey(entry.path))) : null
    const ended = []
    for (const [key, session] of [...this.sessions.entries()]) {
      if (!livePaths || !livePaths.has(pathKey(session.path))) {
        this.sessions.delete(key)
        ended.push(session)
      }
    }
    for (const session of ended) {
      this.onEvent({ type: 'ended', session })
    }

    return { stopped }
  }

  async listRunning() {
    await this.ensureRoot()

    // A full process scan is only needed once per app run, to adopt sessions
    // that survived a previous launch. After that the session map is kept
    // current by launch/exit events and cheap PID liveness checks.
    if (!this.discovered) {
      if (!this.discoveryPromise) {
        this.discoveryPromise = this.discover()
          .catch(() => undefined)
          .finally(() => {
            this.discovered = true
          })
      }
      await this.discoveryPromise
    }

    const live = []
    for (const [key, session] of [...this.sessions.entries()]) {
      // Require both a live pid and a locked runner file so a recycled PID
      // cannot be reported (or later killed) as a session.
      const alive =
        isPidAlive(session.pid) &&
        existsSync(session.path) &&
        (await isFileLocked(session.path))
      if (!alive) {
        this.sessions.delete(key)
        continue
      }
      live.push({
        key,
        gameId: session.gameId,
        gameName: session.gameName ?? null,
        executableName: session.executableName,
        path: session.path,
        pid: session.pid,
        startedAt: session.startedAt,
      })
    }

    return live
  }

  async discover() {
    let processes = []
    try {
      const output = await runPowerShell(ROOT_QUERY, {
        QUESTLINE_ROOT: this.gamesDirectory,
      })
      processes = parseProcessList(output)
    } catch {
      return
    }

    const root = path.resolve(this.gamesDirectory)

    for (const process of processes) {
      const relative = path.relative(root, process.path)
      if (
        !relative ||
        relative === '..' ||
        relative.startsWith(`..${path.sep}`) ||
        path.isAbsolute(relative)
      ) {
        continue
      }
      const segments = relative.split(path.sep)
      if (segments.length < 2 || !isValidGameId(segments[0])) continue
      const gameId = segments[0]
      const executableName = segments.slice(1).join('\\')
      const key = this.sessionKey(gameId, executableName)
      if (this.sessions.has(key)) continue
      // Require the runner signature for anything discovered only through the
      // process list, so a real game in the same folder is never adopted.
      if (!(await isQuestlineRunner(process.path))) continue
      this.remember({
        gameId,
        gameName: null,
        executableName,
        path: process.path,
        pid: process.pid,
        startedAt: process.startedAt,
      })
    }
  }

  async findProcessesByPaths(paths) {
    if (!paths.length) return []
    try {
      const output = await runPowerShell(PROCESS_QUERY, {
        QUESTLINE_PATHS: JSON.stringify(paths),
      })
      return parseProcessList(output)
    } catch {
      return []
    }
  }

  async findProcessById(pid) {
    if (!Number.isInteger(pid) || pid <= 0) return null
    try {
      const output = await runPowerShell(PROCESS_BY_PID, {
        QUESTLINE_PID: String(pid),
      })
      return parseProcessList(output)[0] || null
    } catch {
      return null
    }
  }

  async killPid(pid) {
    if (!Number.isInteger(pid) || pid <= 0) return false
    try {
      await execFileAsync('taskkill.exe', ['/PID', String(pid), '/T', '/F'], {
        windowsHide: true,
        timeout: 10_000,
      })
      return true
    } catch {
      return false
    }
  }
}

export function makeRunnerPath(rootDirectory, isPackaged) {
  if (isPackaged) {
    return path.join(process.resourcesPath, 'runner.exe')
  }
  return path.join(rootDirectory, 'resources', 'runner.exe')
}
