import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { buildDeskLamp, buildWorkbench } from './scene.js'
import carUrl from './models/s90-detail.glb?url'
import walnutUrl from './textures/studio-walnut.webp'
import enamelRoughnessUrl from './textures/powder-roughness.webp'
import './car-viewer.css'
import './detail-view.css'

const stage = document.querySelector('#detail-stage')
const status = document.querySelector('#detail-status')
const quality = document.querySelector('#quality')
const lift = document.querySelector('#lift')
const lampToggle = document.querySelector('#lamp-toggle')
const readout = document.querySelector('#readout')
const angleLabel = document.querySelector('#angle')
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')
const maximumAngle = 10

function studioReflections(renderer, lampRig) {
  const image = Object.assign(document.createElement('canvas'), { width: 256, height: 64 })
  const paint = image.getContext('2d')
  const vertical = paint.createLinearGradient(0, 0, 0, image.height)
  vertical.addColorStop(0, '#fff0')
  vertical.addColorStop(.17, '#fff9')
  vertical.addColorStop(.39, '#fff')
  vertical.addColorStop(.62, '#fff')
  vertical.addColorStop(.86, '#fff9')
  vertical.addColorStop(1, '#fff0')
  paint.fillStyle = vertical
  paint.fillRect(0, 0, image.width, image.height)
  const horizontal = paint.createLinearGradient(0, 0, image.width, 0)
  horizontal.addColorStop(0, '#fff0')
  horizontal.addColorStop(.12, '#fff')
  horizontal.addColorStop(.88, '#fff')
  horizontal.addColorStop(1, '#fff0')
  paint.globalCompositeOperation = 'destination-in'
  paint.fillStyle = horizontal
  paint.fillRect(0, 0, image.width, image.height)
  const diffusion = new THREE.CanvasTexture(image)

  const room = new THREE.Scene()
  room.background = new THREE.Color(0x30363b)
  const capturePoint = new THREE.Vector3(0, .95, 0)
  const panels = [
    // Long reflectors cover the hood and both doors at the reference camera angle.
    { position: [4.35, 3.67, 5.6], size: [13, .20], color: 0xeaf2fa, intensity: 7.2, yaw: Math.PI, spill: .20 },
    { position: [3.9, 1.22, 5.8], size: [12.6, .95], color: 0xdde5ec, intensity: 1.28, yaw: Math.PI },
    { position: [2.05, .15, 5.45], size: [13, .85], color: 0xe3e7e8, intensity: 1.62, yaw: Math.PI },
    { position: [-6.0, .97, -5.0], size: [5.3, 2.18], color: 0xffeee0, intensity: 5.85, yaw: .72 },
    { position: [1.8, 4.6, -2.6], size: [5.2, .37], color: 0xffcd97, intensity: 4.0, yaw: -.35, spill: .38 },
  ]
  const softboxes = panels.map(({ position, size, color, intensity, yaw, roll = 0 }) => {
    const material = new THREE.MeshBasicMaterial({
      color: new THREE.Color(color).multiplyScalar(intensity), map: diffusion, transparent: true, depthWrite: false
    })
    const reflector = new THREE.Mesh(new THREE.PlaneGeometry(...size), material)
    reflector.position.set(...position).add(capturePoint)
    reflector.rotation.y = yaw
    reflector.rotateZ(roll)
    room.add(reflector)
    return material
  })
  // Curved studio strips picked from the hood's reflected directions at the comparison camera.
  const strips = [
    { path: [[2.93, 1.57, -7.28], [3.29, 1.39, -7.15], [3.65, 1.11, -7.02], [4.02, 1.23, -6.81], [4.33, 1.62, -6.56]], color: 0xffd7ad, intensity: 3.75, radius: .020 },
    { path: [[2.76, 3.33, -6.77], [3.29, 2.91, -6.67], [3.75, 2.48, -6.60], [4.13, 2.45, -6.42]], color: 0xe8f3fc, intensity: 4.4, radius: .029 },
  ]
  for (const { path, color, intensity, radius } of strips) {
    const rail = new THREE.CatmullRomCurve3(path.map(point => new THREE.Vector3(...point)))
    const strip = new THREE.Mesh(new THREE.TubeGeometry(rail, 32, radius, 8, false),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(intensity) }))
    strip.position.copy(capturePoint)
    room.add(strip)
  }
  const generator = new THREE.PMREMGenerator(renderer)
  const unlit = generator.fromScene(room, .008, .1, 24, { position: capturePoint })
  // The long studio cards pick up a small part of the warm room spill when the lamp is on.
  panels.forEach(({ intensity, spill = 0 }, index) => {
    if (spill) softboxes[index].color.lerp(lampRig.bulbLight.color.clone().multiplyScalar(intensity * 1.16), spill)
  })
  // Use the reflected light from the tabletop as a broad warm source on the body.
  const aim = lampRig.bulbLight.target.getWorldPosition(new THREE.Vector3())
  const bounce = new THREE.Mesh(new THREE.PlaneGeometry(3.5, 2.18), new THREE.MeshBasicMaterial({
    color: new THREE.Color(0xffcf9d).multiplyScalar(.84), map: diffusion, transparent: true, depthWrite: false
  }))
  bounce.position.set(aim.x - .32, .011, aim.z + .12)
  bounce.rotation.x = -Math.PI / 2
  room.add(bounce)
  const lit = generator.fromScene(room, .008, .1, 24, { position: capturePoint })
  generator.dispose()
  diffusion.dispose()
  for (const reflector of room.children) {
    reflector.geometry.dispose()
    reflector.material.dispose()
  }
  return { lit, unlit }
}

function makeLift(scene, cradle, refresh) {
  const enamel = new THREE.MeshPhysicalMaterial({
    color: 0xe3a326, metalness: .30, roughness: .40, clearcoat: .53, clearcoatRoughness: .19, envMapIntensity: 1.22
  })
  new THREE.TextureLoader().load(enamelRoughnessUrl, map => {
    enamel.roughnessMap = map
    enamel.needsUpdate = true
    refresh()
  })
  const steel = new THREE.MeshStandardMaterial({ color: 0xd0cbc0, metalness: .83, roughness: .21, envMapIntensity: 1.38 })
  const housing = new THREE.MeshStandardMaterial({ color: 0x333638, metalness: .67, roughness: .29, envMapIntensity: 1.32 })
  const rubber = new THREE.MeshStandardMaterial({ color: 0x191818, roughness: .78 })
  function rail(parent, width, height, length, material, x, y, z) {
    const radius = Math.min(.012, height * .15, length * .15)
    const mesh = new THREE.Mesh(new RoundedBoxGeometry(width, height, length, 2, radius), material)
    mesh.position.set(x, y, z)
    mesh.castShadow = mesh.receiveShadow = true
    parent.add(mesh)
    return mesh
  }
  function turned(parent, radius, length, material, x, y, z) {
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, length, 28), material)
    mesh.position.set(x, y, z)
    mesh.castShadow = mesh.receiveShadow = true
    parent.add(mesh)
    return mesh
  }
  const links = []
  const linkLength = .69

  for (const z of [-.61, .61]) {
    const outside = Math.sign(z)
    rail(scene, 2.76, .087, .16, enamel, 0, .090, z)
    for (const x of [-1.27, 1.27]) {
      turned(scene, .105, .034, rubber, x, .017, z)
      turned(scene, .067, .041, steel, x, .048, z)
    }
    for (const station of [-.88, .88]) {
      for (const direction of [-1, 1]) {
        const hingeZ = z + direction * .034
        const base = new THREE.Vector3(station - direction * .321, .147, hingeZ)
        const guide = new THREE.Vector3(0, -.100, hingeZ + .61)
        const beam = rail(scene, linkLength, .072, .064, enamel, 0, 0, 0)
        const fixedPin = turned(scene, .027, .018, steel, base.x, base.y, base.z + outside * .047)
        const slidingPin = turned(scene, .024, .017, steel, 0, 0, 0)
        fixedPin.rotation.x = slidingPin.rotation.x = Math.PI / 2
        links.push({ base, guide, beam, slidingPin, direction, outside })
      }
    }
    rail(cradle, 3.21, .105, .19, enamel, 0, -.0525, z + .61)
    for (const x of [-1.52, 1.52]) {
      rail(cradle, .18, .10, .195, housing, x, -.0525, z + .61)
    }
  }
  rail(scene, .16, .10, 1.32, enamel, -.94, .09, 0)
  rail(scene, .16, .10, 1.32, enamel, .94, .09, 0)
  rail(cradle, .22, .085, 1.36, enamel, -.87, -.051, .61)
  rail(cradle, .22, .085, 1.36, enamel, .87, -.051, .61)
  for (const [radius, length, x, material] of [[.062, .60, -.27, housing], [.069, .046, .014, steel],
    [.029, .57, .31, steel], [.041, .071, .58, housing], [.053, .037, -.56, steel]]) {
    const piston = turned(scene, radius, length, material, x, .232 + x * .032, .549)
    piston.rotation.z = Math.PI / 2
  }

  const upper = new THREE.Vector3()
  const span = new THREE.Vector3()
  const axis = new THREE.Vector3(1, 0, 0)
  return () => {
    cradle.updateWorldMatrix(true, false)
    for (const { base, guide, beam, slidingPin, direction, outside } of links) {
      upper.copy(guide).applyMatrix4(cradle.matrixWorld)
      const rise = upper.y - base.y
      const offset = upper.z - base.z
      upper.x = base.x + direction * Math.sqrt(Math.max(0, linkLength ** 2 - rise ** 2 - offset ** 2))
      beam.position.copy(base).lerp(upper, .5)
      beam.quaternion.setFromUnitVectors(axis, span.subVectors(upper, base).normalize())
      slidingPin.position.copy(upper)
      slidingPin.position.z += outside * .043
    }
  }
}

function setCarFinish(car) {
  car.traverse(part => {
    if (!part.isMesh) return
    const material = part.material
    part.castShadow = !material.transparent
    part.receiveShadow = /upholstery|Dashboard trim|Console trim|Steering wheel|door trim/.test(material.name)
    switch (material.name) {
      case 'Workshop Midnight blue':
        material.color.set(0x0d2d3d)
        material.metalness = .60
        material.roughness = .164
        material.clearcoat = .98
        material.clearcoatRoughness = .059
        break
      case 'Workshop Polished steel':
        material.roughness = .245
        break
      case 'Workshop Smoke glass':
        material.color.set(0x38474a)
        material.opacity = .185
        material.roughness = .097
        break
      case 'Workshop Grille chrome':
        material.envMapIntensity = 1.55
        material.roughness = .152
        break
      case 'Workshop Grille slat chrome':
        material.color.set(0xe7dfd0)
        material.metalness = .78
        material.roughness = .132
        material.envMapIntensity = 1.72
        break
      case 'Workshop Body chrome':
        material.color.set(0xf0e9df)
        material.roughness = .127
        material.envMapIntensity = 1.68
        break
      case 'Workshop Front seat upholstery':
      case 'Workshop Rear seat upholstery':
        material.color.set(0xd2b692)
        material.roughness = .64
        material.envMapIntensity = .77
        break
      case 'Workshop Console trim':
      case 'Workshop Front door trim':
      case 'Workshop Rear door trim':
        material.color.set(0xd2bfa3)
        break
      case 'Workshop Front rotor':
        material.metalness = .7
        material.roughness = .34
        material.envMapIntensity = 1.25
        break
      case 'Workshop Clear lamp cover':
      case 'Workshop Turn signal lens':
        material.side = THREE.FrontSide
        break
    }
  })
}

function addDoorMouldings(cradle) {
  const chrome = new THREE.MeshStandardMaterial({ color: 0xe3ded5, metalness: .84, roughness: .14, envMapIntensity: 1.48 })
  for (const side of [-1, 1]) {
    for (const ends of [[-1.13, .084], [.109, .99]]) {
      const points = ends.map(x => new THREE.Vector3(x, .116, .61 + side * .897))
      const curve = new THREE.LineCurve3(...points)
      cradle.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 1, .011, 8, false), chrome))
    }
  }
}

function addVisibleRotorFace(cradle) {
  const face = new THREE.Shape()
  face.absarc(0, 0, .226, 0, Math.PI * 2)
  for (let index = 0; index < 5; index++) {
    const angle = index * (Math.PI * 2 / 5)
    const hole = new THREE.Path()
    hole.absarc(.073 * Math.cos(angle), .073 * Math.sin(angle), .014, 0, Math.PI * 2, true)
    face.holes.push(hole)
  }
  const bore = new THREE.Path()
  bore.absarc(0, 0, .025, 0, Math.PI * 2, true)
  face.holes.push(bore)
  const geometry = new THREE.ExtrudeGeometry(face, {
    depth: .008, bevelSize: .003, bevelThickness: .002, bevelSegments: 2, curveSegments: 24
  })
  const uv = geometry.getAttribute('uv')
  for (let index = 0; index < uv.count; index++) {
    uv.setXY(index, .5 + uv.getX(index) / .452, .5 + uv.getY(index) / .452)
  }
  const image = Object.assign(document.createElement('canvas'), { width: 96, height: 96 })
  const paint = image.getContext('2d')
  const rings = paint.createImageData(image.width, image.height)
  for (let y = 0; y < image.height; y++) {
    for (let x = 0; x < image.width; x++) {
      const radius = Math.hypot(x - 47.5, y - 47.5)
      const roughness = 187 + 28 * Math.cos(radius * 2.7) + 18 * Math.cos(radius * .55)
      rings.data.set([roughness, roughness, roughness, 255], (y * image.width + x) * 4)
    }
  }
  paint.putImageData(rings, 0, 0)
  const material = new THREE.MeshPhysicalMaterial({
    color: 0xc3bcb0, metalness: .69, roughness: .46, roughnessMap: new THREE.CanvasTexture(image), anisotropy: .36
  })
  const rotor = new THREE.Mesh(geometry, material)
  rotor.position.set(-1.613, .204, 1.437)
  cradle.add(rotor)
}

async function start() {
  const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true })
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.06
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFShadowMap
  renderer.shadowMap.autoUpdate = false

  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera(20.25, 1.5, .1, 28)
  camera.position.set(-5.8, 2.03, 6.96)
  camera.lookAt(-.18, .94, -.11)
  scene.add(new THREE.HemisphereLight(0xffebd0, 0xbb9571, .67))
  const sideFill = new THREE.DirectionalLight(0xe8f4ff, .47)
  sideFill.position.set(-1.8, 3.2, 6)
  scene.add(sideFill)
  const key = new THREE.DirectionalLight(0xffebd3, 1.48)
  key.position.set(-3.2, 6, 3.6)
  key.castShadow = true
  key.shadow.mapSize.set(1536, 1536)
  key.shadow.radius = 3.1
  key.shadow.normalBias = .022
  key.shadow.bias = -.00015
  Object.assign(key.shadow.camera, { left: -4.7, right: 4.7, top: 3.8, bottom: -3.8, far: 19 })
  key.shadow.camera.updateProjectionMatrix()
  scene.add(key)

  const lampRig = buildDeskLamp(scene, { reach: .67, studio: true, aim: [1, -.04, -1.62] })
  const { lamp, bulbLight, globe, enamel } = lampRig
  lamp.position.set(4.26, 0, -1.08)
  lamp.rotation.y = 2.9
  lamp.scale.setScalar(.82)
  lamp.updateMatrixWorld(true)
  const lampPower = bulbLight.intensity
  const liningGlow = enamel.emissiveIntensity
  const reflections = studioReflections(renderer, lampRig)
  scene.environment = reflections.lit.texture
  scene.environmentIntensity = 1
  let lampOn = true
  const bench = buildWorkbench(scene, requestDraw, {
    width: 12, depth: 6.2, x: .44, z: -.64, yaw: -.60, grain: Math.PI / 2, albedo: walnutUrl
  })
  bench.clearcoat = .38
  bench.clearcoatRoughness = .365
  bench.envMapIntensity = .66
  bench.specularIntensity = .46
  bench.normalScale.setScalar(.62)

  const cradle = new THREE.Group()
  cradle.position.set(0, .435, -.61)
  scene.add(cradle)
  const updateLiftLinks = makeLift(scene, cradle, requestDraw)
  const canvas = renderer.domElement
  const gl = renderer.getContext()
  const maxSide = gl.getParameter(gl.MAX_RENDERBUFFER_SIZE)
  canvas.setAttribute('role', 'img')
  canvas.setAttribute('aria-label', '木桌上的实时 3D S90 车身与承托架')

  let currentAngle = 0
  let angleTarget = 0
  let animation = null
  let selectedRatio = 3
  let scheduledFrame = null
  let ready = false
  let contextLost = false
  let lastAngle = null
  let lastSize = ''

  function requestDraw() {
    if (ready && !contextLost && scheduledFrame === null) scheduledFrame = requestAnimationFrame(draw)
  }

  function draw(now) {
    scheduledFrame = null
    if (contextLost) return
    const width = stage.clientWidth
    const height = stage.clientHeight
    if (!width || !height) return

    if (animation) {
      // Bound the time step so a slow frame still shows the tilt between its endpoints.
      animation.elapsed += Math.min(now - (animation.previous ?? now), 120)
      animation.previous = now
      const t = Math.min(1, animation.elapsed / 700)
      currentAngle = THREE.MathUtils.lerp(animation.angle, angleTarget, t * t * (3 - 2 * t))
      if (t === 1) animation = null
    }
    if (currentAngle !== lastAngle) {
      cradle.rotation.x = -THREE.MathUtils.degToRad(currentAngle)
      updateLiftLinks()
      if (!animation) renderer.shadowMap.needsUpdate = true
      angleLabel.textContent = `${Math.round(currentAngle)}°`
      lastAngle = currentAngle
    }

    const requested = animation ? 1.5 : selectedRatio
    const ratio = Math.min(requested, Math.sqrt(4_300_000 / (width * height)), maxSide / Math.max(width, height))
    const size = `${width}/${height}/${ratio}`
    if (size !== lastSize) {
      renderer.setDrawingBufferSize(width, height, ratio)
      camera.aspect = width / height
      camera.updateProjectionMatrix()
      const pixels = (canvas.width * canvas.height / (Math.floor(width * 1.5) * Math.floor(height * 1.5))).toFixed(1)
      readout.textContent = `${canvas.width} × ${canvas.height} · ${pixels.replace(/\.0$/, '')} 倍像素（比 1.5× 档）`
      lastSize = size
    }
    renderer.render(scene, camera)
    if (animation) requestDraw()
  }

  let vehicle
  try {
    vehicle = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(carUrl)
  } catch (error) {
    reflections.lit.dispose()
    reflections.unlit.dispose()
    renderer.dispose()
    renderer.forceContextLoss()
    throw error
  }
  const car = vehicle.scene
  car.rotation.y = -Math.PI / 2
  car.position.set(0, -.175, .61)
  setCarFinish(car)
  cradle.add(car)
  addDoorMouldings(cradle)
  addVisibleRotorFace(cradle)

  quality.addEventListener('change', event => {
    selectedRatio = Number(event.target.value)
    requestDraw()
  })
  lampToggle.addEventListener('click', () => {
    lampOn = !lampOn
    scene.environment = (lampOn ? reflections.lit : reflections.unlit).texture
    bulbLight.intensity = lampOn ? lampPower : 0
    enamel.emissiveIntensity = lampOn ? liningGlow : 0
    globe.material.color.set(lampOn ? 0xfff2d9 : 0xb1a79b)
    stage.dataset.lamp = lampOn ? 'on' : 'off'
    lampToggle.setAttribute('aria-pressed', String(lampOn))
    lampToggle.textContent = lampOn ? '台灯开' : '台灯关'
    requestDraw()
  })
  lift.addEventListener('click', () => {
    angleTarget = angleTarget === 0 ? maximumAngle : 0
    lift.setAttribute('aria-pressed', String(angleTarget > 0))
    lift.textContent = angleTarget > 0 ? '放平车身' : '掀起车身'
    if (reducedMotion.matches) {
      animation = null
      currentAngle = angleTarget
    } else {
      animation = { angle: currentAngle, elapsed: 0, previous: null }
    }
    requestDraw()
  })
  canvas.addEventListener('webglcontextlost', event => {
    event.preventDefault()
    contextLost = true
    status.textContent = '3D 渲染已暂停，请刷新页面。'
    status.hidden = false
    quality.disabled = lift.disabled = lampToggle.disabled = true
  })
  stage.prepend(canvas)
  ready = true
  status.hidden = true
  quality.disabled = lift.disabled = lampToggle.disabled = false
  new ResizeObserver(requestDraw).observe(stage)
  requestDraw()
}

start().catch(error => {
  console.error(error)
  status.textContent = '3D 工位加载失败，请刷新页面或查看旧版原图。'
})
