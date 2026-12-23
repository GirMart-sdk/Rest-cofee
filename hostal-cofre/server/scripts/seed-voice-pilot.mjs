import { PrismaClient } from '@prisma/client'
import bcrypt from 'bcryptjs'

const target = new URL(process.env.DATABASE_URL || '')
if (
  target.hostname !== '127.0.0.1' ||
  target.port !== '55440' ||
  target.pathname !== '/coffee_th_voice_test'
) {
  throw new Error('Seed del piloto bloqueado: destino no aislado.')
}
const db = new PrismaClient()
try {
  await db.user.upsert({
    where: { email: process.env.ADMIN_EMAIL },
    update: {},
    create: {
      name: 'Administrador piloto',
      email: process.env.ADMIN_EMAIL,
      password: await bcrypt.hash(process.env.ADMIN_PASSWORD, 12),
      role: 'admin',
    },
  })
  const products = [
    { name: 'Café americano', price: 4500, category: 'bebida' },
    { name: 'Café latte', price: 6500, category: 'bebida' },
    { name: 'Desayuno tradicional', price: 14000, category: 'pasta' },
    { name: 'Pizza margarita', price: 24000, category: 'pizza' },
    { name: 'Torta de chocolate', price: 8500, category: 'postre' },
  ]
  for (let index = 0; index < products.length; index++) {
    await db.menuItem.upsert({
      where: { id: `cvoiceproduct${String(index).padStart(12, '0')}` },
      update: {},
      create: {
        ...products[index],
        id: `cvoiceproduct${String(index).padStart(12, '0')}`,
        description: 'Producto ficticio del piloto de voz',
        image: '/images/postres1.webp',
      },
    })
  }
  for (let number = 1; number <= 6; number++) {
    await db.table.upsert({
      where: { number },
      update: {},
      create: { number, capacity: number <= 2 ? 2 : number <= 4 ? 4 : 6, zone: 'interior' },
    })
  }
  console.log('Piloto: administrador, cinco productos y seis mesas de prueba preparados.')
} finally {
  await db.$disconnect()
}
