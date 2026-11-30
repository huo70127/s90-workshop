import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { buildDeskLamp, buildWorkbench } from './scene.js'
import { connectAssembly } from './detail-assembly.js'
import carUrl from './models/s90-detail.glb?url'
import brassRoughnessUrl from './textures/brass-roughness.webp'
import powderRoughnessUrl from './textures/powder-roughness.webp'
import './car-viewer.css'
import './detail-view.css'

const stage = document.querySelector('#detail-stage')
const status = document.querySelector('#detail-status')
const quality = document.querySelector('#quality')
const paintColour = document.querySelector('#paint-colour')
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
    { position: [4.35, 3.67, 5.6], size: [13, .17], color: 0xf2f6fa, intensity: 9.0, yaw: Math.PI, spill: .08 },
    { position: [3.9, 1.22, 5.8], size: [12.6, .57], color: 0xdde5ec, intensity: .82, yaw: Math.PI },
    { position: [2.05, .15, 5.45], size: [13, .61], color: 0xe2e6e8, intensity: 1.40, yaw: Math.PI },
    { position: [-6.0, .97, -5.0], size: [5.3, 2.1], color: 0xf6eee5, intensity: 5.25, yaw: .72 },
    { position: [1.8, 4.6, -2.6], size: [5.2, .23], color: 0xffcd97, intensity: 4.0, yaw: -.35, spill: .38 },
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
    { path: [[2.93, 1.50, -7.28], [3.30, 1.34, -7.15], [3.65, 1.22, -7.02], [4.02, 1.30, -6.81], [4.33, 1.54, -6.56]], color: 0xffd7ad, intensity: 3.65, radius: .023 },
    { path: [[2.76, 3.31, -6.77], [3.29, 2.91, -6.67], [3.75, 2.52, -6.60], [4.26, 2.33, -6.39]], color: 0xeaf4fc, intensity: 4.35, radius: .026 },
  ]
  for (const { path, color, intensity, radius } of strips) {
    const rail = new THREE.CatmullRomCurve3(path.map(point => new THREE.Vector3(...point)))
    const strip = new THREE.Mesh(new THREE.TubeGeometry(rail, 32, radius, 8, false),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(intensity) }))
    strip.position.copy(capturePoint)
    room.add(strip)
  }
  const generator = new THREE.PMREMGenerator(renderer)
  const captureOptions = {
    position: capturePoint,
    size: renderer.capabilities.maxTextureSize >= 2048 ? 512 : 256
  }
  const unlit = generator.fromScene(room, 0, .1, 24, captureOptions)
  // The long studio cards pick up a small part of the warm room spill when the lamp is on.
  panels.forEach(({ intensity, spill = 0 }, index) => {
    if (spill) softboxes[index].color.lerp(lampRig.bulbLight.color.clone().multiplyScalar(intensity * 1.16), spill)
  })
  // Capture the matching shade opening and the lit wood beneath it in the same reflection map.
  const opening = lampRig.head.getWorldPosition(new THREE.Vector3())
  const aim = lampRig.bulbLight.target.getWorldPosition(new THREE.Vector3())
  const direction = aim.clone().sub(opening).normalize()
  const source = new THREE.Mesh(new THREE.CircleGeometry(.48, 48), new THREE.MeshBasicMaterial({
    color: lampRig.bulbLight.color.clone().multiplyScalar(3.05), map: diffusion, transparent: true, depthWrite: false
  }))
  source.position.copy(opening).addScaledVector(direction, .027)
  source.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), direction)
  const bounce = new THREE.Mesh(new THREE.PlaneGeometry(3.5, 2.18), new THREE.MeshBasicMaterial({
    color: new THREE.Color(0xffb876).multiplyScalar(1.08), map: diffusion, transparent: true, depthWrite: false
  }))
  bounce.position.set(aim.x - .32, .011, aim.z + .12)
  bounce.rotation.x = -Math.PI / 2
  room.add(source, bounce)
  const lit = generator.fromScene(room, 0, .1, 24, captureOptions)
  generator.dispose()
  diffusion.dispose()
  for (const reflector of room.children) {
    reflector.geometry.dispose()
    reflector.material.dispose()
  }
  return { lit, unlit }
}

function applyRoughnessMap(material, url, refresh) {
  new THREE.TextureLoader().load(url, map => {
    material.roughnessMap = map
    material.needsUpdate = true
    refresh()
  })
}

function makeLift(scene, cradle, refresh) {
  const enamel = new THREE.MeshPhysicalMaterial({
    color: 0xcb902c, metalness: .32, roughness: .47, clearcoat: .29, clearcoatRoughness: .21, envMapIntensity: 1.18
  })
  applyRoughnessMap(enamel, powderRoughnessUrl, refresh)
  const steel = new THREE.MeshStandardMaterial({ color: 0xc7c7c2, metalness: .88, roughness: .22 })
  const housing = new THREE.MeshStandardMaterial({ color: 0x38383a, metalness: .75, roughness: .34 })
  const pads = new THREE.MeshStandardMaterial({ color: 0x1c1d1d, roughness: .83 })
  const extensions = []
  function rail(parent, width, height, length, material, x, y, z) {
    const radius = Math.min(.012, height * .18, length * .18)
    const mesh = new THREE.Mesh(new RoundedBoxGeometry(width, height, length, 2, radius), material)
    mesh.position.set(x, y, z)
    mesh.castShadow = mesh.receiveShadow = true
    parent.add(mesh)
    return mesh
  }

  for (const z of [-.61, .61]) {
    rail(scene, 2.76, .10, .16, enamel, 0, .09, z)
    for (const x of [-1.27, 1.27]) {
      rail(scene, .26, .04, .25, pads, x, .02, z)
      rail(scene, .31, .11, .15, enamel, x * .9, .19, z)
      const anchor = new THREE.Mesh(new THREE.CylinderGeometry(.029, .029, .023, 6), steel)
      anchor.position.set(x, .149, z)
      scene.add(anchor)
    }
    for (const x of [-.98, 1.09]) {
      const sleeve = rail(scene, .123, .25, .126, enamel, x, .249, z)
      const slide = rail(scene, .080, 1, .079, steel, x, 0, z)
      const latch = rail(scene, .121, .052, .14, housing, x, .358, z)
      extensions.push({ sleeve, slide, latch })
    }
    for (const direction of [-1, 1]) {
      const brace = rail(scene, 2.04, .097, .095, enamel, 0, .25, z + direction * .05)
      brace.rotation.z = direction * .117
    }
    const pin = new THREE.Mesh(new THREE.CylinderGeometry(.045, .045, .16, 24), steel)
    pin.rotation.x = Math.PI / 2
    pin.position.set(0, .25, z * 1.05)
    scene.add(pin)
    rail(cradle, 3.21, .105, .19, enamel, 0, -.0525, z + .61)
    for (const x of [-1.52, 1.52]) {
      rail(cradle, .18, .10, .195, housing, x, -.0525, z + .61)
      rail(cradle, .18, .024, .19, pads, x, .012, z + .61)
    }
  }
  rail(scene, .16, .10, 1.32, enamel, -.94, .09, 0)
  rail(scene, .16, .10, 1.32, enamel, .94, .09, 0)
  rail(cradle, .22, .085, 1.36, enamel, -.87, -.051, .61)
  rail(cradle, .22, .085, 1.36, enamel, .87, -.051, .61)
  for (const [radius, length, x, material] of [[.064, .68, -.23, housing], [.03, .63, .4, steel],
    [.068, .048, .096, steel], [.052, .043, -.55, steel], [.045, .047, .64, housing]]) {
    const piston = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, length, 24), material)
    piston.rotation.z = Math.PI / 2
    piston.position.set(x, .251, .705)
    piston.castShadow = piston.receiveShadow = true
    scene.add(piston)
  }
  return () => {
    const length = Math.max(0, cradle.position.y - .105 - .29)
    for (const { sleeve, slide, latch } of extensions) {
      sleeve.visible = slide.visible = latch.visible = length > .065
      slide.position.y = .29 + length / 2
      slide.scale.y = length
    }
  }
}

function setCarFinish(car) {
  const paintMaterials = new Set()
  car.traverse(part => {
    if (!part.isMesh) return
    const material = part.material
    part.castShadow = !material.transparent
    part.receiveShadow = /upholstery|Dashboard trim|Console trim|Steering wheel|door trim/.test(material.name)
    switch (material.name) {
      case 'Workshop Midnight blue':
      case 'Workshop Front body paint':
      case 'Workshop Lower bumper return':
      case 'Workshop Panel return':
        paintMaterials.add(material)
        break
      case 'Workshop Polished steel':
        material.color.set(0xe1e2de)
        material.roughness = .205
        material.envMapIntensity = 1.19
        break
      case 'Workshop Smoke glass':
        material.color.set(0x38474a)
        material.opacity = .185
        material.roughness = .097
        break
      case 'Workshop Grille chrome':
        material.color.set(0xe3e3de)
        material.roughness = .15
        material.envMapIntensity = 1.53
        break
      case 'Workshop Grille slat chrome':
        material.color.set(0xdedbd1)
        material.metalness = .76
        material.roughness = .151
        material.envMapIntensity = 1.59
        break
      case 'Workshop Lamp internals':
        material.envMapIntensity = 1.23
        break
      case 'Workshop Front seat upholstery':
      case 'Workshop Rear seat upholstery':
        material.color.set(0xe0c4a2)
        material.roughness = .49
        material.normalScale.multiplyScalar(1.22)
        material.clearcoat = .12
        material.clearcoatRoughness = .43
        material.envMapIntensity = .90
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
  return colour => {
    const white = colour === 'white'
    for (const material of paintMaterials) {
      switch (material.name) {
        case 'Workshop Lower bumper return':
          material.color.set(white ? 0xbfc3c5 : 0x102a39)
          break
        case 'Workshop Panel return':
          material.color.set(white ? 0x818990 : 0x101c24)
          break
        default:
          material.color.set(white ? 0xe5e8e9 : 0x0d2d3d)
          material.metalness = white ? .13 : .58
          material.roughness = white ? .185 : .126
          material.clearcoat = .96
          material.clearcoatRoughness = .030
      }
    }
  }
}

function addDoorMouldings(cradle, car) {
  const chrome = new THREE.MeshStandardMaterial({
    color: 0xe6e5e0, metalness: .84, roughness: .143, envMapIntensity: 1.44
  })
  for (const side of [-1, 1]) {
    for (const [position, ends] of [['front', [-1.13, .084]], ['rear', [.109, .99]]]) {
      const points = ends.map(x => new THREE.Vector3(x, .116, .61 + side * .897))
      const curve = new THREE.LineCurve3(...points)
      const strip = new THREE.Mesh(new THREE.TubeGeometry(curve, 1, .011, 8, false), chrome)
      cradle.add(strip)
      car.getObjectByName(`Workshop-part-${position}-door-${side > 0 ? 'left' : 'right'}`).attach(strip)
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
  return rotor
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
  key.shadow.normalBias = .022
  key.shadow.bias = -.00015
  Object.assign(key.shadow.camera, { left: -4.7, right: 4.7, top: 3.8, bottom: -3.8, far: 19 })
  key.shadow.camera.updateProjectionMatrix()
  scene.add(key)

  const lampRig = buildDeskLamp(scene, { reach: .67, studio: true, aim: [1, -.04, -1.62] })
  const { lamp, bulbLight, globe, enamel, finish, armFinish } = lampRig
  finish.color.set(0xc79a59)
  finish.roughness = .46
  finish.clearcoat = .09
  finish.anisotropy = .28
  finish.envMapIntensity = 1.15
  applyRoughnessMap(finish, brassRoughnessUrl, requestDraw)
  armFinish.color.set(0xc28f4d)
  armFinish.roughness = .29
  armFinish.envMapIntensity = .91
  lamp.position.set(4.26, 0, -1.08)
  lamp.rotation.y = 2.9
  lamp.scale.setScalar(.82)
  lamp.updateMatrixWorld(true)
  const lampPower = bulbLight.intensity
  const liningGlow = enamel.emissiveIntensity
  // The spotlight still lights the tabletop. Keep the reflected fill away from the door seams.
  const bounceLight = new THREE.PointLight(0xffdfbb, .24, 3.4, 2)
  bounceLight.position.copy(bulbLight.target.getWorldPosition(new THREE.Vector3()))
  bounceLight.position.x += .32
  bounceLight.position.y = .18
  scene.add(bounceLight)
  const bouncePower = bounceLight.intensity

  const reflections = studioReflections(renderer, lampRig)
  scene.environment = reflections.lit.texture
  scene.environmentIntensity = 1
  let lampOn = true
  const bench = buildWorkbench(scene, () => {
    if (bench.map) bench.color.setRGB(1.34, 1.65, 1.71)
    requestDraw()
  }, { width: 12, depth: 6.2, x: .44, z: -.64, yaw: -.60, grain: Math.PI / 2 })
  bench.clearcoat = .34
  bench.clearcoatRoughness = .39
  bench.envMapIntensity = .70
  bench.specularIntensity = .45
  bench.normalScale.setScalar(.66)

  const cradle = new THREE.Group()
  cradle.position.set(0, .435, -.61)
  scene.add(cradle)
  const positionLift = makeLift(scene, cradle, requestDraw)
  positionLift()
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
  let assembly
  let lastAssembly = false
  let lastShadow = 0

  function requestDraw() {
    if (ready && !contextLost && scheduledFrame === null) scheduledFrame = requestAnimationFrame(draw)
  }

  function draw(now) {
    scheduledFrame = null
    if (contextLost) return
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
      if (!animation) renderer.shadowMap.needsUpdate = true
      angleLabel.textContent = `${Math.round(currentAngle)}°`
      lastAngle = currentAngle
    }

    const assemblyMoving = assembly.frame(now)
    const assembling = assembly.active
    if (assembling || lastAssembly) {
      positionLift()
      if (!assembly.presenting && (!assemblyMoving || now - lastShadow > 230)) {
        renderer.shadowMap.needsUpdate = true
        lastShadow = now
      }
    }
    lastAssembly = assembling
    const width = stage.clientWidth
    const height = stage.clientHeight
    if (!width || !height) return
    const requested = animation || assemblyMoving ? 1.5 : assembling ? Math.min(2, selectedRatio) : selectedRatio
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
    assembly.positionHotspot()
    renderer.render(scene, camera)
    if (animation || assemblyMoving) requestDraw()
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
  const applyPaint = setCarFinish(car)
  const options = new URLSearchParams(location.search)
  const colour = options.get('paint') === 'blue' ? 'blue' : 'white'
  paintColour.querySelector(`input[value="${colour}"]`).checked = true
  applyPaint(colour)
  cradle.add(car)
  addDoorMouldings(cradle, car)
  car.getObjectByName('Workshop-part-brakes').attach(addVisibleRotorFace(cradle))
  assembly = connectAssembly({
    canvas, scene, car, cradle, camera, refresh: requestDraw, reducedMotion,
    flatten(motion) {
      setLiftAngle(0, motion)
    }
  })

  quality.addEventListener('change', event => {
    selectedRatio = Number(event.target.value)
    requestDraw()
  })
  paintColour.addEventListener('change', event => {
    applyPaint(event.target.value)
    requestDraw()
  })
  lampToggle.addEventListener('click', () => {
    lampOn = !lampOn
    scene.environment = (lampOn ? reflections.lit : reflections.unlit).texture
    bulbLight.intensity = lampOn ? lampPower : 0
    bounceLight.intensity = lampOn ? bouncePower : 0
    enamel.emissiveIntensity = lampOn ? liningGlow : 0
    globe.material.color.set(lampOn ? 0xfff2d9 : 0xb1a79b)
    stage.dataset.lamp = lampOn ? 'on' : 'off'
    lampToggle.setAttribute('aria-pressed', String(lampOn))
    lampToggle.textContent = lampOn ? '台灯开' : '台灯关'
    requestDraw()
  })
  function setLiftAngle(angle, motion) {
    angleTarget = angle
    lift.setAttribute('aria-pressed', String(angleTarget > 0))
    lift.textContent = angleTarget > 0 ? '放平车身' : '掀起车身'
    if (!motion || currentAngle === angleTarget) {
      animation = null
      currentAngle = angleTarget
    } else {
      animation = { angle: currentAngle, elapsed: 0, previous: null }
    }
    requestDraw()
  }
  lift.addEventListener('click', () => setLiftAngle(angleTarget === 0 ? maximumAngle : 0, !reducedMotion.matches))
  canvas.addEventListener('webglcontextlost', event => {
    event.preventDefault()
    contextLost = true
    status.textContent = '3D 渲染已暂停，请刷新页面。'
    status.hidden = false
    quality.disabled = paintColour.disabled = lift.disabled = lampToggle.disabled = true
    assembly.stop()
  })
  stage.prepend(canvas)
  ready = true
  status.hidden = true
  quality.disabled = paintColour.disabled = lift.disabled = lampToggle.disabled = false
  document.querySelector('#assembly-enter').disabled = false
  new ResizeObserver(requestDraw).observe(stage)
  if (options.get('assembly') === '1') assembly.begin()
  requestDraw()
}

start().catch(error => {
  console.error(error)
  status.textContent = '3D 工位加载失败，请刷新页面或查看旧版原图。'
})
