/*
 * 夜桜乱舞 (Yozakura Ranbu): an original chart and backing track for the taiko mini game.
 * One string per 4/4 measure; its length sets the subdivision (16 = sixteenths, 12 = triplets).
 *   d don · k ka · D big don · K big ka · r drumroll (consecutive r's form one roll) · . rest
 */

export const BPM = 180;
export const MEASURE = (60 / BPM) * 4;
/** Song time of the first charted measure; measure 0 is the count-in. */
const FIRST = MEASURE;

const EXPERT = [
  /* intro */
  "d...d...d...d...",
  "d...d...d...k.k.",
  "d...k...d...k...",
  "d.d.k...d.d.k.k.",
  /* verse */
  "d.k.d.k.d.k.ddk.",
  "d.k.d.k.k.d.d...",
  "d..kd..kd.k.k...",
  "ddk.ddk.d.k.D...",
  "d.k.d.k.d.k.ddk.",
  "k.d.k.d.dkk.d...",
  "d..dk.k.d..dk.k.",
  "dkdkd...D...K...",
  /* pre-chorus */
  "ddkkd.k.ddkkd.k.",
  "d.kkd.k.dkd.k...",
  "dddkd.k.dddkd.k.",
  "kkd.kkd.dkdkd...",
  "ddkddkddkd..",
  "d.k.ddk.d.k.ddkk",
  "dkkdkkdkd.d.k...",
  "rrrrrrrrrrrr....",
  /* break */
  "D...K...D...K...",
  "D.D.K.K.DDKKD...",
  /* chorus */
  "d.kdd.kdd.kdk.k.",
  "dkddkdkkd...k.k.",
  "ddkdkdk.ddkdkdk.",
  "d.k.dkdkd.k.D...",
  "dkkdkkdkdkkd.k..",
  "ddddk...ddddk...",
  "ddkddkddkddk",
  "d.k.dkd.k.dkd.k.",
  "dkdkdkdkD...K...",
  "kdkdkdkdK...D...",
  "ddkkddkkddkkd...",
  "D.......rrrrrrrr",
  "rrrrrrrr........",
  /* outro */
  "d.k.d.k.ddk.ddk.",
  "D...D...K...K...",
  "D...............",
];

export type Difficulty = "normal" | "expert";
export type NoteType = "don" | "ka";
export type Note = { t: number; type: NoteType; big: boolean };
export type Roll = { t: number; end: number };
export type Chart = {
  notes: Note[];
  rolls: Roll[];
  bars: number[];
  end: number;
};

/**
 * Normal keeps notes on the beat, plus off-beat eighths only when the beat
 * before them is empty; sixteenths and triplets are dropped.
 */
function keep(difficulty: Difficulty, i: number, size: number, row: string) {
  if (difficulty === "expert") return true;
  if ((i * 4) % size === 0) return true;
  if ((i * 8) % size !== 0) return false;
  return row[i - size / 8] === ".";
}

export function buildChart(difficulty: Difficulty): Chart {
  const notes: Note[] = [];
  const rolls: Roll[] = [];
  const bars: number[] = [];
  let roll: Roll | null = null;

  EXPERT.forEach((row, m) => {
    const start = FIRST + m * MEASURE;
    const step = MEASURE / row.length;
    bars.push(start);
    [...row].forEach((ch, i) => {
      const t = start + i * step;
      if (ch === "r") {
        if (roll) roll.end = t + step;
        else rolls.push((roll = { t, end: t + step }));
        return;
      }
      roll = null;
      if (ch === "." || !keep(difficulty, i, row.length, row)) return;
      notes.push({
        t,
        type: ch.toLowerCase() === "d" ? "don" : "ka",
        big: ch === "D" || ch === "K",
      });
    });
  });

  const end = FIRST + EXPERT.length * MEASURE;
  return { notes, rolls, bars, end };
}

/* ── backing track ─────────────────────────────────────────── */

export type MusicEvent =
  | { t: number; kind: "pluck"; f: number; d: number; v: number }
  | { t: number; kind: "bass"; f: number; d: number; v: number }
  | { t: number; kind: "hat" | "clap" | "block"; v: number };

/* In-scale (miyako-bushi) on D, with the bass under it. */
const G4 = 392;
const A4 = 440;
const Bb4 = 466.16;
const D5 = 587.33;
const Eb5 = 622.25;
const G5 = 783.99;
const A5 = 880;
const ROOT = { D: 73.42, B: 58.27, C: 65.41 };
const CHORD = {
  D: [293.66, 440, 587.33],
  B: [233.08, 349.23, 466.16],
  C: [261.63, 392, 523.25],
};

/* Two four-bar phrases, one bar per line, as [pitch, eighths]; pitch 0 rests. */
// prettier-ignore
const PHRASE_A: [number, number][] = [
  [D5, 2], [A4, 1], [Bb4, 1], [A4, 2], [G4, 2],
  [A4, 2], [Bb4, 1], [D5, 1], [Eb5, 2], [D5, 2],
  [G5, 3], [Eb5, 1], [D5, 2], [Bb4, 2],
  [A4, 3], [G4, 1], [A4, 2], [0, 2],
];
// prettier-ignore
const PHRASE_B: [number, number][] = [
  [D5, 1], [Eb5, 1], [G5, 2], [A5, 2], [G5, 2],
  [Eb5, 2], [D5, 1], [Eb5, 1], [G5, 2], [D5, 2],
  [Bb4, 2], [A4, 1], [Bb4, 1], [D5, 2], [Eb5, 2],
  [D5, 6], [0, 2],
];

/** Chart measure (1-based) → phrase starting there. */
const PHRASES: Record<number, [number, number][]> = {
  5: PHRASE_A,
  9: PHRASE_A,
  13: PHRASE_B,
  17: PHRASE_B,
  23: PHRASE_A,
  27: PHRASE_B,
  31: PHRASE_A,
};

const chordOf = (m: number): keyof typeof ROOT => {
  if (m <= 4) return (["D", "D", "B", "C"] as const)[m - 1];
  if (m === 21) return "B";
  if (m === 22) return "C";
  return (["D", "B", "C", "D"] as const)[(m - (m >= 23 ? 23 : 5)) % 4];
};

export function buildMusic(): MusicEvent[] {
  const events: MusicEvent[] = [];
  const eighth = MEASURE / 8;
  const beat = MEASURE / 4;

  for (let b = 0; b < 4; b++)
    events.push({ t: b * beat, kind: "block", v: b ? 0.18 : 0.28 });

  for (let m = 1; m <= EXPERT.length; m++) {
    const at = FIRST + (m - 1) * MEASURE;
    const chord = chordOf(m);
    const root = ROOT[chord];
    const breakdown = m === 21 || m === 22;
    const chorus = m >= 23 && m <= 34;
    const last = m === EXPERT.length;

    if (last) {
      events.push({ t: at, kind: "bass", f: root, d: MEASURE, v: 0.24 });
      for (const f of CHORD[chord])
        events.push({ t: at, kind: "pluck", f, d: MEASURE, v: 0.22 });
      events.push({ t: at, kind: "clap", v: 0.14 });
      continue;
    }

    /* bass */
    if (breakdown || m === 37) {
      for (let b = 0; b < 4; b++) {
        events.push({
          t: at + b * beat,
          kind: "bass",
          f: root,
          d: beat * 0.9,
          v: 0.24,
        });
        for (const f of CHORD[chord]) {
          events.push({ t: at + b * beat, kind: "pluck", f, d: beat, v: 0.13 });
        }
      }
    } else if (m <= 2) {
      for (let b = 0; b < 4; b++) {
        events.push({
          t: at + b * beat,
          kind: "bass",
          f: root,
          d: beat * 0.8,
          v: 0.2,
        });
      }
    } else {
      [1, 1, 2, 1, 1, 1, 2, 1].forEach((oct, e) =>
        events.push({
          t: at + e * eighth,
          kind: "bass",
          f: root * oct,
          d: eighth * 0.85,
          v: 0.19,
        }),
      );
    }

    /* drums */
    if (!breakdown && m >= 2) {
      const sixteenths = m >= 13 && m !== 20;
      const n = sixteenths ? 16 : 8;
      for (let i = 0; i < n; i++) {
        const accent = sixteenths ? i % 2 === 0 : true;
        events.push({
          t: at + (i * MEASURE) / n,
          kind: "hat",
          v: accent ? 0.06 : 0.03,
        });
      }
    }
    if (m >= 3 && !breakdown) {
      events.push({ t: at + beat, kind: "clap", v: 0.13 });
      events.push({ t: at + beat * 3, kind: "clap", v: 0.13 });
    } else if (breakdown) {
      for (let b = 0; b < 4; b++)
        events.push({ t: at + b * beat, kind: "clap", v: 0.1 });
    }

    /* lead */
    const phrase = PHRASES[m];
    if (phrase) {
      let e = 0;
      for (const [f, len] of phrase) {
        if (f) {
          const t = at + e * eighth;
          events.push({ t, kind: "pluck", f, d: len * eighth, v: 0.3 });
          if (chorus)
            events.push({
              t,
              kind: "pluck",
              f: f * 2,
              d: len * eighth,
              v: 0.1,
            });
        }
        e += len;
      }
    }
  }

  return events.sort((a, b) => a.t - b.t);
}
