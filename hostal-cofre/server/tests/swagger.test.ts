import { describe, expect, it } from 'vitest'
import { swaggerSpec } from '../src/config/swagger.js'

describe('runtime API documentation', () => {
  it('loads endpoint annotations on Windows and Linux', () => {
    const spec = swaggerSpec as { paths: Record<string, unknown>; servers: Array<{ url: string }> }
    expect(Object.keys(spec.paths).length).toBeGreaterThan(10)
    expect(spec.paths['/api/payments/create-transaction']).toBeDefined()
    expect(spec.paths['/api/payments/orders/{orderId}']).toBeDefined()
    expect(spec.paths['/api/tables']).toHaveProperty('get')
    expect(spec.paths['/api/tables']).toHaveProperty('post')
    expect(spec.paths['/api/tables/{id}']).toHaveProperty('put')
    expect(spec.paths['/api/tables/{id}']).toHaveProperty('delete')
    expect(spec.servers[0].url).toBe('/')
  })
})
