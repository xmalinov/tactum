export type Lang = "en" | "ru";

const en = {
  title: "Tactum: Precision Metronome",
  wakeLock: "Wake Lock",
  screenPulse: "Screen Pulse",
  language: "Language",
  beatAccents: "Beat accents",
  beatLabel: "Beat {beat}: {accent}",
  accentStrong: "strong",
  accentNormal: "normal",
  accentMute: "mute",
  tempoBpm: "Tempo BPM",
  bpmValue: "{bpm} BPM",
  decreaseBpm: "Decrease BPM",
  increaseBpm: "Increase BPM",
  timeSignature: "Time signature",
  timeSignatureValue: "Time signature, {value}",
  noteSubdivision: "Note subdivision",
  subdivisionValue: "Note subdivision, {value}",
  soundTimbre: "Sound timbre",
  soundTimbreValue: "Sound timbre, {value}",
  meter: "Meter",
  sub: "Sub",
  tone: "Tone",
  subdivisionQuarter: "1/4",
  subdivisionEighth: "1/8",
  subdivisionTriplet: "Trip",
  subdivisionSixteenth: "1/16",
  soundWood: "Wood",
  soundPulse: "Pulse",
  soundClick: "Click",
  soundSample: "Sample",
  volume: "Volume",
  volumeValue: "Volume {value}%",
  mute: "Mute",
  muted: "Muted",
  tapTempo: "Tap tempo",
  tap: "TAP",
  startMetronome: "Start metronome",
  stopMetronome: "Stop metronome",
  start: "START",
  stop: "STOP",
  startError: "Could not start audio. Tap START again.",
  tempoUnit: "BPM",
  toneDialog: "Tone settings",
} as const;

export type TranslationKey = keyof typeof en;

const ru: Record<TranslationKey, string> = {
  title: "Tactum: точный метроном",
  wakeLock: "Не гасить экран",
  screenPulse: "Пульс экрана",
  language: "Язык",
  beatAccents: "Акценты долей",
  beatLabel: "Доля {beat}: {accent}",
  accentStrong: "сильная",
  accentNormal: "обычная",
  accentMute: "пауза",
  tempoBpm: "Темп BPM",
  bpmValue: "{bpm} BPM",
  decreaseBpm: "Уменьшить темп",
  increaseBpm: "Увеличить темп",
  timeSignature: "Размер такта",
  timeSignatureValue: "Размер такта, {value}",
  noteSubdivision: "Деления доли",
  subdivisionValue: "Деления доли, {value}",
  soundTimbre: "Тембр",
  soundTimbreValue: "Тембр, {value}",
  meter: "Размер",
  sub: "Дели",
  tone: "Тембр",
  subdivisionQuarter: "1/4",
  subdivisionEighth: "1/8",
  subdivisionTriplet: "Триоль",
  subdivisionSixteenth: "1/16",
  soundWood: "Дерево",
  soundPulse: "Импульс",
  soundClick: "Щелчок",
  soundSample: "Сэмпл",
  volume: "Громкость",
  volumeValue: "Громкость {value}%",
  mute: "Без звука",
  muted: "Выключен",
  tapTempo: "Тап темп",
  tap: "ТАП",
  startMetronome: "Запустить метроном",
  stopMetronome: "Остановить метроном",
  start: "СТАРТ",
  stop: "СТОП",
  startError: "Не удалось запустить звук. Нажмите СТАРТ ещё раз.",
  tempoUnit: "BPM",
  toneDialog: "Настройки тембра",
};

export const dictionaries: Record<Lang, Record<TranslationKey, string>> = { en, ru };

export function detectLang(language: string | undefined): Lang {
  return language?.toLowerCase().startsWith("ru") ? "ru" : "en";
}

export function t(
  lang: Lang,
  key: TranslationKey,
  params?: Record<string, string | number>,
): string {
  const template = dictionaries[lang][key] ?? en[key];
  if (!params) return template;
  return template.replace(/\{(\w+)\}/g, (match, name: string) =>
    name in params ? String(params[name]) : match,
  );
}
