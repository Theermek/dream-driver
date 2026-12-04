// Сцена заезда: физика машины на Matter, трасса, ящики, финиш. Правила — в src/logic.
import Phaser from 'phaser';
import { CONTROLS, PHYSICS, SCENE_DECOR, TANK, TRACK, VIEW } from '../config';
import { burnFuel, tankCapacity } from '../logic/fuel';
import { checkRunEnd } from '../logic/run';
import { buildTrack, groundHeightAt } from '../logic/track';
import type { InputState, RunTimers, TrackData } from '../logic/types';
import { readScenePalette, type ScenePalette } from '../render/palette';
import {
  RACE_EVENTS,
  RACE_SCENE_KEY,
  type RaceEnd,
  type RaceSceneApi,
  type RaceStartData,
  type RaceTick,
} from './contract';

type Body = MatterJS.BodyType;

const ppm = TRACK.pxPerMeter;
const toPxX = (xM: number) => xM * ppm;
const toPxY = (yM: number) => TRACK.baseYPx - yM * ppm;
const CRATE_LABEL = 'crate';

export class RaceScene extends Phaser.Scene implements RaceSceneApi {
  private startData: RaceStartData = { tankLevel: TANK.minLevel };
  private colors!: ScenePalette;
  private track!: TrackData;

  private chassis!: Body;
  private wheels: Body[] = [];
  private carView!: Phaser.GameObjects.Container;
  private wheelViews: Phaser.GameObjects.Container[] = [];

  private gasKeys: Phaser.Input.Keyboard.Key[] = [];
  private brakeKeys: Phaser.Input.Keyboard.Key[] = [];
  private touch: InputState = { gas: false, brake: false };

  private capacityL = 0;
  private fuelL = 0;
  private distanceM = 0;
  private timers: RunTimers = { flipSec: 0, stallSec: 0 };
  private prevPos = { x: 0, y: 0 };
  private ended = false;

  constructor() {
    super(RACE_SCENE_KEY);
  }

  init(data: Partial<RaceStartData>): void {
    this.startData = { tankLevel: data.tankLevel ?? this.startData.tankLevel };
    this.capacityL = tankCapacity(this.startData.tankLevel);
    this.fuelL = this.capacityL;
    this.distanceM = 0;
    this.timers = { flipSec: 0, stallSec: 0 };
    this.ended = false;
    this.touch = { gas: false, brake: false };
    this.wheels = [];
    this.wheelViews = [];
  }

  create(): void {
    this.colors = readScenePalette();
    this.track = buildTrack();
    this.matter.world.setGravity(0, PHYSICS.gravityY);

    this.drawSky();
    this.drawFarHills();
    this.createGround();
    this.drawFinish();
    this.createCrates();
    this.createCar();
    this.setupInput();
    this.setupCamera();
    // Мир Matter пересоздаётся при scene.restart, вместе с ним уходит и этот слушатель.
    this.matter.world.on(Phaser.Physics.Matter.Events.BEFORE_UPDATE, (e: { delta: number }) =>
      this.physicsStep(e.delta),
    );
    this.matter.world.on(
      Phaser.Physics.Matter.Events.COLLISION_START,
      (e: Phaser.Types.Physics.Matter.MatterCollisionData & { pairs: { bodyA: Body; bodyB: Body }[] }) => {
        for (const { bodyA, bodyB } of e.pairs) {
          if (bodyA.label === CRATE_LABEL && this.wheels.includes(bodyB)) this.ramCrate(bodyA);
          else if (bodyB.label === CRATE_LABEL && this.wheels.includes(bodyA)) this.ramCrate(bodyB);
        }
      },
    );
  }

  setTouchInput(input: InputState): void {
    this.touch = { ...input };
  }

  update(): void {
    this.syncViews();
    const tick: RaceTick = { distanceM: this.distanceM, fuelL: this.fuelL, capacityL: this.capacityL };
    this.events.emit(RACE_EVENTS.tick, tick);
  }

  /**
   * Один шаг физики Matter (фиксированный, ~16.7 мс). Управление, расход и условия конца заезда
   * считаются здесь, а не в update(): иначе на 60 и 120 Гц машина ехала бы по-разному.
   */
  private physicsStep(deltaMs: number): void {
    const dtSec = deltaMs / 1000;
    this.drive(this.readInput(), dtSec);

    const pos = this.chassis.position;
    const speedMps = dtSec > 0 ? Math.hypot(pos.x - this.prevPos.x, pos.y - this.prevPos.y) / ppm / dtSec : 0;
    this.prevPos = { x: pos.x, y: pos.y };
    this.distanceM = Math.max(this.distanceM, pos.x / ppm - TRACK.startXM);

    if (this.ended) return;
    const check = checkRunEnd(
      this.timers,
      {
        distanceM: this.distanceM,
        fuelL: this.fuelL,
        speedMps,
        angleDeg: Phaser.Math.RadToDeg(this.chassis.angle),
      },
      dtSec,
    );
    this.timers = check.timers;
    if (check.outcome) {
      this.ended = true;
      const end: RaceEnd = { distanceM: this.distanceM, outcome: check.outcome };
      this.events.emit(RACE_EVENTS.end, end);
    }
  }

  /** Удар колесом: ящик отлетает и больше не сталкивается с машиной, машина немного теряет скорость. */
  private ramCrate(crate: Body): void {
    const Body = this.matter.body;
    const cat = PHYSICS.categories;
    crate.collisionFilter.mask = cat.world | cat.crate;
    const v = this.chassis.velocity;
    Body.setVelocity(crate, { x: v.x * PHYSICS.crateKickFactor, y: -PHYSICS.crateKickUp });
    for (const part of [this.chassis, ...this.wheels]) {
      Body.setVelocity(part, { x: part.velocity.x * PHYSICS.crateHitSlowdown, y: part.velocity.y });
    }
  }

  private readInput(): InputState {
    if (this.ended) return { gas: false, brake: false };
    return {
      gas: this.touch.gas || this.gasKeys.some((k) => k.isDown),
      brake: this.touch.brake || this.brakeKeys.some((k) => k.isDown),
    };
  }

  private drive(input: InputState, dtSec: number): void {
    const Body = this.matter.body;
    const car = PHYSICS.car;
    const canGas = input.gas && this.fuelL > 0;
    this.fuelL = burnFuel(this.fuelL, dtSec, canGas);

    // Тормоз с топливом — тормозит и даёт задний ход; без топлива — только гасит вращение колёс.
    const hasFuel = this.fuelL > 0;
    const brakeTarget = hasFuel ? -car.motorSpeed * car.reverseFactor : 0;
    const target = canGas ? car.motorSpeed : input.brake ? brakeTarget : null;
    if (target !== null) {
      for (const w of this.wheels) {
        Body.setAngularVelocity(w, w.angularVelocity + (target - w.angularVelocity) * car.motorAccel);
      }
    }

    const tilt = (input.brake ? 1 : 0) - (input.gas ? 1 : 0);
    if (tilt !== 0 && !this.isGrounded()) {
      const av = Phaser.Math.Clamp(
        this.chassis.angularVelocity + tilt * car.airTiltSpeed,
        -car.airTiltMax,
        car.airTiltMax,
      );
      Body.setAngularVelocity(this.chassis, av);
    }
  }

  private isGrounded(): boolean {
    const r = PHYSICS.car.wheelRadius;
    return this.wheels.some((w) => {
      const groundY = toPxY(groundHeightAt(this.track, w.position.x / ppm));
      return groundY - (w.position.y + r) < PHYSICS.car.groundedTolerancePx;
    });
  }

  private syncViews(): void {
    this.carView.setPosition(this.chassis.position.x, this.chassis.position.y);
    this.carView.setRotation(this.chassis.angle);
    this.wheels.forEach((w, i) => {
      this.wheelViews[i].setPosition(w.position.x, w.position.y);
      this.wheelViews[i].setRotation(w.angle);
    });
  }

  private drawSky(): void {
    const c = this.colors;
    const sky = this.add.graphics().setScrollFactor(0);
    sky.fillGradientStyle(c.sky, c.sky, c['sky-horizon'], c['sky-horizon'], 1);
    sky.fillRect(0, 0, VIEW.width, VIEW.height);

    const rnd = new Phaser.Math.RandomDataGenerator([SCENE_DECOR.starsSeed]);
    const [rMin, rMax] = SCENE_DECOR.starRadius;
    sky.fillStyle(c.stars, 1);
    for (let i = 0; i < SCENE_DECOR.starsCount; i++) {
      sky.fillCircle(rnd.between(0, VIEW.width), rnd.between(0, SCENE_DECOR.starsMaxY), rnd.realInRange(rMin, rMax));
    }

    const m = SCENE_DECOR.moon;
    sky.fillStyle(c.moon, 1);
    sky.fillCircle(m.x, m.y, m.r);
    // «Укус» луны — цветом градиента неба на этой высоте, чтобы не было видно круга.
    const t = (m.y + m.biteDy) / VIEW.height;
    const from = Phaser.Display.Color.IntegerToColor(c.sky);
    const to = Phaser.Display.Color.IntegerToColor(c['sky-horizon']);
    const bite = Phaser.Display.Color.Interpolate.ColorWithColor(from, to, 1, t);
    sky.fillStyle(Phaser.Display.Color.GetColor(bite.r, bite.g, bite.b), 1);
    sky.fillCircle(m.x + m.biteDx, m.y + m.biteDy, m.r);
  }

  private drawFarHills(): void {
    const h = SCENE_DECOR.farHills;
    const width = toPxX(TRACK.lengthM + TRACK.flatFinishM) * h.scrollFactor + VIEW.width;
    const top = TRACK.baseYPx - h.topOffsetPx;
    const pts: Phaser.Types.Math.Vector2Like[] = [{ x: 0, y: TRACK.baseYPx + TRACK.depthBelowPx }];
    for (let x = 0; x <= width; x += TRACK.segmentM * ppm) {
      pts.push({ x, y: top + h.amplitudePx * Math.sin((2 * Math.PI * x) / h.wavelengthPx) });
    }
    pts.push({ x: width, y: TRACK.baseYPx + TRACK.depthBelowPx });
    this.add.graphics().setScrollFactor(h.scrollFactor).fillStyle(this.colors['hills-far'], 1).fillPoints(pts, true);
  }

  private createGround(): void {
    const pts = this.track.points.map((p) => ({ x: toPxX(p.x), y: toPxY(p.y) }));
    const last = pts[pts.length - 1];
    const bottom = TRACK.baseYPx + TRACK.depthBelowPx;

    const g = this.add.graphics();
    g.fillStyle(this.colors.ground, 1);
    g.fillPoints([{ x: pts[0].x, y: bottom }, ...pts, { x: last.x, y: bottom }], true);
    g.lineStyle(SCENE_DECOR.groundEdgeWidth, this.colors['ground-edge'], 1);
    g.strokePoints(pts, false);

    const t = TRACK.groundThicknessPx;
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1];
      const b = pts[i];
      const len = Math.hypot(b.x - a.x, b.y - a.y);
      const nx = -(b.y - a.y) / len;
      const ny = (b.x - a.x) / len;
      this.matter.add.rectangle((a.x + b.x) / 2 + (nx * t) / 2, (a.y + b.y) / 2 + (ny * t) / 2, len + TRACK.segmentOverlapPx, t, {
        isStatic: true,
        angle: Math.atan2(b.y - a.y, b.x - a.x),
        friction: PHYSICS.groundFriction,
        label: 'ground',
      });
    }
    // Стены по краям трассы, чтобы машина не уезжала за мир.
    const wallH = TRACK.heightAbovePx + TRACK.depthBelowPx;
    this.matter.add.rectangle(-t / 2, TRACK.baseYPx - TRACK.heightAbovePx + wallH / 2, t, wallH, { isStatic: true });
    this.matter.add.rectangle(last.x + t / 2, TRACK.baseYPx - TRACK.heightAbovePx + wallH / 2, t, wallH, { isStatic: true });
  }

  private drawFinish(): void {
    const f = SCENE_DECOR.flag;
    const xM = TRACK.startXM + this.track.finishM;
    const x = toPxX(xM);
    const y = toPxY(groundHeightAt(this.track, xM));
    const g = this.add.graphics();
    g.fillStyle(this.colors['flag-pole'], 1);
    g.fillRect(x - f.poleWidth / 2, y - f.poleHeight, f.poleWidth, f.poleHeight);
    g.fillStyle(this.colors.flag, 1);
    g.fillTriangle(x, y - f.poleHeight, x + f.clothW, y - f.poleHeight + f.clothH / 2, x, y - f.poleHeight + f.clothH);
  }

  private createCrates(): void {
    const size = TRACK.crateSizeM * ppm;
    for (const crate of this.track.crates) {
      const x = toPxX(crate.xM);
      const groundY = toPxY(groundHeightAt(this.track, crate.xM));
      for (let i = 0; i < crate.stack; i++) {
        const rect = this.add
          .rectangle(x, groundY - size / 2 - i * size, size, size, this.colors.crate)
          .setStrokeStyle(SCENE_DECOR.crateEdgeWidth, this.colors['crate-edge']);
        this.matter.add.gameObject(rect, {
          density: PHYSICS.crateDensity,
          friction: PHYSICS.crateFriction,
          label: CRATE_LABEL,
          collisionFilter: {
            group: 0,
            category: PHYSICS.categories.crate,
            mask: PHYSICS.categories.world | PHYSICS.categories.crate | PHYSICS.categories.car,
          },
        });
      }
    }
  }

  private createCar(): void {
    const Bodies = this.matter.bodies;
    const Body = this.matter.body;
    const car = PHYSICS.car;
    const decor = SCENE_DECOR.car;
    const c = this.colors;

    const x = toPxX(TRACK.startXM);
    const y = toPxY(groundHeightAt(this.track, TRACK.startXM)) - TRACK.startDropPx;
    const group = Body.nextGroup(true);

    const base = Bodies.rectangle(x, y, car.chassisW, car.chassisH, { density: car.chassisDensity });
    const cabin = Bodies.rectangle(
      x + decor.cabinOffsetX,
      y - car.chassisH / 2 - car.cabinH / 2,
      car.cabinW,
      car.cabinH,
      { density: car.chassisDensity },
    );
    const cat = PHYSICS.categories;
    this.chassis = Body.create({
      parts: [base, cabin],
      collisionFilter: { group, category: cat.car, mask: cat.world },
    });
    this.matter.world.add(this.chassis);

    // Смещения частей относительно центра масс — чтобы картинка совпадала с телом.
    const com = this.chassis.position;
    const baseOff = { x: base.position.x - com.x, y: base.position.y - com.y };
    const cabinOff = { x: cabin.position.x - com.x, y: cabin.position.y - com.y };
    const g = this.add.graphics();
    g.fillStyle(c['car-cabin'], 1);
    g.fillRoundedRect(cabinOff.x - car.cabinW / 2, cabinOff.y - car.cabinH / 2, car.cabinW, car.cabinH + decor.windowInset, decor.windowInset);
    g.fillStyle(c['car-window'], 1);
    g.fillRoundedRect(
      cabinOff.x - car.cabinW / 2 + decor.windowInset,
      cabinOff.y - car.cabinH / 2 + decor.windowInset / 2,
      car.cabinW - decor.windowInset * 2,
      car.cabinH - decor.windowInset,
      decor.windowInset / 2,
    );
    g.fillStyle(c['car-body'], 1);
    g.fillRoundedRect(baseOff.x - car.chassisW / 2, baseOff.y - car.chassisH / 2, car.chassisW, car.chassisH, decor.windowInset);
    // Машина рисуется поверх ящиков: корпус с ними не сталкивается и проходит «над» ними.
    this.carView = this.add.container(com.x, com.y, [g]).setDepth(1);

    for (const side of [-1, 1]) {
      const mount = { x: baseOff.x + side * car.wheelOffsetX, y: baseOff.y + car.wheelOffsetY };
      const wheel = Bodies.circle(com.x + mount.x, com.y + mount.y, car.wheelRadius, {
        friction: car.wheelFriction,
        density: car.wheelDensity,
        collisionFilter: { group, category: cat.car, mask: cat.world | cat.crate },
      });
      this.matter.world.add(wheel);
      this.matter.add.constraint(this.chassis, wheel, 0, car.suspensionStiffness, {
        pointA: mount,
        damping: car.suspensionDamping,
      });
      this.wheels.push(wheel);

      const wg = this.add.graphics();
      wg.fillStyle(c.wheel, 1).fillCircle(0, 0, car.wheelRadius);
      wg.fillStyle(c['wheel-hub'], 1).fillCircle(0, 0, car.wheelRadius * decor.hubRatio);
      const hubR = car.wheelRadius * decor.hubRatio;
      wg.fillStyle(c.wheel, 1).fillCircle(hubR * decor.markOffset, 0, hubR * decor.markRatio);
      this.wheelViews.push(this.add.container(wheel.position.x, wheel.position.y, [wg]).setDepth(1));
    }
    this.prevPos = { x: com.x, y: com.y };
  }

  private setupInput(): void {
    const kb = this.input.keyboard;
    if (!kb) return;
    const keys = (names: readonly string[]) =>
      names.map((n) => kb.addKey(Phaser.Input.Keyboard.KeyCodes[n as keyof typeof Phaser.Input.Keyboard.KeyCodes]));
    this.gasKeys = keys(CONTROLS.gas);
    this.brakeKeys = keys(CONTROLS.brake);
    for (const key of keys(CONTROLS.restart)) {
      key.on('down', () => {
        if (!this.ended) this.scene.restart(this.startData);
      });
    }
  }

  private setupCamera(): void {
    const cam = this.cameras.main;
    cam.setBounds(
      0,
      TRACK.baseYPx - TRACK.heightAbovePx,
      toPxX(TRACK.lengthM + TRACK.flatFinishM),
      TRACK.heightAbovePx + TRACK.depthBelowPx,
    );
    cam.startFollow(this.carView, false, PHYSICS.cameraLerp, PHYSICS.cameraLerp);
    cam.setFollowOffset(-(0.5 - PHYSICS.cameraOffsetX) * VIEW.width, 0);
  }
}
