import { useState, useEffect } from 'react'
import { api } from '../services/api'

export interface RestaurantConfig {
  name: string
  nit: string
  phone: string
  address: string
  hours: string
  email: string
  whatsappPhone: string
  onlinePayments?: boolean
  whatsappAutomatic?: boolean
}

export function useRestaurantConfig() {
  const [config, setConfig] = useState<RestaurantConfig>({
    name: 'Hostal Cofre',
    nit: '',
    phone: '',
    address: '',
    hours: '',
    email: '',
    whatsappPhone: import.meta.env.VITE_WHATSAPP_PHONE || '',
  })
  useEffect(() => {
    let active = true
    api
      .get('/config/restaurant')
      .then((response) => {
        const data = response.data?.data
        if (active && data && typeof data.name === 'string' && !Array.isArray(data))
          setConfig((current) => ({ ...current, ...data }))
      })
      .catch(() => {
        /* Contact information remains hidden until available. */
      })
    return () => {
      active = false
    }
  }, [])
  return config
}
