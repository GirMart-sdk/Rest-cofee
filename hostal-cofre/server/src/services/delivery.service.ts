import { z } from 'zod'
import { config } from '../config/index.js'

export interface DeliveryZoneConfig {
  name: string
  label: string
  fee: number
  estimatedMinutes: number
}

function parseDeliveryZones(): Record<string, DeliveryZoneConfig> {
  const raw = process.env.DELIVERY_ZONES
  if (raw) {
    const parsed = z
      .array(
        z.object({
          name: z.enum(['centro', 'periurbano', 'lejano']),
          label: z.string().trim().min(1).max(100),
          fee: z.number().finite().min(0).max(1000000000).multipleOf(0.01),
          estimatedMinutes: z.number().int().min(1).max(600),
        }),
      )
      .min(1)
      .max(3)
      .parse(JSON.parse(raw))
    if (new Set(parsed.map((zone) => zone.name)).size !== parsed.length)
      throw new Error('Duplicate delivery zone names')
    return Object.fromEntries(parsed.map((zone) => [zone.name, zone]))
  }
  return {
    centro: {
      name: 'centro',
      label: config.restaurant.name
        ? `${config.restaurant.name} - Centro (0-2 km)`
        : 'Centro (0-2 km)',
      fee: 3000,
      estimatedMinutes: 20,
    },
    periurbano: {
      name: 'periurbano',
      label: config.restaurant.name
        ? `${config.restaurant.name} - Periurbano (2-5 km)`
        : 'Periurbano (2-5 km)',
      fee: 5000,
      estimatedMinutes: 35,
    },
    lejano: {
      name: 'lejano',
      label: config.restaurant.name
        ? `${config.restaurant.name} - Lejano (5-10 km)`
        : 'Lejano (5-10 km)',
      fee: 8000,
      estimatedMinutes: 50,
    },
  }
}

export const DELIVERY_ZONES: Record<string, DeliveryZoneConfig> = parseDeliveryZones()

export class DeliveryService {
  static getZones(): DeliveryZoneConfig[] {
    return Object.values(DELIVERY_ZONES)
  }

  static getZoneFee(zone: string): number {
    return DELIVERY_ZONES[zone]?.fee ?? 0
  }
}
