import * as T from 'three'

const metal = (color, metalness = .38) => new T.MeshStandardMaterial({ color, metalness, roughness: .42 })
const blue = metal(0x365a71)
const dark = metal(0x253640)
const steel = metal(0x9eb8cb)
const edge = metal(0x566f81)
const rubber = metal(0x242b30, .04)
const amber = metal(0xe4a447, .22)
const silver = metal(0xd9e6ea)
const gold = metal(0xffca73)
const mint = new T.MeshStandardMaterial({ color: 0x82f2cf, emissive: 0x239677, emissiveIntensity: .48 })

const mountingPoints = [[1.13, .80], [-1.13, -.80], [-1.13, .80], [1.13, -.80]]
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
const box = (p, w, h, l, m, x, y, z) => shape(p, new T.BoxGeometry(w, h, l), m, x, y, z)
const cylinder = (p, r, h, m, x, y, z, sides = 24) =>
  shape(p, new T.CylinderGeometry(r, r, h, sides), m, x, y, z, sides)
const ring = (p, outer, inner, depth, m, x, y, z) => {
  const section = new T.Shape()
  section.absarc(0, 0, outer, 0, Math.PI * 2)
  const hole = new T.Path()
  hole.absarc(0, 0, inner, 0, Math.PI * 2, true)
  section.holes.push(hole)
  const geometry = new T.ExtrudeGeometry(section, { depth, bevelEnabled: false, curveSegments: 20 })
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

function buildBody(scene) {
  const body = group(scene)
  for (const x of [-1.13, 1.13]) {
    box(body, .33, .29, 3.78, blue, x, 2.88, -.6)
    box(body, .18, .075, 3.62, edge, x, 3.06, -.62)
    box(body, .16, .22, 1.55, blue, x * 1.54, 2.94, -1.65)
    beam(body, [x, 2.92, -1.15], [x * 1.54, 2.94, -1.66], .21, .25, blue)
    const postX = x * 2.05
    box(body, .21, 2.79, .25, dark, postX, 1.4, -1.65)
    box(body, .57, .09, .54, edge, postX, .045, -1.65)
    box(body, .7, .11, .32, edge, x * 1.78, 2.79, -1.65)
  }
  box(body, 2.49, .19, .29, blue, 0, 2.94, 1.12)
  box(body, 3.56, .14, 1.48, blue, 0, 2.98, -1.77)
  for (const x of [-.62, -.32, .32, .62]) box(body, .049, .037, 1.18, edge, x, 3.07, -1.78)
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
    box(axle, .25, .15, 1.6, steel, x, -.005, 0)
    cylinder(axle, .053, .31, mint, x, .205, 0)
    beam(axle, [x, -.045, -.56], [x * 1.48, -.18, -.18], .12, .14, edge)
    beam(axle, [x, -.045, .58], [x * 1.48, -.18, -.18], .13, .14, steel)
    cylinder(axle, .14, .15, steel, x * 1.48, -.17, -.18)
    cylinder(axle, .084, .16, rubber, x * 1.48, -.13, -.18)
  }
  for (const z of [-.62, .61]) {
    beam(axle, [-1.13, 0, z], [-.46, -.07, z * .62], .20, .20, steel)
    box(axle, .96, .145, .21, steel, 0, -.07, z * .62)
    beam(axle, [.46, -.07, z * .62], [1.13, 0, z], .20, .20, steel)
  }
  cylinder(axle, .092, 1.98, dark, 0, .025, -.29).rotation.z = Math.PI / 2
  cylinder(axle, .121, .48, edge, -.46, .025, -.29).rotation.z = Math.PI / 2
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
    box(bolt, .087, .005, .016, gold, .02, -.054, 0)
    bolts.push(bolt)
  }
  return { axle, bolts }
}

function buildCart(scene) {
  const cart = group(scene)
  for (const x of [-.82, .82]) {
    box(cart, .19, .16, 1.9, amber, x, .26, 0)
    for (const z of [-.77, .77]) {
      cylinder(cart, .13, .09, rubber, x, .13, z).rotation.z = Math.PI / 2
      cylinder(cart, .06, .10, silver, x, .13, z).rotation.z = Math.PI / 2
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
    [-1, 1].map(direction => ({ x, direction, member: box(cart, .095, 1, .11, amber, 0, 0, 0) })))
  return { cart, deck, scissors }
}

export function createScene(host) {
  const scene = new T.Scene()
  scene.background = new T.Color(0x293940)
  scene.fog = new T.Fog(0x293940, 12, 26)
  const renderer = new T.WebGLRenderer({ antialias: true, powerPreference: 'low-power' })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75))
  renderer.shadowMap.enabled = true
  renderer.toneMapping = T.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.32
  renderer.domElement.setAttribute('aria-hidden', 'true')
  host.append(renderer.domElement)

  const camera = new T.OrthographicCamera()
  const key = new T.DirectionalLight(0xffe4bf, 3.3)
  key.position.set(3, 8, 5)
  key.castShadow = true
  key.shadow.mapSize.set(1024, 1024)
  Object.assign(key.shadow.camera, { left: -7, right: 7, top: 7, bottom: -7, far: 24 })
  key.shadow.normalBias = .025
  scene.add(new T.HemisphereLight(0xd4e9ff, 0x7e8a91, 2.2), key)
  const rim = new T.DirectionalLight(0xaedbff, 1.7)
  rim.position.set(-5, 4, -3)
  scene.add(rim)
  const floor = box(scene, 40, .13, 40, metal(0x526069, .12), 0, -.075, 0)
  floor.castShadow = false
  const grid = new T.GridHelper(30, 60, 0x85959a, 0x85959a)
  grid.position.y = .002
  grid.material.transparent = true
  grid.material.opacity = .19
  scene.add(grid)
  for (const x of [-1.96, 1.96]) box(scene, .033, .004, 4.9, amber, x, .005, 1.4)
  buildBody(scene)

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
  let dirty = true
  const observer = new ResizeObserver(() => { resizePending = true })
  observer.observe(host)
  const poses = { x: .24, z: 2.87, height: .95, pitch: -.105, load: 0, seat: 0, release: 0 }
  const boltsShown = [0, 0, 0, 0]
  const lower = new T.Vector3()
  const upper = new T.Vector3()
  const direction = new T.Vector3()
  let previous = performance.now()

  function draw(state, now) {
    const delta = Math.min((now - previous) / 1000, .05)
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
      camera.position.set(side ? -7.1 : 6.5, side ? 1.45 : 4.35, side ? 4.0 : 7.4)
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
