import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import studioUrl from './textures/studio-small-03.hdr?url'
import modelUrl from './models/s90-turn.glb?url'

// Silhouettes in the original 1536 × 1024 workbench photographs.
const sideOutline = [
  [42, 693], [46, 626], [47, 536], [58, 507], [107, 474], [187, 445], [311, 424], [458, 411],
  [558, 347], [675, 302], [815, 284], [1023, 284], [1154, 303], [1250, 339],
  [1388, 404], [1458, 416], [1483, 437], [1489, 560], [1500, 613], [1488, 634], [1404, 665],
  [1399, 704], [1379, 743], [1339, 762], [1294, 755], [1249, 726], [1217, 716], [678, 741],
  [566, 748], [460, 754], [334, 747], [300, 768], [238, 773], [185, 752], [160, 719], [75, 718]
]
const bottomOutline = [
  [38, 642], [32, 559], [37, 504], [59, 442], [112, 386], [177, 345], [263, 301],
  [173, 232], [96, 134], [76, 83], [76, 43], [111, 25], [158, 20], [218, 29], [293, 80],
  [361, 147], [436, 231], [491, 267], [585, 250], [625, 219], [692, 184], [775, 163],
  [945, 154], [1065, 166], [1151, 192], [1204, 218], [1337, 234], [1400, 254], [1430, 302],
  [1462, 344], [1472, 382], [1468, 443], [1452, 495], [1420, 555], [1381, 619], [1326, 647],
  [1208, 683], [1072, 700], [957, 718], [776, 731], [600, 749], [488, 753], [374, 760],
  [271, 768], [232, 760], [188, 739], [162, 687], [133, 655], [101, 687], [65, 696]
]

const width = 1536
const height = 1024
const unit = value => Math.min(1, Math.max(0, value))
const smooth = value => {
  const t = unit(value)
  return t * t * (3 - 2 * t)
}

function surface() {
  return Object.assign(document.createElement('canvas'), { width, height })
}

function silhouette(context, points) {
  context.beginPath()
  context.moveTo(...points[0])
  for (const point of points.slice(1)) context.lineTo(...point)
  context.closePath()
}

function buildBackdrop(image, outline, tabletop) {
  const patch = surface()
  const repair = patch.getContext('2d')
  // Only fill the area previously concealed by the model. The lamp and visible desk are original pixels.
  const wall = repair.createLinearGradient(0, 0, width, tabletop)
  wall.addColorStop(0, '#27291f')
  wall.addColorStop(.64, '#302e20')
  wall.addColorStop(1, '#48402b')
  repair.fillStyle = wall
  repair.fillRect(0, 0, width, tabletop + 1)
  repair.save()
  repair.filter = 'brightness(.71)'
  repair.drawImage(image, 290, 935, 850, 74, 0, tabletop, width, height - tabletop)
  repair.restore()

  const matte = surface()
  const stencil = matte.getContext('2d')
  stencil.filter = 'blur(5px)'
  stencil.lineWidth = 68
  stencil.lineJoin = 'round'
  silhouette(stencil, outline)
  stencil.fill()
  stencil.stroke()
  repair.globalCompositeOperation = 'destination-in'
  repair.drawImage(matte, 0, 0)

  const plate = surface()
  const context = plate.getContext('2d')
  context.drawImage(image, 0, 0, width, height)
  context.drawImage(patch, 0, 0)
  return plate
}

function buildCradle() {
  const cradle = new THREE.Group()
  const padding = new THREE.MeshStandardMaterial({ color: 0x34302b, roughness: .89 })
  const gold = new THREE.MeshStandardMaterial({ color: 0xa46b20, metalness: .57, roughness: .42 })
  for (const side of [-1, 1]) {
    const rail = new THREE.Mesh(new RoundedBoxGeometry(3.08, .073, .142, 2, .018), gold)
    rail.position.set(.004, .117, .71 * side)
    const pad = new THREE.Mesh(new RoundedBoxGeometry(2.97, .064, .161, 2, .022), padding)
    pad.position.set(.004, .180, .71 * side)
    cradle.add(rail, pad)
  }
  return cradle
}

export function buildVisibleBrake() {
  const disc = new THREE.Group()
  const steel = new THREE.MeshStandardMaterial({ color: 0xb3ada0, metalness: .78, roughness: .36 })
  const recess = new THREE.MeshStandardMaterial({ color: 0x393533, metalness: .38, roughness: .63 })
  const plate = new THREE.Mesh(new THREE.CylinderGeometry(.233, .233, .019, 48), steel)
  plate.rotation.x = Math.PI / 2
  disc.add(plate)
  const center = new THREE.Mesh(new THREE.CylinderGeometry(.045, .045, .021, 20), recess)
  center.position.z = .005
  center.rotation.x = Math.PI / 2
  disc.add(center)
  const hole = new THREE.CylinderGeometry(.014, .014, .006, 12)
  for (let i = 0; i < 5; i++) {
    const angle = i * Math.PI * .4
    const boltHole = new THREE.Mesh(hole, recess)
    boltHole.rotation.x = Math.PI / 2
    boltHole.position.set(Math.cos(angle) * .081, Math.sin(angle) * .081, .013)
    disc.add(boltHole)
  }
  disc.position.set(-1.613, .379, .815)
  return disc
}

export async function prepareBodyTurn(host, side, bottom) {
  const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'low-power' })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.7))
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.14
  renderer.domElement.className = 'turn-model'

  let vehicle
  let environment
  try {
    [vehicle, environment] = await Promise.all([
      new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(modelUrl),
      new HDRLoader().loadAsync(studioUrl).catch(() => null)
    ])
  } catch (error) {
    renderer.dispose()
    renderer.forceContextLoss()
    throw error
  }

  const scene = new THREE.Scene()
  const pivot = new THREE.Group()
  const car = vehicle.scene
  car.rotation.y = -Math.PI / 2
  car.position.set(0, -.19, .36)
  const carriage = buildCradle()
  carriage.add(buildVisibleBrake())
  carriage.position.copy(car.position)
  pivot.add(car, carriage)
  scene.add(pivot)
  scene.add(new THREE.HemisphereLight(0xffefd7, 0x817968, .93))
  const key = new THREE.DirectionalLight(0xffdfb6, 2.33)
  key.position.set(-3, 5, 4)
  scene.add(key)
  const fill = new THREE.DirectionalLight(0xdfebf1, 1.05)
  fill.position.set(1, 2, -4)
  scene.add(fill)
  if (environment) {
    environment.mapping = THREE.EquirectangularReflectionMapping
    scene.environment = environment
    scene.environmentIntensity = .64
    scene.environmentRotation.y = .68
  }

  const camera = new THREE.OrthographicCamera(-2.73, 2.73, 1.82, -1.82, .1, 25)
  camera.position.set(-3.65, 2.59, 7.7)

  const startPlate = buildBackdrop(side, sideOutline, 700)
  const endPlate = buildBackdrop(bottom, bottomOutline, 699)
  const exit = bottom.cloneNode()
  exit.removeAttribute('id')
  exit.removeAttribute('hidden')
  exit.alt = ''
  exit.className = 'turn-exit'
  const entry = side.cloneNode()
  entry.removeAttribute('id')
  entry.removeAttribute('hidden')
  entry.alt = ''
  entry.className = 'turn-entry'
  const layer = document.createElement('div')
  layer.className = 'body-turn'
  layer.setAttribute('aria-hidden', 'true')
  layer.hidden = true
  layer.append(startPlate, endPlate, renderer.domElement, entry, exit)
  host.append(layer)
  let drawnWidth = 0
  let drawnHeight = 0

  return {
    draw(progress) {
      if (renderer.getContext().isContextLost()) {
        layer.hidden = true
        return
      }
      const w = host.clientWidth
      const h = host.clientHeight
      if (w !== drawnWidth || h !== drawnHeight) {
        renderer.setSize(w, h, false)
        const halfHeight = 2.73 * h / w
        camera.top = halfHeight
        camera.bottom = -halfHeight
        camera.updateProjectionMatrix()
        drawnWidth = w
        drawnHeight = h
      }
      layer.hidden = false
      const roll = smooth((progress - .07) / .80)
      const settle = smooth((progress - .76) / .15)
      pivot.position.set(0, .19 + .065 * Math.sin(roll * Math.PI) - .089 * settle, -.36)
      pivot.rotation.x = -roll * 1.16
      camera.lookAt(0, .78 + .21 * roll, 0)
      renderer.render(scene, camera)

      const edge = smooth((progress - .14) / .66) * 110 - 5
      const reveal = `linear-gradient(105deg, #000 ${edge - 2}%, transparent ${edge + 2}%)`
      endPlate.style.maskImage = reveal
      endPlate.style.webkitMaskImage = reveal
      entry.style.opacity = 1 - smooth(progress / .18)
      exit.style.opacity = smooth((progress - .82) / .18)
    },
    hide() {
      layer.hidden = true
    },
    dispose() {
      const geometries = new Set()
      const materials = new Set()
      pivot.traverse(part => {
        if (!part.isMesh) return
        geometries.add(part.geometry)
        for (const material of [part.material].flat()) materials.add(material)
      })
      for (const geometry of geometries) geometry.dispose()
      for (const material of materials) material.dispose()
      environment?.dispose()
      renderer.dispose()
      renderer.forceContextLoss()
      layer.remove()
    }
  }
}
