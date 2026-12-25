// Какие каналы слать для статьи и как фиксировать результат. Без сетевых вызовов: отправку подставляет вызывающий.
// Правило: отправленный канал (в реестре ссылка или id) повторно не шлём никогда, кроме явного --resend.
// Повтор берёт только каналы без успеха: нет записи, "error", а с --force ещё "off" и "skip".

export const CHANNELS = ["tg", "max"];

/** Канал уже получил пост: в реестре ссылка или id сообщения, а не служебная метка. */
export const isSent = (v) => !!v && !["off", "skip", "error"].includes(v);

/** Нужно ли слать канал: отправленные не трогаем (кроме resend), error повторяем, off/skip — только с force. */
export function wantChannel(v, { force = false, resend = false } = {}) {
  if (isSent(v)) return resend;
  if (!v || v === "error") return true;
  return force;
}

/** Статья попадает в запуск: за последние дни, либо указана по slug, либо есть канал с error при retryErrors. */
export function inRun(p, r, { only, today, since, retryErrors = false }) {
  if (only) return p.slug === only;
  if (p.channels === "no") return false;
  if (retryErrors && CHANNELS.some((k) => r?.[k] === "error")) return p.date <= today;
  return p.date <= today && p.date >= since;
}

/**
 * Один проход по статье: по каналам, по порядку. Реестр сохраняется сразу после каждого канала,
 * чтобы падение следующего канала или процесса не стёрло уже записанную отправку.
 * senders: { tg: { enabled, send(p) }, max: { enabled, send(p) } }.
 */
export async function processPost(p, r, senders, opts, { save = () => {}, log = () => {} } = {}) {
  for (const k of CHANNELS) {
    if (!wantChannel(r[k], opts)) continue;
    const s = senders[k];
    if (!s.enabled) { r[k] = "off"; save(); continue; }
    try {
      r[k] = await s.send(p);
      delete r[`${k}_error`];
      log("notice", `${s.label} ${p.slug} → ${r[k]}`);
    } catch (e) {
      r[k] = "error"; r[`${k}_error`] = e.message.slice(0, 300);
      log("warning", `${s.label} ${p.slug}: ${e.message.slice(0, 200)}`);
    }
    save();
  }
}
