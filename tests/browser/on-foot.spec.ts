import { expect, test, type Page } from '@playwright/test';
import { layout } from '../../src/rooms/coop/layout';
import { errand, farm } from '../../src/rooms/yard/layout';

const DOOR = { x: layout.door.position[0], z: layout.door.position[2] };

/** Something at [x, z], turned, in the measurements of a thing standing at `at`. In the world. */
function beside({ at, turn }: { at: readonly number[]; turn: number }, x: number, z: number): [number, number] {
  return [
    DOOR.x + at[0] + x * Math.cos(turn) + z * Math.sin(turn),
    DOOR.z + at[1] - x * Math.sin(turn) + z * Math.cos(turn),
  ];
}
const yard = (x: number, z: number): [number, number] => [DOOR.x + x, DOOR.z + z];

/**
 * A player with a keyboard. Nothing here puts Maude anywhere: she walks from place to place,
 * pushed in the direction that looks right on the picture, like a person would.
 */
async function sitDown(page: Page) {
  const problems: string[] = [];
  page.on('pageerror', (error) => problems.push(error.message));
  await page.goto('/?test=1&opening=1');
  await page.waitForFunction(() => (window.__game?.state().frame ?? 0) > 3, undefined, { timeout: 60_000 });
  await page.keyboard.press('ArrowUp');
  const seen: string[] = [];
  const watch = async (walk: { to: [number, number] | null; near: number; seconds: number }) => {
    const { cards, arrived } = await page.evaluate(({ to, near, seconds }) => {
      const game = window.__game!;
      const found: string[] = [];
      const arrows = ['ArrowUp', 'ArrowRight', 'ArrowDown', 'ArrowLeft'];
      const held = new Set<string>();
      const hold = (keys: string[]) => {
        for (const code of arrows) {
          if (keys.includes(code) === held.has(code)) continue;
          window.dispatchEvent(new KeyboardEvent(held.has(code) ? 'keyup' : 'keydown', { code }));
          if (!held.delete(code)) held.add(code);
        }
      };
      let there = to === null;
      let nearest = Infinity;
      let astray = 0;
      for (let time = 0; time < seconds; time += 1 / 15) {
        if (to) {
          const { maude, camera } = game.state();
          const [dx, dz] = [to[0] - maude.x, to[1] - maude.z];
          const away = Math.hypot(dx, dz);
          if (away < near) {
            there = true;
            break;
          }
          // A held key keeps its meaning while the camera turns. Going the wrong way, people let go and push again.
          astray = away < nearest ? 0 : astray + 1 / 15;
          nearest = Math.min(nearest, away);
          if (astray > 0.5) {
            hold([]);
            game.skip(1 / 15);
            nearest = away;
            astray = 0;
          }
          // How far round from up the screen, in eighths of a turn.
          const turn = Math.atan2(dx, -dz) - Math.atan2(maude.x - camera.x, camera.z - maude.z);
          const eighth = (Math.round(turn / (Math.PI / 4)) + 16) % 8;
          hold([[0], [0, 1], [1], [1, 2], [2], [2, 3], [3], [3, 0]][eighth].map((i) => arrows[i]));
        }
        game.skip(1 / 15);
        for (const card of document.querySelectorAll<HTMLElement>('.card:not([hidden])')) {
          const words = card.innerText.replace(/\s+/g, ' ').trim();
          if (found[found.length - 1] !== words) found.push(words);
        }
      }
      hold([]);
      return { cards: found, arrived: there };
    }, walk);
    seen.push(...cards);
    return arrived;
  };
  const player = {
    problems,
    /** Every card that has been on the screen, in order. */
    seen,
    state: () => page.evaluate(() => window.__game!.state()),
    wait: (seconds: number) => watch({ to: null, near: 0, seconds }),
    walk: async (...places: [number, number][]) => {
      for (const to of places) expect(await watch({ to, near: 0.3, seconds: 20 }), `walks to ${to.map((n) => n.toFixed(1))}`).toBe(true);
      await player.wait(0.3);
    },
    peck: async () => {
      await page.keyboard.press('e');
      await player.wait(1);
    },
    /** Walks back to the lantern and takes it. */
    fetch: async () => {
      const { lantern } = await player.state();
      await watch({ to: [lantern.x, lantern.z], near: 0.95, seconds: 20 });
      await player.peck();
      expect((await player.state()).maude.holding).toBe('lantern');
    },
    openTheDoor: async () => {
      await player.walk([DOOR.x + 0.1, DOOR.z + 0.85]);
      await player.peck();
      expect((await player.state()).door.open).toBe(false);
    },
    photograph: async (what: string) => {
      const { frame } = await player.state();
      await page.waitForFunction((from) => window.__game!.state().frame > from + 1, frame, { timeout: 40_000 });
      await page.screenshot({ path: `screenshots/on-foot-${what}.png` });
    },
  };
  // The title, Reginald, and the Aunties with the reason to go out.
  await player.wait(40);
  expect(seen).toContain('The porch lamp’s gone out. It never goes out.');
  return player;
}

// A whole chapter on a machine without a graphics card.
test.slow();

const byThePeg: [number, number] = [layout.lanternPeg[0] - 0.2, layout.lanternPeg[2] + 0.9];
const porch = [beside(farm.house, 0.3, 3.4), beside(farm.house, 0.3, 1.3)];

test('the whole chapter can be walked, from the title to the gate and home', async ({ page }) => {
  const { problems, seen, state, wait, walk, peck, fetch, openTheDoor } = await sitDown(page);
  await walk(byThePeg);
  await peck();
  expect((await state()).maude.holding).toBe('lantern');
  await openTheDoor();
  await peck();
  await peck();
  await wait(2);
  expect((await state()).door.open).toBe(true);
  await peck();
  expect((await state()).maude.holding).toBe('lantern');

  // The monster: the lantern left well back, and then Maude close to it.
  await walk(yard(0, -2), yard(0, -5), yard(2.2, -5.6));
  await peck();
  await walk(beside(errand.washing, errand.washing.rake.x - 0.2, errand.washing.rake.z + 0.85));
  await peck();
  expect((await state()).monster.unmasked).toBe(true);
  await wait(16);
  const { lantern } = await state();
  await walk([lantern.x + 0.45, lantern.z - 0.6]);
  await wait(26);
  expect((await state()).wick.state).toBe('free');
  await fetch();

  // Soot, and the truck he would rather sit on.
  await walk(yard(-2.5, -13), beside(farm.house, 0.3, 3.5));
  await wait(8);
  expect(seen).toContain('These are my steps. I’m keeping them cold.');
  await walk(yard(-2, -15), yard(2, -14.6));
  await peck();
  await wait(22);
  expect((await state()).yard.soot).toBe('hood');
  expect(seen).toContain('Oil’s behind the woodpile. You didn’t hear it from me.');
  await fetch();

  // The oil, the lamp and the flame.
  await walk(yard(-2.5, -14), yard(-4.5, -13.4), yard(-6.4, -12.6));
  await wait(1);
  await peck();
  await peck();
  expect((await state()).maude.holding).toBe('oil jar');
  await walk(yard(-6.2, -16), ...porch);
  await peck();
  expect((await state()).yard.lamp).toBe('filled');
  await walk(porch[0], yard(-6.2, -15));
  await fetch();
  await walk(yard(-6.2, -15), ...porch);
  await peck();
  expect((await state()).yard.lamp).toBe('lit');
  await wait(10);

  // The prints, as far as they go, and then home.
  await walk(porch[0], yard(-2, -19), yard(0, -19.3));
  await wait(2);
  expect((await state()).yard.ended).toBe(true);
  // Under it by foot, a look at the field, and back under the fence.
  await page.keyboard.down('e');
  await wait(12);
  await page.keyboard.up('e');
  expect(seen).toContain('Under the gate? You first. I’ll stay close to the lamp.');
  expect(await page.evaluate(() => window.__game!.field()?.maude.holding)).toBe('lantern');
  await page.keyboard.down('ArrowDown');
  await wait(1);
  await page.keyboard.up('ArrowDown');
  await peck();
  await wait(6);
  expect(seen).toContain('Back already? I’d only just got brave.');
  expect(await page.evaluate(() => window.__game!.field())).toBeNull();
  // The egg in the tire. Her lantern bumps into it, she puts that down, and then it opens.
  const mornings = async () => (await state()).mornings;
  await walk(yard(1.08, -18.68));
  await peck();
  expect(await mornings()).toMatchObject({ open: null, found: [] });
  await peck();
  expect((await state()).maude.holding).toBeNull();
  await peck();
  await wait(4);
  expect(await mornings()).toMatchObject({ open: 'soot', ready: true });
  await peck();
  expect(await mornings()).toMatchObject({ open: null, found: ['soot'] });
  await fetch();
  // The one that is stuck in the snow, past the log.
  await walk(yard(-2, -16), yard(-8.5, -16.2), yard(-10.2, -16.9));
  await peck();
  await peck();
  await peck();
  expect(await mornings()).toMatchObject({ open: null });
  await expect(page.locator('body > .walk-hint', { hasText: 'Hold E to scratch' })).toBeVisible();
  await page.keyboard.down('e');
  await wait(3.4);
  await page.keyboard.up('e');
  // Both feet down first.
  await wait(0.6);
  await peck();
  await wait(4);
  expect(await mornings()).toMatchObject({ open: 'reginald' });
  await peck();
  await fetch();
  // Not too near Reginald, whom she would walk into.
  await walk(yard(-8, -16), yard(-2.4, -14.4), yard(1.2, -12.5), yard(0.8, -10), yard(0, -4.4), yard(0, -1), [1.9, -1.9]);
  await wait(6);
  expect(seen).toContain('The porch lamp’s lit. You’re welcome.');
  await wait(12);
  expect(seen).toContain('She’s got an egg under her!');
  // One window after the other, with the lantern still in her beak.
  await walk([1.75, -3.15], [0.2, -3.2]);
  await peck();
  await wait(4);
  expect(await mornings()).toMatchObject({ shelved: ['soot', 'reginald'], lit: 2 });
  expect((await state()).maude.holding).toBe('lantern');
  expect((await state()).rescues).toBe(0);

  // Shut the page and come back: all of it is still done.
  await page.reload();
  await page.waitForFunction(() => (window.__game?.state().frame ?? 0) > 3, undefined, { timeout: 60_000 });
  expect(await state()).toMatchObject({ door: { open: true }, yard: { soot: 'hood', lamp: 'lit' }, monster: { unmasked: true }, wick: { state: 'free' } });
  expect(problems).toEqual([]);
});

test('a player who walks past the lantern is told about it, and brought back to it', async ({ page }) => {
  const { problems, seen, state, wait, walk, peck, photograph } = await sitDown(page);
  await walk([DOOR.x + 0.1, DOOR.z + 0.85]);
  await peck();
  await wait(2);
  await walk(yard(0, -2.4));
  await wait(1);
  expect(seen).toContain('You’ve forgotten your light, dear. It’s dark out there.');
  await photograph('forgot');
  await walk(yard(0, -6), yard(3.4, -7.5));
  await wait(50);
  expect(seen).toContain('There’s a lantern by the door. Even I would take it.');
  await wait(6);
  const { rescues, room, maude, warmth, maudeOnScreen } = await state();
  // She is in the picture, not behind a camera that looks out of the door.
  expect(Math.max(Math.abs(maudeOnScreen.x), Math.abs(maudeOnScreen.y))).toBeLessThan(0.9);
  expect({ rescues, room, holding: maude.holding }).toEqual({ rescues: 1, room: 'coop', holding: null });
  expect(warmth).toBe(1);
  await photograph('back-to-it');
  await walk(byThePeg);
  await peck();
  expect((await state()).maude.holding).toBe('lantern');
  expect(problems).toEqual([]);
});
