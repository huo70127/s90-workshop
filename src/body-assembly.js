import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

const rows = [
  ['fender-left', '左前翼子板', [.48, .13, .10], 'front'],
  ['fender-right', '右前翼子板', [-.48, .13, .10], 'front'],
  ['hood', '机盖', [0, .42, .13], 'front'],
  ['front-bumper', '前保险杠', [0, .04, .58], 'front'],
  ['grille', '进气格栅', [0, .04, .48], 'front'],
  ['badge', '前车标', [0, .03, .34], 'front'],
  ['headlamp-left', '左前大灯', [.10, .11, .48], 'front'],
  ['headlamp-right', '右前大灯', [-.10, .11, .48], 'front'],
  ['lamp-test', '接通并试灯', [0, 0, 0], 'front'],
  ['lamp-check', '雷神之锤已点亮', [0, 0, 0], 'front'],
  ['cockpit', '仪表台与中控', [0, .42, .26], 'cabin'],
  ['seats', '座椅组', [0, .58, 0], 'cabin'],
  ['front-door-left', '左前车门', [.56, .06, 0], 'side'],
  ['front-door-right', '右前车门', [-.56, .06, 0], 'side'],
  ['rear-door-left', '左后车门', [.56, .06, 0], 'side'],
  ['rear-door-right', '右后车门', [-.56, .06, 0], 'side'],
  ['glass', '固定玻璃与饰条', [0, .38, 0], 'cabin'],
  ['trunk', '后备厢盖', [0, .29, -.20], 'rear'],
  ['taillamp-left', '左后尾灯', [.07, .05, -.36], 'rear'],
  ['taillamp-right', '右后尾灯', [-.07, .05, -.36], 'rear'],
  ['rear-bumper', '后保险杠', [0, .03, -.57], 'rear'],
  ['exhaust', '排气总成', [0, -.16, -.43], 'rear'],
  ['undertray', '底部护板', [0, -.17, -.08], 'overview'],
  ['brakes', '制动器组', [0, -.22, .05], 'overview'],
  ['wheel-fl', '左前车轮', [.62, 0, 0], 'side'],
  ['wheel-fr', '右前车轮', [-.62, 0, 0], 'side'],
  ['wheel-rl', '左后车轮', [.62, 0, 0], 'side'],
  ['wheel-rr', '右后车轮', [-.62, 0, 0], 'side'],
]

export const bodySteps = rows.map(([id, label, approach, view]) => ({ id, label, approach, view }))

function addFrontRails(car) {
  const steel = new THREE.MeshStandardMaterial({ color: 0xa3aaad, metalness: .48, roughness: .43 })
  const rail = new RoundedBoxGeometry(.154, .139, 1.17, 2, .017)
  for (const x of [-.51, .51]) {
    const member = new THREE.Mesh(rail, steel)
    member.position.set(x, .425, 1.59)
    member.castShadow = member.receiveShadow = true
    car.add(member)
  }
  const beam = new THREE.Mesh(new RoundedBoxGeometry(1.16, .10, .11, 2, .014), steel)
  beam.position.set(0, .398, 2.12)
  beam.castShadow = beam.receiveShadow = true
  car.add(beam)
}

export function createBodyAssembly(car) {
  addFrontRails(car)
  car.updateWorldMatrix(true, true)
  const guides = new Set()
  const box = new THREE.Box3()
  const modules = bodySteps.map(step => {
    const approach = new THREE.Vector3(...step.approach)
    if (step.id === 'lamp-test' || step.id === 'lamp-check') {
      return { ...step, approach, center: new THREE.Vector3(0, .74, 2.24), side: 1 }
    }
    const mesh = car.getObjectByName(`Workshop-part-${step.id}`)
    if (!mesh) throw new Error(`Missing part in S90 assembly model: ${step.id}`)
    if (mesh.parent !== car) car.attach(mesh)
    const center = car.worldToLocal(box.setFromObject(mesh).getCenter(new THREE.Vector3()))
    mesh.visible = false
    if (step.id.startsWith('headlamp-')) {
      mesh.traverse(part => {
        if (part.isMesh && part.material.name === 'Workshop Daylight guide') {
          part.material.emissive.set(0xd7edff)
          part.material.emissiveIntensity = 0
          guides.add(part.material)
        }
      })
    }
    return {
      ...step, mesh, approach, center, position: mesh.position.clone(),
      side: Math.sign(center.x) || 1,
    }
  })
  if (!guides.size) throw new Error('No daytime-running light guide in the S90 assembly model')

  const marker = new THREE.Line(
    new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]),
    new THREE.LineDashedMaterial({ color: 0xc3ecd5, dashSize: .026, gapSize: .014, transparent: true, opacity: .84 })
  )
  marker.frustumCulled = false
  marker.visible = false
  car.add(marker)
  const markerPositions = marker.geometry.getAttribute('position')
  const focus = new THREE.Vector3()
  const eye = new THREE.Vector3()
  const eyeOffset = new THREE.Vector3()
  const localFocus = new THREE.Vector3()
  let lit = -1

  function pose(index, distance, working, power) {
    for (const [number, module] of modules.entries()) {
      if (!module.mesh) continue
      const current = working && number === index
      module.mesh.visible = number < index || current
      module.mesh.position.copy(module.position)
      if (current) module.mesh.position.addScaledVector(module.approach, 1 - distance)
    }
    if (power !== lit) {
      lit = power
      for (const guide of guides) guide.emissiveIntensity = power * 2.65
    }
    const selected = modules[index]
    marker.visible = Boolean(working && selected?.mesh && distance < .94)
    if (marker.visible) {
      const { center, approach } = selected
      markerPositions.setXYZ(0, center.x, center.y + .028, center.z)
      focus.copy(center).addScaledVector(approach, 1 - distance)
      markerPositions.setXYZ(1, focus.x, focus.y + .028, focus.z)
      markerPositions.needsUpdate = true
      marker.computeLineDistances()
    }
  }

  function view(index, distance, yaw, reversed) {
    const module = modules[index]
    const mode = module?.view ?? 'overview'
    if (module) localFocus.copy(module.center).addScaledVector(module.approach, (1 - distance) * .45)
    else localFocus.set(0, .75, .20)
    if (mode === 'overview') localFocus.set(0, .71, .22)
    const side = (module?.side ?? 1) * (reversed ? -1 : 1)
    if (mode === 'front') {
      const testing = module.id.startsWith('lamp-')
      const close = module.id === 'badge' || module.id.startsWith('headlamp')
      if (testing) eyeOffset.set(side * .31, .37, 2.38)
      else eyeOffset.set(side * (close ? .97 : 1.70), close ? .37 : .72, close ? 1.97 : 2.80)
    } else if (mode === 'rear') {
      eyeOffset.set(side * 1.84, .64, -2.76)
    } else if (mode === 'cabin') {
      eyeOffset.set(side * 2.38, 1.68, 1.06)
    } else if (mode === 'side') {
      eyeOffset.set(side * 2.62, .53, .68)
    } else {
      eyeOffset.set(side * 5.10, 1.54, 3.55)
    }
    eyeOffset.applyAxisAngle(THREE.Object3D.DEFAULT_UP, Math.abs(yaw) - (reversed ? 1.12 : 1.05))
    focus.copy(localFocus)
    eye.copy(localFocus).add(eyeOffset)
    return {
      eye: car.localToWorld(eye), target: car.localToWorld(focus), fov: mode === 'overview' ? 35 : 39
    }
  }

  pose(0, 0, false, 0)
  return { pose, view }
}
