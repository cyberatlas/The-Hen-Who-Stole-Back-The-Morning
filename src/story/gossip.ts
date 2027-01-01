import { auntieLines, gossip, type AuntieCard } from './auntieLines';
import { Talk } from './talk';

/** What the Aunties can see from up there. */
export interface News {
  /** What Maude has in her beak. */
  holding: string | null;
  /** The latch has just refused her. */
  clonk: boolean;
  doorOpen: boolean;
  /** What she has hopped onto, and whether she has sat down on it. */
  on: string | null;
  sitting: boolean;
  /** She has an egg under her that belongs on the shelf, and how many windows shine there. */
  egg?: boolean;
  windows?: number;
  /** What she has just pecked at, for no good reason. */
  pecked?: string | null;
  outside: boolean;
  /** The lantern is in here with them, and not in her beak. */
  lanternIn?: boolean;
  /** From 0, frozen, to 1. */
  warmth: number;
  lampLit: boolean;
  /** Wick has come along with her. */
  moth?: boolean;
  /** Somebody else has the player's attention: Reginald at his crowing, or on his way back with Maude under one wing. */
  busy: boolean;
  /** Somebody else is in the middle of a sentence. */
  chatter?: boolean;
  /** And loudly. */
  loud?: boolean;
  /** She is being carried home. */
  rescued: boolean;
  /** She is back from Chapter 2, and they have not told her about it yet. */
  tale?: boolean;
}

type Knock = 'potatoPecked' | 'doorknobPecked' | 'cratePecked' | 'pailPecked' | 'nestPecked' | 'reginaldPecked' | 'shelfPecked';
type Remark = Knock | 'egg' | 'window' | 'moth' | 'oldNest' | 'tookLantern' | 'clonk' | 'potato' | 'doorknob' | 'crate' | 'pail' | 'home' | 'homeCold' | 'lampLit';
type Hint = 'lantern' | 'latch' | 'outside' | 'lampLit';

/** Seconds after which a remark has missed its moment. */
const STALE = 6;
/** Seconds of quiet before they start on her. */
const DRAWS_BREATH = 0.9;
/** Seconds of flapping before anyone answers a poke. */
const RUFFLED = 0.6;
/** Seconds out of doors without her light before one of them calls after her. */
const CALLS = 0.5;
/** They come back to the hint after this many bits of gossip. */
const REMINDS = 3;
const COLD = 0.5;
/** Seconds of quiet in the old nest box before one of them changes the subject. */
const BEARS_IT = 5;

/** Decides what the Aunties say, and when. They notice each thing once. */
export class Gossip {
  /** They only pass remarks once they have said what this is all about. */
  private met = false;
  private breath: number | null = null;
  /** The answer to a poke, once they have settled their feathers. */
  private answer: { chat: readonly AuntieCard[]; left: number } | null = null;
  private readonly noticed = new Set<Remark>();
  private waiting: { remark: Remark; age: number } | null = null;
  private wasOutside = false;
  /** Seconds she has been outside, this time. */
  private gone = 0;
  private wasRescued = false;
  private hinted: Hint | null = null;
  private sinceHint = 0;
  private next = 0;
  private quiet = 0;
  /** True while they tell her the tale, and once they have got to the end of it. */
  telling = false;
  told = false;
  /** Maude sits in her old nest box, and nobody knows what to say. */
  hushed = false;
  /** True while one of them calls after her, out of the door. */
  calling = false;
  /** True while they say, or are about to say, something she has to hear, rather than remarks about her. */
  addressing = false;
  private readonly talk: Talk<AuntieCard>;

  /** `onCard` runs as each card appears. */
  constructor(onCard: (card: AuntieCard) => void = () => {}) {
    this.talk = new Talk(() => onCard(this.talk.words!));
  }

  /** True once they have said what this is all about, and finished saying it. */
  get greeted(): boolean {
    return this.met && !this.talking;
  }

  /** What they have already remarked on. */
  get remarked(): string[] {
    return [...this.noticed];
  }

  /** They met her on an earlier visit. */
  resume(remarked: string[]): void {
    this.met = true;
    for (const remark of remarked) if (remark in auntieLines) this.noticed.add(remark as Remark);
  }

  /** The tale was told on an earlier visit. */
  resumeTale(): void {
    this.told = true;
  }

  get words(): AuntieCard | null {
    return this.talk.words;
  }

  get talking(): boolean {
    return this.talk.talking || this.answer !== null;
  }

  /** Maude is off her potato. The first time, they tell her about the lamp. */
  greet(): void {
    if (this.met) return;
    this.breath ??= 0;
    this.addressing = true;
  }

  /** True when a peck at the roost gets an answer. With a full beak they only have something useful to say. */
  answers(news: News): boolean {
    return !news.busy && (news.holding === null || this.talking || this.hinted !== hintFor(news));
  }

  /** Maude pokes the roost. While they are talking it only hurries them along. */
  poke(news: News): void {
    if (this.talking) {
      this.talk.hurry();
      return;
    }
    if (!this.met) {
      this.start(RUFFLED);
      return;
    }
    const hint = hintFor(news);
    if (hint !== this.hinted || this.sinceHint >= REMINDS) {
      this.hinted = hint;
      this.sinceHint = 0;
      if (hint === 'lampLit') this.noticed.add('lampLit');
      this.reply(auntieLines[hint]);
      return;
    }
    this.sinceHint += 1;
    this.reply(gossip[this.next % gossip.length]);
    this.next += 1;
  }

  update(news: News, seconds: number): void {
    this.callAfter(news, seconds);
    if (news.busy || (news.outside && !this.calling)) {
      this.talk.hush();
      this.waiting = this.answer = null;
    }
    this.talk.update(seconds);
    if (this.answer && (this.answer.left -= seconds) <= 0) {
      this.talk.say(this.answer.chat);
      this.answer = null;
    }
    if (this.telling && !this.talk.talking) {
      // If she has walked out on it, they start again when she comes back.
      this.told = !news.busy && !news.outside && news.on !== 'oldNest';
      this.telling = false;
    }
    if (!this.talking && this.breath === null) this.addressing = false;
    if (this.breath !== null && !this.hushed && !news.busy && !news.outside) {
      this.breath += seconds;
      if (this.breath >= DRAWS_BREATH) this.start();
    }
    this.wasOutside ||= news.outside;
    this.wasRescued ||= news.rescued;
    const hushed = news.on === 'oldNest' && news.sitting;
    if (hushed && !this.hushed) {
      this.talk.hush();
      this.waiting = this.answer = null;
      this.quiet = 0;
    }
    this.hushed = hushed;
    if (news.tale && !this.told && !this.telling && !news.busy && !news.outside && !hushed && !this.talking) {
      this.telling = this.met = this.addressing = true;
      this.breath = this.waiting = null;
      this.talk.say(auntieLines.stubble);
    }
    // Whatever else they have noticed can wait until the end.
    if (this.telling) return;
    if (!this.met || news.busy || news.outside) return;
    if (hushed) {
      this.quiet += seconds;
      // Only the first time. After that they leave her be.
      if (this.quiet < BEARS_IT || this.noticed.has('oldNest')) return;
      this.noticed.add('oldNest');
      this.talk.say(auntieLines.oldNest);
      return;
    }

    const remark = noticing(news, this.wasOutside, this.wasRescued).find((one) => !this.noticed.has(one));
    this.wasOutside = this.wasRescued = false;
    if (remark) {
      this.noticed.add(remark);
      this.waiting = { remark, age: 0 };
    }
    if (!this.waiting) {
      // Where an egg goes is worth knowing, so that one waits its turn instead of going stale.
      if (news.egg && !this.noticed.has('egg') && !this.talking && !news.chatter) {
        this.noticed.add('egg');
        this.talk.say(auntieLines.egg);
      }
      return;
    }
    this.waiting.age += seconds;
    if (this.waiting.age > STALE) this.waiting = null;
    else if (!this.talking && !news.chatter) {
      this.talk.say(auntieLines[this.waiting.remark]);
      this.waiting = null;
    }
  }

  /** Going out into the dark without her lantern is the one thing worth shouting about, once each time. */
  private callAfter({ outside, busy, lanternIn, lampLit }: News, seconds: number): void {
    const before = this.gone;
    this.gone = outside ? before + seconds : 0;
    if (!outside || busy || !this.talking) this.calling = false;
    if (!this.met || busy || !lanternIn || lampLit || before >= CALLS || this.gone < CALLS) return;
    this.talk.hush();
    this.talk.say(auntieLines.forgot);
    this.calling = true;
  }

  private reply(chat: readonly AuntieCard[], left = RUFFLED): void {
    this.addressing = true;
    this.answer = { chat, left };
  }

  private start(after = 0): void {
    this.met = true;
    this.breath = null;
    this.reply(auntieLines.greeting, after);
  }
}

/** The next thing she needs to know. */
function hintFor({ lampLit, doorOpen, holding }: News): Hint {
  if (lampLit) return 'lampLit';
  if (doorOpen) return 'outside';
  return holding === 'lantern' ? 'latch' : 'lantern';
}

const knocks: Record<string, Knock> = {
  potato: 'potatoPecked', doorknob: 'doorknobPecked', crate: 'cratePecked', pail: 'pailPecked', nest: 'nestPecked', reginald: 'reginaldPecked', shelf: 'shelfPecked',
};

/** What there is to remark on, the most remarkable first. */
function noticing({ pecked, holding, clonk, on, sitting, warmth, lampLit, moth, windows }: News, cameHome: boolean, rescued: boolean): Remark[] {
  const all: Remark[] = [];
  if (rescued || (cameHome && warmth < COLD)) all.push('homeCold');
  if (cameHome && lampLit) all.push('lampLit');
  // Before the usual greeting, which can wait for another time.
  if (cameHome && moth) all.push('moth');
  if (cameHome && !lampLit) all.push('home');
  if (windows) all.push('window');
  if (clonk) all.push('clonk');
  if (sitting && (on === 'potato' || on === 'doorknob')) all.push(on);
  if (on === 'crate' || on === 'pail') all.push(on);
  if (holding === 'lantern') all.push('tookLantern');
  if (pecked && pecked in knocks) all.push(knocks[pecked]);
  return all;
}
