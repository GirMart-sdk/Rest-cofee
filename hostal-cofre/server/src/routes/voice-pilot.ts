import express, { Router, Response } from 'express'
import { z } from 'zod'
import { config } from '../config/index.js'
import { authenticate, requireAdmin, type AuthRequest } from '../middleware/auth.js'
import { makeLimiter } from '../utils/rateLimit.js'
import { voiceContextSchema } from '../services/voice-intent.js'
import { VoicePilotService } from '../services/voice-pilot.service.js'
import { localSpeechReady, transcribeLocalAudio } from '../services/voice-speech.service.js'

const router = Router()
router.use((_req, res, next) => {
  if (!config.voicePilotEnabled)
    return res
      .status(404)
      .json({ success: false, error: 'Piloto de voz desactivado. Usa npm run dev:voice.' })
  next()
})
router.use(authenticate, requireAdmin, makeLimiter(40))
router.get('/status', (_req, res) =>
  res.json({
    success: true,
    data: {
      enabled: true,
      sandbox: true,
      provider: process.env.VOICE_PILOT_PROVIDER === 'openai' ? 'openai' : 'local',
      modelConfigured: Boolean(process.env.OPENAI_API_KEY && process.env.OPENAI_MODEL),
      speechReady: localSpeechReady(),
    },
  }),
)
router.post(
  '/transcribe',
  (req, res, next) => {
    const type = req.headers['content-type']?.split(';')[0].trim().toLowerCase()
    if (
      !type ||
      !['audio/webm', 'audio/ogg', 'audio/wav', 'audio/mp4', 'application/octet-stream'].includes(
        type,
      )
    ) {
      return res.status(415).json({ success: false, error: 'Formato de audio no admitido.' })
    }
    next()
  },
  express.raw({ type: () => true, limit: '2mb' }),
  async (req, res) => {
    const audio = req.body
    if (!Buffer.isBuffer(audio) || audio.length < 12)
      return res.status(400).json({ success: false, error: 'No se recibió una grabación válida.' })
    const header = audio.subarray(0, 4).toString('ascii')
    const supported =
      (header === 'RIFF' && audio.subarray(8, 12).toString('ascii') === 'WAVE') ||
      header === 'OggS' ||
      audio.readUInt32BE(0) === 0x1a45dfa3 ||
      audio.subarray(4, 8).toString('ascii') === 'ftyp'
    if (!supported)
      return res
        .status(400)
        .json({ success: false, error: 'El contenido no corresponde a una grabación compatible.' })
    res.json({ success: true, data: { text: await transcribeLocalAudio(audio), engine: 'local' } })
  },
)
router.post('/plan', async (req: AuthRequest, res: Response) => {
  const body = z
    .object({ text: z.string().trim().min(1).max(1000), context: voiceContextSchema.default({}) })
    .strict()
    .parse(req.body)
  const result = await VoicePilotService.plan(
    req.user!.id,
    body.text,
    body.context,
    req.user!.email,
  )
  res.json({ success: true, data: result })
})
router.post('/confirm', async (req: AuthRequest, res: Response) => {
  const { draftId } = z.object({ draftId: z.uuid() }).strict().parse(req.body)
  res.json({ success: true, data: await VoicePilotService.confirm(req.user!.id, draftId) })
})
export default router
