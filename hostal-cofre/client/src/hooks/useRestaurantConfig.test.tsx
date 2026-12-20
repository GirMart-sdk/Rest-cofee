import { act, renderHook, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { api } from '../services/api'
import { useRestaurantConfig } from './useRestaurantConfig'

vi.mock('../services/api', () => ({ api: { get: vi.fn() } }))

describe('restaurant configuration responses', () => {
  beforeEach(() => vi.clearAllMocks())

  it.each([undefined, {}, { name: 123 }, Object.assign([], { name: 'invalid' })])(
    'keeps safe defaults for an invalid payload: %j',
    async (data) => {
      vi.mocked(api.get).mockResolvedValueOnce({ data: { data } })
      const { result } = renderHook(() => useRestaurantConfig())
      await act(async () => {
        await Promise.resolve()
      })
      expect(result.current.name).toBe('Hostal Cofre')
      expect(result.current.phone).toBe('')
    },
  )

  it('loads configured contact data while preserving unspecified defaults', async () => {
    vi.mocked(api.get).mockResolvedValueOnce({ data: { data: { name: 'Local', phone: '123' } } })
    const { result } = renderHook(() => useRestaurantConfig())
    await waitFor(() => expect(result.current.name).toBe('Local'))
    expect(result.current.phone).toBe('123')
    expect(result.current.address).toBe('')
  })

  it('ignores a response after unmount', async () => {
    let resolve!: (value: unknown) => void
    vi.mocked(api.get).mockReturnValueOnce(
      new Promise((done) => {
        resolve = done
      }),
    )
    const { result, unmount } = renderHook(() => useRestaurantConfig())
    unmount()
    await act(async () => {
      resolve({ data: { data: { name: 'Late' } } })
    })
    expect(result.current.name).toBe('Hostal Cofre')
  })
})
