import * as THREE from 'three/webgpu';
import type { Fixture } from './core/beak';
import type { Spot } from './core/collide';
import { Attention } from './core/attention';
import { Band } from './core/band';
import { framingDistance } from './core/camera';
import { Frost } from './core/frost';
import { Glance } from './core/glance';
import { Follow } from './core/follow';
import { Outlook } from './core/outlook';
import { ControlsTag } from './core/controlsTag';
import { Input } from './core/input';
import { frameSeconds } from './core/loop';
import { readParams } from './core/params';
import { openSave, SaveFile } from './core/save';
import { addStartAgain } from './core/startAgain';
import { keepPageStill } from './core/still';
import { Cue } from './core/cue';
import { Digging, EARTH } from './core/digging';
import { Garland } from './core/garland';
import { Invitation } from './core/opening';
import { onTap } from './core/tap';
import { MusicTag } from './core/musicTag';
import { paperBehind } from './core/paper';
import { Programme } from './core/programme';
import { RoundButton } from './core/roundButton';
import { Beckon } from './core/beckon';
import { Ear } from './foley/ear';
import { Foley } from './foley/foley';
import { Footfall, footAt, type Foot } from './footsteps/footfall';
import { Steps } from './footsteps/steps';
import { chosenSteps } from './footsteps/styles';
import { Sound } from './core/sound';
import { addSoundTag } from './core/soundTag';
import { addTestTag } from './core/testTag';
import { Steer } from './core/steer';
import { TitleShot } from './core/titleShot';
import { Trail } from './core/trail';
import { Trifle } from './core/trifle';
import { WalkHint } from './core/walkHint';
import { exposeGame, type GameState } from './core/testMode';
import { NoiseCard } from './story/noiseCard';
import { flicker } from './light/flicker';
import { Warmth } from './light/warmth';
import { FLOOR_HEIGHT, Hen } from './puppet/hen';
import { Puff } from './puppet/puff';
import { voice } from './puppet/reginaldVoice';
import { sootMumble } from './puppet/sootVoice';
import { wickMumble } from './puppet/wickVoice';
import { coopGround } from './rooms/coop/ground';
import { Latch } from './rooms/coop/latch';
import { EggShelf } from './rooms/coop/eggShelf';
import { layout } from './rooms/coop/layout';
import { buildRoom } from './rooms/coop/room';
import { CoopOutside } from './rooms/yard/coopOutside';
import { Crossing } from './rooms/stubble/crossing';
import { DugSnow } from './rooms/digging/dugSnow';
import { FINDS, Finds, type FindName } from './rooms/digging/finds';
import { Spray } from './rooms/digging/spray';
import { HiddenEggs } from './rooms/mornings/hiddenEggs';
import { OpenEgg } from './rooms/mornings/openEgg';
import { surfaceAt } from './rooms/surface';
import { isLoose, snowTop } from './rooms/yard/ground';
import { coopTrifles, yardTrifles } from './rooms/trifles';
import { errand, farm } from './rooms/yard/layout';
import { Tracks } from './rooms/yard/tracks';
import { YardStory } from './rooms/yard/yardStory';
import { PaperCard } from './story/card';
import { ChapterEnd } from './story/chapterEnd';
import { chapterOneFrom, further } from './story/chapterOne';
import { chapterTwoFrom } from './story/chapterTwo';
import type { CardText } from './story/performance';
import { mornings, Remembered, type MorningName } from './story/mornings';
import { Rescue } from './story/rescue';
import { ScratchHint } from './story/scratchHint';
import { wickLines } from './story/wickLines';

const FOV = 30;
/** Three-quarter view: turned to one side and looking down. */
const VIEW = new THREE.Vector3(0.62, 0.72, 1).normalize();

/** How much around Maude stays on screen, in units: about two hens each way. */
const CLOSE = { halfWidth: 2.7, halfHeight: 2.3 };

/**
 * While the Aunties talk to Maude the camera looks higher and stands further back, so
 * that they and she are both in the picture from most of the room.
 */
/** The view of the feed sack while the Aunties tell a tale: from where, onto what, and how much has to fit beside and above that. */
const THEATRE = { from: new THREE.Vector3(0.16, 0.62, 1).normalize(), at: new THREE.Vector3(-2.1, 1.5, -3.1), halfWidth: 1.95, halfHeight: 1.75 };
/** The same for the egg shelf, when she stands at it. From the left and high up, to see past Reginald. */
const SHELF = { from: new THREE.Vector3(-0.62, 0.52, 1).normalize(), at: new THREE.Vector3(layout.eggShelf.position[0], 1.12, -3.9), halfWidth: 1.15, halfHeight: 1.1, reach: 1.25 };
const ROOST = { lift: 0.75, back: 0.3, reach: { near: 5.8, far: 7.2 } };

/** Reginald, heard from the far end of the field. */
const farCrow = (rate: number) => voice('crow', rate).map((value) => value * 0.35);

/**
 * Test machines draw in software, about a second a picture. If every tick drew
 * one, clicks would queue behind the drawing until the test ran out of time.
 */
const TEST_DRAW_EVERY = 5;

async function start(): Promise<void> {
  const params = readParams(location.search, location.pathname);
  const canvas = document.querySelector<HTMLCanvasElement>('#game')!;

  // Uses WebGPU where the browser has it, and WebGL 2 everywhere else.
  const renderer = new THREE.WebGPURenderer({ canvas, antialias: true, forceWebGL: params.webgl });
  await renderer.init();
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  const backend = 'isWebGPUBackend' in renderer.backend ? 'webgpu' : 'webgl2';

  const sound = new Sound(window);
  const room = buildRoom(sound);
  const { reginald, aunties } = room;
  const frost = new Frost(document.body);
  const card = new PaperCard(document.body);
  const sootCard = new PaperCard(document.body);
  const wickCard = new PaperCard(document.body);
  const auntieCard = new PaperCard(document.body);
  keepPageStill(window, canvas);
  const input = new Input(canvas);
  const foley = new Foley(sound);
  const ear = new Ear((name) => foley.play(name));
  new ControlsTag(document.body, (open) => foley.play(open ? 'unfold' : 'slip'));
  // Up the screen is away from the camera.
  const away = new THREE.Vector2(-VIEW.x, -VIEW.z).normalize();
  const up: Spot = { x: away.x, z: away.y };
  const ground = coopGround();
  const toPeck = coopTrifles(ground);
  const latch = new Latch(room.door, layout.door, ground);
  const doorway = { x: layout.door.position[0], z: layout.door.position[2] };
  const outlook = new Outlook(doorway);
  const { woodpile, truck } = farm;
  const { washing } = errand;
  const inTheYard = ({ at, turn, halfWidth, halfDepth }: Omit<typeof woodpile, 'height'>) => (
    { kind: 'turned' as const, x: doorway.x + at[0], z: doorway.z + at[1], turn, halfWidth, halfDepth }
  );
  const trail = new Trail(
    doorway,
    [{ solid: inTheYard(woodpile), height: woodpile.height }, { solid: inTheYard(truck), height: truck.height },
      { solid: inTheYard({ ...washing, halfDepth: 0.1 }), height: washing.line }],
    farm.tooTall.map(inTheYard),
  );
  const steer = new Steer();
  const coopOutside = new CoopOutside(room.lampString);
  coopOutside.group.position.set(doorway.x, 0, doorway.z);
  room.scene.add(coopOutside.group);
  const moonAt = room.moon.position.clone();
  const floorAt = (spot: Spot) => ground.height?.(spot) ?? FLOOR_HEIGHT;
  const tracks = new Tracks(floorAt, (spot) => surfaceAt(spot) === 'snow');
  room.scene.add(tracks.group);
  const yard = new YardStory(doorway, ground, () => sound.play('sootMumble', sootMumble), () => sound.play('wickMumble', wickMumble));
  sound.prepare('sootMumble', sootMumble);
  sound.prepare('wickMumble', wickMumble);
  room.scene.add(yard.group);
  // Everything else answers a peck as well, if only with a tap.
  toPeck.push(...yardTrifles(doorway, yard.oddments.solids));
  // Holding Peck digs. What is under the snow, and what flies out of it, are three separate things.
  const inYard = ({ x, z }: Spot): Spot => ({ x: x - doorway.x, z: z - doorway.z });
  const digging = new Digging(ground, (spot) => surfaceAt(spot) === 'snow' && isLoose(inYard(spot)));
  ground.dug = (spot) => digging.standing(spot);
  const dugSnow = new DugSnow(room.farm.snow, digging, doorway, (spot) => snowTop(spot.x - doorway.x, spot.z - doorway.z));
  room.farm.group.add(dugSnow.earth);
  const spray = new Spray(floorAt);
  const finds = new Finds(ground, floorAt, (name) => foley.play(FINDS.find((one) => one.name === name)!.noise));
  room.scene.add(spray.group, finds.group);
  /** What she has dug up in this very moment. */
  let found: FindName | null = null;
  const wobbles = { ...room.wobbles, ...yard.oddments.wobbles };
  /** What she has pecked at in this very moment, for whoever has something to say about it. */
  let pecked: string | null = null;
  const knockOn = (name: string): void => {
    pecked = name;
    wobbles[name]?.rock();
    foley.play(toPeck.find((one) => one.name === name)?.noise ?? 'peck');
  };
  const trifles = toPeck.map((one) => new Trifle(one, knockOn));
  // The way under the gate, once the prints have led there. She needs her light on the other side.
  // The first time she has to dig it. After that a peck is enough.
  const { from: gateLeft, to: gateRight } = farm.fence.gate;
  const underGate: Spot = { x: doorway.x + (gateLeft[0] + gateRight[0]) / 2, z: doorway.z + gateLeft[1] };
  const mayLeave = () => yard.atTheGate && maude.holding === room.lantern.prop.name;
  // Wick may still be up in his sock. Then the book says it.
  const goUnder = () => goingUnder.start(yard.wick.state === 'free' ? null : { lines: ['Under the gate she went,', 'light first.'] });
  digging.add({ name: 'gate', spot: underGate, reach: 1.6, radius: 0.95, depth: 0.3, kicks: 9, open: mayLeave, dug: () => goUnder() });
  const gate: Fixture = {
    spot: underGate,
    gripHeight: 0.3,
    reach: 1.6,
    answers: () => digging.isDug('gate') && mayLeave(),
    peck: () => {
      goUnder();
      return false;
    },
  };
  // `?field=1`, `?home=1` and `?eggs=1` are looks at one part on its own, and leave the save alone.
  const save = params.field || params.home || params.eggs ? new SaveFile('', null) : openSave();
  // The remembered mornings: painted eggs to find, and the shelf they go on at home.
  const remembered = new Remembered();
  remembered.resume(save.read('mornings'));
  const openEgg = new OpenEgg(document.body);
  const recall = (name: MorningName, first: boolean): void => {
    foley.play('eggOpens');
    openEgg.show(name, first, () => foley.play('eggShuts'));
  };
  const eggs = new HiddenEggs('yard', doorway, (spot) => snowTop(spot.x - doorway.x, spot.z - doorway.z), ground, digging, remembered, (noise) => foley.play(noise), (name) => recall(name, true));
  const shelf = new EggShelf(layout.eggShelf, remembered, { lit: () => foley.play('windowLit'), look: (name) => recall(name, false), empty: () => knockOn('shelf') });
  room.scene.add(eggs.group, shelf.group);
  const maude = new Hen(layout.maude, ground, up, [room.lantern.prop, ...yard.props], [latch, aunties, shelf, ...yard.fixtures, ...eggs.fixtures, reginald, gate, ...finds.fixtures, ...trifles], ({ name }) => wobbles[name]?.rock());
  room.scene.add(maude.puppet.root, maude.bounce);
  maude.digsAt = (from) => digging.placeNear(from)?.spot ?? null;
  const warmth = new Warmth();
  const puff = new Puff(maude.puppet);
  const rescue = new Rescue(document.body, () => {
    // It comes back too, so nobody gets stuck. If she has never taken it, she comes back to it instead.
    const { spot, heading } = room.lantern.prop.left ? yard.lastWarm : yard.home;
    settleAt(spot, heading);
    if (room.lantern.prop.left) maude.bring(room.lantern.prop);
    warmth.value = 1;
  });
  const peckButton = new RoundButton(document.body, 'Peck', () => input.pressPeck(true), () => input.pressPeck(false));
  const hopButton = new RoundButton(document.body, 'Hop', () => input.hop());
  const beckon = new Beckon(document.body, room.lantern);
  /** Made the first time she needs it. */
  let eggHint: ScratchHint | null = null;
  const clonk = new NoiseCard(document.body, 'clonk');
  const creak = new NoiseCard(document.body, 'creak');
  const tink = new NoiseCard(document.body, 'tink');
  const chapterEnd = new ChapterEnd(document.body);
  // From over the yard, with the lamp at the left and the gate at the right.
  const glance = new Glance(new THREE.Vector3(doorway.x - 3.5, 4.1, doorway.z - 12), new THREE.Vector3(doorway.x - 3.8, 0.55, doorway.z - 20.2));
  const latchAt = new THREE.Vector3(latch.spot.x, layout.door.latchHeight + 0.35, latch.spot.z);
  const corner = document.createElement('div');
  corner.className = 'corner';
  document.body.append(corner);
  addSoundTag(corner, sound, () => reginald.answer('cluck'));
  const band = new Band(sound);
  const programme = new Programme(band);
  const musicTag = new MusicTag(corner, programme, () => foley.play('slip'));
  const steps = new Steps(sound, chosenSteps);
  const footfall = new Footfall(maude.travelled);
  if (params.compare) addCompareButton(corner, maude);
  if (params.preview) addTestTag(corner, import.meta.env.VITE_BUILD ?? 'none');

  // Chapter 2's field. It is built the first time she goes there, while the picture is dark.
  let field: Crossing | null = null;
  let inField = false;
  const two = chapterTwoFrom(save.read('chapter2'));
  const passage = document.createElement('div');
  passage.className = 'passage';
  document.body.append(passage);
  function enterField(): void {
    if (field?.over) {
      field.remove();
      field = null;
      two.crossing = null;
    }
    const fresh = !field;
    field ??= new Crossing({ sound, input, foley, steps, frost, peckButton, hopButton, band, programme, musicTag, corner, remembered, recall, aspect: () => camera.aspect, test: params.test, moods: params.compare, wick: () => params.field || yard.wick.state === 'free', crow: () => sound.play('farCrow', farCrow), again: () => oncemore.start(), leave: () => comingBack.start(field!.over ? { lines: ['Home again,', 'tail last.'] } : yard.wick.state === 'free' ? null : { lines: ['And back again,', 'tail last.'] }) });
    if (fresh && two.crossing) field.resume(two.crossing);
    field.enter();
    field.warmUp(renderer);
    inField = true;
    document.body.classList.add('in-field');
  }
  /** She has finished Chapter 2 and come home, so there is a tale to tell. */
  let back = two.finished && !two.taleTold;
  const comeHome = (): void => {
    back = true;
    settleAt(layout.homecoming, layout.homecoming.heading);
  };
  const goingUnder = new Rescue(passage, enterField, wickLines.under);
  const comingBack = new Rescue(passage, () => {
    field!.exit();
    inField = false;
    document.body.classList.remove('in-field');
    // From the end of the chapter she comes home all the way, to hear about it. Otherwise only back through the fence.
    if (field!.over) comeHome();
    else settleAt(maude.motion.spot, 0);
  }, wickLines.back);
  const oncemore = new Rescue(passage, enterField, [{ lines: ['Once more,', 'from the fence.'] }]);
  // Carrying on in the field: the title gives way to it in the dark.
  const returning = new Rescue(passage, () => {
    title?.shot.skip();
    title?.garland.remove();
    enterField();
  }, [{ lines: ['Back into the corn,', 'where she left off.'] }]);
  const between = () => goingUnder.busy || comingBack.busy || oncemore.busy || returning.busy;
  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 200);

  let progress = chapterOneFrom(save.read('chapter1'));
  /** An earlier visit got past the opening, so this one carries on from there. */
  const resumed = progress.up;
  const backToTheField = resumed && two.there;
  // Set once she asks to start again, so that nothing is written after forgetting.
  let forgotten = false;
  const opening = params.opening && !resumed;
  if (opening) {
    const [x, , z] = layout.nest.position;
    maude.sitOn({ ...layout.seat, spot: { x, z } }, () => room.wobbles.potato.rock());
  }
  // The game's name hangs over the coop until the first tap. Then the camera comes in, and Reginald begins.
  const title = params.opening ? { garland: new Garland(document.body), shot: new TitleShot(doorway) } : null;
  document.body.classList.toggle('on-title', title !== null);
  const startAgain = title && resumed ? addStartAgain(document.body, () => {
    forgotten = true;
    save.clear();
    location.reload();
  }) : null;
  const walkHint = opening ? new WalkHint(document.body) : null;

  // The game opens on both of them, because he is about to crow. Tests start on Maude.
  const attention = new Attention(opening ? 1 : 0);
  const stage = { x: layout.reginald.position[0], z: layout.reginald.position[2] };
  const follow = new Follow(attention.between(maude.motion.spot, stage), 0.55, layout.view);
  const gossiping = new Attention(0, ROOST.reach);
  let stoodBack = 0;
  /** From 0 to 1: how far the camera has come to the Aunties' theatre. */
  let theatre = 0;
  /** And to the egg shelf. */
  let atShelf = 0;
  function follows(step: number): void {
    const { spot, velocity } = maude.motion;
    const seen = attention.between(spot, stage);
    stoodBack = gossiping.hold(seen, aunties.middle);
    follow.update(gossiping.between(seen, aunties.middle), velocity, step, ROOST.lift * stoodBack);
  }
  let distance = 1;
  const fogAt = { near: 1, far: 2, color: (room.scene.fog as THREE.Fog).color.clone() };

  function resize(): void {
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    distance = framingDistance({ ...CLOSE, fov: FOV, aspect: camera.aspect });
    // Fog starts past Maude, so the far walls soften and the night behind them goes blue.
    fogAt.near = distance + 1.5;
    fogAt.far = distance + 16;
  }

  /** The usual view from above, or the one out of the door, or somewhere between. */
  function placeCamera(): void {
    const back = distance * ROOST.back * stoodBack;
    const above = VIEW.clone().multiplyScalar(distance + back).add(follow.target);
    const fog = { ...fogAt, near: fogAt.near + back, far: fogAt.far + back };
    const usual = outlook.blend({ position: above, target: follow.target, fov: FOV, fog }, trail, camera.aspect);
    const shot = glance.blend(title?.shot.blend(usual, camera.aspect) ?? usual, camera.aspect);
    const seat = theatre * stoodBack;
    if (seat > 0) {
      const { from, at, ...frame } = THEATRE;
      shot.position = shot.position.clone().lerp(at.clone().addScaledVector(from, framingDistance({ ...frame, fov: FOV, aspect: camera.aspect })), seat);
      shot.target = shot.target.clone().lerp(at, seat);
    }
    if (atShelf > 0) {
      const { from, at, halfWidth, halfHeight } = SHELF;
      shot.position = shot.position.clone().lerp(at.clone().addScaledVector(from, framingDistance({ halfWidth, halfHeight, fov: FOV, aspect: camera.aspect })), atShelf);
      shot.target = shot.target.clone().lerp(at, atShelf);
    }
    camera.position.copy(shot.position);
    camera.fov = shot.fov;
    camera.updateProjectionMatrix();
    camera.lookAt(shot.target);
    Object.assign(room.scene.fog as THREE.Fog, shot.fog);
    // Up the screen stays up the screen, wherever the camera has turned to.
    const [dx, dz] = [shot.target.x - shot.position.x, shot.target.z - shot.position.z];
    const length = Math.hypot(dx, dz);
    up.x = dx / length;
    up.z = dz / length;
  }
  resize();
  new ResizeObserver(resize).observe(canvas);

  /** The tap itself wakes the sound, so the letters' rustle has to wait for it. */
  let pulledUp = false;
  const cue = new Cue(sound, () => reginald.crow(() => maude.getUp()));
  // Tests start him themselves, unless they ask for the opening.
  const invitation = !title ? null : new Invitation(sound, () => {
    title.garland.hoist();
    pulledUp = true;
    if (backToTheField) returning.start();
    else title.shot.enter();
    startAgain?.remove();
    document.body.classList.remove('on-title');
  }, resumed);
  // Tap him to see it again. Talking to him with a peck will replace this.
  onTap(canvas, ({ x, y }) => {
    if (openEgg.name) {
      openEgg.close();
      return;
    }
    const ray = new THREE.Raycaster();
    ray.setFromCamera(new THREE.Vector2((x / canvas.clientWidth) * 2 - 1, 1 - (y / canvas.clientHeight) * 2), camera);
    if (reginald.isUnder(ray)) cue.ask();
  });

  const speech = new THREE.Vector3();
  /** Hangs what somebody says above them. */
  function placeCard(paper: PaperCard, { words, speech: mouth, pose }: { words: CardText | null; speech: THREE.Vector3; pose: number }, calls = false): void {
    // In the dark only Reginald talks.
    if (rescue.busy) words = null;
    if (calls && words) {
      // Whoever calls after her is in the coop, behind the camera: the card comes in from the bottom, and points back there.
      paper.show(words);
      paper.place(canvas.clientWidth * 0.52, canvas.clientHeight - 14, -0.012);
      return;
    }
    speech.copy(mouth).project(camera);
    // Out of doors, the coop is behind the camera.
    const behind = speech.z > 1;
    paper.show(behind ? null : words);
    if (behind) return;
    // Shouting makes the card shake, in steps like everything else they do.
    const shake = words?.loud ? (pose % 2 ? 0.012 : -0.012) : 0;
    paper.place(((speech.x + 1) / 2) * canvas.clientWidth, ((1 - speech.y) / 2) * canvas.clientHeight, shake - 0.012);
  }

  // Draw everything once, seen or not. Otherwise the farm's first picture is made
  // while the door swings, and the game stops to wait for it.
  placeCamera();
  const unseen: THREE.Object3D[] = [];
  room.scene.traverse((object) => {
    if (object.frustumCulled) unseen.push(object);
    object.frustumCulled = false;
  });
  renderer.render(room.scene, camera);
  for (const object of unseen) object.frustumCulled = true;

  /** Puts her somewhere else at once, with the camera already there. */
  function settleAt(spot: Spot, heading: number): void {
    maude.stand(spot, heading);
    const still = { x: 0, z: 0 };
    trail.faceFarm();
    trail.update(spot, still, floorAt(spot), 60);
    follow.update(spot, still, 60);
    outlook.update(spot, 60);
  }

  let doorShut = true;

  // Carrying on: she wakes by the lantern's peg, warm, with everything as she left it.
  if (resumed) {
    yard.resume(progress);
    if (progress.told) aunties.resume(progress.noticed);
    if (two.taleTold) aunties.resumeTale();
    if (progress.lampLit) glance.skip();
    if (progress.door) {
      latch.fling();
      doorShut = false;
    }
    if (two.gate) {
      digging.clear('gate');
      dugSnow.update();
    }
    // Out in the field, the farm waits with her just inside the gate, where she went under.
    if (backToTheField) {
      settleAt({ x: underGate.x, z: underGate.z + 0.8 }, 0);
      maude.give(room.lantern.prop);
    } else {
      // With the tale still to come, she wakes where she can see it.
      if (back) settleAt(layout.homecoming, layout.homecoming.heading);
      else settleAt(yard.home.spot, yard.home.heading);
      if (progress.lantern) maude.bring(room.lantern.prop);
    }
  }

  let written = '';
  /** Writes down what has been done, if anything new has. */
  function keep(): void {
    if (forgotten) return;
    progress = further(progress, {
      ...yard.progress,
      up: maude.free,
      told: aunties.greeted,
      noticed: aunties.remarked,
      door: latch.opened,
      lantern: maude.holding === 'lantern' || room.lantern.prop.left,
    });
    // Until she is up there is nothing worth coming back to.
    const now = JSON.stringify(progress);
    two.gate ||= digging.isDug('gate');
    two.taleTold ||= aunties.told;
    if (field) {
      two.crossing = field.over ? null : field.progress();
      two.finished ||= field.over;
    }
    // From the creek she carries on at home.
    two.there = field ? inField && !field.over : backToTheField;
    const next = JSON.stringify([two, remembered.progress]);
    // Reading storage is too slow to do every frame.
    if (!progress.up || now + next === written) return;
    written = now + next;
    save.write('chapter1', progress);
    save.write('chapter2', two);
    save.write('mornings', remembered.progress);
  }

  let tick = 0;
  let frame = 0;
  let seconds = 0;
  let previous = performance.now();
  /** The one moment when a foot, or both after a hop, comes down: it sounds and, in snow, leaves its print. */
  function land(): void {
    const foot = footfall.update(maude.travelled);
    const bothFeet = maude.takeLanding();
    // In the air her legs go on, but nothing touches the ground.
    if (maude.airborne || (!foot && !bothFeet)) return;
    const { spot, heading } = maude.motion;
    const feet: Foot[] = bothFeet ? ['right', 'left'] : [foot!];
    const places = feet.map((which) => ({ which, at: footAt(spot, heading, which) }));
    const surface = maude.perch?.surface ?? surfaceAt(places[0].at);
    if (bothFeet) steps.touchDown(surface);
    else steps.land(surface);
    if (surface === 'snow') for (const { at, which } of places) tracks.press(at, heading, which);
  }

  /** Her foot has swept behind her: something flies, and out in the snow there is less of it. */
  function dig(): void {
    found = null;
    const kick = maude.takeKick();
    if (kick) {
      const surface = surfaceAt(kick.spot);
      const scratched = surface === 'snow' ? digging.scratch(kick.spot, kick.heading, maude.motion.spot) : null;
      const bare = digging.shape(kick.spot) < -EARTH;
      if (scratched) tracks.sweep(scratched.hollow.spot, scratched.hollow.radius);
      if (surface === 'snow' || surface === 'straw') spray.throw(kick, surface === 'straw' ? 'straw' : bare && !scratched ? 'earth' : 'snow');
      foley.play(surface === 'straw' ? 'straw' : surface !== 'snow' ? 'scratchBoards' : bare ? 'scratchEarth' : 'scratchSnow');
      if (scratched?.finished && !scratched.hollow.place) found = finds.turnUp(kick);
      dugSnow.update();
    }
  }

  /** The small noises that go with what has just happened. */
  function makeNoises(): void {
    foley.practise();
    const { holding, airborne } = maude;
    const { sitting } = maude.state();
    const did = maude.takePeck();
    if (did === 'nothing') {
      // Up on something, it is that thing she pecks at.
      if (maude.perch) knockOn(maude.perch.name);
      else foley.play(surfaceAt(maude.motion.spot) === 'snow' ? 'peckSnow' : 'peck');
    } else if (did === 'use' && maude.lastUsed === reginald) pecked = 'reginald';
    if (did === 'pickUp') foley.play(holding === 'lantern' ? 'lantern' : 'jar');
    if (did === 'putDown') foley.play(maude.lastHeld === 'lantern' ? 'lanternDown' : 'jar');
    ear.starts('flap', airborne);
    ear.starts('settle', sitting);
    ear.starts('clonk', latch.clonking);
    ear.starts('latch', latch.opened);
    ear.starts('hinge', latch.opened);
    ear.starts('creak', yard.lamp.creaking);
    ear.starts('hang', yard.lamp.filled);
    ear.starts('light', yard.lamp.lit);
    ear.starts('prints', yard.prints.count > 0);
    ear.starts('tink', yard.wick.tinking);
    ear.starts('rake', yard.washing.unmasked);
    ear.starts('slump', yard.hood.warm);
    if (pulledUp && sound.awake) {
      pulledUp = false;
      foley.play('hoist');
    }
    for (const [who, words] of [['reginald', reginald.words], ['soot', yard.soot.words], ['wick', yard.wick.words], ['aunties', aunties.words]] as const) {
      if (ear.changes(who, words) && words) foley.play('card');
    }
    if (ear.changes('end', chapterEnd.showing) && chapterEnd.showing) foley.play('slip');
  }

  /** Moves everything on by a moment, without drawing it. */
  function play(step: number): void {
    seconds += step;
    maude.watch(reginald.performing ? { spot: stage, loud: reginald.words?.loud ?? false } : null);
    const peck = input.takePeck();
    const hop = input.takeHop();
    const still = rescue.busy || between();
    const stick = still ? { x: 0, y: 0 } : input.push();
    const push = steer.read(stick, up);
    for (const trifle of trifles) trifle.update(maude.motion.spot);
    pecked = null;
    maude.update(push, step, peck && !still, hop && !still, input.peckHeld && !still);
    dig();
    digging.update(step);
    spray.update(step);
    finds.update(step);
    makeNoises();
    if (title && !title.shot.over) {
      invitation?.update();
      title.garland.update(step);
      title.shot.update(step);
      if (title.shot.over && !resumed) cue.ask();
    }
    cue.update(step);
    const outsideStill = title?.shot.amount ?? 0;
    const showing = reginald.performing || cue.waiting || outsideStill > 0;
    attention.turn(showing, step);
    // The silence after his crow is the joke, so the music waits for him to finish.
    // It does the same for Soot, who has been asked to speak up and won't.
    // In Maude's old nest box there is nothing to play.
    band.update(showing || yard.soot.talking || aunties.hushed, warmth.value);
    theatre = THREE.MathUtils.damp(theatre, aunties.telling ? 1 : 0, 3.5, step);
    if (theatre < 0.002) theatre = 0;
    const toShelf = Math.hypot(maude.motion.spot.x - shelf.spot.x, maude.motion.spot.z - shelf.spot.z) < SHELF.reach && !showing && !aunties.addressing;
    atShelf = THREE.MathUtils.damp(atShelf, toShelf ? 1 : 0, 3.5, step);
    if (atShelf < 0.002) atShelf = 0;
    gossiping.turn((aunties.addressing || aunties.hushed) && !showing, step);
    follows(step);
    latch.update(step, maude.motion.spot);
    const { on, sitting } = maude.state();
    const outside = maude.motion.spot.z < layout.door.position[2];
    const lanternIn = maude.holding !== 'lantern' && room.lantern.prop.spot.z > layout.door.position[2];
    programme.update(outside ? (yard.lamp.lit ? 'porch' : 'yard') : 'coop', step);
    musicTag.update();
    if (doorShut && latch.opened) outlook.reveal();
    doorShut = !latch.opened;
    room.farm.openDoor(latch.gap);
    eggs.update(maude.motion.spot, step);
    if (eggs.wantsDigging) (eggHint ??= new ScratchHint(document.body)).say();
    else eggHint?.update(false, step);
    shelf.update(maude.motion.spot, step);
    yard.update({ maude: maude.motion.spot, heading: maude.motion.heading, holding: maude.holding, lantern: room.lantern.prop, pecked, found, seat: sitting ? on : null, away: rescue.busy }, step, params.test ? 1 : flicker(seconds * 1.1 + 80));
    if (!rescue.busy) warmth.update(yard.air, step);
    if (warmth.frozen && !between()) rescue.start(!lanternIn ? null : room.lantern.prop.left ? 'left' : 'hanging');
    rescue.update(step);
    if (params.opening && maude.free && !showing) aunties.greet();
    aunties.update(maude.motion.spot, {
      holding: maude.holding, clonk: latch.clonking, doorOpen: latch.opened, on, sitting, outside, lanternIn, pecked, chatter: reginald.talking,
      warmth: warmth.value, lampLit: yard.lamp.lit, moth: yard.wick.state === 'free' && maude.holding === 'lantern', busy: showing || rescue.busy, loud: reginald.words?.loud, rescued: rescue.busy, tale: back && !between(), egg: remembered.tucked.length > 0, windows: shelf.lit,
    }, step);
    // Out of doors with the camera down there, nobody sees them.
    aunties.group.visible = !outside || outlook.amount < 1;
    puff.update(warmth.chill, step);
    frost.update(warmth.chill);
    if (yard.lamp.lit) glance.start();
    glance.update(step);
    chapterEnd.update(yard.atTheGate && !between(), maude.holding !== 'lantern' ? 'dark' : digging.isDug('gate') ? 'open' : 'buried', step);
    outlook.update(maude.motion.spot, step, trail.looksHome);
    // Held upright, the picture is too narrow to have the cat on the truck in it by itself.
    const cat = camera.aspect < 1 ? yard.soot.view(maude.motion.spot, trail.turn) : null;
    trail.update(maude.motion.spot, maude.motion.velocity, floorAt(maude.motion.spot), step, outlook.amount === 1 && glance.amount === 0 && !rescue.busy, yard.washing.onStage ? yard.washing.view : cat);
    if (outlook.amount === 0) trail.faceFarm();
    // Not yet lifted off when the camera has only just begun to turn away from it.
    const looksIn = Math.max(outlook.amount, outsideStill);
    coopOutside.update(outsideStill > 0 || Math.cos(trail.turn) < 0.98, Math.min(1, (1 - looksIn) * 2.2));
    // The moon goes round with the camera, or everything would be black when it looks home.
    room.moon.position.copy(moonAt).applyAxisAngle(THREE.Object3D.DEFAULT_UP, outsideStill > 0 ? Math.PI * outsideStill : trail.turn * outlook.amount);
    tracks.update(maude.motion.spot, maude.motion.heading);
    land();
    placeCamera();
    // Test mode holds the flame still, so screenshots can be compared.
    room.lamp.setLevel(params.test ? 1 : flicker(seconds));
    // The lantern has its own flame, so it never flickers in step with the lamp.
    room.lantern.flame.setLevel(params.test ? 1 : flicker(seconds * 1.3 + 40));
    reginald.lampLit = yard.lamp.lit;
    reginald.update(step);
    for (const wobble of Object.values(room.wobbles)) wobble.update(step);
    // The Aunties go first: with the camera on them, the slip would lie across Maude.
    walkHint?.update(maude.free && !aunties.addressing, maude.travelled, step);
    placeCard(card, reginald);
    placeCard(sootCard, yard.soot);
    placeCard(wickCard, yard.wick);
    placeCard(auntieCard, aunties, aunties.calling);
    peckButton.invite(maude.inReach !== null || maude.atFixture);
    hopButton.invite(maude.hopInReach(push) !== null);
    beckon.update(maude, camera, step);
    clonk.update(latch.clonking, latchAt, camera);
    creak.update(yard.lamp.creaking, yard.lamp.above, camera);
    tink.update(yard.wick.tinking, yard.wick.speech, camera);
  }
  /** The field and the farm take turns: whichever she is not in stands still. */
  function advance(step: number): void {
    // While she looks into an egg, everything else waits, the Owl as well.
    if (openEgg.name) {
      const [peck, hop] = [input.takePeck(), input.takeHop()];
      if (peck || hop) openEgg.close();
      openEgg.update(step, camera.aspect);
      // She has it from the moment it opens, even if the page is shut while it is open.
      keep();
      return;
    }
    if (inField) field!.play(step, between());
    else play(step);
    goingUnder.update(step);
    comingBack.update(step);
    oncemore.update(step);
    returning.update(step);
    keep();
  }
  if (params.field || (backToTheField && !title)) enterField();
  if (params.home) comeHome();
  if (params.eggs) {
    for (const { name } of mornings) remembered.find(name);
    settleAt(layout.homecoming, 0.9);
  }
  let paused = false;
  /** Pictures a test has asked for. While it plays by itself, nothing else is drawn, as drawing is what takes the time. */
  let wanted = 0;
  renderer.setAnimationLoop((now: number) => {
    if (!paused) advance(frameSeconds(now, previous));
    previous = now;
    tick += 1;
    if (paused ? wanted === 0 : params.test && frame > 6 && tick % TEST_DRAW_EVERY !== 0) return;
    wanted = Math.max(0, wanted - 1);
    if (openEgg.name) renderer.render(openEgg.scene, openEgg.camera);
    else if (inField) renderer.render(field!.scene, field!.camera);
    else renderer.render(room.scene, camera);
    frame += 1;
  });

  if (params.debug) {
    const debug = document.querySelector<HTMLElement>('#debug')!;
    debug.hidden = false;
    const report = () => (debug.textContent = `Drawing with ${backend === 'webgpu' ? 'WebGPU' : 'WebGL 2'}. ${sound.report}`);
    report();
    setInterval(report, 500);
  }

  if (params.test) {
    const state = (): GameState => {
      const fog = room.scene.fog as THREE.Fog;
      const { x, y, z } = camera.position;
      const onScreen = maude.puppet.root.position.clone().add(new THREE.Vector3(0, 0.45, 0)).project(camera);
      const { light } = room.lamp;
      const lantern = room.lantern.group.position;
      return {
        ready: frame > 0,
        room: maude.motion.spot.z < doorway.z ? 'yard' : 'coop',
        backend,
        frame,
        camera: { x, y, z },
        maudeOnScreen: { x: onScreen.x, y: onScreen.y },
        lamp: { x: light.position.x, y: light.position.y, z: light.position.z, intensity: light.intensity },
        lantern: { x: lantern.x, y: lantern.y, z: lantern.z, intensity: room.lantern.flame.light.intensity },
        maude: maude.state(),
        footprints: tracks.count,
        digging: { hollows: digging.hollows.length, down: -digging.standing(maude.motion.spot), found: finds.found, flying: spray.count },
        title: title?.shot.amount ?? 0,
        looksHome: trail.looksHome,
        steps: { style: steps.style.id, heard: steps.heard, landings: steps.landings, last: steps.last },
        door: { open: latch.clear, angle: latch.angle, outlook: outlook.amount },
        fog: { near: fog.near, far: fog.far },
        reginald: { beat: reginald.beat, pose: reginald.pose, words: reginald.words?.lines.slice() ?? [], heard: reginald.heard },
        aunties: { speaker: aunties.speaker, words: aunties.words?.lines.slice() ?? [] },
        music: { place: programme.place, tune: band.ready, playing: band.playing },
        noises: [...foley.heard],
        warmth: warmth.value,
        rescues: rescue.times,
        mornings: { open: openEgg.name, ready: openEgg.ready, ...remembered.progress, lit: shelf.lit },
        yard: { oilSeen: yard.jar.seen, hood: yard.hood.warmth, soot: yard.soot.state, lamp: yard.lamp.lit ? 'lit' : yard.lamp.filled ? 'filled' : 'empty', prints: yard.prints.count, ended: chapterEnd.showing, words: yard.soot.words?.lines.slice() ?? [] },
        monster: { size: yard.washing.thrown.size, unmasked: yard.washing.unmasked, hen: yard.washing.hers.size, giant: yard.washing.giant },
        wick: { state: yard.wick.state, words: yard.wick.words?.lines.slice() ?? [], x: yard.wick.group.position.x, z: yard.wick.group.position.z },
      };
    };
    const enterNow = (): void => {
      title?.shot.skip();
      title?.garland.remove();
      document.body.classList.remove('on-title');
    };
    const holdCrow = (at: number): void => {
      enterNow();
      reginald.hold(at);
      // Long enough for the camera to be there already, so a slow machine need not wait.
      attention.turn(true, 60);
      follow.update(attention.between(maude.motion.spot, stage), maude.motion.velocity, 60);
    };
    const stand = (x: number, z: number, heading: number): void => {
      latch.fling();
      settleAt({ x, z }, heading);
    };
    const skip = (time: number): void => {
      for (let left = time; left > 0; left -= 1 / 60) advance(1 / 60);
    };
    const holdRise = (at: number): void => {
      enterNow();
      maude.holdRise(at);
      attention.turn(false, 60);
      follow.update(maude.motion.spot, maude.motion.velocity, 60);
    };
    exposeGame({ state, recall: (name) => recall(name, true), comeHome, greet: () => aunties.greet(), crow: () => reginald.crow(() => maude.getUp()), holdCrow, holdRise, skip, stand,
      field: () => (inField ? field!.state() : null), standInField: (x, z) => field!.stand({ x, z }), pause: (on) => (paused = on), draw: () => (wanted = 2) });
  }
}

/** For choosing between the two versions of art rule 2 on a real device. */
function addCompareButton(parent: HTMLElement, maude: Hen): void {
  const button = document.createElement('button');
  button.className = 'tag farm-only';
  const label = () => (button.textContent = maude.stepsPosition ? 'Movement: stepped' : 'Movement: smooth');
  button.addEventListener('click', () => {
    maude.stepsPosition = !maude.stepsPosition;
    label();
    // Otherwise the space bar would press it again.
    button.blur();
  });
  label();
  parent.append(button);
  paperBehind(button, 'slip');
}

start().catch((error: unknown) => {
  console.error(error);
  const message = document.querySelector<HTMLElement>('#message')!;
  message.hidden = false;
  message.textContent = `The night would not load: ${error instanceof Error ? error.message : String(error)}`;
});
