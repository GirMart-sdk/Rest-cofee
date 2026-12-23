import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import postcss from 'postcss'
import tailwind from 'tailwindcss'
import autoprefixer from 'autoprefixer'

test('development styles include layout utilities when launched from the server directory', async () => {
  const client = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
  const previous = process.cwd()
  try {
    process.chdir(path.resolve(client, '../server'))
    const source = path.join(client, 'src/index.css')
    const result = await postcss([
      tailwind({ config: path.join(client, 'tailwind.config.js') }),
      autoprefixer(),
    ]).process(fs.readFileSync(source, 'utf8'), { from: source })
    for (const selector of ['.fixed', '.flex', '.hidden', '.bg-gray-100', '.lg\\:ml-64']) {
      assert.ok(result.css.includes(selector), `Falta la utilidad ${selector}`)
    }
    assert.ok(!result.css.includes('@tailwind'))
  } finally {
    process.chdir(previous)
  }
})
