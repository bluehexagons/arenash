// SPDX-License-Identifier: Apache-2.0

import { mat3, mat4, vec2, vec3 } from 'gl-matrix'
import { models } from './assets/models'
import { BashError, FileStream, Lexer, Parser, ReadWriter, Scanner, Script } from './bash'

Object.assign(window, { BashError, ReadWriter, Scanner, Lexer, FileStream, Script, Parser })

interface PrimaryShell {
  stdout: ReadWriter
  saveHistory(): void
}

;(function () {
  let dbgWait = []
  let dbg = (...args) => {
    dbgWait.push(args)
  }
  let setPrimary: (shell: PrimaryShell) => void
  let canvas = document.createElement('canvas')
  let ctx = canvas.getContext('2d')
  let mp = vec3.create()
  // let ma = 0
  let mn = [1, 0]
  let map = function (o) {
    if (!o) {
      return new Map()
    }
    let keys = Object.keys(o)
    let m = new Map()
    for (let key of keys) {
      m.set(key, o[key])
    }
    return m
  }
  let defaults = map({
    M1: 'shoot',
    M3: 'secondary',
    w: 'up',
    a: 'left',
    s: 'down',
    d: 'right',
    '1': 0,
    '2': 1,
    '3': 2,
    z: 3,
    x: 4,
    c: 5,
    r: 'reload',
    q: 'swap',
    e: 'use',
    f: 'activate',
    f1: 'guide',
    ' ': 'hand',
    '`': 'console',
    enter: 'console',
    escape: 'menu',
  })
  let bindings = new Map(defaults)
  let boundKeys = new Map()
  let updateKeyDescriptions = function () {
    boundKeys.clear()
    let entries = bindings.entries()
    for (let entry of entries) {
      if (boundKeys.has(entry[1])) {
        boundKeys.set(entry[1], boundKeys.get(entry[1]) + '/' + entry[0])
      } else {
        boundKeys.set(entry[1], entry[0])
      }
    }
  }
  updateKeyDescriptions()
  let pressed = new Map()
  let held = new Map()
  let released = new Map()
  let undef = 'undefined'
  const framerate = 60
  const frameMsTime = 1000 / framerate
  const frameTime = 1 / framerate
  let mouseNames = { 0: 'M1', 1: 'M2', 2: 'M3' }
  let needsReset = []
  let collisionMasks = {
    player: 1 << 0,
    shield: 1 << 1,
    enemy: 1 << 2,
  }
  let hulls = {}
  let resetInput = function () {
    let i = needsReset.length
    let key
    while (i--) {
      key = needsReset[i]
      pressed.set(key, false)
      released.set(key, false)
    }
    needsReset.length = 0
  }
  let segIntersection2 = (function () {
    let b = vec2.create()
    let c = vec2.create()
    let d = vec2.create()
    return function (out, a1, a2, b1, b2) {
      let bXd, t, u
      vec2.subtract(b, a2, a1)
      vec2.subtract(d, b2, b1)
      bXd = crossVal(b, d)

      if (bXd === 0) {
        return false
      }
      vec2.subtract(c, b1, a1)

      t = (c[0] * d[1] - c[1] * d[0]) / bXd
      if (t < 0 || t > 1) {
        return false
      }
      u = (c[0] * b[1] - c[1] * b[0]) / bXd
      if (u < 0 || u > 1) {
        return false
      }
      out[0] = a1[0] + t * b[0]
      out[1] = a1[1] + t * b[1]
      return true
    }
  })()
  let segIntersection = (function () {
    let s1 = vec2.create()
    let s2 = vec2.create()
    let s3 = vec2.create()
    return function (out, a1, a2, b1, b2) {
      let s, t, s2Xs1i
      s1[0] = a2[0] - a1[0]
      s1[1] = a2[1] - a1[1]
      s2[0] = b2[0] - b1[0]
      s2[1] = b2[1] - b1[1]
      s3[0] = a1[0] - b1[0]
      s3[1] = a1[1] - b1[1]
      // vec2.subtract(s1, a2, a1)
      // vec2.subtract(s2, b2, b1)
      // vec2.subtract(s3, a1, b1)

      s2Xs1i = 1 / (-s2[0] * s1[1] + s1[0] * s2[1])

      s = (s1[0] * s3[1] - s1[1] * s3[0]) * s2Xs1i

      if (s < 0 || s > 1) {
        return false
      }

      t = (s2[0] * s3[1] - s2[1] * s3[0]) * s2Xs1i

      if (t >= 0 && t <= 1) {
        // Collision detected
        out[0] = a1[0] + t * s1[0]
        out[1] = a1[1] + t * s1[1]
        return true
      }

      return false // No collision
    }
  })()
  /* test code
    a = vec2.create()
    test = function (f, arr) { return arr[0] === f(a, arr[1], arr[2], arr[3], arr[4]); }
    success = [true, [0, 0], [1, 1], [0, 1], [1, 0]]
    fail = [false, [0, 0], [1, 1], [0, 1], [1, 2]]

    s = Date.now();i = 1000000;while (i--) { test(segIntersection, fail); test(segIntersection, success); }console.log(Date.now() - s)
    s = Date.now();i = 1000000;while (i--) { test(segIntersection2, fail); test(segIntersection2, success); }console.log(Date.now() - s)
  */
  class LinkedList {
    links = []
    start
    last
    iter
    length = 0
    rm = false
    constructor() {
      let start = { prev: null, next: null, data: null }
      this.start = start
      this.last = start
      this.iter = start
    }
    push(data) {
      let node
      if (this.links.length > 0) {
        node = this.links[this.links.length - 1]
        node.data = data
        this.links.length--
      } else {
        node = { prev: null, next: null, data: data }
      }
      this.last.next = node
      node.prev = this.last
      node.next = null
      this.last = node
      this.length++
      return node
    }
    removeNode(node) {
      this.links.push(node)
      node.prev.next = node.next
      if (node.next !== null) {
        node.next.prev = node.prev
      }
      if (node === this.last) {
        this.last = node.prev
      }
      this.length--
    }
    removeCurrent() {
      if (this.rm) {
        this.removeNode(this.iter)
        this.iter = this.iter.prev
      }
    }
    clear() {
      let node = this.start
      while (true) {
        node = node.next
        if (node === null) {
          break
        }
        // recycle nodes because why not?
        // never operates on start node, which is not used to store data
        this.links.push(node)
      }
      this.start.next = null
      this.last = this.start
      this.reset()
      this.length = 0
    }
    current() {
      return this.iter.data
    }
    next() {
      let node = this.iter.next
      if (node !== null) {
        this.iter = node
        this.rm = true
        return node.data
      } else {
        this.iter = this.start
        this.rm = false
        return node
      }
    }
    reset() {
      this.iter = this.start
      this.rm = false
    }
    break() {
      this.iter = this.last
      this.rm = true
    }
    toArray() {
      let node = this.start
      let array = []
      while (true) {
        node = node.next
        if (node === null) {
          break
        }
        array.push(node.data)
      }
      return array
    }
  }
  let now = 0
  let entities = new LinkedList()
  let bullets = new LinkedList()
  let colliders = new LinkedList()
  let removed = {}
  let hand: { name: string; ship?: Ship; weapon?: Weapon }[] = []
  let ship: Ship | null = null
  let guideOpen = false
  let wave = 0
  let defeated = 0
  let remainingToSpawn = 0
  let nextSpawnAt = 0
  let spawnAngle = 0
  let incoming: { pos: vec2; arrivesAt: number } | null = null
  let hitUntil = 0
  let waveClearedAt: number | null = null
  const training = { moved: false, fired: false, equipped: false, reloaded: false, shell: false }
  const zoom = 0.24
  const spawnWarning = 650
  const contactCooldown = 900
  const maxEnemies = 6
  let attachWeapon = function (weapon, parent, position, rotation) {
    weapon.parent = parent
    weapon.pos = position
    weapon.mesh.setRotation(rotation)
  }
  let behaviors = {
    moveForward: function (entity) {
      vec2.copy(entity.lastPos, entity.pos)
      vec2.add(entity.pos, entity.pos, entity.delta)
    },
  }
  /* let particleBehaviors = {
    putOnMouse: function (entity) {
      entity.pos[0] = mp[0]
      entity.pos[1] = mp[1]
    },
    lifetime: function (entity) {
      if (entity.killOn <= now) {
        particles.removeCurrent()
      }
    }
  }
  let effects = (function () {
    let effects = {}
    effects.Cursor = class {
      constructor () {
        // this.parent = parent
        this.parent = undefined
        this.pos = vec2.create()
        this.angle = Math.PI * 0.25

        let transform = mat3.create()
        mat3.rotate(transform, transform, Math.PI * 0.25)
        mat3.scale(transform, transform, [30, 30])

        this.transform = transform

        this.model = models.triangle
        this.ticks = [particleBehaviors.putOnMouse]
      }
    }
    return effects
  }()) */
  // let collisionHistory = []
  let bulletCollisions = {
    line: (function () {
      let point = vec2.create()
      let p1 = vec2.create()
      let p2 = vec2.create()
      let p3 = vec2.create()
      return function (bullet) {
        // let cell = colliders
        let collider
        let mask = bullet.mask
        let mesh
        let i
        let l
        let lp
        let p
        let ep
        while (true) {
          collider = colliders.next()
          if (collider === null) {
            break
          }
          if ((collider.mask & mask) !== 0) {
            mesh = collider.mesh
            l = mesh.length
            lp = bullet.lastPos
            p = bullet.pos
            ep = collider.entity.pos
            for (i = 0; i < l; i = i + 3) {
              // note: temporary while still using triangle render mesh
              vec2.add(p1, mesh[i], ep)
              vec2.add(p2, mesh[i + 1], ep)
              vec2.add(p3, mesh[i + 2], ep)

              if (
                segIntersection2(point, lp, p, p1, p2) ||
                segIntersection2(point, lp, p, p2, p3) ||
                segIntersection2(point, lp, p, p3, p1)
              ) {
                // collision happened
                bullets.removeCurrent()
                collider.entity.hitBy(bullet)
                colliders.break()
                /* console.log('hit', segIntersection2(point, lp, p, mesh[i], mesh[i + 1]),
                  segIntersection2(point, lp, p, mesh[i + 1], mesh[i + 2]),
                  segIntersection2(point, lp, p, mesh[i + 2], mesh[i]))
                console.log(lp, p, mesh[i], mesh[i + 1])
                console.log(lp, p, mesh[i + 1], mesh[i + 2])
                console.log(lp, p, mesh[i + 2], mesh[i])
                global.lastHit = collider; */
                break
              }
            }
          }
        }
      }
    })(),
  }
  const modelGeometry = new Map<string, { surface: Path2D; outline: Path2D; radius: number }>()

  function geometryFor(name: string) {
    const cached = modelGeometry.get(name)
    if (cached) return cached

    const surface = new Path2D()
    const outline = new Path2D()
    const edges = new Map<string, { from: number[]; to: number[]; count: number }>()
    const vertices: number[][] = models[name]
    let radius = 0
    for (let i = 0; i < vertices.length; i += 3) {
      const triangle = vertices.slice(i, i + 3)
      surface.moveTo(triangle[0][0], triangle[0][1])
      surface.lineTo(triangle[1][0], triangle[1][1])
      surface.lineTo(triangle[2][0], triangle[2][1])
      surface.closePath()
      for (let j = 0; j < 3; j++) {
        const from = triangle[j]
        const to = triangle[(j + 1) % 3]
        const a = from.join(',')
        const b = to.join(',')
        if (a === b) continue
        const key = a < b ? a + '/' + b : b + '/' + a
        const edge = edges.get(key)
        if (edge) edge.count++
        else edges.set(key, { from, to, count: 1 })
        radius = Math.max(radius, Math.hypot(from[0], from[1]))
      }
    }
    for (const { from, to, count } of edges.values()) {
      if (count !== 1) continue
      outline.moveTo(from[0], from[1])
      outline.lineTo(to[0], to[1])
    }

    const geometry = { surface, outline, radius }
    modelGeometry.set(name, geometry)
    return geometry
  }

  class MeshInstance {
    model
    geometry: ReturnType<typeof geometryFor>
    private collisionVertices: number[][]
    scale
    rotation
    facing
    transform
    stale
    constructor(modelName, scale, rotation) {
      this.model = models[modelName]
      this.geometry = geometryFor(modelName)
      this.scale = scale
      this.rotation = rotation
      this.facing = [Math.sin(rotation), Math.cos(rotation)]
      this.transform = mat3.create()
      this.stale = true
    }
    setRotation(rotation) {
      if (this.rotation !== rotation) {
        this.stale = true
        this.rotation = rotation
        this.facing[0] = Math.sin(rotation)
        this.facing[1] = Math.cos(rotation)
      }
    }
    setFacing(facing) {
      if (this.facing[0] !== facing[0] || this.facing[1] !== facing[1]) {
        this.stale = true
        // this.rotation = rotation
        this.facing[0] = facing[0]
        this.facing[1] = facing[1]
        this.rotation = Math.atan2(this.facing[0], this.facing[1])
        // TODO: remove primary use of rotation property?
      }
    }
    setScale(scale) {
      if (this.scale !== scale) {
        this.stale = true
        this.scale = scale
      }
    }
    get mesh() {
      this.collisionVertices ??= this.model.map(([x, y]) => [x, y])
      if (this.stale) {
        setTransform(this.transform, this.scale, this.facing)
        for (let i = 0; i < this.model.length; i++) {
          vec2.transformMat3(this.collisionVertices[i], this.model[i], this.transform)
        }
        this.stale = false
      }
      return this.collisionVertices
    }
  }
  class CollisionData {
    entity
    mask
    node
    constructor(entity, mask) {
      this.entity = entity
      this.mask = mask
      this.node = -1
    }
    get mesh() {
      return this.entity.collisionMesh || this.entity.mesh.mesh
    }
    get active() {
      return this.node !== -1
    }
    set active(val) {
      if (val && this.node === -1) {
        this.node = colliders.push(this)
      } else if (!val && this.node !== -1) {
        colliders.removeNode(this.node)
        this.node = -1
      }
    }
  }
  class Projectile {
    parent
    collision
    pos
    lastPos
    delta
    speed
    rotation
    constructor(data, parent) {
      this.parent = parent
      this.collision = bulletCollisions.line
      this.pos = vec2.clone(parent.pos)
      this.lastPos = vec2.clone(parent.pos)
      this.delta = vec2.create()
      this.speed = 0
      this.rotation = 0
    }
    init() {
      this.delta[0] = -Math.sin(this.rotation) * this.speed
      this.delta[1] = Math.cos(this.rotation) * this.speed
    }
  }
  let projectiles = (function () {
    let projectiles: any = {}
    projectiles.Bullet = class extends Projectile {
      killOn
      mask
      constructor(data, parent) {
        super(data, parent)
        this.rotation = parent.mesh.rotation + (Math.random() * 2 - 1) * data.spread
        this.speed = (data.speed + (Math.random() * 2 - 1) * data.variance) * frameTime
        this.killOn = now + data.lifetime
        this.mask = data.mask
      }
    }
    return projectiles
  })()
  let makeProjectile = function (Projectile, data, ship) {
    let p = new Projectile(data, ship)
    p.init()
    return p
  }

  let mapToObj = function (from, to) {
    let keys = from.keys()
    for (let key of keys) {
      if (to.hasOwnProperty(key)) {
        to[key] = from.get(key)
      }
      /* else {
        dbg('Failed to copy data property ' + key + ' to object from map')
      } */
    }
  }
  let doTicks = function (thing) {
    let i
    let l = thing.ticks.length
    for (i = 0; i < l; i++) {
      thing.ticks[i](thing)
    }
  }
  /* let doFor = function (thing, array) {
    let i
    let l = array.length
    for (i = 0; i < l; i++) {
      array[i](thing)
    }
  } */
  // TODO: Redesign these systems
  let traits = (function () {
    let traits = {
      singleWeapon: null,
    }

    let swTick = (ship) => {
      if (pressed.get('swap')) ship.equipment.swap()
      doTicks(ship.equipment.active)
    }
    class SingleWeapon {
      weapon
      builtin
      active
      ship
      constructor(ship) {
        this.weapon = null
        this.builtin = null
        this.active = null
        this.ship = ship
        ship.ticks.push(swTick)
      }
      equip(weapon) {
        this.weapon = weapon
        this.active = this.weapon
        attachWeapon(weapon, this.ship, this.ship.pos, this.ship.mesh.rotation)
      }
      swap() {
        if (this.active === this.builtin && this.weapon) {
          this.active = this.weapon
        } else if (this.active === this.weapon && this.builtin) {
          this.active = this.builtin
        }
      }
      setBuiltin(weapon) {
        this.builtin = weapon
        if (!this.active) {
          this.active = this.builtin
          attachWeapon(weapon, this.ship, this.ship.pos, this.ship.mesh.rotation)
        }
      }
    }
    traits.singleWeapon = function (ship) {
      ship.equipment = new SingleWeapon(ship)
    }
    return traits
  })()
  let shipTick = (function () {
    let tick = {
      standard: null,
      rotateToMouse: null,
    }
    let normalized = 1 / Math.sqrt(2)
    let standardTick = function (ship) {
      let dx = (held.get('left') ? -1 : 0) + (held.get('right') ? 1 : 0)
      let dy = (held.get('up') ? 1 : 0) + (held.get('down') ? -1 : 0)
      if (dx !== 0 && dy !== 0) {
        dx = dx * normalized
        dy = dy * normalized
      }
      if (dx || dy) training.moved = true
      ship.pos[0] = ship.pos[0] + dx * ship.movementSpeed
      ship.pos[1] = ship.pos[1] + dy * ship.movementSpeed
    }
    tick.standard = function (ship) {
      // ship.movementSpeed: units/s
      ship.movementSpeed = ship.movementSpeed * frameTime
      ship.ticks.push(standardTick)
    }
    let rotateToMouseTick = function (ship) {
      // if (rotated) {
      // mat3.rotate(ship.transform, ship.transform, -matrixAngle(ship.transform))
      // mat3.rotate(ship.transform, ship.transform, ma)
      // }
      // mat3.rotate(ship.transform, ship.transform, ma-matrixAngle(ship.transform))
      // ship.mesh.setRotation(ma)
      ship.mesh.setFacing(mn)
    }
    tick.rotateToMouse = function (ship) {
      ship.turnRate = ship.turnRate * frameTime
      ship.ticks.push(rotateToMouseTick)
    }
    return tick
  })()
  /* let makeHull = function (name) {
    let hull
    let model
    let arr
    let i
    let point
    // return [] // why was this here if function wasn't even used?
    if (hulls[name]) {
      hull = hulls[name]
    } else {
      // find a left-most point
      model = models[name]
      i = model.length
      while (i--) {
      }
    }
    arr = []
    i = hull.length
    arr.length = i
    while (i--) {
      arr[i] = [hull[i][0], hull[i][1]]
    }
    return arr
  } */
  /* broken function
  let towardAngle = function (fromRad, toRad, byRad) {
    if (toRad < fromRad) {
      byRad = -byRad
    }
    return fromRad + byRad
  } */

  let hitHandlers = {
    reduceAndRemove: function () {
      this.hitpoints--
      this.hitFlashUntil = now + 110
      if (this.hitpoints > 0) return
      entities.removeNode(this.node)
      this.collider.active = false
      defeated++
    },
  }
  let weaponTick = (function () {
    let tick = {
      auto: null,
      reload: null,
    }
    let autoTick = function (weapon) {
      if ((!held.get('shoot') && !pressed.get('shoot')) || now < weapon.nextFire) return
      if (!weapon.ammunition || weapon.reloading) return
      weapon.nextFire = now + weapon.fireRate
      weapon.shoot(weapon)
      if (weapon.ammunition > 0) weapon.ammunition--
      training.fired = true
    }
    tick.auto = function (weapon) {
      weapon.nextFire = 0
      weapon.fireRate = weapon.fireRate || 100
      weapon.ticks.push(autoTick)
    }
    let reloadTick = function (weapon) {
      if (
        pressed.get('reload') &&
        !weapon.reloading &&
        weapon.sideAmmo > 0 &&
        weapon.ammunition < weapon.magSize
      ) {
        weapon.reloading = true
        weapon.reloadEnd = now + weapon.reloadTime
      }
      if (weapon.reloading && now >= weapon.reloadEnd) {
        const rounds = Math.min(weapon.sideAmmo, weapon.magSize - weapon.ammunition)
        weapon.ammunition += rounds
        weapon.sideAmmo -= rounds
        weapon.reloading = false
        training.reloaded = true
      }
    }
    tick.reload = function (weapon) {
      weapon.reloading = false
      weapon.reloadEnd = 0
      weapon.ticks.push(reloadTick)
    }
    return tick
  })()
  let weaponShoot = {
    shootProjectile: function (weapon) {
      bullets.push(makeProjectile(weapon.Projectile, weapon.projectileData, ship))
    },
  }
  class Weapon {
    data
    scale
    rotation
    turnRate
    modelName
    ammunition
    sideAmmo
    magSize
    nextFire
    fireRate
    reloadTime
    reloading = false
    reloadEnd = 0
    ticks
    equip
    shoot
    projectileData
    Projectile
    parent
    pos
    mesh
    constructor(data) {
      data = data || {}
      this.data = map(data)

      this.scale = 1
      this.rotation = 0
      this.turnRate = 0
      this.modelName = ''
      this.ammunition = -1
      this.sideAmmo = -1
      this.magSize = -1
      this.nextFire = 0
      this.fireRate = 0
      this.reloadTime = -1

      this.ticks = []
      this.equip = []
      this.shoot = weaponShoot.shootProjectile
      this.projectileData = null
      this.Projectile = projectiles.Bullet
      this.parent = null
      this.pos = null

      this.mesh = null
    }
    init() {
      mapToObj(this.data, this)
      if (this.magSize === -1) {
        this.magSize = this.ammunition
      }
      ;(this.data.get('rotate') || shipTick.rotateToMouse)(this)
      ;(this.data.get('tick') || weaponTick.auto)(this)
      if (this.sideAmmo >= 0) {
        weaponTick.reload(this)
      }
      this.projectileData = this.projectileData || {
        speed: 4000,
        variance: 1000,
        spread: Math.PI * 0.1,
        lifetime: 500,
        mask: 0,
      }
      this.projectileData.mask = collisionMasks.enemy
      this.mesh = new MeshInstance(this.modelName, this.scale, this.rotation)
      // this.mesh.setRotation(this.rotation)
    }
  }
  let weapons = {
    Pewgun: class extends Weapon {
      constructor(data) {
        super(data)

        this.scale = 50
        this.turnRate = Math.PI * 0.2
        this.modelName = 'triangle'
        this.reloadTime = 2000

        this.shoot = weaponShoot.shootProjectile
        this.projectileData = null
        this.Projectile = projectiles.Bullet
      }
    },
    Trigun: class extends Weapon {
      constructor(data) {
        super(data)

        this.scale = 50
        this.turnRate = Math.PI * 0.2
        this.modelName = 'triangle'
        this.reloadTime = 2000

        this.shoot = weaponShoot.shootProjectile
        this.projectileData = null
        this.Projectile = projectiles.Bullet
      }
    },
  }
  let makeWeapon = function (data, parent, position, rotation) {
    let weapon = new weapons[data.kind](data)
    if (parent) {
      weapon.parent = parent
      weapon.pos = position
      weapon.rotation = rotation
    }
    weapon.init()
    return weapon
  }
  class Ship {
    data
    modelName
    scale
    rotation
    mesh
    collisionMesh
    collisionMasks
    hitBy
    movementSpeed
    turnRate
    hitpoints
    pos
    weapon
    node
    ticks
    maxHitpoints = 0
    hitFlashUntil = 0
    equipment
    collider
    constructor(data) {
      this.data = map(data)

      this.modelName = ''
      this.scale = 0
      this.rotation = 0
      this.mesh = null

      this.collisionMesh = null
      this.collisionMasks = collisionMasks.player
      this.hitBy = hitHandlers.reduceAndRemove

      this.movementSpeed = 0
      this.turnRate = 0
      this.hitpoints = 0
      this.pos = vec2.create()
      this.weapon = null
      this.ticks = []
    }
    init() {
      mapToObj(this.data, this)
      this.maxHitpoints = this.hitpoints
      this.mesh = new MeshInstance(this.modelName, this.scale, this.rotation)
      ;(this.data.get('movement') || shipTick.standard)(this)
      if (this.weapon) {
        this.ticks.push(() => {
          followShip()
          updateAim()
        })
      }
      ;(this.data.get('rotate') || shipTick.rotateToMouse)(this)
      if (this.weapon) {
        ;(this.data.get('equipment') || traits.singleWeapon)(this)
        this.equipment.setBuiltin(makeWeapon(this.weapon, null, null, null))
      }
      this.collider = new CollisionData(this, this.collisionMasks)
    }
  }
  let ships = {
    Dream: class extends Ship {
      constructor(data) {
        super(data)
        this.modelName = 'dream'
        this.scale = 115
        this.movementSpeed = 1000
        this.turnRate = Math.PI * 0.1
        this.hitpoints = 255
        // doFor(this.weapon, this.weapon.equip)
      }
    },
    Bears: class extends Ship {
      constructor(data) {
        super(data)
        this.modelName = 'bears'
        this.scale = 75
        this.movementSpeed = 1300
        this.turnRate = Math.PI * 0.1
        this.hitpoints = 255
        // doFor(this.weapon, this.weapon.equip)
      }
    },
    Smothers: class extends Ship {
      constructor(data) {
        super(data)
        this.modelName = 'smothers'
        this.scale = 100
        this.movementSpeed = 1500
        this.turnRate = Math.PI * 0.1
        this.hitpoints = 255
        // doFor(this.weapon, this.weapon.equip)
      }
    },
    Shipshipship: class extends Ship {
      constructor(data) {
        super(data)
        this.modelName = 'shipshipship'
        this.scale = 125
        this.movementSpeed = 1100
        this.turnRate = Math.PI * 0.1
        this.hitpoints = 255
        // doFor(this.weapon, this.weapon.equip)
      }
    },
    Wingy: class extends Ship {
      constructor(data) {
        super(data)
        this.modelName = 'wingy'
        this.scale = 115
        this.movementSpeed = 1100
        this.turnRate = Math.PI * 0.1
        this.hitpoints = 255
        // doFor(this.weapon, this.weapon.equip)
      }
    },
    Ratarolland: class extends Ship {
      constructor(data) {
        super(data)
        this.modelName = 'ratarolland'
        this.scale = 105
        this.movementSpeed = 1100
        this.turnRate = Math.PI * 0.1
        this.hitpoints = 255
        // doFor(this.weapon, this.weapon.equip)
      }
    },
  }
  let makeShip = function (data) {
    let ship = new ships[data.kind](data)
    ship.init()
    return ship
  }
  let cards = [
    {
      name: 'Pewgun',
      weapon: {
        kind: 'Pewgun',
        ammunition: 24,
        sideAmmo: 120,
        fireRate: 75,
        reloadTime: 900,
        projectileData: {
          speed: 11000,
          variance: 4000,
          spread: Math.PI * 0.015,
          lifetime: 300,
        },
      },
    },
    {
      name: 'Dream',
      ship: {
        kind: 'Dream',
        weapon: {
          kind: 'Pewgun',
          fireRate: 85,
          projectileData: {
            speed: 4000,
            variance: 1000,
            spread: Math.PI * 0.1,
            lifetime: 400,
          },
        },
      },
    },
    {
      name: 'Smothers',
      ship: {
        kind: 'Smothers',
        weapon: {
          kind: 'Pewgun',
          projectileData: {
            speed: 9000,
            variance: 1500,
            spread: Math.PI * 0.05,
            lifetime: 400,
          },
        },
      },
    },
    {
      name: 'Shipshipship',
      ship: {
        kind: 'Shipshipship',
        weapon: {
          kind: 'Pewgun',
          projectileData: {
            speed: 11000,
            variance: 4000,
            spread: Math.PI * 0.15,
            lifetime: 150,
          },
        },
      },
    },
    {
      name: 'Wingy',
      ship: {
        kind: 'Wingy',
        weapon: {
          kind: 'Pewgun',
          projectileData: {
            speed: 11000,
            variance: 4000,
            spread: Math.PI * 0.15,
            lifetime: 150,
          },
        },
      },
    },
    {
      name: 'Ratarolland',
      ship: {
        kind: 'Ratarolland',
        weapon: {
          kind: 'Pewgun',
          projectileData: {
            speed: 11000,
            variance: 4000,
            spread: Math.PI * 0.15,
            lifetime: 150,
          },
        },
      },
    },
  ]
  function equipLoadout(index: number) {
    const card = hand[index]
    if (!card) return
    if (card.weapon) {
      if (!ship || ship.hitpoints <= 0) return
      ship.equipment.equip(card.weapon)
      training.equipped = true
      return
    }
    if (ship === card.ship || (ship && ship.hitpoints <= 0)) return
    const previous = ship
    ship = card.ship
    if (previous) {
      vec2.copy(ship.pos, previous.pos)
      ship.hitpoints = previous.hitpoints
      ship.mesh.setFacing(previous.mesh.facing)
      if (training.equipped) {
        ship.equipment.equip(hand[0].weapon)
        if (previous.equipment.active === previous.equipment.builtin) ship.equipment.swap()
      }
    }
  }

  function resetRun() {
    entities.clear()
    bullets.clear()
    colliders.clear()
    const selected = ship ? hand.findIndex((card) => card.ship === ship) : -1
    ship = null
    wave = 0
    defeated = 0
    remainingToSpawn = 0
    incoming = null
    waveClearedAt = null
    hitUntil = 0
    resetControls()
    hand = cards.map((card) => ({
      name: card.name,
      ship: card.ship ? makeShip(card.ship) : undefined,
      weapon: card.weapon ? makeWeapon(card.weapon, null, null, null) : undefined,
    }))
    if (selected > 0) {
      equipLoadout(selected)
      if (training.equipped) equipLoadout(0)
      followShip()
    }
  }

  function beginWave() {
    wave++
    remainingToSpawn = Math.min(12, wave + 2)
    nextSpawnAt = now + (wave === 1 ? 1250 : 600)
    spawnAngle = Math.random() * Math.PI * 2
    waveClearedAt = null
  }

  function chasePlayer(enemy: Ship, enemies: Ship[]) {
    const dx = ship.pos[0] - enemy.pos[0]
    const dy = ship.pos[1] - enemy.pos[1]
    const distance = Math.hypot(dx, dy)
    const contactRange = 55 + ship.scale * 0.2
    if (distance > contactRange) {
      const step = Math.min(distance - contactRange + 1, enemy.movementSpeed * frameTime)
      enemy.pos[0] += (dx / distance) * step
      enemy.pos[1] += (dy / distance) * step
    } else if (now >= hitUntil) {
      ship.hitpoints = Math.max(0, ship.hitpoints - 45)
      hitUntil = now + contactCooldown
      if (ship.hitpoints === 0) resetControls()
    }
    for (const neighbor of enemies) {
      if (neighbor === enemy) continue
      const x = enemy.pos[0] - neighbor.pos[0]
      const y = enemy.pos[1] - neighbor.pos[1]
      const separation = Math.hypot(x, y)
      if (separation === 0 || separation >= 95) continue
      const push = Math.min(2, (95 - separation) / 2) / separation
      enemy.pos[0] += x * push
      enemy.pos[1] += y * push
    }
    enemy.mesh.setRotation(Math.atan2(dy, dx) - Math.PI * 0.5)
  }

  function updateWave(enemies: Ship[]) {
    if (!wave) {
      if (training.moved && training.fired) beginWave()
      return
    }
    if (waveClearedAt !== null) {
      if (now >= waveClearedAt + 2600) beginWave()
      return
    }
    if (incoming) {
      const blocked =
        vec2.squaredDistance(incoming.pos, ship.pos) < 240 ** 2 ||
        enemies.some((enemy) => vec2.squaredDistance(incoming.pos, enemy.pos) < 135 ** 2)
      if (blocked) {
        incoming = null
        nextSpawnAt = now
      } else if (now >= incoming.arrivesAt) {
        const enemy = new ships.Bears({
          collisionMasks: collisionMasks.enemy,
          hitpoints: wave < 3 ? 2 : 3,
          movementSpeed: Math.min(840, 410 + wave * 50),
          movement: () => {},
          rotate: () => {},
        })
        enemy.init()
        vec2.copy(enemy.pos, incoming.pos)
        enemy.node = entities.push(enemy)
        enemy.collider.active = true
        enemies.push(enemy)
        remainingToSpawn--
        nextSpawnAt = now + Math.max(240, 850 - wave * 70)
        incoming = null
      }
      return
    }
    if (remainingToSpawn && entities.length < maxEnemies && now >= nextSpawnAt) {
      const horizontal = Math.cos(spawnAngle)
      const vertical = Math.sin(spawnAngle)
      const rx = Math.max(330, Math.min(1200, (width / 2 - 55) / zoom))
      const ry = Math.max(330, Math.min(900, (height / 2 - 90) / zoom))
      incoming = {
        pos: vec2.fromValues(ship.pos[0] + horizontal * rx, ship.pos[1] + vertical * ry),
        arrivesAt: now + spawnWarning,
      }
      spawnAngle += Math.PI * (3 - Math.sqrt(5))
    } else if (!remainingToSpawn && entities.length === 0) {
      waveClearedAt = now
      ship.hitpoints = Math.min(ship.maxHitpoints, ship.hitpoints + 90)
      const pewgun = hand[0].weapon
      pewgun.sideAmmo = Math.min(120, pewgun.sideAmmo + 24)
    }
  }

  const mdiff = vec2.create()
  function updateAim() {
    mp[0] = pointer.x - width / 2
    mp[1] = height / 2 - pointer.y
    vec3.transformMat4(mp, mp, icamera)
    vec2.subtract(mdiff, mp, ship.pos)
    mdiff[0] = -mdiff[0]
    if (mdiff[0] || mdiff[1]) vec2.normalize(mn, mdiff)
  }

  function followShip() {
    if (!ship) return
    camera[12] = -ship.pos[0] * zoom
    camera[13] = -ship.pos[1] * zoom
    mat4.invert(icamera, camera)
  }

  function arena() {
    for (let index = 0; index < hand.length; index++) {
      if (pressed.get(index)) equipLoadout(index)
    }
    if (!ship || ship.hitpoints <= 0) return

    // Move first so aiming and muzzle direction use the current frame's camera.
    doTicks(ship)
    const enemies: Ship[] = entities.toArray()
    updateWave(enemies)
    for (const enemy of enemies) {
      chasePlayer(enemy, enemies)
      if (ship.hitpoints <= 0) return
    }

    let bullet
    while ((bullet = bullets.next()) !== null) {
      if (bullet.killOn <= now) {
        bullets.removeCurrent()
        continue
      }
      behaviors.moveForward(bullet)
      bullet.collision(bullet)
    }
  }

  let camera = mat4.create()
  let icamera = mat4.create()

  let offset = vec3.create()
  let pan = (function () {
    // let v = vec2.create()
    return function (delta) {
      vec3.add(offset, offset, delta)
      // vec3.transformMat4 = function(out, a, m) <-- can be used to get position from mat4
      mat4.translate(camera, camera, delta)
      mat4.invert(icamera, camera)
      paintPending = true
    }
  })()
  let scale = (function () {
    // let v = vec2.create()
    return function (scale) {
      mat4.scale(camera, camera, scale)
      mat4.invert(icamera, camera)
      paintPending = true
    }
  })()
  let previousFrameTime: number | null = null
  let accumulatedTime = 0
  let frame = 0
  function gameTick(timestamp: number) {
    if (previousFrameTime !== null) {
      // Keep a suspended tab from simulating every missed frame on return.
      accumulatedTime += Math.min(timestamp - previousFrameTime, 100)
    }
    previousFrameTime = timestamp
    while (accumulatedTime >= frameMsTime) {
      accumulatedTime -= frameMsTime
      if (!dbgActive && !guideOpen) {
        now = frame++ * frameMsTime
        arena()
      }
      resetInput()
    }
  }
  let width = 0
  let height = 0
  let density = 1

  let isPrintable = (keycode) => {
    return (
      (keycode > 47 && keycode < 58) || // number keys
      keycode === 32 ||
      keycode === 13 || // spacebar & return key(s) (if you want to allow carriage returns)
      (keycode > 64 && keycode < 91) || // letter keys
      (keycode > 95 && keycode < 112) || // numpad keys
      (keycode > 185 && keycode < 193) || // ;=,-./` (in order)
      (keycode > 218 && keycode < 223)
    ) // [\]' (in order)
  }

  let resolvePath = function (path, from, env) {
    if (path === '') {
      return ''
    }
    let split
    let i = 0
    let l
    let current = ''
    let dest
    let home = env.has('HOME') ? env.get('HOME') : '/'
    if (path[0] === '~') {
      current = home || ''
      i = 1
    } else if (path[0] !== '/') {
      path = from + '/' + path
    }
    split = path.split('/')
    l = split.length
    for (; i < l; i++) {
      dest = split[i]
      if (dest === '' || dest === '.') {
      } else if (dest === '..') {
        current = current.substring(0, current.lastIndexOf('/'))
      } else {
        current = current + '/' + dest
      }
    }
    return current || '/'
  }
  let getArgs = function (text) {
    let inQuotes = -1
    let args = []
    let current = ''
    let ws = '\t '
    let qt = '\'"'
    let i
    let l = text.length
    let ch

    // skip leading whitespace
    for (i = 0; i < l; i++) {
      if (ws.indexOf(text[i]) === -1) {
        break
      }
    }
    for (; i < l; i++) {
      ch = text[i]

      // escape characters
      if (ch === '\\' && i + 1 < text.length) {
        i = i + 1
        current = current + text[i]
        continue
      }

      if (inQuotes === -1) {
        // not in quotes
        if (qt.indexOf(ch) !== -1) {
          inQuotes = qt.indexOf(ch)
          continue
        }
        if (ch === ' ') {
          args.push(current)
          current = ''
          for (; i < l; i++) {
            // skip whitespace
            if (ws.indexOf(text[i]) === -1) {
              i--
              break
            }
          }
          continue
        }
      } else {
        if (qt.indexOf(ch) === inQuotes) {
          inQuotes = -1
          continue
        }
      }
      current = current + ch
    }
    if (current !== '') {
      args.push(current)
    }
    return args
  }
  Object.assign(window, { resolvePath, getArgs })
  let dbgActive = false
  let dbgProg = null // program to send keyboard input to
  let dbgStack = []
  let dbgLog = [] // scrollback
  let logStack = []
  let pushProg = function (prog) {
    dbgStack.push(dbgProg)
    dbgProg = prog
    if (dbgProg.hasOwnProperty('buffer')) {
      logStack.push(dbgLog)
      dbgLog = dbgProg.buffer
    }
  }
  // let dbgInputStack = []
  let popProg = function () {
    if (dbgProg.hasOwnProperty('buffer')) {
      dbgLog = logStack.pop()
    }
    dbgProg = dbgStack.pop()
    // dbgInputStack.pop()
    if (dbgProg.hasOwnProperty('buffer')) {
      logStack.push(dbgLog)
      dbgLog = dbgProg.buffer
    }
  }
  /* let dbgStdin = function (callback) {
    dbgInputStack.push(callback)
  } */
  class KeyboardBuffer extends ReadWriter {
    private keys: KeyboardEvent[] = []
    private readers: ((key: KeyboardEvent) => void)[] = []

    async readKey(): Promise<KeyboardEvent> {
      if (this.keys.length > 0) return this.keys.shift()
      return new Promise((resolve) => {
        this.readers.push(resolve)
      })
    }

    writeKey(key: KeyboardEvent) {
      const reader = this.readers.shift()
      if (reader) reader(key)
      else this.keys.push(key)
    }
  }
  let dbgStdin = new KeyboardBuffer()
  Object.assign(window, { dbgStdin })
  let dbgPrompt = ''
  let cursorPos = 0
  let cursorY = 0
  let lastKeyPress = 0
  let cursorLeft = 0
  let cursorWidth = 0
  let stale = true

  Object.assign(window, { dbgLog, getDbgLog: () => dbgLog })
  let dbgTimes = [] // stores times for log entries, used for fading inactive logs
  let shell: PrimaryShell | null = null
  let files
  /* let wildcard = function (wildcard) {
    let restr = wildcard.replace(/[{}()+.,\\^$|#\s]/g, '\\$&')
  }
  let matchObjects = function (path, files, directories) {
    let parts = path.split('/')
  } */
  let printableFilename = function (dir) {
    if (dir[dir.length - 1] !== '/') {
      dir = dir + '/'
    }
    return function (path) {
      path = dir + path
      if (!files.has(path)) {
        return path.substring(path.lastIndexOf('/') + 1)
      }
      return path.substring(path.lastIndexOf('/') + 1) + '/'
    }
  }
  let getFilename = function (path) {
    return path.substring(path.lastIndexOf('/') + 1)
  }
  // temporary checks for file/directory
  let isDir = function (dir) {
    return dir.hasOwnProperty('contents')
  }
  let isFile = function (file) {
    return !file.hasOwnProperty('contents')
  }
  function getEntry(path: string) {
    if (path[0] !== '/') return null
    if (path === '/') return files.get('/') ?? null
    return getDirOf(path)?.contents.get(getFilename(path)) ?? null
  }
  function getFile(path: string) {
    let file = getEntry(path)
    const visited = new Set<string>()
    while (file && Object.hasOwn(file, 'link')) {
      if (visited.has(path)) return null
      visited.add(path)
      path = file.link
      file = getEntry(path)
    }
    return file && isFile(file) ? file : null
  }
  Object.assign(window, { getFile })
  let getDir = function (path) {
    if (path === '') {
      path = '/'
    }
    return files.has(path) ? files.get(path) : null
  }
  let getDirOf = function (path) {
    if (path.length <= 1) {
      // can't get dir of '' or '/'
      return null
    }
    path = path.substring(0, path.lastIndexOf('/'))
    if (path === '') {
      path = '/'
    }
    return files.has(path) ? files.get(path) : null
  }
  let getObj = function (path) {
    if (path === '') {
      path = '/'
    }
    if (files.has(path)) {
      return files.get(path)
    }
    return getFile(path)
  }
  Object.assign(window, { getObj })
  files = new Map()
  let serializeDir
  let dirOrFile = function (obj) {
    if (isDir(obj[1])) {
      return [obj[0], serializeDir(obj[1])]
    } else {
      return obj
    }
  }
  let noExec = function (obj) {
    return !obj[1].hasOwnProperty('exec')
  }
  serializeDir = function (dir) {
    return {
      contents: Array.from(dir.contents.entries()).filter(noExec).map(dirOrFile),
    }
  }
  Object.assign(window, { serializeDir })
  let deserializeDir
  let dedirOrFile = function (obj) {
    if (isDir(obj[1])) {
      return [obj[0], deserializeDir(obj[1])]
    } else {
      return obj
    }
  }
  deserializeDir = function (dir) {
    return {
      contents: new Map(dir.contents.map(dedirOrFile)),
    }
  }
  Object.assign(window, { deserializeDir, files })
  function childPath(parent: string, name: string) {
    return (parent === '/' ? '' : parent) + '/' + name
  }
  function removeDirFromIndex(path: string, dir) {
    files.delete(path)
    for (const [name, entry] of dir.contents) {
      if (isDir(entry)) removeDirFromIndex(childPath(path, name), entry)
    }
  }
  function addDirToIndex(path: string, dir) {
    const existing = files.get(path) ?? dir
    files.set(path, existing)
    for (const [name, entry] of dir.contents) {
      const entryPath = childPath(path, name)
      if (isDir(entry)) {
        existing.contents.set(name, addDirToIndex(entryPath, entry))
      } else {
        const replacedDir = files.get(entryPath)
        if (replacedDir) removeDirFromIndex(entryPath, replacedDir)
        existing.contents.set(name, entry)
      }
    }
    return existing
  }

  let storageWritable = true
  function loadFs() {
    let stored: string | null
    try {
      stored = localStorage.getItem('arenash')
    } catch {
      storageWritable = false
      dbg('Virtual filesystem storage is unavailable')
      return
    }
    if (stored === null) return

    try {
      addDirToIndex('/', deserializeDir(JSON.parse(stored)))
    } catch {
      files.clear()
      try {
        localStorage.setItem('arenash-bak', stored)
        localStorage.removeItem('arenash')
        dbg('Virtual filesystem was corrupt. A backup was saved as arenash-bak.')
      } catch {
        storageWritable = false
        dbg('Virtual filesystem was corrupt and could not be backed up')
      }
    }
  }
  loadFs()

  function saveFs() {
    shell?.saveHistory()
    if (!storageWritable) {
      dbg('Could not save the virtual filesystem')
      return 1
    }
    try {
      localStorage.setItem('arenash', JSON.stringify(serializeDir(files.get('/'))))
      return 0
    } catch {
      dbg('Could not save the virtual filesystem')
      return 1
    }
  }
  Object.assign(window, { saveFs })
  let ok = ['true', '1', 'yes']
  let envDefaults = map({
    HISTFILE: '~/.history',
    HISTSIZE: '500',
  })
  class Environment extends Map<string, string> {
    constructor(entries?: Iterable<readonly [string, string]>) {
      super(entries)
    }
    get(key) {
      if (super.has(key)) {
        return super.get(key)
      }
      if (envDefaults.has(key)) {
        return envDefaults.get(key)
      }
      return ''
    }
    has(key) {
      return super.has(key) || envDefaults.has(key)
    }
    flag(key) {
      if (this.has(key)) {
        return ok.indexOf(this.get(key)) !== -1
      }
      return false
    }
  }
  let makeShell
  let versionNum = '0.0'
  let versionFile = getFile('/etc/version')
  if (!versionFile) {
    dbg('loading defaults')
    addDirToIndex('/', {
      contents: map({
        home: {
          contents: map({
            '.profile': {
              mode: 0b001,
              data: `# run commands on login shell

export EXPAND_EMPTY=false
`,
            },
            '.rc': {
              mode: 0b001,
              data: `# run commands on interactive shell

alias dir='ls'
`,
            },
          }),
        },
      }),
    })
  }
  if (!versionFile || versionFile.data !== versionNum) {
    dbg('version change detected; loading config for version')
    addDirToIndex('/', {
      contents: map({
        etc: {
          contents: map({
            version: {
              mode: 0b100,
              data: versionNum,
            },
            profile: {
              mode: 0b100,
              data: `# shell profile
# version updates will overwrite this file
# change ~/.profile for persistent changes

export CHEATING=false
`,
            },
            rc: {
              mode: 0b100,
              data: `# shell profile
# version updates will overwrite this file
# change ~/.rc for persistent changes

alias inventory='cd $HOME/inventory'
alias equipment='cd $HOME/equipment'
`,
            },
          }),
        },
        home: {
          contents: map({
            inventory: {
              contents: map({}),
            },
            equipment: {
              contents: map({}),
            },
            notexecutable: {
              mode: 0b110,
              data: 'not executable',
            },
            test: {
              mode: 0b101,
              data: `echo hello friend
echo i am test script
echo numbered args $0 $1 $2 $3 $4 $5 $6 $7 $8 $9
`,
            },
          }),
        },
      }),
    })
  }
  addDirToIndex('/', {
    contents: map({
      bin: {
        contents: map({
          pwd: {
            mode: 0b001,
            exec: function (args, stdin, stdout, stderr, wd, _env) {
              stdout.write(wd + '\n')
              return 0
            },
          },
          ls: {
            mode: 0b001,
            exec: function (args, _stdin, stdout, stderr, wd, env) {
              if (args.length === 1) {
                args.push(wd)
              }
              let status = 0
              for (let i = 1; i < args.length; i++) {
                let path = resolvePath(args[i], wd, env)
                let dir = getDir(path)
                if (dir === null) {
                  stderr.write('ls: ' + args[i] + ': No such directory\n')
                  status = 1
                  continue
                }
                if (args.length > 2) {
                  stdout.write(args[i] + ':\n')
                }
                let content = Array.from(dir.contents.keys())
                if (content.length === 0) {
                  continue
                }
                stdout.write(content.map(printableFilename(path)).join('  ') + '\n')
                if (i < args.length - 1) {
                  stdout.write('\n')
                }
              }
              return status
            },
          },
          uname: {
            mode: 0b001,
            exec: function (args, stdin, stdout, _stderr, _wd, _env) {
              stdout.write('AshOS aosh\n')
              // let flags = parseFlags(args)
              // stdout.write(opts.join(' ') + '\n')
              return 0
            },
          },
          true: {
            mode: 0b001,
            exec: function (_args, _stdin, _stdout, _stderr, _wd, _env) {
              return 0
            },
          },
          false: {
            mode: 0b001,
            exec: function (_args, _stdin, _stdout, _stderr, _wd, _env) {
              return 1
            },
          },
          env: {
            mode: 0b001,
            exec: function (args, stdin, stdout, stderr, wd, env) {
              for (let key of env.keys()) {
                stdout.write(key + '=' + env.get(key) + '\n')
              }
              return 0
            },
          },
          printenv: {
            mode: 0b001,
            exec: function (args, stdin, stdout, stderr, wd, env) {
              for (let i = 1; i < args.length; i++) {
                stdout.write(env.get(args[i]) + '\n')
              }
              return 0
            },
          },
          export: {
            mode: 0b001,
            exec: function (args, stdin, stdout, stderr, wd, env) {
              if (args.length === 1) {
                for (let key of env.keys()) {
                  // TODO: consider making this more like real export output
                  // not really useful without declare, though
                  stdout.write('export ' + key + '="' + env.get(key).replace(/"/g, '\\"') + '"\n')
                }
                return
              }
              let i = args[1].indexOf('=')
              if (i === -1) {
                return
              }
              env.set(args[1].substring(0, i), args[1].substring(i + 1))
              return 0
            },
          },
          unset: {
            mode: 0b001,
            exec: function (args, stdin, stdout, stderr, wd, env) {
              for (let i = 1; i < args.length; i++) {
                if (env.has(args[i])) {
                  // not really necessary to have this wrapping since we don't do anything in an else case
                  env.delete(args[i])
                }
              }
              return 0
            },
          },
          teststdin: {
            mode: 0b001,
            exec: async function (args, stdin, stdout, _stderr, _wd, _env) {
              while (true) {
                let [s, err] = await stdin.read()
                console.log('teststdin', s, err)
                if (err !== null) {
                  return 0
                }
                stdout.write(s)
              }
            },
          },
          echo: {
            mode: 0b001,
            exec: function (args, stdin, stdout, _stderr, _wd, _env) {
              stdout.write(args.slice(1).join(' ') + '\n')
              return 0
            },
          },
          aosh: {
            mode: 0b001,
            exec: async function (args, stdin, stdout, stderr, wd, env) {
              if (args.length === 1) {
                await makeShell(
                  dbgStdin,
                  stdout,
                  stderr,
                  wd,
                  new Environment(env),
                  true,
                  false,
                  false,
                )
                return
              }
              let file = getFile(resolvePath(args[1], wd, env))
              if (file !== null && file.hasOwnProperty('data')) {
                let prog = await makeShell(
                  dbgStdin,
                  stdout,
                  stderr,
                  wd,
                  new Environment(env),
                  false,
                  false,
                  false,
                )
                await prog.execute(file.data, dbgStdin, stdout, stderr, args, false)
              } else {
                stderr.write('File not found\n')
              }
              return 0
            },
          },
          sh: {
            mode: 0b001,
            link: '/bin/aosh',
          },
          mkdir: {
            mode: 0b001,
            exec: function (args, stdin, stdout, stderr, wd, env) {
              for (let i = 1; i < args.length; i++) {
                let path = resolvePath(args[i], wd, env)
                if (getObj(path) === null) {
                  let parent = getDirOf(path)
                  if (parent === null) {
                    stderr.write('mkdir: parent: No such file or directory\n')
                    continue
                  }
                  let dir = { contents: new Map() }
                  parent.contents.set(getFilename(path), dir)
                  files.set(path, dir)
                } else {
                  stderr.write('mkdir: ' + args[i] + ': File exists\n')
                }
              }
              return 0
            },
          },
          rm: {
            mode: 0b001,
            exec: function (args, stdin, stdout, stderr, wd, env) {
              for (let i = 1; i < args.length; i++) {
                let path = resolvePath(args[i], wd, env)
                let obj = getEntry(path)
                if (obj === null) {
                  stderr.write('rm: ' + args[i] + ': No such file\n')
                } else if (isDir(obj)) {
                  stderr.write('rm: ' + args[i] + ': Is directory\n')
                } else {
                  let parent = getDirOf(path)
                  parent.contents.delete(getFilename(path))
                }
              }
              return 0
            },
          },
          mv: {
            mode: 0b001,
            exec: function (args, _stdin, _stdout, stderr, wd, env) {
              if (args.length < 3) {
                stderr.write('mv: expected a source and destination\n')
                return 1
              }
              const destination = resolvePath(args.at(-1), wd, env)
              const container = getDir(destination)
              if (!container && args.length > 3) {
                stderr.write('mv: destination must be a directory for multiple sources\n')
                return 1
              }

              let status = 0
              for (const source of args.slice(1, -1)) {
                const path = resolvePath(source, wd, env)
                const name = getFilename(path)
                const target = container ? childPath(destination, name) : destination
                const entry = getEntry(path)
                const parent = getDirOf(path)
                const targetParent = getDirOf(target)
                const replaced = getEntry(target)
                let error: string
                if (!entry) error = 'No such file or directory'
                else if (!parent) error = 'Cannot move the root directory'
                else if (path === target) continue
                else if (!targetParent) error = 'Destination directory does not exist'
                else if (isDir(entry) && target.startsWith(path + '/')) {
                  error = 'Cannot move a directory into itself'
                } else if (isDir(entry) && (wd === path || wd.startsWith(path + '/'))) {
                  error = 'Cannot move the working directory or its parent'
                } else if (replaced && isDir(entry) !== isDir(replaced)) {
                  error = 'Source and destination have different types'
                } else if (replaced && isDir(replaced) && replaced.contents.size > 0) {
                  error = 'Destination directory is not empty'
                }
                if (error) {
                  stderr.write('mv: ' + source + ': ' + error + '\n')
                  status = 1
                  continue
                }

                parent.contents.delete(name)
                targetParent.contents.set(getFilename(target), entry)
                if (isDir(entry)) {
                  removeDirFromIndex(path, entry)
                  if (replaced) removeDirFromIndex(target, replaced)
                  addDirToIndex(target, entry)
                }
              }
              return status
            },
          },
          rmdir: {
            mode: 0b001,
            exec: function (args, stdin, stdout, stderr, wd, env) {
              for (let i = 1; i < args.length; i++) {
                let path = resolvePath(args[i], wd, env)
                if (path === '/') {
                  stderr.write('rmdir: cannot remove /\n')
                  return
                }
                let obj = getObj(path)
                if (obj === null) {
                  stderr.write('rmdir: ' + args[i] + ': No such directory\n')
                } else if (isFile(obj)) {
                  stderr.write('rmdir: ' + args[i] + ': Is file\n')
                } else if (obj.contents.size !== 0) {
                  stderr.write('rmdir: ' + args[i] + ': Directory not empty\n')
                } else {
                  let parent = getDirOf(path)
                  parent.contents.delete(getFilename(path))
                  files.delete(path)
                }
              }
              return 0
            },
          },
          touch: {
            mode: 0b001,
            exec: function (args, stdin, stdout, stderr, wd, env) {
              for (let i = 1; i < args.length; i++) {
                let path = resolvePath(args[i], wd, env)
                if (getObj(path) === null) {
                  let parent = getDirOf(path)
                  if (parent === null) {
                    stderr.write('touch: parent: No such file or directory\n')
                    continue
                  }
                  let file = {
                    mode: 0b110,
                    data: '',
                  }
                  parent.contents.set(getFilename(path), file)
                } else {
                  stderr.write('touch: ' + args[i] + ': File exists\n')
                }
              }
              return 0
            },
          },
          save: {
            mode: 0b001,
            exec: function (_args, _stdin, _stdout, _stderr, _wd, _env) {
              return saveFs()
            },
          },
          cat: {
            mode: 0b001,
            exec: async function (args, stdin, stdout, stderr, wd, env) {
              if (args.length === 1) {
                if (stdin !== dbgStdin) {
                  while (true) {
                    const [text, error] = await stdin.read()
                    if (error !== null) return error === BashError.eof ? 0 : 1
                    stdout.write(text)
                  }
                }

                let typed = ''
                pushProg({
                  prompt: '',
                  showPrompt: true,
                  paste(text: string) {
                    typed += text
                    dbgPrompt = typed
                    cursorPos = typed.length
                    stale = true
                  },
                })
                while (true) {
                  const e = await dbgStdin.readKey()
                  if (e.ctrlKey && e.key === 'd') {
                    if (typed !== '') {
                      stdout.write(typed + '\n')
                    }
                    typed = ''
                    cursorPos = 0
                    dbgPrompt = typed
                    popProg()
                    stale = true
                    return 0
                  }
                  if (e.key === 'Backspace') {
                    if (typed.length > 0) {
                      typed = typed.substring(0, typed.length - 1)
                      dbgPrompt = typed
                      cursorPos--
                      stale = true
                    }
                    continue
                  }
                  if (e.key === 'Enter') {
                    stdout.write(typed + '\n')
                    typed = ''
                    cursorPos = 0
                    dbgPrompt = typed
                  } else if (isPrintable(e.keyCode)) {
                    typed = typed + e.key
                    cursorPos = cursorPos + e.key.length
                    dbgPrompt = typed
                  }
                  stale = true
                }
              }
              for (let i = 1; i < args.length; i++) {
                let file = getFile(resolvePath(args[i], wd, env))
                if (file === null) {
                  stderr.write('cat: file not found\n')
                  return 1
                }
                if (!file.hasOwnProperty('data')) {
                  stderr.write('cat: cannot read file\n')
                  return 1
                }
                stdout.write(file.data)
              }
              return 0
            },
          },
          emacs: {
            mode: 0b001,
            link: '/bin/nano',
          },
          nano: {
            mode: 0b001,
            exec: async function (args, stdin, stdout, stderr, wd, env) {
              let display = []
              let orig = ['']
              let buffer = ['']
              let fileStack = []
              if (args.length > 1) {
                fileStack = args.slice(1)
              }
              let filename = ''
              let loadFile = function (fn) {
                filename = fn
                let file = getFile(resolvePath(fn, wd, env))
                if (file !== null) {
                  buffer = file.data.split('\n')
                  orig = buffer.slice()
                  if (buffer.length === 0) {
                    buffer = ['']
                  }
                } else {
                  buffer = ['']
                }
              }
              if (fileStack.length > 0) {
                loadFile(fileStack.pop())
              }
              let reset = function () {
                display[display.length - 3] = ''
                display[display.length - 2] = '^G Get Help  ^O Write Out ^W Where Is  ^C Cur Pos'
                display[display.length - 1] =
                  '^X Exit      ^R Read File ^\\ Replace   ^_ Go To Line'
              }
              let scroll = 0
              let lastCtrl = null
              let clipboard = ''
              let consoleHeight = 24
              let editHeight = consoleHeight - 5
              let maxPos = 0
              let line = 0
              let refresh = function () {
                for (let i = 0; i < editHeight; i++) {
                  if (scroll + i < buffer.length) {
                    display[display.length - consoleHeight + i + 2] = buffer[scroll + i]
                  } else {
                    display[display.length - consoleHeight + i + 2] = ''
                  }
                }
              }
              let mode = 'nano'
              if (args[0] === 'emacs') {
                mode = 'emacs'
              }
              let updateMax = true
              let prompt = null
              let exit = false
              let controlKeys = map({
                a: () => {
                  cursorPos = 0
                },
                e: () => {
                  cursorPos = buffer[line].length
                },
                k: () => {
                  clipboard = buffer[line].substring(cursorPos, buffer[line].length)
                  buffer[line] = buffer[line].substring(0, cursorPos)
                },
                u: () => {
                  clipboard = buffer[line].substring(0, cursorPos)
                  buffer[line] = buffer[line].substring(cursorPos)
                  cursorPos = 0
                },
                y: () => {
                  buffer[line] =
                    buffer[line].substring(0, cursorPos) +
                    clipboard +
                    buffer[line].substring(cursorPos, buffer[line].length)
                  cursorPos = cursorPos + clipboard.length
                },
                f: () => {
                  if (cursorPos < buffer[line].length) {
                    cursorPos = cursorPos + 1
                  } else {
                    if (line === buffer.length - 1) {
                      if (buffer[line] !== '') {
                        buffer.push('')
                      } else {
                        return
                      }
                    }
                    cursorPos = 0
                    line = line + 1
                    cursorY = editHeight - line + scroll + 2
                    if (cursorY < 3) {
                      scroll = scroll + 1
                      cursorY = cursorY + 1
                      refresh()
                    }
                  }
                },
                b: () => {
                  if (cursorPos > 0) {
                    cursorPos = cursorPos - 1
                  } else if (line > 0) {
                    line = line - 1
                    cursorPos = buffer[line].length
                    cursorY = editHeight - line + scroll + 2
                    if (cursorY > editHeight + 2) {
                      scroll = scroll - 1
                      cursorY = cursorY - 1
                      refresh()
                    }
                  }
                },
                d: () => {
                  if (cursorPos < buffer[line].length) {
                    buffer[line] =
                      buffer[line].substring(0, cursorPos) + buffer[line].substring(cursorPos + 1)
                  } else if (buffer.length > line + 1) {
                    buffer[line] = buffer[line] + buffer.splice(line + 1, 1)[0]
                    refresh()
                  }
                },
                h: () => {
                  if (cursorPos > 0) {
                    cursorPos = cursorPos - 1
                    buffer[line] =
                      buffer[line].substring(0, cursorPos) + buffer[line].substring(cursorPos + 1)
                  } else if (line > 0) {
                    let append = buffer.splice(line, 1)[0]
                    line = line - 1
                    cursorPos = buffer[line].length
                    buffer[line] = buffer[line] + append
                    cursorY = editHeight - line + scroll + 2
                    if (cursorY > editHeight + 2) {
                      scroll = scroll - 1
                      cursorY = cursorY - 1
                    }
                    refresh()
                  }
                },
                p: () => {
                  if (line === 0) {
                    return
                  }
                  line = line - 1
                  cursorY = editHeight - line + scroll + 2
                  cursorPos = Math.min(buffer[line].length, maxPos)
                  updateMax = false
                  if (cursorY > editHeight + 2) {
                    scroll = scroll - 1
                    cursorY = cursorY - 1
                    refresh()
                  }
                  // up
                },
                n: () => {
                  if (line === buffer.length - 1) {
                    if (buffer[line] !== '') {
                      buffer.push('')
                    } else {
                      return
                    }
                  }
                  line = line + 1
                  cursorY = editHeight - line + scroll + 2
                  cursorPos = Math.min(buffer[line].length, maxPos)
                  updateMax = false
                  if (cursorY < 3) {
                    scroll = scroll + 1
                    cursorY = cursorY + 1
                    refresh()
                  }
                  // down
                },
                t: () => {
                  if (cursorPos > 0) {
                    if (cursorPos < buffer[line].length) {
                      buffer[line] =
                        buffer[line].substring(0, cursorPos - 1) +
                        buffer[line][cursorPos] +
                        buffer[line][cursorPos - 1] +
                        buffer[line].substring(cursorPos + 1)
                      dbgPrompt = buffer[line]
                      cursorPos = cursorPos + 1
                    } else {
                      buffer[line] =
                        buffer[line].substring(0, cursorPos - 2) +
                        buffer[line][cursorPos - 1] +
                        buffer[line][cursorPos - 2]
                    }
                  }
                },
                w: () => {
                  let ws = ' \t \n'
                  if (cursorPos > 0) {
                    let deleteTo = cursorPos - 1
                    while (deleteTo > 0 && ws.indexOf(buffer[line][deleteTo]) !== -1) {
                      deleteTo = deleteTo - 1
                    }
                    while (deleteTo > 0 && ws.indexOf(buffer[line][deleteTo]) === -1) {
                      deleteTo = deleteTo - 1
                    }
                    if (deleteTo > 0) {
                      deleteTo = deleteTo + 1
                    }
                    if (lastCtrl !== 'w') {
                      clipboard = buffer[line].substring(deleteTo, cursorPos)
                    } else {
                      clipboard = buffer[line].substring(deleteTo, cursorPos) + clipboard
                    }
                    buffer[line] =
                      buffer[line].substring(0, deleteTo) + buffer[line].substring(cursorPos)
                    cursorPos = deleteTo
                  }
                },
                _Enter: () => {
                  line = line + 1
                  if (line === buffer.length) {
                    buffer.push('')
                  } else {
                    buffer.splice(line, 0, '')
                  }
                  if (cursorPos < buffer[line - 1].length) {
                    buffer[line] = buffer[line - 1].substring(cursorPos)
                    buffer[line - 1] = buffer[line - 1].substring(0, cursorPos)
                  }
                  cursorPos = 0
                  cursorY = editHeight - line + scroll + 2
                  if (cursorY < 3) {
                    scroll = scroll + 1
                    cursorY = cursorY + 1
                  }
                  refresh()
                },
                _Tab: () => {
                  let tab = '    '.substring(cursorPos % 4)
                  if (cursorPos < buffer[line].length) {
                    buffer[line] =
                      buffer[line].substring(0, cursorPos) + tab + buffer[line].substring(cursorPos)
                  } else {
                    buffer[line] = buffer[line] + tab
                  }
                  cursorPos += tab.length
                },
              })
              if (mode === 'nano') {
                let nanoKeys = map({
                  x: () => {
                    if (
                      orig.length === buffer.length &&
                      orig.filter(function (e, i) {
                        return e !== buffer[i]
                      }).length === 0
                    ) {
                      exit = true
                      prompt = null
                      return
                    }
                    display[display.length - 3] =
                      'Save modified buffer (ANSWERING "No" WILL DESTROY CHANGES) ? '
                    display[display.length - 2] = 'Y Yes'
                    display[display.length - 1] = 'N No           ^C Cancel'
                    dbgPrompt = display[display.length - 3]
                    let oldPos = cursorPos
                    cursorPos = dbgPrompt.length
                    cursorY = 2
                    stale = true
                    prompt = (e) => {
                      if (e.key === 'y') {
                        display[display.length - 3] = 'File Name to Write: '
                        display[display.length - 2] = '^G Get Help  ^N Append'
                        display[display.length - 1] = '^C Cancel    ^P Prepend'
                        let saveas = filename
                        dbgPrompt = display[display.length - 3] + saveas
                        display[display.length - 3] = dbgPrompt
                        cursorPos = dbgPrompt.length
                        cursorY = 2
                        stale = true
                        prompt = (e) => {
                          if (e.key === 'Backspace' || (e.ctrlKey && e.key === 'h')) {
                            saveas = saveas.substring(0, saveas.length - 1)
                            dbgPrompt = 'File Name to Write: ' + saveas
                            display[display.length - 3] = dbgPrompt
                            cursorPos = dbgPrompt.length
                            stale = true
                          } else if (e.key === 'c' && e.ctrlKey) {
                            reset()
                            display[display.length - 3] =
                              '                                 [ Cancelled ]'
                            prompt = null
                            cursorY = editHeight - line + scroll + 2
                            cursorPos = oldPos
                            stale = true
                            return
                          } else if (e.key === 'Enter') {
                            if (saveas === '') {
                              reset()
                              display[display.length - 3] =
                                '                                 [ Cancelled ]'
                              prompt = null
                              cursorY = editHeight - line + scroll + 2
                              cursorPos = oldPos
                              stale = true
                              return
                            }
                            let path = resolvePath(saveas, wd, env)
                            let file = getObj(path)
                            if (file === null) {
                              let parent = getDirOf(path)
                              if (parent === null) {
                                reset()
                                display[display.length - 3] =
                                  '        [ Error writing file: Unable to write to directory ]'
                                cursorY = editHeight - line + scroll + 2
                                cursorPos = oldPos
                                stale = true
                                return
                              }
                              file = {
                                mode: 0b110,
                                data: buffer.join('\n'),
                              }
                              parent.contents.set(getFilename(path), file)
                              exit = true
                              return
                            }
                            if (isDir(file)) {
                              reset()
                              display[display.length - 3] =
                                '                   [ Error writing file: Is a directory ]'
                              cursorY = editHeight - line + scroll + 2
                              cursorPos = oldPos
                              stale = true
                              return
                            }
                            filename = saveas
                            file.data = buffer.join('\n')
                            exit = true
                          } else if (isPrintable(e.keyCode)) {
                            saveas = saveas + e.key
                            dbgPrompt = 'File Name to Write: ' + saveas
                            display[display.length - 3] = dbgPrompt
                            cursorPos = dbgPrompt.length
                            stale = true
                          }
                        }
                      } else if (e.key === 'n') {
                        exit = true
                      } else if (e.key === 'c' && e.ctrlKey) {
                        reset()
                        display[display.length - 3] =
                          '                                 [ Cancelled ]'
                        prompt = null
                        cursorY = editHeight - line + scroll + 2
                        cursorPos = oldPos
                        stale = true
                      }
                    }
                  },
                })
                for (let entry of nanoKeys.entries()) {
                  controlKeys.set(entry[0], entry[1])
                }
              }
              // controlKeys.set('V', controlKeys.get('v'))
              let controlToChar = map({
                Delete: 'd',
                Backspace: 'h',
                ArrowLeft: 'b',
                ArrowRight: 'f',
                ArrowUp: 'p',
                ArrowDown: 'n',
                Home: 'a',
                End: 'e',
                // 'Insert': 'V',
                Enter: '_Enter', // kind of a hacky workaround.. this map should probably just hold functions
                Tab: '_Tab',
              })
              for (let i = 0; i < consoleHeight; i++) {
                display.push('')
              }
              display[display.length - consoleHeight] =
                '  ashedit (' +
                mode +
                ' mode)         ' +
                (filename !== '' ? 'File: ' + filename : 'New Buffer')
              display[display.length - consoleHeight + 1] = ''
              reset()
              cursorY = editHeight - line + scroll + 2
              refresh()
              pushProg({
                prompt: '',
                showPrompt: false,
                buffer: display,
              })
              while (true) {
                let e = await dbgStdin.readKey()
                if (prompt !== null) {
                  prompt(e)
                  if (exit) {
                    cursorY = 0
                    display.length -= consoleHeight
                    stale = true
                    dbgPrompt = ''
                    cursorPos = 0
                    popProg()
                    return 0
                  }
                  continue
                }
                if (!e.ctrlKey) {
                  lastCtrl = null
                }
                updateMax = true
                if (e.ctrlKey) {
                  if (controlKeys.has(e.key)) {
                    controlKeys.get(e.key)(e)
                    lastCtrl = e.key
                  }
                } else if (controlToChar.has(e.key) && controlKeys.has(controlToChar.get(e.key))) {
                  controlKeys.get(controlToChar.get(e.key))(e)
                  lastCtrl = e.key
                } else if (isPrintable(e.keyCode)) {
                  if (cursorPos < buffer[line].length) {
                    buffer[line] =
                      buffer[line].substring(0, cursorPos) +
                      e.key +
                      buffer[line].substring(cursorPos)
                  } else {
                    buffer[line] = buffer[line] + e.key
                  }
                  cursorPos++
                }
                if (prompt !== null) {
                  continue
                }
                if (updateMax) {
                  maxPos = cursorPos
                }
                stale = true
                dbgPrompt = buffer[line]
                display[display.length - (editHeight - line + scroll + 3)] = buffer[line]
                if (exit) {
                  cursorY = 0
                  display.length -= consoleHeight
                  stale = true
                  dbgPrompt = ''
                  cursorPos = 0
                  popProg()
                  return 0
                }
              }
            },
          },
        }),
      },
    }),
  })

  makeShell = async (stdin, stdout, stderr, wd, environment, interactive, login, primary) => {
    let shellArgs = ['-']
    let typed = ''
    let clipboard = ''
    environment = environment || new Environment()
    if (primary) {
      Object.assign(window, { environment })
    }
    environment.set('PATH', '/bin')
    environment.set('HOME', '/home')
    wd = wd || environment.get('HOME')
    if (stderr === null) {
      stderr = stdout
    }
    let history = []
    let historyScroll = 0
    let historyPushed = false
    let dirstack = []
    let lastdir = wd
    let functions = new Map()
    let aliases = new Map()
    let getFileStream = (filename: string, mode: 'read' | 'write'): FileStream | null => {
      const path = resolvePath(filename, wd, environment)
      let file = getFile(path)
      if (file === null && mode === 'write') {
        const parent = getDirOf(path)
        if (parent !== null && !parent.contents.has(getFilename(path))) {
          file = { mode: 0b110, data: '' }
          parent.contents.set(getFilename(path), file)
        }
      }
      if (file === null || typeof file.data !== 'string') {
        stderr.write(filename + ': cannot ' + mode + ' file\n')
        return null
      }
      return new FileStream(filename, file.data, (content: string) => {
        file.data = content
      })
    }
    let looping = true
    let makeRun
    let execute
    let runCommand
    makeRun = (execArgs, interactive, depth: number) => {
      return {
        exec: (args: string[], stdin, stdout, stderr): Promise<number> => {
          return runCommand(args, stdin, stdout, stderr, execArgs, interactive, depth)
        },
        env: (name: string): string => {
          if (name.length === 1 && name >= '0' && name <= '9') {
            return execArgs[name] ?? ''
          }
          if (name === '-' && interactive) {
            return 'i'
          }
          return environment.get(name)
        },
      }
    }
    execute = async (script, stdin, stdout, stderr, execArgs, interactive, depth = 0) => {
      if (depth >= 32) {
        stderr.write('Maximum command expansion depth reached\n')
        return 1
      }
      let [s, err] = await Parser.ParseString(script)
      s.getFile = getFileStream
      if (interactive && depth === 0) {
        // TODO: switch to PS1 environment variable
        stdout.write(that.prompt + script + '\n')
      }
      if (err !== null) {
        stderr.write('Error parsing line: ' + BashError[err] + '\n')
        return 1
      }
      return await s.run(makeRun(execArgs, interactive, depth), stdin, stdout, stderr)
    }
    function saveHistory() {
      if (!interactive) return

      const path = resolvePath(environment.get('HISTFILE'), wd, environment)
      const parent = getDirOf(path)
      if (!parent) return
      const name = getFilename(path)
      const entry = parent.contents.get(name)
      if (entry && typeof entry.data !== 'string') return

      const limit = Number.parseInt(environment.get('HISTSIZE'), 10)
      const entries = history.filter((line) => line.length > 0)
      const data = (limit === 0 ? [] : limit > 0 ? entries.slice(-limit) : entries).join('\n')
      if (entry) entry.data = data
      else parent.contents.set(name, { mode: 0b110, data })
    }
    let exit = () => {
      saveHistory()
      if (dbgStack.length > 1) {
        popProg()
        looping = false
      } else {
        dbgActive = false
      }
    }
    runCommand = async (
      args,
      stdin,
      stdout,
      stderr,
      execArgs,
      interactive,
      depth: number,
    ): Promise<number> => {
      if (args.length === 0 || args[0][0] === '#') {
        return 0
      }
      if (args[0].indexOf('/') !== -1) {
        // path
        let resolved = resolvePath(args[0], wd, environment)
        if (files.has(resolved)) {
          // directory
          stderr.write('-: ' + args[0] + ': Is a directory\n')
          return 1
        }
        const file = getFile(resolved)
        if (file === null) {
          stderr.write('-: ' + args[0] + ': No such file or directory\n')
          return 127
        }
        if ((file.mode & 0b001) === 0) {
          stderr.write('-: ' + args[0] + ': Permission denied\n')
          return 126
        }
        if (Object.hasOwn(file, 'exec')) {
          return await file.exec(args, stdin, stdout, stderr, wd, environment)
        }
        return await execute(file.data, stdin, stdout, stderr, args, false, depth + 1)
      }

      if (aliases.has(args[0])) {
        const quotedArgs = args.slice(1).map((arg) => "'" + arg.replaceAll("'", "'\\''") + "'")
        const line = [aliases.get(args[0]), ...quotedArgs].join(' ')
        return await execute(line, stdin, stdout, stderr, execArgs, interactive, depth + 1)
      }

      // builtin
      if (args[0] === 'cd' || args[0] === 'pushd') {
        if (args.length === 1) {
          wd = resolvePath('~', wd, environment)
          return 0
        }
        if (args[1] === '-') {
          args[1] = lastdir
          stdout.write(lastdir + '\n')
        }
        let path = resolvePath(args[1], wd, environment)
        if (getFile(path) !== null) {
          stderr.write('-: cd: ' + args[1] + ': Not a directory\n')
          return 1
        }
        if (!files.has(path)) {
          stderr.write('-: cd: ' + args[1] + ': No such file or directory\n')
          return 2
        }
        if (args[0] === 'pushd') {
          dirstack.unshift(wd)
          stdout.write(path + ' ' + dirstack.join(' ') + '\n')
        }
        lastdir = wd
        wd = path
        return 0
      } else if (args[0] === 'popd') {
        if (dirstack.length === 0) {
          stderr.write('popd: directory stack is empty\n')
          return 1
        }
        const path = dirstack[0]
        if (getFile(path) !== null) {
          stderr.write('-: cd: ' + args[1] + ': Not a directory\n')
          return 1
        }
        if (!files.has(path)) {
          stderr.write('-: cd: ' + args[1] + ': No such file or directory\n')
          return 2
        }
        dirstack.shift()
        lastdir = wd
        wd = path
        stdout.write(wd + ' ' + dirstack.join(' ') + '\n')
        return 0
      } else if (args[0] === 'dirs') {
        stdout.write(wd + ' ' + dirstack.join(' ') + '\n')
        return 0
      } else if (args[0] === 'exit') {
        exit()
        return 0
      } else if (args[0] === 'function') {
        let parts = /function ([^{]+) \{([^}]*)\}/.exec(args.join(' '))
        if (parts === null) {
          stderr.write('function: syntax error\n')
          return 1
        }
        functions.set(parts[1], parts[2])
        return 0
      } else if (args[0] === 'alias') {
        if (args.length === 1) {
          for (let key of aliases.keys()) {
            stdout.write('alias ' + key + "='" + aliases.get(key).replace("'", "'\\''") + "'\n")
          }
          return 0
        }
        for (let arg = 1; arg < args.length; arg++) {
          let i = args[arg].indexOf('=')
          if (i === -1) {
            if (!aliases.has(args[arg])) {
              stderr.write('-: alias: ' + args[arg] + ': not found\n')
              continue
            }
            stdout.write(
              'alias ' + args[arg] + "='" + aliases.get(args[arg]).replace("'", "'\\''") + "'\n",
            )
            continue
          }
          aliases.set(args[arg].substring(0, i), args[arg].substring(i + 1))
          continue
        }
        return 0
      } else if (args[0] === 'history') {
        for (let i = 0; i < history.length; i++) {
          stdout.write('    '.substring(Math.log10(i)) + i + '  ' + history[i] + '\n')
        }
        return 0
      }

      if (functions.has(args[0])) {
        return await execute(functions.get(args[0]), stdin, stdout, stderr, args, false, depth + 1)
      }

      // bin
      let paths = environment.get('PATH').split(':')
      for (let path of paths) {
        let file = getFile(path + '/' + args[0])
        if (file !== null) {
          if ((file.mode & 0b001) !== 0) {
            if (file.hasOwnProperty('exec')) {
              let status = file.exec(args, stdin, stdout, stderr, wd, environment)
              if (status instanceof Promise) {
                let val = await status
                return val
              }
              return status
            } else {
              // TODO: make new shell here instead of reusing?
              return await execute(file.data, stdin, stdout, stderr, args, false, depth + 1)
            }
          }
        }
      }
      stderr.write('-: ' + args[0] + ': command not found\n')
      return 127
    }

    let lastCtrl = null
    let lastKey = ''
    let controlKeys = map({
      a: () => {
        cursorPos = 0
      },
      e: () => {
        cursorPos = typed.length
      },
      k: () => {
        clipboard = typed.substring(cursorPos, typed.length)
        typed = typed.substring(0, cursorPos)
      },
      u: () => {
        clipboard = typed.substring(0, cursorPos)
        typed = typed.substring(cursorPos)
        cursorPos = 0
      },
      y: () => {
        typed = typed.substring(0, cursorPos) + clipboard + typed.substring(cursorPos, typed.length)
        cursorPos = cursorPos + clipboard.length
      },
      f: () => {
        if (cursorPos < typed.length) {
          cursorPos = cursorPos + 1
        }
      },
      b: () => {
        if (cursorPos > 0) {
          cursorPos = cursorPos - 1
        }
      },
      d: () => {
        if (cursorPos < typed.length) {
          typed = typed.substring(0, cursorPos) + typed.substring(cursorPos + 1)
        } else if (typed === '') {
          dbgActive = false
        }
      },
      h: () => {
        if (cursorPos > 0) {
          cursorPos = cursorPos - 1
          typed = typed.substring(0, cursorPos) + typed.substring(cursorPos + 1)
        }
      },
      p: () => {
        if (historyScroll < history.length) {
          if (historyScroll === 0 && history.length > 0 && history[history.length - 1] !== typed) {
            history.push(typed)
            historyPushed = true
            historyScroll = historyScroll + 1
          }
          historyScroll = historyScroll + 1
          typed = history[history.length - historyScroll]
          cursorPos = typed.length
        }
      },
      n: () => {
        if (historyScroll > 1) {
          historyScroll = historyScroll - 1
          typed = history[history.length - historyScroll]
          cursorPos = typed.length
        }
      },
      l: () => {
        dbgLog.length = 1
        dbgTimes.length = 1
        dbgLog[0] = typed
      },
      t: () => {
        if (cursorPos > 0) {
          if (cursorPos < typed.length) {
            typed =
              typed.substring(0, cursorPos - 1) +
              typed[cursorPos] +
              typed[cursorPos - 1] +
              typed.substring(cursorPos + 1)
            dbgPrompt = typed
            cursorPos = cursorPos + 1
          } else {
            typed = typed.substring(0, cursorPos - 2) + typed[cursorPos - 1] + typed[cursorPos - 2]
          }
        }
      },
      w: () => {
        let ws = ' \t \n'
        if (cursorPos > 0) {
          let deleteTo = cursorPos - 1
          while (deleteTo > 0 && ws.indexOf(typed[deleteTo]) !== -1) {
            deleteTo = deleteTo - 1
          }
          while (deleteTo > 0 && ws.indexOf(typed[deleteTo]) === -1) {
            deleteTo = deleteTo - 1
          }
          if (deleteTo > 0) {
            deleteTo = deleteTo + 1
          }
          if (lastCtrl !== 'w') {
            clipboard = typed.substring(deleteTo, cursorPos)
          } else {
            clipboard = typed.substring(deleteTo, cursorPos) + clipboard
          }
          typed = typed.substring(0, deleteTo) + typed.substring(cursorPos)
          cursorPos = deleteTo
        }
      },
      _Tab: () => {
        let wb = '\'" \t\n=:()|<>&'
        let escaped = ''
        let filtered = ''
        let wroteCmd = false
        let startCmd = true

        let quoted = -1
        let qt = '"\''
        let c = cursorPos
        for (let i = 0; i < cursorPos; i++) {
          if (typed[i] === '\\' && i < cursorPos - 1) {
            escaped = escaped + typed[i] + typed[i + 1]
            filtered = filtered + '__'
            i++
            c++
            wroteCmd = true
            continue
          }
          if (quoted !== -1) {
            if (qt.indexOf(typed[i]) === quoted) {
              quoted = -1
            }
            escaped = escaped + typed[i]
            filtered = filtered + '_'
            wroteCmd = true
            continue
          } else if (qt.indexOf(typed[i]) !== -1) {
            quoted = qt.indexOf(typed[i])
            escaped = escaped + typed[i]
            filtered = filtered + '_'
            wroteCmd = true
            continue
          }
          if (wb.indexOf(typed[i]) !== -1) {
            escaped = escaped + typed[i]
            filtered = filtered + ' '
            if (wroteCmd) {
              startCmd = false
            }
            if (typed[i] === '|') {
              startCmd = true
              wroteCmd = false
            }
            continue
          }
          escaped = escaped + typed[i]
          filtered = filtered + '_'
          wroteCmd = true
        }
        let wordStart = filtered.lastIndexOf(' ', c)
        let arg = escaped.substring(wordStart + 1, c)
        if (arg.length === 0 && !environment.flag('EXPAND_EMPTY')) {
          return
        }
        if (quoted !== -1) {
          arg = arg + qt[quoted]
        }

        let fn = arg
        let absolute = arg.length > 0 && arg[0] === '/'
        let matches = []
        let wasDir = false
        let dirn = wd
        if (arg.length > 0 && arg[0] === '$') {
          // environment variables
          let evar = arg.substring(1)
          for (let key of environment.keys()) {
            if (key.startsWith(evar)) {
              matches.push('$' + key)
            }
          }
        } else {
          let splitAt = arg.lastIndexOf('/')
          fn = arg.replace(/\\/g, '')
          if (quoted !== -1) {
            fn = fn.substring(1, fn.length - 1)
          }
          if (splitAt !== -1) {
            // path
            dirn = fn.substring(0, fn.lastIndexOf('/'))
            fn = fn.substring(fn.lastIndexOf('/') + 1)
          } else if (startCmd) {
            // go through path
            let paths = environment.get('PATH').split(':')
            for (let path of paths) {
              let pathDir = getDir(path)
              if (pathDir === null) {
                continue
              }
              for (let objName of pathDir.contents.keys()) {
                if (objName.startsWith(fn)) {
                  matches.push(objName)
                }
              }
            }
          }
          let resolved = resolvePath(dirn, wd, environment)
          let dir = getDir(resolved)
          if (dir !== null) {
            for (let objName of dir.contents.keys()) {
              if (objName.startsWith(fn)) {
                let hasDir = getDir(resolved + (resolved === '/' ? objName : '/' + objName))
                wasDir = hasDir !== null
                if (startCmd && !wasDir) {
                  let file = getFile(resolved + '/' + objName)
                  if (file === null || (file.mode & 0b001) === 0) {
                    continue
                  }
                }
                if (dirn !== wd || absolute) {
                  matches.push(objName)
                } else {
                  matches.push(objName)
                }
              }
            }
          }
        }

        if (matches.length === 1) {
          if (dirn !== wd || absolute) {
            matches[0] = dirn + '/' + matches[0]
          }
          if (quoted === -1) {
            matches[0] = matches[0].replace(/ /g, '\\ ')
          } else {
            matches[0] = qt[quoted] + matches[0]
          }
          if (wasDir) {
            matches[0] = matches[0] + '/'
          } else {
            matches[0] = matches[0] + (quoted === -1 ? ' ' : qt[quoted] + ' ')
          }
          typed = escaped.substring(0, wordStart + 1) + matches[0] + typed.substring(cursorPos)
          cursorPos = wordStart + 1 + matches[0].length
        } else if (lastKey === 'Tab') {
          if (matches.length > 0) {
            stderr.write(that.prompt + typed + '\n')
            stderr.write(matches.join('  ') + '\n')
          }
        } else if (matches.length > 1) {
          let checking = fn.length
          let going = true
          while (going && checking < matches[0].length) {
            for (let i = 0; i < matches.length; i++) {
              if (checking >= matches[i].length || matches[i][checking] !== matches[0][checking]) {
                going = false
                break
              }
            }
            checking++
          }
          checking--
          let best = matches[0].substring(0, checking)
          if (dirn !== wd || absolute) {
            best = dirn + '/' + best
          }
          if (quoted === -1) {
            best = best.replace(/ /g, '\\ ')
          } else {
            best = qt[quoted] + best
          }
          typed = escaped.substring(0, wordStart + 1) + best + typed.substring(cursorPos)
          cursorPos = wordStart + 1 + best.length
        }
      },
    })
    // controlKeys.set('V', controlKeys.get('v'))
    let controlToChar = map({
      Delete: 'd',
      Backspace: 'h',
      ArrowLeft: 'b',
      ArrowRight: 'f',
      ArrowUp: 'p',
      ArrowDown: 'n',
      Home: 'a',
      End: 'e',
      // 'Insert': 'V',
      Tab: '_Tab', // kind of a hacky workaround.. this map should probably just hold functions
    })
    /* if (interactive) {
      stderr.write('motd\n')
    } */
    if (environment.has('HOME')) {
      if (login) {
        let file = getFile(environment.get('HOME') + '/.profile')
        if (file !== null) {
          await execute(file.data, stdin, stdout, stderr, shellArgs, false)
        }

        file = getFile('/etc/profile')
        if (file !== null) {
          await execute(file.data, stdin, stdout, stderr, shellArgs, false)
        }
      }
      if (interactive) {
        let file = getFile(environment.get('HOME') + '/.rc')
        if (file !== null) {
          await execute(file.data, stdin, stdout, stderr, shellArgs, false)
        }

        file = getFile('/etc/rc')
        if (file !== null) {
          await execute(file.data, stdin, stdout, stderr, shellArgs, false)
        }
      }
    }
    if (environment.has('HISTFILE')) {
      let path = resolvePath(environment.get('HISTFILE'), wd, environment)
      const histfile = getFile(path)
      if (typeof histfile?.data === 'string') {
        history = histfile.data.split('\n')
      }
    }
    const that = {
      execute: execute,
      stdin: stdin,
      stdout: stdout,
      stderr: stderr,
      prompt: '$ ',
      showPrompt: true,
      exit: exit,
      saveHistory,
    }
    if (primary) {
      setPrimary(that)
    }
    if (interactive) {
      pushProg(that)
      while (looping) {
        let e = await dbgStdin.readKey()
        if (!e.ctrlKey) {
          lastCtrl = null
        }
        if (e.ctrlKey) {
          if (controlKeys.has(e.key)) {
            controlKeys.get(e.key)(e)
            lastCtrl = e.key
          }
        } else if (e.keyCode === 13) {
          // enter
          if (history.length === 0 || (history[history.length - 1] !== typed && !historyPushed)) {
            history.push(typed)
          }
          if (historyPushed) {
            history[history.length - 1] = typed
          }
          cursorPos = 0
          dbgPrompt = ''
          historyScroll = 0
          if (typed.length === 0) {
            dbgActive = false
          } else {
            try {
              await execute(typed, stdin, stdout, stderr, shellArgs, true)
            } catch (error) {
              console.error(error)
              stderr.write('Command failed unexpectedly\n')
            }
          }
          typed = ''
        } else if (isPrintable(e.keyCode)) {
          if (cursorPos < typed.length) {
            typed = typed.substring(0, cursorPos) + e.key + typed.substring(cursorPos)
          } else {
            typed = typed + e.key
          }
          cursorPos++
          dbgPrompt = typed
        } else if (controlToChar.has(e.key) && controlKeys.has(controlToChar.get(e.key))) {
          controlKeys.get(controlToChar.get(e.key))(e)
          lastCtrl = e.key
        }

        lastKey = e.key

        dbgPrompt = typed
        stale = true
      }
    } else {
      return that
    }
  }
  let realdbg = (...args) => {
    let str = ''
    for (let i = 0; i < args.length; i++) {
      if (i > 0) {
        str = str + ' '
      }
      if (typeof args[i] === 'string') {
        str = str + args[i]
      } else if (args[i] === undefined) {
        str = str + 'undefined'
      } else if (args[i] === null) {
        str = str + 'null'
      } else {
        str = str + args[i].toString()
      }
    }
    shell.stdout.write(str + '\n')
  }
  setPrimary = (sh) => {
    shell = sh
    dbg = realdbg
    Object.assign(window, { dbg: realdbg })
    for (let i = 0; i < dbgWait.length; i++) {
      dbg(...dbgWait[i])
    }
  }

  Object.assign(window, { dbg, dbgTimes })
  let dbgStdout = new ReadWriter()
  Object.assign(window, { dbgStdout })
  ;(async () => {
    let lastNewline = true
    while (true) {
      let [data, err] = await dbgStdout.read()
      if (err !== null) {
        console.log('Error in dbgStdout:', err)
        break
      }
      if (data.indexOf('\n') === data.length - 1) {
        // probably most common case.. print one line
        if (lastNewline) {
          dbgLog.push(data.substring(0, data.length - 1))
          dbgTimes.push(Date.now())
        } else {
          dbgLog[dbgLog.length - 1] += data.substring(0, data.length - 1)
          dbgTimes[dbgTimes.length - 1] = Date.now()
        }
        lastNewline = true
      } else if (data.indexOf('\n') !== -1) {
        let lines = data.split('\n')
        let time = Date.now()
        for (let i = 0; i < lines.length; i++) {
          if (i === 0 && !lastNewline) {
            dbgLog[dbgLog.length - 1] += lines[i]
            dbgTimes[dbgTimes.length - 1] = time
            continue
          }
          if (i === lines.length - 1 && data[data.length - 1] === '\n') {
            break
          }
          dbgLog.push(lines[i])
          dbgTimes.push(time)
        }
        lastNewline = data[data.length - 1] === '\n'
      } else {
        if (lastNewline) {
          dbgLog.push(data)
          dbgTimes.push(Date.now())
        } else {
          dbgLog[dbgLog.length - 1] += data
          dbgTimes[dbgTimes.length - 1] = Date.now()
        }
        lastNewline = false
      }
    }
  })()
  makeShell(dbgStdin, dbgStdout, dbgStdout, null, null, true, true, true)

  const colors = {
    background: '#091219',
    panel: '#101f29',
    hover: '#18343b',
    border: '#314752',
    text: '#edf5f3',
    dim: '#a7bdc6',
    mint: '#79f0ce',
    coral: '#ff8c83',
    amber: '#ffcf83',
  }
  const pointer = { x: -1, y: -1 }
  const buttons: { x: number; y: number; w: number; h: number; action: () => void }[] = []
  const margin = () => (width < 620 ? 12 : 24)
  const guides = [
    ['WASD', 'Move your ship.'],
    ['Mouse / LMB', 'Aim and hold to fire. Keep away from red ships.'],
    ['2  3  Z  X  C', 'Change hull. Your damage and Pewgun carry over.'],
    ['1 / R', 'Equip Pewgun. Press R to reload after firing.'],
    ['Q', 'Switch between Pewgun and your built-in gun.'],
    ['Enter / `', 'Open the shell. Esc returns to the arena.'],
  ]

  function label(
    value: string,
    x: number,
    y: number,
    size = 12,
    color = colors.text,
    max?: number,
  ) {
    ctx.fillStyle = color
    ctx.font = `${size}px ui-monospace, Consolas, monospace`
    if (max === undefined) ctx.fillText(value, x, y)
    else ctx.fillText(value, x, y, max)
  }

  function heading(value: string, x: number, y: number, size: number) {
    ctx.fillStyle = colors.text
    ctx.font = `700 ${size}px system-ui, sans-serif`
    ctx.fillText(value, x, y)
  }

  function box(
    x: number,
    y: number,
    w: number,
    h: number,
    fill = colors.panel,
    stroke = colors.border,
  ) {
    ctx.fillStyle = fill
    ctx.fillRect(x, y, w, h)
    ctx.strokeStyle = stroke
    ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1)
  }

  function contains(bounds: { x: number; y: number; w: number; h: number }) {
    return (
      pointer.x >= bounds.x &&
      pointer.x < bounds.x + bounds.w &&
      pointer.y >= bounds.y &&
      pointer.y < bounds.y + bounds.h
    )
  }

  function button(x: number, y: number, w: number, h: number, action: () => void, active = false) {
    const bounds = { x, y, w, h, action }
    buttons.push(bounds)
    const hover = contains(bounds)
    box(
      x,
      y,
      w,
      h,
      hover || active ? colors.hover : colors.panel,
      hover || active ? colors.mint : colors.border,
    )
  }

  function key(value: string, x: number, y: number, w: number) {
    box(x, y, w, 22, colors.background)
    ctx.textAlign = 'center'
    label(value, x + w / 2, y + 15, 11, colors.mint)
    ctx.textAlign = 'left'
  }

  const gridStep = 44
  const gridTileSize = gridStep * 4
  const gridTransform = new DOMMatrix()
  let gridPattern: CanvasPattern
  let arenaVignette: CanvasGradient
  let paintPending = true
  let hoveredButton: (typeof buttons)[number]

  function makeGridPattern() {
    const tile = document.createElement('canvas')
    tile.width = tile.height = gridTileSize
    const grid = tile.getContext('2d')
    grid.fillStyle = colors.background
    grid.fillRect(0, 0, gridTileSize, gridTileSize)
    for (let i = 0; i < gridTileSize; i += gridStep) {
      grid.fillStyle = i === 0 ? '#243844' : '#182832'
      grid.fillRect(i, 0, 1, gridTileSize)
      grid.fillRect(0, i, gridTileSize, 1)
    }
    grid.fillStyle = '#324a54'
    grid.fillRect(0, 0, 4, 4)
    return ctx.createPattern(tile, 'repeat')
  }

  function resizeBackdrop() {
    gridPattern ??= makeGridPattern()
    arenaVignette = ctx.createRadialGradient(
      width / 2,
      height / 2,
      0,
      width / 2,
      height / 2,
      Math.max(1, Math.hypot(width, height) / 2),
    )
    arenaVignette.addColorStop(0, 'rgba(16, 51, 56, .20)')
    arenaVignette.addColorStop(1, 'rgba(4, 10, 16, .70)')
  }

  function drawBackdrop() {
    gridTransform.e = Math.round(width / 2 + camera[12]) % gridTileSize
    gridTransform.f = Math.round(height / 2 - camera[13]) % gridTileSize
    gridPattern.setTransform(gridTransform)
    ctx.fillStyle = gridPattern
    ctx.fillRect(0, 0, width, height)
    ctx.fillStyle = arenaVignette
    ctx.fillRect(0, 0, width, height)
  }

  function drawGeometry(
    geometry: ReturnType<typeof geometryFor>,
    fill: string,
    accent: string,
    screenScale: number,
  ) {
    ctx.fillStyle = fill
    ctx.fill(geometry.surface)
    ctx.globalAlpha = 0.37
    ctx.strokeStyle = accent
    ctx.lineWidth = 0.75 / screenScale
    ctx.stroke(geometry.surface)
    ctx.globalAlpha = 1
    ctx.lineWidth = 1.15 / screenScale
    ctx.stroke(geometry.outline)
  }

  function drawIcon(modelName: string, x: number, y: number, size: number, angle = 0) {
    const geometry = geometryFor(modelName)
    const scale = size / geometry.radius
    ctx.save()
    ctx.translate(x, y)
    ctx.rotate(angle)
    ctx.scale(scale, -scale)
    drawGeometry(geometry, '#21494b', colors.mint, scale)
    ctx.restore()
  }

  function worldX(pos: vec2) {
    return pos[0] * camera[0] + camera[12]
  }

  function worldY(pos: vec2) {
    return pos[1] * camera[5] + camera[13]
  }

  function outsideView(x: number, y: number, pad: number) {
    return Math.abs(x) > width / 2 + pad || Math.abs(y) > height / 2 + pad
  }

  function drawCraft(mesh: MeshInstance, x: number, y: number, fill: string, accent: string) {
    const scaleX = mesh.scale * camera[0]
    const scaleY = mesh.scale * camera[5]
    const scale = Math.max(Math.abs(scaleX), Math.abs(scaleY))
    if (scale === 0 || outsideView(x, y, mesh.geometry.radius * scale + 2)) return

    ctx.save()
    ctx.translate(x, y)
    ctx.scale(scaleX, scaleY)
    ctx.rotate(mesh.rotation)
    drawGeometry(mesh.geometry, fill, accent, scale)
    ctx.restore()
  }

  function drawThreatMarker(x: number, y: number) {
    if (Math.abs(x) < width / 2 - 25 && Math.abs(y) < height / 2 - 25) return
    const factor = Math.min((width / 2 - 15) / Math.abs(x), (height / 2 - 15) / Math.abs(y))
    ctx.save()
    ctx.translate(x * factor, y * factor)
    ctx.rotate(Math.atan2(y, x))
    ctx.fillStyle = colors.coral
    ctx.beginPath()
    ctx.moveTo(6, 0)
    ctx.lineTo(-5, 4)
    ctx.lineTo(-5, -4)
    ctx.closePath()
    ctx.fill()
    ctx.restore()
  }

  function drawSpawnWarning() {
    const x = worldX(incoming.pos)
    const y = worldY(incoming.pos)
    drawThreatMarker(x, y)
    if (outsideView(x, y, 28)) return
    const progress = Math.max(0, 1 - (incoming.arrivesAt - now) / spawnWarning)
    ctx.strokeStyle = '#ff8c8366'
    ctx.lineWidth = 1
    ctx.beginPath()
    ctx.arc(x, y, 23, 0, Math.PI * 2)
    ctx.stroke()
    ctx.strokeStyle = colors.coral
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.arc(x, y, 23, Math.PI / 2, Math.PI / 2 + progress * Math.PI * 2)
    ctx.stroke()
    ctx.fillStyle = colors.coral
    ctx.fillRect(x - 4, y, 8, 1)
    ctx.fillRect(x, y - 4, 1, 8)
  }

  function drawProjectiles() {
    if (!bullets.length) return
    ctx.beginPath()
    let bullet
    while ((bullet = bullets.next()) !== null) {
      const x = worldX(bullet.pos)
      const y = worldY(bullet.pos)
      if (outsideView(x, y, 24)) continue
      const dx = bullet.delta[0] * camera[0]
      const dy = bullet.delta[1] * camera[5]
      const trail = Math.min(1, 20 / Math.hypot(dx, dy))
      ctx.moveTo(x - dx * trail, y - dy * trail)
      ctx.lineTo(x, y)
    }
    ctx.lineCap = 'round'
    ctx.strokeStyle = '#e8a95755'
    ctx.lineWidth = 4
    ctx.stroke()
    ctx.strokeStyle = '#ffe3b5'
    ctx.lineWidth = 1.4
    ctx.stroke()
    ctx.lineCap = 'butt'
  }

  function drawWorld() {
    if (!ship) return
    ctx.save()
    ctx.translate(width / 2, height / 2)
    ctx.scale(1, -1)
    if (incoming) drawSpawnWarning()

    let enemy: Ship
    while ((enemy = entities.next()) !== null) {
      const x = worldX(enemy.pos)
      const y = worldY(enemy.pos)
      drawThreatMarker(x, y)
      const flash = now < enemy.hitFlashUntil
      drawCraft(enemy.mesh, x, y, flash ? '#be6765' : '#562f39', flash ? '#ffd2ba' : colors.coral)
      if (enemy.hitpoints < enemy.maxHitpoints && !outsideView(x, y - 30, 12)) {
        ctx.fillStyle = colors.border
        ctx.fillRect(x - 12, y - 30, 24, 2)
        ctx.fillStyle = colors.coral
        ctx.fillRect(x - 12, y - 30, (24 * enemy.hitpoints) / enemy.maxHitpoints, 2)
      }
    }

    drawProjectiles()
    const x = worldX(ship.pos)
    const y = worldY(ship.pos)
    const alive = ship.hitpoints > 0
    const impact = 4 * (1 - (hitUntil - now) / contactCooldown)
    const flash = alive && impact < 1
    if (flash) {
      ctx.strokeStyle = colors.coral
      ctx.globalAlpha = 0.7 * (1 - impact)
      ctx.lineWidth = 1
      ctx.beginPath()
      ctx.arc(x, y, 27 + impact * 15, 0, Math.PI * 2)
      ctx.stroke()
      ctx.globalAlpha = 1
    }
    drawCraft(
      ship.mesh,
      x,
      y,
      alive ? '#244b4d' : '#342d37',
      alive ? (flash ? '#ddfff4' : colors.mint) : colors.dim,
    )
    const weapon = ship.equipment.active
    const builtIn = weapon === ship.equipment.builtin
    drawCraft(
      weapon.mesh,
      worldX(weapon.pos),
      worldY(weapon.pos),
      builtIn ? '#57939d' : '#a47242',
      builtIn ? '#d9ffef' : colors.amber,
    )

    ctx.restore()
  }

  function drawLaunch() {
    const short = height < 520
    const wide = width >= 740 || (short && width >= 570)
    const w = Math.min(width - margin() * 2, wide ? 1000 : 430)
    const x = (width - w) / 2
    const rosterWidth = wide ? Math.min(380, w * 0.43) : w
    const rosterX = wide ? x + w - rosterWidth : x
    const rowHeight = short ? 33 : wide ? 50 : 39
    const rosterHeight = 56 + rowHeight * 5
    const introHeight = wide ? 0 : short ? 135 : 189
    const y = Math.max(52, (height - (wide && !short ? 396 : introHeight + rosterHeight)) / 2)
    const rosterY = y + introHeight
    const large = wide && !short

    label('FLIGHT TRAINING', x, y + 17, 12, colors.mint)
    heading('ArenaSH', x, y + (large ? 94 : short ? 64 : 76), large ? 78 : short ? 48 : 58)
    label('Pilot a ship. Clear waves.', x, y + (large ? 131 : short ? 91 : 111), 15, colors.text)
    label(
      'Try commands in the built-in shell.',
      x,
      y + (large ? 156 : short ? 113 : 132),
      13,
      colors.dim,
    )
    if (large) {
      const cx = x + (w - rosterWidth - 40) / 2
      const cy = y + 278
      ctx.strokeStyle = colors.border
      ctx.beginPath()
      ctx.arc(cx, cy, 87, 0, Math.PI * 2)
      ctx.moveTo(cx + 65, cy)
      ctx.arc(cx, cy, 65, 0, Math.PI * 2)
      ctx.moveTo(cx - 101, cy)
      ctx.lineTo(cx + 101, cy)
      ctx.moveTo(cx, cy - 101)
      ctx.lineTo(cx, cy + 101)
      ctx.stroke()
      drawIcon('dream', cx, cy, 68, 0.62)
    }

    box(rosterX, rosterY, rosterWidth, rosterHeight)
    label('SELECT A SHIP', rosterX + 18, rosterY + 30, 13, colors.mint)
    const descriptions = ['Fast fire', 'Fastest hull', 'Wide spread', '', '']
    for (let i = 1; i < hand.length; i++) {
      const card = hand[i]
      const rowY = rosterY + 45 + (i - 1) * rowHeight
      button(rosterX + 10, rowY, rosterWidth - 20, rowHeight - 5, () => equipLoadout(i))
      key(boundKeys.get(i).toUpperCase(), rosterX + 20, rowY + (rowHeight - 27) / 2, 24)
      drawIcon(card.ship.modelName, rosterX + 65, rowY + (rowHeight - 5) / 2, 11)
      label(card.name, rosterX + 87, rowY + (rowHeight - 5) / 2 + 5, 13)
      if (rosterWidth >= 275 && descriptions[i - 1]) {
        ctx.textAlign = 'right'
        label(
          descriptions[i - 1],
          rosterX + rosterWidth - 22,
          rowY + (rowHeight - 5) / 2 + 5,
          11,
          colors.dim,
        )
        ctx.textAlign = 'left'
      }
    }
  }

  function drawActions() {
    const m = margin()
    button(width - m - 154, m, 76, 34, openShell)
    label('↵ Shell', width - m - 144, m + 22, 12)
    button(width - m - 70, m, 70, 34, toggleGuide, guideOpen)
    label('F1 Help', width - m - 63, m + 22, 12)
  }

  function drawHud() {
    const m = margin()
    const compact = width < 880
    const waveWidth = 172
    const vitalsWidth = width < 540 ? 212 : 314
    const top = compact ? m + 44 : m
    const waveFitsBeside = width >= vitalsWidth + waveWidth + m * 2 + 8
    const weapon = ship.equipment.active as Weapon
    box(m, top, vitalsWidth, 89)
    label('HULL', m + 12, top + 21, 11, colors.dim)
    const hull = Math.round((100 * ship.hitpoints) / ship.maxHitpoints)
    label(`${hull}%`, m + 12, top + 51, 21, hull > 35 ? colors.mint : colors.coral)
    ctx.fillStyle = colors.border
    ctx.fillRect(m + 12, top + 64, 79, 4)
    ctx.fillStyle = hull > 35 ? colors.mint : colors.coral
    ctx.fillRect(m + 12, top + 64, (79 * hull) / 100, 4)
    label(
      weapon === ship.equipment.builtin ? 'BUILT-IN' : 'PEWGUN',
      m + 112,
      top + 21,
      11,
      colors.dim,
    )
    const ammo = weapon.ammunition < 0 ? '∞' : `${weapon.ammunition} / ${weapon.sideAmmo}`
    label(
      weapon.reloading ? 'RELOADING' : ammo,
      m + 112,
      top + 51,
      weapon.reloading ? 15 : 21,
      colors.text,
      vitalsWidth - 124,
    )
    if (weapon.reloading) {
      ctx.fillStyle = colors.amber
      ctx.fillRect(m + 112, top + 64, 90 * (1 - (weapon.reloadEnd - now) / weapon.reloadTime), 4)
    } else if (weapon.ammunition === 0 && weapon.sideAmmo > 0) {
      label('R  Reload', m + 112, top + 72, 11, colors.amber)
    }
    const waveX = !compact ? width / 2 - waveWidth / 2 : waveFitsBeside ? m + vitalsWidth + 8 : m
    const waveY = !compact || waveFitsBeside ? top : top + 97
    box(waveX, waveY, waveWidth, 60)
    label(
      wave ? `WAVE ${String(wave).padStart(2, '0')}` : 'PRACTICE',
      waveX + 12,
      waveY + 23,
      13,
      colors.mint,
    )
    label(
      waveClearedAt !== null
        ? 'Repairs · next wave'
        : wave
          ? `${remainingToSpawn + entities.length} left  /  ${defeated} down`
          : 'Fly and fire to start',
      waveX + 12,
      waveY + 43,
      11,
      colors.dim,
    )
  }

  function drawLoadout() {
    const m = margin()
    const narrow = width < 620
    const columns = narrow ? 3 : hand.length
    const gap = 6
    const cardWidth = Math.min(136, (width - m * 2 - gap * (columns - 1)) / columns)
    const rowHeight = narrow ? 36 : 49
    const stripWidth = columns * cardWidth + (columns - 1) * gap
    const x = (width - stripWidth) / 2
    const y = height - m - (narrow ? 2 * rowHeight + gap : rowHeight)
    label('LOADOUT', x, y - 9, 11, colors.dim)
    for (let i = 0; i < hand.length; i++) {
      const card = hand[i]
      const active = card.ship === ship || card.weapon === ship.equipment.active
      const cardX = x + (i % columns) * (cardWidth + gap)
      const cardY = y + Math.floor(i / columns) * (rowHeight + gap)
      button(cardX, cardY, cardWidth, rowHeight, () => equipLoadout(i), active)
      key(boundKeys.get(i).toUpperCase(), cardX + 6, cardY + (rowHeight - 22) / 2, 20)
      label(
        card.name,
        cardX + 33,
        cardY + rowHeight / 2 + 4,
        12,
        active ? colors.mint : colors.text,
        cardWidth - 39,
      )
    }
    return y
  }

  function drawTraining(y: number) {
    let title: string
    let hint: string
    if (!training.moved || !training.fired) {
      title = 'Fly and fire'
      hint = 'Move with WASD. Aim and hold left click to fire.'
    } else if (!training.equipped) {
      title = 'Equip Pewgun'
      hint = 'Press 1 or click Pewgun in the loadout.'
    } else if (!training.reloaded) {
      title = 'Reload Pewgun'
      hint = 'Fire a few rounds with Pewgun, then press R.'
    } else if (!training.shell) {
      title = 'Try the shell'
      hint = 'Press Enter. Try ls, then Esc to return.'
    } else {
      return
    }

    const w = Math.min(436, width - margin() * 2)
    const x = (width - w) / 2
    box(x, y - 79, w, 58)
    ctx.fillStyle = colors.mint
    ctx.fillRect(x, y - 79, 3, 58)
    label(title, x + 14, y - 55, 15, colors.mint)
    label(hint, x + 14, y - 36, 12, colors.text, w - 28)
  }

  function modal(w: number, h: number) {
    ctx.fillStyle = '#030a10b8'
    ctx.fillRect(0, 0, width, height)
    const x = (width - w) / 2
    const y = (height - h) / 2
    box(x, y, w, h)
    return { x, y }
  }

  function drawGuide() {
    const w = Math.min(548, width - margin() * 2)
    const row = height < 460 ? 30 : 35
    const h = row * guides.length + 155
    const { x, y } = modal(w, h)
    heading('Field guide', x + 20, y + 36, 28)
    label(ship ? 'Arena paused' : 'Flight and shell controls', x + 20, y + 58, 12, colors.dim)
    const split = w < 440 ? 104 : 132
    for (let i = 0; i < guides.length; i++) {
      const rowY = y + 88 + i * row
      label(guides[i][0], x + 20, rowY, 12, colors.mint)
      label(guides[i][1], x + split, rowY, 12, colors.text, w - split - 14)
    }
    label(
      'Red rings mark incoming ships. Clear a wave to repair.',
      x + 20,
      y + h - 62,
      12,
      colors.dim,
      w - 40,
    )
    button(x + 20, y + h - 45, 116, 30, toggleGuide)
    label('Esc  Close', x + 34, y + h - 25, 12)
  }

  function drawDebrief() {
    const w = Math.min(410, width - margin() * 2)
    const { x, y } = modal(w, 183)
    label('HULL LOST', x + 20, y + 29, 12, colors.coral)
    heading('Run ended', x + 20, y + 69, 32)
    label(`Wave ${wave}  /  ${defeated} ships defeated`, x + 20, y + 97, 13, colors.dim)
    button(x + 20, y + 120, 153, 39, resetRun, true)
    label('R  Fly again', x + 36, y + 144, 13)
  }

  function drawTerminal() {
    const w = Math.min(980, width - margin() * 2)
    const h = Math.min(550, height - margin() * 2)
    const { x, y } = modal(w, h)
    label('ARENA SHELL', x + 16, y + 26, 13, colors.mint)
    button(x + w - 93, y + 8, 81, 28, closeShell)
    label('Esc Close', x + w - 85, y + 27, 12)
    label('Try ls, echo hello | cat, or save.', x + 16, y + 53, 12, colors.dim, w - 32)
    const bodyX = x + 16
    const bodyY = y + 68
    const line = dbgProg?.buffer ? Math.max(8, Math.min(16, Math.floor((h - 86) / 24))) : 16
    const fontSize = Math.min(13, line - 2)
    const lastY = y + h - 17
    ctx.save()
    ctx.beginPath()
    ctx.rect(bodyX, bodyY, w - 32, y + h - 12 - bodyY)
    ctx.clip()
    const showPrompt = dbgProg?.showPrompt
    const prefix = showPrompt ? dbgProg.prompt : ''
    if (showPrompt) label(prefix + dbgPrompt, bodyX, lastY, fontSize)
    if ((showPrompt || dbgProg?.buffer) && (Date.now() - lastKeyPress) % 1000 < 500) {
      ctx.font = `${fontSize}px ui-monospace, Consolas, monospace`
      if (stale) {
        cursorLeft = ctx.measureText(prefix + dbgPrompt.substring(0, cursorPos)).width
        cursorWidth = ctx.measureText('M').width
        stale = false
      }
      ctx.fillStyle = colors.mint
      // In the editor, cursorY is one-based from the bottom of its buffer.
      const cursorLine = showPrompt ? 0 : Math.max(0, cursorY - 1)
      ctx.fillRect(bodyX + cursorLeft, lastY - cursorLine * line + 2, cursorWidth, 1)
    }
    let rowY = lastY - (showPrompt ? line : 0)
    for (let i = dbgLog.length - 1; i >= 0 && rowY >= bodyY; i--, rowY -= line) {
      label(dbgLog[i], bodyX, rowY, fontSize, colors.dim)
    }
    ctx.restore()
  }

  type View = 'terminal' | 'guide' | 'launch' | 'debrief' | 'arena'
  let paintedView: View

  function getView(): View {
    if (dbgActive) return 'terminal'
    if (guideOpen) return 'guide'
    if (!ship) return 'launch'
    return ship.hitpoints > 0 ? 'arena' : 'debrief'
  }

  function renderTick(view: View) {
    paintPending = false
    paintedView = view
    ctx.setTransform(density, 0, 0, density, 0, 0)
    ctx.lineWidth = 1
    buttons.length = 0
    drawBackdrop()
    drawWorld()
    switch (view) {
      case 'terminal':
        drawTerminal()
        break
      case 'guide':
        drawGuide()
        break
      case 'launch':
        drawLaunch()
        drawActions()
        break
      case 'debrief':
        drawHud()
        drawDebrief()
        drawActions()
        break
      case 'arena':
        drawHud()
        drawTraining(drawLoadout())
        drawActions()
        break
    }
    hoveredButton = buttons.find(contains)
    const cursor = hoveredButton ? 'pointer' : ''
    if (canvas.style.cursor !== cursor) canvas.style.cursor = cursor
  }

  function coreTick(timestamp: number) {
    requestAnimationFrame(coreTick)
    gameTick(timestamp)
    const view = getView()
    if (paintPending || view !== paintedView || view === 'arena' || view === 'terminal') {
      renderTick(view)
    }
  }

  function resetControls() {
    held.clear()
    resetInput()
  }

  function openShell() {
    resetControls()
    guideOpen = false
    training.shell = true
    dbgActive = true
    lastKeyPress = Date.now()
    stale = true
  }

  function closeShell() {
    dbgActive = false
    resetControls()
  }

  function toggleGuide() {
    resetControls()
    guideOpen = !guideOpen
  }

  canvas.addEventListener(
    'mousemove',
    function (e) {
      pointer.x = e.clientX
      pointer.y = e.clientY
      if (buttons.find(contains) !== hoveredButton) paintPending = true
      e.preventDefault()
    },
    false,
  )
  canvas.addEventListener(
    'mousedown',
    function (e) {
      pointer.x = e.clientX
      pointer.y = e.clientY
      if (e.button === 0) {
        const target = buttons.find(contains)
        if (target) {
          target.action()
          e.preventDefault()
          return
        }
      }
      if (dbgActive || guideOpen || !ship || ship.hitpoints <= 0) return
      let name = bindings.get(mouseNames[e.button])
      if (typeof name !== undef && !held.get(name)) {
        pressed.set(name, true)
        held.set(name, true)
        needsReset.push(name)
      }
      e.preventDefault()
    },
    false,
  )
  window.addEventListener(
    'mouseup',
    function (e) {
      let name = bindings.get(mouseNames[e.button])
      if (typeof name !== undef) {
        held.set(name, false)
        released.set(name, true)
        needsReset.push(name)
      }
      e.preventDefault()
    },
    false,
  )
  canvas.addEventListener(
    'contextmenu',
    function (e) {
      e.preventDefault()
    },
    false,
  )
  window.addEventListener(
    'paste',
    function (e) {
      if (!dbgActive || !e.clipboardData) return
      const text = e.clipboardData.getData('text')
      if (dbgProg?.paste) dbgProg.paste(text)
      else dbgStdin.write(text)
    },
    false,
  )
  window.addEventListener(
    'keydown',
    function (e) {
      let name = bindings.get(e.key.toLowerCase())
      if (dbgActive) {
        if ((e.keyCode === 86 && e.ctrlKey) || (e.keyCode === 45 && e.shiftKey)) {
          // special case for paste
          setTimeout(function () {
            // dbgProg.input(e)
            // dbgInputStack.pop()(e, CODE_KEYBOARD)
            dbgStdin.writeKey(e)
          }, 0)
          return
        }
        e.preventDefault()
        if (name === 'menu') {
          closeShell()
          return
        }
        // dbgProg.input(e)
        // dbgInputStack.pop()(e, CODE_KEYBOARD)
        dbgStdin.writeKey(e)
        lastKeyPress = Date.now()
        return false
      }
      if (name === 'console') {
        e.preventDefault()
        if (e.repeat) return
        openShell()
        return
      }
      if (name === 'guide' || name === 'menu') {
        e.preventDefault()
        if (!e.repeat) toggleGuide()
        return
      }
      if (guideOpen) return
      if (ship?.hitpoints === 0 && name === 'reload') {
        e.preventDefault()
        if (!e.repeat) resetRun()
        return
      }
      if (typeof name !== undef && !held.get(name)) {
        pressed.set(name, true)
        held.set(name, true)
        needsReset.push(name)
        e.preventDefault()
      } else if (e.keyCode === 8) {
        e.preventDefault()
      }
    },
    false,
  )
  window.addEventListener(
    'keyup',
    function (e) {
      if (dbgActive) {
        e.preventDefault()
        return false
      }
      let name = bindings.get(e.key.toLowerCase())
      if (typeof name !== undef) {
        held.set(name, false)
        released.set(name, true)
        needsReset.push(name)
        e.preventDefault()
      }
    },
    false,
  )

  window.addEventListener('blur', resetControls)

  function resizeCanvas() {
    density = window.devicePixelRatio || 1
    canvas.width = canvas.offsetWidth * density
    canvas.height = canvas.offsetHeight * density
    width = canvas.offsetWidth
    height = canvas.offsetHeight
    resizeBackdrop()
    paintPending = true
    stale = true
  }
  window.addEventListener('resize', resizeCanvas)
  window.addEventListener(
    'load',
    function () {
      resizeCanvas()
      mat4.scale(camera, camera, [zoom, zoom, 1])
      mat4.invert(icamera, camera)
      resetRun()
      requestAnimationFrame(coreTick)
    },
    false,
  )
  window.addEventListener('pagehide', function () {
    saveFs()
  })
  Object.assign(window, { canvas, ctx, camera, icamera, models, hulls, entities, removed })
  Object.assign(window, { pan, scale, segIntersection, segIntersection2, getShip: () => ship })
  canvas.textContent =
    'ArenaSH requires Canvas. Use keys 2, 3, Z, X or C to choose a ship. Press F1 for controls.'
  document.body.appendChild(canvas)

  function crossVal(a, b) {
    let z = a[0] * b[1] - a[1] * b[0]
    return z
  }

  function setTransform(out, scale, facing) {
    out[0] = facing[1] * scale
    out[1] = facing[0] * scale
    out[2] = 0

    out[3] = -facing[0] * scale
    out[4] = facing[1] * scale
    out[5] = 0

    out[6] = 0
    out[7] = 0
    out[8] = 1
  }
})()
