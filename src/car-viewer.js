import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import carUrl from './models/s90-turn.glb?url'
import wheelUrl from './models/s90-front-wheel.glb?url'
import studioUrl from './textures/studio-small-03.hdr?url'
import fallbackUrl from '../model-assets/workbench.webp?url'
import './car-viewer.css'

const studio = document.querySelector('#studio')
const notice = document.querySelector('#notice')
const status = document.querySelector('#status')
const retry = document.querySelector('#retry')
const fallback = document.querySelector('#fallback')
const underbody = document.querySelector('#underbody')
const reset = document.querySelector('#reset')
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')

function setReady(ready) {
  notice.hidden = ready
  if (ready) fallback.hidden = true
  underbody.disabled = reset.disabled = !ready
}

function showError(message) {
  setReady(false)
  fallback.src = fallbackUrl
  fallback.hidden = false
  status.textContent = message
  retry.hidden = false
}

retry.addEventListener('click', () => location.reload())

function adjustMaterials(car) {
  car.traverse(part => {
    if (!part.isMesh) return
    const material = part.material
    if (material.name === 'Workshop Midnight blue') {
      material.color.set(0x102939)
      material.metalness = .61
      material.roughness = .245
      material.clearcoat = .56
      material.clearcoatRoughness = .2
    } else if (material.name === 'Workshop Graphite') {
      material.roughness = .61
    }
  })
}

function softShadow(size, floor) {
  const image = Object.assign(document.createElement('canvas'), { width: 128, height: 128 })
  const context = image.getContext('2d')
  const gradient = context.createRadialGradient(64, 64, 2, 64, 64, 64)
  gradient.addColorStop(0, '#110b06ee')
  gradient.addColorStop(.45, '#110b06a0')
  gradient.addColorStop(1, '#110b0600')
  context.fillStyle = gradient
  context.fillRect(0, 0, 128, 128)
  const texture = new THREE.CanvasTexture(image)
  texture.colorSpace = THREE.SRGBColorSpace
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(size.x * 1.27, size.z * 1.62),
    new THREE.MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false })
  )
  shadow.rotation.x = -Math.PI / 2
  shadow.position.y = floor - .01
  return shadow
}

async function startViewer() {
  let renderer
  try {
    renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true })
  } catch {
    showError('当前浏览器无法开启 WebGL 2，下面是工坊预览。')
    return
  }
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.04

  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
  let carAsset, wheelAsset, environment
  try {
    [carAsset, wheelAsset, environment] = await Promise.all([
      loader.loadAsync(carUrl),
      loader.loadAsync(wheelUrl),
      new HDRLoader().loadAsync(studioUrl).catch(() => null)
    ])
  } catch (error) {
    renderer.dispose()
    renderer.forceContextLoss()
    throw error
  }

  const scene = new THREE.Scene()
  const car = new THREE.Group()
  car.add(carAsset.scene, wheelAsset.scene)
  car.rotation.y = -Math.PI / 2
  adjustMaterials(car)
  scene.add(car)

  if (environment) {
    environment.mapping = THREE.EquirectangularReflectionMapping
    scene.environment = environment
    scene.environmentIntensity = .78
    scene.environmentRotation.y = .57
  }
  scene.add(new THREE.HemisphereLight(0xffedd9, 0xa89d88, 1.04))
  const key = new THREE.DirectionalLight(0xffdab2, 1.75)
  key.position.set(-3, 6, 4)
  const fill = new THREE.DirectionalLight(0xe1edff, .85)
  fill.position.set(1, 3, -4)
  scene.add(key, fill)

  const bounds = new THREE.Box3().setFromObject(car)
  const size = bounds.getSize(new THREE.Vector3())
  const shadow = softShadow(size, bounds.min.y)
  scene.add(shadow)

  const camera = new THREE.PerspectiveCamera(36, 1, .05, 65)
  const canvas = renderer.domElement
  canvas.tabIndex = 0
  canvas.setAttribute('aria-label', '可旋转的 Volvo S90 三维模型')
  canvas.setAttribute('aria-describedby', 'instructions')
  studio.prepend(canvas)

  const orbit = new OrbitControls(camera, canvas)
  orbit.target.copy(bounds.getCenter(new THREE.Vector3()))
  orbit.enablePan = false
  orbit.rotateSpeed = .66
  orbit.minDistance = Math.max(size.x, size.y, size.z) * .51
  const offset = new THREE.Vector3()
  const current = new THREE.Spherical()
  const initial = { theta: -.59, phi: 1.38 }
  let fitDistance = 0
  let underbodyDistance = 0
  let transition = null
  let scheduledFrame = null
  let settleTimer = null
  let viewWidth = 0
  let viewHeight = 0
  let contextLost = false

  function pose(distance, phi, theta) {
    camera.position.copy(orbit.target).add(offset.setFromSphericalCoords(distance, phi, theta))
    orbit.update()
  }

  function setDrawingResolution() {
    const moving = transition !== null || settleTimer !== null
    const maximumRatio = moving ? 1.5 : 3
    const pixelBudget = moving ? 1_800_000 : 2_400_000
    const ratio = Math.min(devicePixelRatio, maximumRatio, Math.sqrt(pixelBudget / (viewWidth * viewHeight)))
    const width = Math.floor(viewWidth * ratio)
    const height = Math.floor(viewHeight * ratio)
    if (canvas.width !== width || canvas.height !== height) {
      renderer.setDrawingBufferSize(viewWidth, viewHeight, ratio)
    }
  }

  function draw(now) {
    if (contextLost || !viewWidth) {
      scheduledFrame = null
      return
    }
    if (transition) {
      const { from, to, start } = transition
      const elapsed = Math.min(1, (now - start) / 570)
      const eased = elapsed * elapsed * (3 - 2 * elapsed)
      pose(
        THREE.MathUtils.lerp(from.radius, to.radius, eased),
        THREE.MathUtils.lerp(from.phi, to.phi, eased),
        THREE.MathUtils.lerp(from.theta, to.theta, eased)
      )
      if (elapsed === 1) transition = null
    }
    const shadowOpacity = THREE.MathUtils.smoothstep(camera.position.y - bounds.min.y, .05, 1.3)
    shadow.visible = shadowOpacity > 0
    shadow.material.opacity = shadowOpacity
    setDrawingResolution()
    renderer.render(scene, camera)
    scheduledFrame = null
    if (transition) requestDraw()
  }

  function requestDraw() {
    if (scheduledFrame === null) scheduledFrame = requestAnimationFrame(draw)
  }

  function settleView() {
    clearTimeout(settleTimer)
    settleTimer = null
    requestDraw()
  }

  function cameraChanged() {
    if (!transition) {
      clearTimeout(settleTimer)
      settleTimer = setTimeout(settleView, 160)
    }
    requestDraw()
  }

  function resize() {
    const width = studio.clientWidth
    const height = studio.clientHeight
    if (!width || !height || (width === viewWidth && height === viewHeight)) return
    viewWidth = width
    viewHeight = height
    const lastDistance = fitDistance
    camera.aspect = width / height
    const fieldTangent = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2))
    fitDistance = size.x / fieldTangent * Math.max(.35, .57 / camera.aspect)
    underbodyDistance = Math.max(fitDistance * .89, size.x * .49 / fieldTangent)
    orbit.maxDistance = fitDistance * 1.6
    camera.updateProjectionMatrix()
    transition = null
    if (lastDistance) {
      current.setFromVector3(offset.copy(camera.position).sub(orbit.target))
      pose(current.radius * fitDistance / lastDistance, current.phi, current.theta)
    } else {
      pose(fitDistance, initial.phi, initial.theta)
    }
    requestDraw()
  }

  function goTo(radius, phi, theta) {
    const from = new THREE.Spherical().setFromVector3(offset.copy(camera.position).sub(orbit.target))
    const fullTurn = 2 * Math.PI
    const turn = THREE.MathUtils.euclideanModulo(theta - from.theta + Math.PI, fullTurn) - Math.PI
    if (reducedMotion.matches) {
      transition = null
      pose(radius, phi, theta)
      settleView()
      return
    }
    transition = { from, to: { radius, phi, theta: from.theta + turn }, start: performance.now() }
    requestDraw()
  }

  const angularStep = Math.PI / 16
  const keys = new Map([
    ['ArrowLeft', () => orbit.rotateLeft(angularStep)],
    ['ArrowRight', () => orbit.rotateLeft(-angularStep)],
    ['ArrowUp', () => orbit.rotateUp(-angularStep)],
    ['ArrowDown', () => orbit.rotateUp(angularStep)],
    ['+', () => orbit.dollyIn(.88)],
    ['=', () => orbit.dollyIn(.88)],
    ['-', () => orbit.dollyOut(.88)]
  ])
  canvas.addEventListener('keydown', event => {
    const command = keys.get(event.key)
    if (!command || contextLost || event.altKey || event.ctrlKey || event.metaKey) return
    transition = null
    command()
    event.preventDefault()
  })
  orbit.addEventListener('start', () => { transition = null })
  underbody.addEventListener('click', () => goTo(underbodyDistance, 2.57, orbit.getAzimuthalAngle()))
  reset.addEventListener('click', () => goTo(fitDistance, initial.phi, initial.theta))

  canvas.addEventListener('webglcontextlost', event => {
    event.preventDefault()
    contextLost = true
    transition = null
    clearTimeout(settleTimer)
    settleTimer = null
    canvas.hidden = true
    showError('3D 渲染已暂停。请点重试。')
  })
  canvas.addEventListener('webglcontextrestored', () => {
    contextLost = false
    canvas.hidden = false
    setReady(true)
    requestDraw()
  })

  resize()
  orbit.addEventListener('change', cameraChanged)
  new ResizeObserver(resize).observe(studio)
  window.addEventListener('resize', requestDraw)
  setReady(true)
}

startViewer().catch(error => {
  console.error(error)
  showError('3D 模型加载失败，请重试。')
})
