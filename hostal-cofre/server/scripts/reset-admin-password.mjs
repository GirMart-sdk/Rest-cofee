import { PrismaClient } from '@prisma/client'
import bcrypt from 'bcryptjs'
import dotenv from 'dotenv'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

dotenv.config({
  path: path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../.env'),
  quiet: true,
})
const db = new PrismaClient()
try {
  let input = ''
  for await (const chunk of process.stdin) input += chunk
  const { email, password, confirmation } = JSON.parse(input)
  if (typeof email !== 'string' || !email.trim()) throw new Error('Correo requerido.')
  if (
    typeof password !== 'string' ||
    password.length < 12 ||
    Buffer.byteLength(password, 'utf8') > 72 ||
    !/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[!@#$%^&*()_+\-=[\]{};:'"\\|,.<>/?]).+$/.test(password)
  ) {
    throw new Error(
      'La clave debe tener al menos 12 caracteres, mayuscula, minuscula, numero y simbolo (maximo 72 bytes).',
    )
  }
  if (password !== confirmation) throw new Error('Las claves no coinciden.')
  if (process.argv.includes('--validate-only')) {
    console.log('OK: Entrada valida. No se modifico ninguna cuenta.')
  } else {
    const user = await db.user.findUnique({ where: { email: email.trim().toLowerCase() } })
    if (!user || user.role !== 'admin')
      throw new Error('No existe una cuenta administradora con ese correo.')
    const hash = await bcrypt.hash(password, 12)
    await db.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: user.id },
        data: { password: hash, tokenVersion: { increment: 1 } },
      })
      await tx.refreshToken.updateMany({
        where: { userId: user.id, revoked: false },
        data: { revoked: true },
      })
      await tx.passwordReset.updateMany({
        where: { userId: user.id, usedAt: null },
        data: { usedAt: new Date() },
      })
      const cleared = await tx.loginAttempt.deleteMany({
        where: { email: user.email, success: false },
      })
      await tx.auditLog.create({
        data: {
          userId: user.id,
          userEmail: user.email,
          action: 'LOCAL_ADMIN_PASSWORD_RESET',
          resource: 'User',
          resourceId: user.id,
          details: { sessionsRevoked: true, clearedFailedAttempts: cleared.count },
        },
      })
    })
    console.log('OK: Clave administradora actualizada; sesiones anteriores cerradas.')
    if (user.twoFactorEnabled)
      console.log('El segundo factor sigue activo: necesitaras tu autenticador.')
    console.log('Entra en http://127.0.0.1:3001/login con tu correo y la clave nueva.')
  }
} catch (error) {
  const safe = [
    'Correo requerido.',
    'La clave debe',
    'Las claves no coinciden.',
    'No existe una cuenta',
  ].some((prefix) => error?.message?.startsWith(prefix))
  console.error(
    safe
      ? error.message
      : 'No se pudo restablecer la cuenta. Comprueba npm run doctor. No compartas credenciales.',
  )
  process.exitCode = 1
} finally {
  await db.$disconnect().catch(() => {})
}
