// Receives the app's feedback form and emails it to support.
// Needs RESEND_API_KEY. Until it is set, the app is told the message was not
// delivered and offers to send it by email instead.

const SUBJECTS: Record<string, string> = {
  problem: 'Problem',
  suggestion: 'Suggestion',
  lyrics: 'Wrong lyrics',
  missing_hymn: 'Missing hymn',
}

const TO = process.env.FEEDBACK_TO ?? 'support@mesgana.com'
const FROM = process.env.FEEDBACK_FROM ?? 'Mesgana App <feedback@mesgana.com>'
const RESEND_URL = process.env.RESEND_URL ?? 'https://api.resend.com/emails'

const MAX_BODY_BYTES = 16_000
const WINDOW_MS = 10 * 60 * 1000
const MAX_PER_WINDOW = 5

// Kept per server instance, so this slows a spammer down rather than stopping one
const recent = new Map<string, number[]>()

function isRateLimited(ip: string): boolean {
  const now = Date.now()
  if (recent.size > 1000) recent.clear()
  const times = (recent.get(ip) ?? []).filter((time) => now - time < WINDOW_MS)
  const limited = times.length >= MAX_PER_WINDOW
  if (!limited) times.push(now)
  recent.set(ip, times)
  return limited
}

const text = (value: unknown, max: number) => (typeof value === 'string' ? value.trim().slice(0, max) : '')
const oneLine = (value: unknown, max: number) => text(value, max).replace(/\s+/g, ' ')
const fail = (status: number) => Response.json({ ok: false }, { status })

export async function POST(request: Request) {
  const raw = await request.text()
  if (raw.length > MAX_BODY_BYTES) return fail(413)

  let body: Record<string, unknown>
  try {
    body = JSON.parse(raw)
  } catch {
    return fail(400)
  }

  const subject = typeof body?.type === 'string' && Object.hasOwn(SUBJECTS, body.type) ? SUBJECTS[body.type] : ''
  const message = text(body?.message, 2000)
  if (!subject || !message) return fail(400)

  const apiKey = process.env.RESEND_API_KEY
  if (!apiKey) return fail(503)

  const ip = request.headers.get('x-forwarded-for')?.split(',')[0].trim() || 'unknown'
  if (isRateLimited(ip)) return fail(429)

  const hymn = oneLine(body.hymnNumber, 3).replace(/\D/g, '')
  const contact = oneLine(body.contact, 200)
  const isEmail = /^[^\s@<>,]+@[^\s@<>,]+\.[^\s@<>,]+$/.test(contact)

  try {
    const response = await fetch(RESEND_URL, {
      method: 'POST',
      headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from: FROM,
        to: TO,
        subject: `Mesgana feedback: ${subject}${hymn ? ` (hymn ${hymn})` : ''}`,
        text: [
          message,
          '',
          '---',
          `Contact: ${contact || 'not given'}`,
          `App version: ${oneLine(body.appVersion, 20) || 'unknown'}`,
          `Phone: ${oneLine(body.device, 100) || 'unknown'}`,
        ].join('\n'),
        ...(isEmail && { reply_to: contact }),
      }),
      signal: AbortSignal.timeout(10_000),
    })
    if (!response.ok) {
      console.error('Feedback email failed', response.status)
      return fail(502)
    }
  } catch (error) {
    console.error('Feedback email failed', error)
    return fail(502)
  }
  return Response.json({ ok: true })
}
