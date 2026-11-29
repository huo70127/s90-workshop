import * as T from 'three'

import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import worktopUrl from './textures/worktop.webp'

const metal = (color, metalness, roughness) => new T.MeshStandardMaterial({ color, metalness, roughness })
const blue = new T.MeshPhysicalMaterial({
  color: 0x103048, metalness: .63, roughness: .28, clearcoat: .65, clearcoatRoughness: .22
})
const dark = metal(0x272e32, .58, .46)
const steel = metal(0x9da8af, .73, .34)
const edge = metal(0x4e606b, .64, .4)
const rubber = metal(0x1c2021, .02, .86)
const amber = new T.MeshPhysicalMaterial({
  color: 0xc58429, metalness: .46, roughness: .38, clearcoat: .22
})
const silver = metal(0xe1dfd6, .82, .25)
const gold = metal(0xe6a63f, .72, .31)
const mint = new T.MeshStandardMaterial({ color: 0x78d8a7, emissive: 0x318653, emissiveIntensity: .5 })

const mountingPoints = [[1.13, .80], [-1.13, -.80], [-1.13, .80], [1.13, -.80]]
const standX = 2.32
const mountBottom = 2.52
const seatedHeight = mountBottom - .18

function shape(parent, geometry, material, x, y, z) {
  const object = new T.Mesh(geometry, material)
  object.position.set(x, y, z)
  object.castShadow = true
  object.receiveShadow = true
  parent.add(object)
  return object
}
const boxGeometry = new Map()
function box(p, w, h, l, m, x, y, z) {
  const key = [w, h, l].join()
  if (!boxGeometry.has(key)) {
    const radius = Math.min(.04, w * .18, h * .18, l * .18)
    boxGeometry.set(key, new RoundedBoxGeometry(w, h, l, 1, radius))
  }
  return shape(p, boxGeometry.get(key), m, x, y, z)
}
const cylinder = (p, r, h, m, x, y, z, sides = 24) =>
  shape(p, new T.CylinderGeometry(r, r, h, sides), m, x, y, z, sides)
const ring = (p, outer, inner, depth, m, x, y, z) => {
  const section = new T.Shape()
  section.absarc(0, 0, outer, 0, Math.PI * 2)
  const hole = new T.Path()
  hole.absarc(0, 0, inner, 0, Math.PI * 2, true)
  section.holes.push(hole)
  const geometry = new T.ExtrudeGeometry(section, {
    depth, bevelEnabled: true, bevelSize: Math.min(.005, depth * .15),
    bevelThickness: Math.min(.004, depth * .13), bevelSegments: 2, curveSegments: 20
  })
  geometry.rotateX(-Math.PI / 2)
  return shape(p, geometry, m, x, y, z)
}
function beam(parent, a, b, width, depth, material) {
  const start = new T.Vector3(...a)
  const end = new T.Vector3(...b)
  const member = box(parent, width, start.distanceTo(end), depth, material, 0, 0, 0)
  member.position.copy(start).lerp(end, .5)
  member.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), end.sub(start).normalize())
  return member
}
function group(parent) {
  const node = new T.Group()
  parent.add(node)
  return node
}

function fenderRail(parent, x) {
  const profile = new T.Shape()
  profile.moveTo(-2.47, 2.87)
  profile.lineTo(-1.40, 2.86)
  profile.quadraticCurveTo(-1.06, 3.37, -.56, 3.45)
  profile.quadraticCurveTo(.19, 3.55, .65, 3.21)
  profile.lineTo(1.16, 2.97)
  profile.quadraticCurveTo(1.45, 2.89, 1.43, 2.71)
  profile.lineTo(.89, 2.71)
  profile.quadraticCurveTo(.39, 3.19, -.37, 3.20)
  profile.quadraticCurveTo(-1.05, 3.20, -1.15, 2.72)
  profile.lineTo(-2.47, 2.72)
  shape(parent, new T.ExtrudeGeometry(profile, {
    depth: .10, bevelEnabled: true, bevelThickness: .021, bevelSize: .026, bevelSegments: 3
  }), blue, x, 0, 0).rotation.y = -Math.PI / 2
}

function buildBody(scene) {
  const body = group(scene)
  for (const x of [-1.13, 1.13]) {
    box(body, .33, .29, 3.78, blue, x, 2.88, -.6)
    box(body, .17, .065, 3.62, edge, x, 3.03, -.62)
    fenderRail(body, x * 1.51 + .05)
    beam(body, [x, 2.94, -.86], [x * 1.51, 2.96, -1.37], .20, .20, blue)
    beam(body, [x, 2.94, .9], [x * 1.51, 2.94, 1.20], .18, .22, blue)
    ring(body, .25, .13, .047, edge, x * 1.37, 3.095, -.36)
    ring(body, .146, .109, .018, silver, x * 1.37, 3.147, -.36)
    for (const z of [-2.06, -1.64, .48, .92]) {
      cylinder(body, .047, .025, silver, x, 3.078, z, 6)
    }
    const postX = Math.sign(x) * standX
    box(body, .21, 2.79, .25, dark, postX, 1.4, -1.65)
    box(body, .57, .09, .54, edge, postX, .045, -1.65)
    box(body, .7, .11, .32, edge, x * 1.78, 2.79, -1.65)
  }
  box(body, 2.85, .19, .29, blue, 0, 2.94, 1.16)
  box(body, 2.70, .032, .18, edge, 0, 3.05, 1.16)
  box(body, 3.56, .14, 1.15, blue, 0, 2.98, -1.91)
  for (const x of [-.83, -.61, -.39, .39, .61, .83]) {
    box(body, .045, .027, .92, edge, x, 3.059, -1.91)
  }
  box(body, .54, .06, 1.16, blue, 0, 3.057, -1.91)
  for (const [x, z] of mountingPoints) {
    ring(body, .235, .122, .21, edge, x, mountBottom, z)
    ring(body, .142, .099, .018, mint, x, mountBottom - .018, z)
  }
  for (const x of [-1.13, 1.13]) {
    ring(body, .104, .066, .11, mint, x, 2.67, 0)
  }
}

function buildAxle(parent) {
  const axle = group(parent)
  const bolts = []
  for (const x of [-1.13, 1.13]) {
    box(axle, .25, .15, 1.6, edge, x, -.005, 0)
    cylinder(axle, .053, .31, mint, x, .205, 0)
    const knuckleX = x * 1.47
    const armX = x * 1.28
    beam(axle, [x, -.045, -.58], [armX, -.115, -.50], .15, .18, steel)
    beam(axle, [armX, -.115, -.50], [knuckleX, -.18, -.18], .14, .16, steel)
    beam(axle, [x, -.045, .53], [armX, -.10, .41], .16, .18, steel)
    beam(axle, [armX, -.10, .41], [knuckleX, -.18, -.18], .15, .16, steel)
    ring(axle, .144, .088, .10, steel, knuckleX, -.215, -.18)
    cylinder(axle, .083, .116, rubber, knuckleX, -.158, -.18)
    cylinder(axle, .049, .039, silver, knuckleX, -.094, -.18, 6)
  }
  for (const z of [-.62, .61]) {
    beam(axle, [-1.13, 0, z], [-.46, -.07, z * .62], .20, .24, edge)
    box(axle, .96, .145, .24, edge, 0, -.07, z * .62)
    beam(axle, [.46, -.07, z * .62], [1.13, 0, z], .20, .24, edge)
    box(axle, .81, .025, .108, steel, 0, .014, z * .62)
  }
  cylinder(axle, .066, 2.62, silver, 0, .025, -.29).rotation.z = Math.PI / 2
  cylinder(axle, .113, 1.42, steel, 0, .025, -.29).rotation.z = Math.PI / 2
  cylinder(axle, .145, .36, edge, -.37, .025, -.29).rotation.z = Math.PI / 2
  for (const side of [-1, 1]) {
    cylinder(axle, .081, .36, rubber, side * .91, .025, -.29).rotation.z = Math.PI / 2
    for (let i = 0; i < 6; i++) {
      shape(axle, new T.TorusGeometry(.079 + .003 * i, .012, 6, 16),
        rubber, side * (1.055 - i * .05), .025, -.29).rotation.y = Math.PI / 2
    }
  }
  for (const [x, z] of mountingPoints) {
    ring(axle, .225, .098, .21, steel, x, -.03, z)
    ring(axle, .181, .092, .042, rubber, x, -.067, z)
    const bolt = group(axle)
    bolt.position.set(x, -.46, z)
    cylinder(bolt, .058, .29, silver, 0, .155, 0)
    for (let i = 0; i < 7; i++) {
      const ridge = new T.TorusGeometry(.06, .008, 5, 12, Math.PI * 1.77)
      ridge.rotateX(-Math.PI / 2)
      shape(bolt, ridge, dark, 0, .08 + i * .031, 0).rotation.y = i * .67
    }
    cylinder(bolt, .123, .034, silver, 0, .027, 0)
    cylinder(bolt, .100, .067, silver, 0, -.018, 0, 6)
    ring(bolt, .088, .072, .006, edge, 0, -.055, 0)
    box(bolt, .088, .007, .018, gold, .021, -.058, 0)
    bolts.push(bolt)
  }
  return { axle, bolts }
}

function buildCart(scene) {
  const cart = group(scene)
  for (const x of [-.82, .82]) {
    box(cart, .19, .16, 1.9, amber, x, .26, 0)
    for (const z of [-.77, .77]) {
      box(cart, .14, .13, .17, dark, x, .183, z)
      cylinder(cart, .13, .09, rubber, x, .13, z).rotation.z = Math.PI / 2
      cylinder(cart, .071, .104, steel, x, .13, z).rotation.z = Math.PI / 2
      cylinder(cart, .033, .121, silver, x, .13, z, 6).rotation.z = Math.PI / 2
    }
  }
  box(cart, 1.49, .14, .3, amber, 0, .30, 0)
  const deck = group(cart)
  box(deck, 1.97, .11, .31, amber, 0, -.3, -.59)
  box(deck, 1.97, .11, .31, amber, 0, -.3, .59)
  for (const x of [-.84, .84]) {
    box(deck, .22, .10, 1.37, amber, x, -.34, 0)
    for (const z of [-.60, .60]) box(deck, .29, .15, .26, rubber, x, -.19, z)
  }
  const scissors = [-.61, .61].flatMap(x =>
    [-1, 1].map(direction => {
      const member = group(cart)
      box(member, .096, 1, .115, amber, 0, 0, 0)
      box(member, .100, .80, .044, dark, 0, 0, 0)
      cylinder(member, .062, .122, steel, 0, 0, 0, 12).rotation.z = Math.PI / 2
      return { x: x + direction * .066, direction, member }
    }))
  return { cart, deck, scissors }
}

function createContactShadows(scene) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 64
  const ctx = canvas.getContext('2d')
  const gradient = ctx.createRadialGradient(32, 32, 3, 32, 32, 32)
  gradient.addColorStop(0, '#20160f')
  gradient.addColorStop(.36, '#20160fc9')
  gradient.addColorStop(1, '#20160f00')
  ctx.fillStyle = gradient
  ctx.fillRect(0, 0, 64, 64)
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  const geometry = new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2)
  const material = new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false, opacity: .59 })

  for (const x of [-standX, standX]) {
    const support = new T.Mesh(geometry, material)
    support.scale.set(1.08, 1, .93)
    support.position.set(x, .007, -1.65)
    scene.add(support)
  }
  const cartShadow = new T.Mesh(geometry, material)
  cartShadow.scale.set(2.75, 1, 2.86)
  cartShadow.position.y = .007
  scene.add(cartShadow)
  return cartShadow
}

function buildWorkbench(scene, refresh) {
  const worktop = metal(0x835c43, .01, .84)
  worktop.envMapIntensity = .19
  const bench = shape(scene, new T.BoxGeometry(13.2, .26, 10.4), worktop, 0, -.13, .5)
  bench.castShadow = false
  new T.TextureLoader().load(worktopUrl, texture => {
    texture.colorSpace = T.SRGBColorSpace
    texture.anisotropy = 4
    worktop.color.setHex(0xeac18c)
    worktop.map = texture
    worktop.needsUpdate = true
    refresh()
  })

  for (const x of [-1.95, 1.95]) {
    for (let i = 0; i < 9; i++) box(scene, .026, .003, .17, gold, x, .002, -.30 + i * .49)
  }
}

export function createScene(host) {
  const scene = new T.Scene()
  const renderer = new T.WebGLRenderer({ antialias: true, alpha: true })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75))
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.BasicShadowMap
  renderer.toneMapping = T.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.17
  renderer.domElement.setAttribute('aria-hidden', 'true')
  host.append(renderer.domElement)

  const room = new RoomEnvironment()
  const pmrem = new T.PMREMGenerator(renderer)
  scene.environment = pmrem.fromScene(room).texture
  scene.environmentIntensity = 1.16
  room.dispose()
  pmrem.dispose()

  const camera = new T.OrthographicCamera()
  const key = new T.DirectionalLight(0xffdeb2, 3.6)
  key.position.set(3.5, 7, 5)
  key.castShadow = true
  key.shadow.mapSize.set(1024, 1024)
  Object.assign(key.shadow.camera, { left: -6, right: 6, top: 6, bottom: -6, far: 23 })
  key.shadow.normalBias = .016
  key.shadow.camera.updateProjectionMatrix()
  scene.add(new T.HemisphereLight(0xffe8d1, 0x91826d, .72), key)
  const rim = new T.DirectionalLight(0xc9dde5, 1.38)
  rim.position.set(-4, 3.7, -3)
  scene.add(rim)
  let dirty = true
  buildWorkbench(scene, () => { dirty = true })
  buildBody(scene)
  const cartShadow = createContactShadows(scene)

  const { cart, deck, scissors } = buildCart(scene)
  const { axle, bolts } = buildAxle(scene)
  const boltMarker = ring(axle, .169, .151, .012, mint, 0, -.34, 0)
  const guides = group(scene)
  for (const x of [-1.13, 1.13]) {
    const material = new T.LineDashedMaterial({ color: 0x9aecd2, dashSize: .07, gapSize: .06, transparent: true, opacity: .65 })
    const points = [new T.Vector3(x, 2.67, 0), new T.Vector3(x, 1.42, 0)]
    const line = new T.Line(new T.BufferGeometry().setFromPoints(points), material)
    line.computeLineDistances()
    guides.add(line)
  }

  let side = false
  let resizePending = true
  const observer = new ResizeObserver(() => { resizePending = true })
  observer.observe(host)
  const poses = { x: .24, z: 2.87, height: .95, pitch: -.105, load: 0, seat: 0, release: 0 }
  const boltsShown = [0, 0, 0, 0]
  const lower = new T.Vector3()
  const upper = new T.Vector3()
  const direction = new T.Vector3()
  let previous

  function draw(state, now) {
    const delta = T.MathUtils.clamp((now - (previous ?? now)) / 1000, 0, .12)
    previous = now
    const mix = state.motion ? 1 - Math.exp(-delta * 12) : 1
    const aligned = state.phase >= 3
    const target = {
      x: aligned ? 0 : state.x,
      z: aligned ? 0 : 2.87 * (1 - state.push),
      height: state.height,
      pitch: aligned ? 0 : T.MathUtils.degToRad(state.pitch),
      load: state.loaded ? 1 : 0,
      seat: state.seated ? 1 : 0,
      release: state.released ? 1 : 0
    }
    let changed = dirty || resizePending
    for (const name of Object.keys(poses)) {
      if (Math.abs(target[name] - poses[name]) < .0002) {
        if (target[name] !== poses[name]) changed = true
        poses[name] = target[name]
        continue
      }
      changed = true
      poses[name] += (target[name] - poses[name]) * mix
    }
    state.bolts.forEach((progress, i) => {
      if (Math.abs(progress - boltsShown[i]) > .0001) changed = true
      boltsShown[i] = progress
    })
    if (!changed && state.phase === lastPhase) return
    lastPhase = state.phase
    if (resizePending || dirty) {
      const width = host.clientWidth
      const height = host.clientHeight
      if (!width || !height) return
      const aspect = width / height
      const span = Math.max(5.15, 7.65 / aspect)
      camera.left = -span * aspect / 2
      camera.right = span * aspect / 2
      camera.top = span / 2
      camera.bottom = -span / 2
      camera.near = .1
      camera.far = 42
      camera.position.set(side ? -7.1 : 6.5, side ? 2.05 : 4.25, side ? 4.0 : 7.4)
      camera.lookAt(0, 1.5, .72)
      camera.updateProjectionMatrix()
      renderer.setSize(width, height, false)
      resizePending = dirty = false
    }

    const finalProgress = boltsShown.reduce((sum, value) => sum + Math.max(0, value - 1), 0) / 4
    const { x, z, pitch } = poses
    const supportedY = T.MathUtils.lerp(poses.height, seatedHeight - .055, poses.seat)
    const retreat = Math.max(0, (poses.release - .35) / .65)
    const lowering = Math.min(1, poses.release / .35)
    cart.position.set(x, 0, z + retreat * 2.35)
    cartShadow.position.set(cart.position.x, .007, cart.position.z)
    deck.position.y = supportedY - lowering * (supportedY - 1.02)
    deck.rotation.x = pitch
    for (const { x, direction: sign, member } of scissors) {
      lower.set(x, .37, sign * .65)
      upper.set(x, deck.position.y - .34 + Math.sin(pitch) * sign * .63, -sign * .63)
      member.position.copy(lower).lerp(upper, .5)
      direction.subVectors(upper, lower)
      member.scale.y = direction.length()
      member.quaternion.setFromUnitVectors(up, direction.normalize())
    }
    axle.position.set(x, supportedY + (1 - poses.load) * .43 + .055 * finalProgress, z + (1 - poses.load) * .26)
    axle.rotation.x = pitch + (1 - poses.load) * .075
    bolts.forEach((bolt, i) => {
      const value = boltsShown[i]
      bolt.visible = value > 0
      bolt.position.y = -.46 + Math.min(1, value) * .22 + Math.max(0, value - 1) * .15
      bolt.rotation.y = value * Math.PI * 5
    })
    const nextBolt = state.phase === 4 || state.phase === 5
      ? boltsShown.findIndex(value => value < (state.phase === 4 ? 1 : 2))
      : -1
    boltMarker.visible = nextBolt >= 0
    if (boltMarker.visible) {
      const [markerX, markerZ] = mountingPoints[nextBolt]
      boltMarker.position.set(markerX, bolts[nextBolt].position.y - .065, markerZ)
    }
    guides.visible = state.phase === 2 || state.phase === 3 && poses.seat < .99
    renderer.render(scene, camera)
  }

  const up = new T.Vector3(0, 1, 0)
  let lastPhase = -1
  return { draw, setSide(value) { side = value; dirty = true } }
}
