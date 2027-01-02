import { pathToFileURL } from 'node:url'

export const DEFAULT_JOBS = [
  { name: 'webhook_jobs', path: '/api/cron/webhook-jobs', schedule: 'every-minute', timeoutMs: 45_000 },
  { name: 'hourly_email_rollups', path: '/api/cron/notification-digests?mode=hourly', schedule: 'hourly', timeoutMs: 60_000 },
  { name: 'account_deletions', path: '/api/cron/account-deletions', schedule: '02:45', timeoutMs: 120_000 },
  { name: 'billing_lifecycle', path: '/api/cron/billing-lifecycle', schedule: '03:15', timeoutMs: 120_000 },
  { name: 'early_adopter', path: '/api/cron/early-adopter', schedule: '03:30', timeoutMs: 120_000 },
  { name: 'e2e_cleanup', path: '/api/cron/e2e-cleanup', schedule: '04:00', timeoutMs: 60_000 },
  { name: 'notification_digests', path: '/api/cron/notification-digests', schedule: '13:00', timeoutMs: 120_000 },
]

const MAX_DAILY_RETRIES = 3
const DAILY_RETRY_DELAY_MS = 5 * 60 * 1000
const FREQUENT_FAILURE_ALERT_THRESHOLD = 5
const DEFAULT_HEARTBEAT_INTERVAL_MS = 5 * 60 * 1000
const SHUTDOWN_DRAIN_MS = 15_000

export function msUntilNextUtcMinute(nowMs = Date.now()) {
  const remainder = nowMs % 60_000
  return (remainder === 0 ? 60_000 : 60_000 - remainder) + 50
}

function formatUtcDate(nowMs) {
  return new Date(nowMs).toISOString().slice(0, 10)
}

function formatUtcHhMm(nowMs) {
  return new Date(nowMs).toISOString().slice(11, 16)
}

function formatUtcDateHour(nowMs) {
  return new Date(nowMs).toISOString().slice(0, 13)
}

function formatUtcMinute(nowMs) {
  return new Date(nowMs).toISOString().slice(14, 16)
}

function defaultLog(stream, entry) {
  const line = JSON.stringify({ ts: new Date().toISOString(), ...entry }) + '\n'
  if (stream === 'stderr') process.stderr.write(line)
  else process.stdout.write(line)
}

export function createCronRunner({
  baseUrl,
  cronSecret,
  alertWebhookUrl = process.env.CRON_ALERT_WEBHOOK_URL?.trim() || '',
  alertEmail = process.env.CRON_ALERT_EMAIL?.trim() || '',
  heartbeatUrl = process.env.CRON_HEARTBEAT_URL?.trim() || '',
  heartbeatIntervalMs = DEFAULT_HEARTBEAT_INTERVAL_MS,
  resendApiKey = process.env.RESEND_API_KEY?.trim() || '',
  resendFromEmail = process.env.RESEND_FROM_EMAIL?.trim() || '',
  jobs = DEFAULT_JOBS,
  fetchImpl = fetch,
  log = defaultLog,
  now = () => Date.now(),
}) {
  const normalizedBaseUrl = baseUrl.replace(/\/$/, '')
  const inFlight = new Map()
  const lastSucceededDate = new Map()
  const lastSucceededHour = new Map()
  const retryState = new Map()
  const consecutiveFailures = new Map()
  let lastHeartbeatAt = 0
  let stopping = false
  let timer = null

  async function maybeSendHeartbeat() {
    if (!heartbeatUrl) return
    const currentMs = now()
    if (lastHeartbeatAt > 0 && currentMs - lastHeartbeatAt < heartbeatIntervalMs) return
    try {
      const res = await fetchImpl(heartbeatUrl, {
        method: 'GET',
        signal: AbortSignal.timeout(5_000),
      })
      if (!res.ok) {
        log('stderr', { level: 'warn', event: 'cron.heartbeat_failed', status: res.status })
        return
      }
      lastHeartbeatAt = now()
      log('stdout', { level: 'info', event: 'cron.heartbeat_sent', status: res.status })
    } catch (heartbeatErr) {
      log('stderr', {
        level: 'warn',
        event: 'cron.heartbeat_failed',
        error: heartbeatErr instanceof Error ? heartbeatErr.message : String(heartbeatErr),
      })
    }
  }

  async function sendFailureAlert(job, attempts, errorMessage) {
    const ts = new Date(now()).toISOString()
    const summary = `[feedbacks.dev cron alert] Job "${job.name}" (${job.path}) failed after ${attempts} attempt(s): ${errorMessage}`

    if (alertWebhookUrl) {
      try {
        const res = await fetchImpl(alertWebhookUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            text: summary,
            content: summary,
            event: 'cron.alert',
            job: job.name,
            path: job.path,
            attempts,
            error: errorMessage,
            ts,
          }),
          signal: AbortSignal.timeout(8_000),
        })
        if (!res.ok) {
          log('stderr', { level: 'error', event: 'cron.alert_failed', job: job.name, status: res.status })
        } else {
          log('stdout', { level: 'info', event: 'cron.alert_sent', job: job.name, attempts })
        }
      } catch (alertErr) {
        log('stderr', {
          level: 'error',
          event: 'cron.alert_failed',
          job: job.name,
          error: alertErr instanceof Error ? alertErr.message : String(alertErr),
        })
      }
    }

    if (alertEmail && resendApiKey && resendFromEmail) {
      try {
        const res = await fetchImpl('https://api.resend.com/emails', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${resendApiKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            from: resendFromEmail,
            to: [alertEmail],
            subject: `[feedbacks.dev] Cron alert: ${job.name} failed (${attempts}x)`,
            text: `${summary}\n\nTimestamp: ${ts}\nBase URL: ${normalizedBaseUrl}`,
            html: `<div style="font-family:system-ui,-apple-system,sans-serif;line-height:1.5;color:#171923"><h2>Cron job failure alert</h2><p><strong>Job:</strong> ${job.name} (${job.path})</p><p><strong>Attempts:</strong> ${attempts}</p><p><strong>Error:</strong> ${String(errorMessage).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] || c))}</p><p style="color:#585D6E;font-size:12px">Timestamp: ${ts}</p></div>`,
          }),
          signal: AbortSignal.timeout(8_000),
        })
        if (!res.ok) {
          log('stderr', { level: 'error', event: 'cron.alert_email_failed', job: job.name, status: res.status })
        } else {
          log('stdout', { level: 'info', event: 'cron.alert_email_sent', job: job.name, attempts })
        }
      } catch (emailErr) {
        log('stderr', {
          level: 'error',
          event: 'cron.alert_email_failed',
          job: job.name,
          error: emailErr instanceof Error ? emailErr.message : String(emailErr),
        })
      }
    }
  }

  function isDailyJobDue(job, currentMs, today, hhmm) {
    if (lastSucceededDate.get(job.name) === today) return false
    if (hhmm === job.schedule) return true
    const pendingRetry = retryState.get(job.name)
    if (!pendingRetry || pendingRetry.date !== today) return false
    return pendingRetry.attempts < MAX_DAILY_RETRIES && currentMs >= pendingRetry.nextRetryAt
  }

  function isHourlyJobDue(job, todayHour, mm) {
    return mm === '00' && lastSucceededHour.get(job.name) !== todayHour
  }

  async function executeJob(job, today, todayHour) {
    if (inFlight.has(job.name)) {
      log('stderr', {
        level: 'warn',
        event: 'cron.skipped_in_flight',
        job: job.name,
        path: job.path,
      })
      return
    }

    const startedAt = now()
    const promise = (async () => {
      try {
        const res = await fetchImpl(`${normalizedBaseUrl}${job.path}`, {
          method: 'GET',
          headers: { Authorization: `Bearer ${cronSecret}` },
          signal: AbortSignal.timeout(job.timeoutMs),
        })
        const durationMs = Math.max(0, now() - startedAt)
        const text = await res.text().catch(() => '')
        if (!res.ok) {
          throw new Error(`HTTP ${res.status}${text ? `: ${text.slice(0, 240)}` : ''}`)
        }
        if (job.schedule === 'hourly') {
          lastSucceededHour.set(job.name, todayHour)
        } else if (job.schedule !== 'every-minute') {
          lastSucceededDate.set(job.name, today)
          retryState.delete(job.name)
        }
        consecutiveFailures.delete(job.name)
        log('stdout', {
          level: 'info',
          event: 'cron.succeeded',
          job: job.name,
          path: job.path,
          status: res.status,
          durationMs,
        })
        if (job.name === 'webhook_jobs') {
          await maybeSendHeartbeat()
        }
      } catch (error) {
        const durationMs = Math.max(0, now() - startedAt)
        const message = error instanceof Error ? error.message : String(error)
        let shouldAlert = false
        let alertAttempts = 1
        if (job.schedule !== 'every-minute' && job.schedule !== 'hourly') {
          const prev = retryState.get(job.name)
          const attempts = prev && prev.date === today ? prev.attempts + 1 : 1
          retryState.set(job.name, {
            date: today,
            attempts,
            nextRetryAt: now() + DAILY_RETRY_DELAY_MS,
          })
          if (attempts === MAX_DAILY_RETRIES) {
            shouldAlert = true
            alertAttempts = attempts
          }
        } else {
          const streak = (consecutiveFailures.get(job.name) || 0) + 1
          consecutiveFailures.set(job.name, streak)
          if (streak === FREQUENT_FAILURE_ALERT_THRESHOLD) {
            shouldAlert = true
            alertAttempts = streak
          }
        }
        log('stderr', {
          level: 'error',
          event: 'cron.failed',
          job: job.name,
          path: job.path,
          durationMs,
          error: message,
        })
        if (shouldAlert) {
          await sendFailureAlert(job, alertAttempts, message)
        }
      } finally {
        inFlight.delete(job.name)
      }
    })()

    inFlight.set(job.name, promise)
    await promise
  }

  function tick(currentMs = now()) {
    const today = formatUtcDate(currentMs)
    const todayHour = formatUtcDateHour(currentMs)
    const hhmm = formatUtcHhMm(currentMs)
    const mm = formatUtcMinute(currentMs)
    const launched = []

    for (const job of jobs) {
      const due = job.schedule === 'every-minute'
        ? true
        : job.schedule === 'hourly'
          ? isHourlyJobDue(job, todayHour, mm)
          : isDailyJobDue(job, currentMs, today, hhmm)
      if (!due) continue
      launched.push(executeJob(job, today, todayHour))
    }

    return Promise.allSettled(launched)
  }

  function scheduleNext() {
    if (stopping) return
    const delay = msUntilNextUtcMinute(now())
    timer = setTimeout(() => {
      if (stopping) return
      // Schedule next UTC minute tick BEFORE launching jobs so slow HTTP calls never drift or skip daily schedules.
      scheduleNext()
      void tick(now())
    }, delay)
    if (typeof timer.unref === 'function') timer.unref()
  }

  function start() {
    log('stdout', {
      level: 'info',
      event: 'cron.started',
      baseUrl: normalizedBaseUrl,
      jobs: jobs.map((job) => ({ name: job.name, schedule: job.schedule, path: job.path })),
    })
    scheduleNext()
  }

  async function stop(drainTimeoutMs = SHUTDOWN_DRAIN_MS) {
    stopping = true
    if (timer) {
      clearTimeout(timer)
      timer = null
    }
    const active = Array.from(inFlight.values())
    if (active.length > 0) {
      await Promise.race([
        Promise.allSettled(active),
        new Promise((resolve) => setTimeout(resolve, drainTimeoutMs)),
      ])
    }
    log('stdout', {
      level: 'info',
      event: 'cron.stopped',
      remainingInFlight: inFlight.size,
    })
  }

  return {
    tick,
    start,
    stop,
    getInFlightCount: () => inFlight.size,
    getLastSucceededDate: (name) => lastSucceededDate.get(name) || null,
    getLastSucceededHour: (name) => lastSucceededHour.get(name) || null,
  }
}

async function main() {
  const cronSecret = process.env.CRON_SECRET?.trim()
  const baseUrl = process.env.CRON_BASE_URL?.trim() || 'http://feedbacks-web:3000'
  if (!cronSecret) {
    defaultLog('stderr', {
      level: 'error',
      event: 'cron.config_error',
      error: 'CRON_SECRET is required',
    })
    process.exit(1)
  }

  const runner = createCronRunner({ baseUrl, cronSecret })
  const keepAlive = setInterval(() => {}, 60 * 60 * 1000)

  const shutdown = async (signal) => {
    defaultLog('stdout', { level: 'info', event: 'cron.signal', signal })
    clearInterval(keepAlive)
    await runner.stop()
    process.exit(0)
  }

  process.on('SIGTERM', () => { void shutdown('SIGTERM') })
  process.on('SIGINT', () => { void shutdown('SIGINT') })
  runner.start()
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  void main()
}
