import dotenv from 'dotenv'
import fs from 'node:fs'
import path from 'node:path'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { checkDatabase } from './check-database.mjs'

const server = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
process.chdir(server)
dotenv.config({ path: path.join(server, '.env'), quiet: true })
process.env.NODE_ENV ||= 'production'

console.log('\nCoffee TH - inicio local\n')

for (const file of ['dist/index.js', '../client/dist/index.html']) {
  if (!fs.existsSync(path.join(server, file))) {
    console.error(
      'ERROR: Falta compilar Coffee TH. Ejecuta npm run build desde la raiz y vuelve a iniciar.',
    )
    process.exit(1)
  }
}

const preflight = spawnSync(
  process.execPath,
  ['scripts/preflight.mjs', ...(process.env.NODE_ENV === 'production' ? ['--release'] : [])],
  { cwd: server, env: process.env, stdio: 'inherit' },
)
if (preflight.status !== 0 || preflight.error) process.exit(1)
if (!(await checkDatabase())) process.exit(1)

console.log(`\nAbre http://localhost:${process.env.PORT || 3001} en este computador.`)
try {
  const origin = new URL(process.env.CORS_ORIGIN)
  if (['http:', 'https:'].includes(origin.protocol)) {
    console.log(`Direccion configurada para la red: ${origin.origin}`)
  }
} catch {
  // Invalid origins are reported by preflight.
}
console.log('La terminal permanecera ocupada mientras Coffee TH este activo.')
console.log('Para detenerlo, presiona Ctrl+C. No cierres esta ventana durante la operacion.\n')
await import('../dist/index.js')
