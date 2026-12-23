import fs from 'node:fs'
import path from 'node:path'
import net from 'node:net'
import { fileURLToPath } from 'node:url'
import { createHash, randomBytes } from 'node:crypto'
import { spawn } from 'node:child_process'
import dotenv from 'dotenv'
import { PrismaClient } from '@prisma/client'

// Reads the operational database in a single snapshot. Restores only into a
// freshly initialized cluster bound to loopback; never starts the application.
const server = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const root = path.resolve(server, '../..')
const stamp = new Date().toISOString().replace(/[:.]/g, '-')
const work = path.join(root, '.local/restore-check', stamp)
const data = path.join(work, 'postgres')
const port = 55441
const pgBin = process.env.COFFEE_PG_BIN || 'D:/PostgreSQL/bin'
const binary = (name) => path.join(pgBin, name + (process.platform === 'win32' ? '.exe' : ''))
const profile = dotenv.parse(fs.readFileSync(path.join(server, '.env')))
const sourceUrl = new URL(profile.DATABASE_URL)
const targetName = 'coffee_th_restore_check'
const targetUser = 'restore_check'
const targetPassword = randomBytes(32).toString('hex')
const backup = path.join(work, 'operational.dump')
const targetEnvFile = path.join(work, '.env.restore')
const passwordFile = path.join(work, 'initial-password.tmp')
const targetUrl = `postgresql://${targetUser}:${targetPassword}@127.0.0.1:${port}/${targetName}`
let source
let restored
let clusterStarted = false
let report = { startedAt: new Date().toISOString(), status: 'running', port }

function run(command, args, env = process.env) {
  return new Promise((resolve, reject) => {
    // PostgreSQL may inherit pg_ctl's handles on Windows. Use a file instead of
    // pipes so waiting for the launcher does not wait for the database to stop.
    const launchLog = path.basename(command).startsWith('pg_ctl')
      ? fs.openSync(path.join(work, 'commands.log'), 'a') : null
    const child = spawn(command, args, { cwd: server, env, windowsHide: true,
      stdio: launchLog === null ? ['ignore', 'pipe', 'pipe'] : ['ignore', launchLog, launchLog] })
    if (launchLog !== null) fs.closeSync(launchLog)
    let output = ''
    child.stdout?.on('data', (chunk) => { output += chunk })
    child.stderr?.on('data', (chunk) => { output += chunk })
    child.on('error', reject)
    child.on('close', (code) => {
      if (code === 0) resolve(output)
      else {
        fs.appendFileSync(path.join(work, 'commands.log'), output)
        reject(new Error(`${path.basename(command)} fallo (${code}); consulta el registro privado.`))
      }
    })
  })
}

async function counts(db) {
  const tables = await db.$queryRawUnsafe("SELECT tablename FROM pg_tables WHERE schemaname = 'public' ORDER BY tablename")
  const result = {}
  for (const { tablename } of tables) {
    const quoted = '"' + tablename.replaceAll('"', '""') + '"'
    const [row] = await db.$queryRawUnsafe(`SELECT count(*)::text AS count FROM public.${quoted}`)
    result[tablename] = row.count
  }
  return result
}

function connectionEnv(url) {
  // Credentials stay out of command arguments and console output.
  const env = { ...process.env }
  for (const key of Object.keys(env)) if (key.startsWith('PG')) delete env[key]
  return {
    ...env, PGHOST: url.hostname, PGPORT: url.port || '5432',
    PGUSER: decodeURIComponent(url.username), PGPASSWORD: decodeURIComponent(url.password),
    PGDATABASE: decodeURIComponent(url.pathname.slice(1)), PGCONNECT_TIMEOUT: '10',
  }
}

try {
  if (!['127.0.0.1', 'localhost'].includes(sourceUrl.hostname) || (sourceUrl.port || '5432') !== '5432')
    throw new Error('Esta comprobacion exige un origen PostgreSQL local en 5432.')
  // Reserve-check the dedicated port before creating any database files.
  await new Promise((resolve, reject) => {
    const probe = net.createServer()
    probe.once('error', reject)
    probe.listen(port, '127.0.0.1', () => probe.close(resolve))
  })
  fs.mkdirSync(work, { recursive: true, mode: 0o700 })
  if (process.platform === 'win32') {
    const identity = (await run('whoami.exe', [])).trim()
    await run('icacls.exe', [work, '/inheritance:r', '/grant:r', `${identity}:(OI)(CI)F`, '*S-1-5-18:(OI)(CI)F', '*S-1-5-32-544:(OI)(CI)F'])
  }
  source = new PrismaClient({ datasources: { db: { url: sourceUrl.toString() } } })
  console.log('Creando respaldo consistente mediante una transaccion de solo lectura...')
  const sourceCounts = await source.$transaction(async (tx) => {
    await tx.$executeRawUnsafe('SET TRANSACTION ISOLATION LEVEL REPEATABLE READ, READ ONLY')
    const [{ snapshot }] = await tx.$queryRawUnsafe('SELECT pg_export_snapshot() AS snapshot')
    await run(binary('pg_dump'), ['-w', '-Fc', '--snapshot=' + snapshot, '-f', backup], connectionEnv(sourceUrl))
    return counts(tx)
  }, { timeout: 600000 })
  await source.$disconnect()
  await run(binary('pg_restore'), ['--list', backup])
  const sha256 = createHash('sha256').update(fs.readFileSync(backup)).digest('hex').toUpperCase()
  fs.writeFileSync(backup + '.sha256', sha256 + '\n')
  fs.writeFileSync(passwordFile, targetPassword, { mode: 0o600 })
  try {
    await run(binary('initdb'), ['-D', data, '-U', targetUser, '--pwfile=' + passwordFile,
      '--auth=scram-sha-256', '--encoding=UTF8', '--locale=C', '--no-instructions'])
  } finally { fs.rmSync(passwordFile, { force: true }) }
  console.log('Iniciando cluster separado en 127.0.0.1:55441...')
  await run(binary('pg_ctl'), ['-D', data, '-l', path.join(work, 'postgres.log'),
    '-o', `-h 127.0.0.1 -p ${port}`, '-w', '-t', '30', 'start'])
  clusterStarted = true
  const targetConnection = new URL(targetUrl)
  await run(binary('createdb'), ['-w', targetName], { ...connectionEnv(targetConnection), PGDATABASE: 'postgres' })
  fs.writeFileSync(targetEnvFile, `DATABASE_URL=${targetUrl}\n`, { mode: 0o600 })
  // Exercise the real restoration procedure, with an isolated explicit target.
  console.log('Ejecutando deploy/restore-db.ps1 sobre la base vacia aislada...')
  const toolEnv = { ...process.env, PATH: pgBin + path.delimiter + process.env.PATH }
  await run('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File',
    path.join(root, 'deploy/restore-db.ps1'), '-BackupFile', backup,
    '-EnvFile', targetEnvFile, '-ConfirmDatabase', targetName], toolEnv)
  restored = new PrismaClient({ datasources: { db: { url: targetUrl } } })
  const restoredCounts = await counts(restored)
  if (JSON.stringify(sourceCounts) !== JSON.stringify(restoredCounts))
    throw new Error('Los conteos restaurados no coinciden con el snapshot de origen.')
  report = { ...report, status: 'passed', backup: path.relative(root, backup), sha256,
    tables: Object.keys(sourceCounts).length, sourceCounts, restoredCounts,
    target: `127.0.0.1:${port}/${targetName}`, sourceReadOnly: true,
    restoreProcedure: 'deploy/restore-db.ps1',
    limitations: 'No certifica ubicacion secundaria, programacion ni aceptacion de la jornada.' }
  console.log(`OK: restauracion completa; ${report.tables} tablas con conteos iguales al snapshot.`)
} catch (error) {
  report = { ...report, status: 'failed', error: error.message }
  console.error(error.message)
  process.exitCode = 1
} finally {
  await source?.$disconnect()
  await restored?.$disconnect()
  if (fs.existsSync(path.join(data, 'postmaster.pid'))) {
    try {
      await run(binary('pg_ctl'), ['-D', data, '-m', 'fast', '-w', '-t', '30', 'stop'])
      report.clusterStopped = true
    } catch (error) {
      report.status = 'failed'
      report.clusterStopped = false
      report.cleanupError = error.message
      process.exitCode = 1
    }
  } else { report.clusterStopped = !clusterStarted }
  for (const privateFile of [passwordFile, targetEnvFile]) fs.rmSync(privateFile, { force: true })
  report.finishedAt = new Date().toISOString()
  if (fs.existsSync(work)) {
    fs.writeFileSync(path.join(work, 'result.json'), JSON.stringify(report, null, 2) + '\n')
    console.log('Evidencia privada: ' + path.relative(root, path.join(work, 'result.json')))
  }
}
