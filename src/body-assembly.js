import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

import { bodySteps, fixtureOrder, paintedPanels } from './assembly-process.js'
import { createFasciaStand, createHarness, createOperationTools } from './assembly-tools.js'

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

function mountPoints(module, operation) {
  const { id, center, side } = module
  const wheels = operation === 'wheel' || operation === 'wheel-start'
  if (wheels) {
    return Array.from({ length: 5 }, (_, i) => {
      const angle = i * Math.PI * 2 / 5
      return new THREE.Vector3(center.x + side * .110, center.y + Math.cos(angle) * .077,
        center.z + Math.sin(angle) * .077)
    })
  }
  let offsets
  if (id === 'display') offsets = [[-.118, -.10, -.035], [.118, -.10, -.035]]
  else if (id === 'selector') offsets = [[-.087, -.055, 0], [.087, -.055, 0]]
  else if (id.startsWith('seat-')) offsets = [[-.19, -.22, -.24], [.19, -.22, -.24]]
  else if (id.includes('-door-')) offsets = [[0, -.12, .39], [0, .14, .39]]
  else if (id.includes('lamp-')) offsets = [[-.13, .065, -.06], [.13, .065, -.07]]
  else if (id === 'harness') offsets = [[-.44, -.07, -.36], [.44, -.07, .42]]
  else if (id === 'cabin-liner') offsets = [[-.49, -.11, -.31], [.48, -.11, .25]]
  else if (id === 'cockpit') offsets = [[-.56, -.045, -.06], [.56, -.045, -.06]]
  else if (id === 'badge') offsets = [[-.105, -.015, .01], [.08, .02, .012]]
  else if (id === 'undertray' || id === 'brakes') offsets = [[-.70, -.02, 1.16], [.70, -.02, 1.16]]
  else if (id === 'exhaust') offsets = [[-.34, .01, -.37], [.34, .01, -.37]]
  else offsets = [[-.28, .045, .02], [.28, .045, .02]]
  return offsets.map(values => new THREE.Vector3(...values).add(center))
}

export function createBodyAssembly(car) {
  addFrontRails(car)
  const harness = createHarness(car)
  const fasciaStand = createFasciaStand(car)
  const tools = createOperationTools(car)
  const getPart = id => {
    const mesh = id === 'harness' ? harness : car.getObjectByName(`Workshop-part-${id}`)
    if (!mesh) throw new Error(`Missing part in S90 assembly model: ${id}`)
    if (mesh.parent !== car) car.attach(mesh)
    return mesh
  }
  const panels = paintedPanels.map(getPart)
  const guides = new Set()
  const screen = new Set()
  const box = new THREE.Box3()
  const frontPoint = new THREE.Vector3(0, .74, 2.24)
  const fasciaIds = new Set(['grille', 'badge', 'front-bumper'])
  const bumperIndex = bodySteps.findIndex(step => step.id === 'front-bumper')
  const modules = bodySteps.map(step => {
    const approach = new THREE.Vector3(...step.approach)
    if (['receive', 'marriage', 'electrical-test', 'screen-test'].includes(step.id)) {
      return { ...step, approach, center: frontPoint.clone(), side: 1 }
    }
    const mesh = getPart(step.id)
    const center = car.worldToLocal(box.setFromObject(mesh).getCenter(new THREE.Vector3()))
    if (step.id === 'selector') {
      const base = new THREE.Mesh(new RoundedBoxGeometry(.174, .056, .149, 1, .008),
        new THREE.MeshStandardMaterial({ color: 0x272d30, metalness: .34, roughness: .5 }))
      base.position.copy(center).add(new THREE.Vector3(0, -.069, 0))
      car.add(base)
      mesh.attach(base)
    }
    mesh.traverse(part => {
      if (!part.isMesh) return
      const material = part.material
      if (step.id.startsWith('headlamp-') && material.name === 'Workshop Daylight guide') {
        material.emissive.set(0xd7edff)
        material.emissiveIntensity = 0
        guides.add(material)
      }
      if (step.id === 'display' && material.name === 'Workshop Console display') {
        material.emissive.set(0xc9e2ff)
        material.emissiveMap = material.map
        material.color.set(0x24272c)
        material.emissiveIntensity = 0
        screen.add(material)
      }
    })
    return {
      ...step, mesh, approach, center, position: mesh.position.clone(),
      side: Math.sign(center.x) || 1,
      points: new Map(step.operations.filter(op => fixtureOrder(op).length).map(op =>
        [op, mountPoints({ id: step.id, center, side: Math.sign(center.x) || 1 }, op)])),
    }
  })
  if (!guides.size || !screen.size) throw new Error('Missing illumination materials in the assembly model')
  const display = modules.find(module => module.id === 'display')
  modules.find(module => module.id === 'screen-test').center.copy(display.center)

  const marker = new THREE.Line(
    new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]),
    new THREE.LineDashedMaterial({ color: 0xc3ecd5, dashSize: .026, gapSize: .014, transparent: true, opacity: .84 })
  )
  marker.frustumCulled = false
  car.add(marker)
  const markerPositions = marker.geometry.getAttribute('position')
  const focus = new THREE.Vector3()
  const toolCenter = new THREE.Vector3()
  const eye = new THREE.Vector3()
  const eyeOffset = new THREE.Vector3()
  const localFocus = new THREE.Vector3()
  let lit = -1

  function fasciaOffset(module, distance) {
    if (module?.id === 'grille' || module?.id === 'badge') return .57
    if (module?.id === 'front-bumper') return .57 * (1 - distance)
    return 0
  }

  function placement(module, state) {
    const placeIndex = module.operations.indexOf('place')
    if (state.operationIndex < placeIndex) return 0
    if (state.operationIndex > placeIndex) return 1
    return state.travel
  }

  function pose(index, state, working, power) {
    for (const panel of panels) panel.visible = index > 0
    const selected = modules[index]
    const operation = working ? selected?.operations[state.operationIndex] : null
    const distance = placement(selected ?? { operations: [] }, state)
    const carrier = working ? fasciaOffset(selected, distance) : 0
    fasciaStand.visible = working && fasciaIds.has(selected?.id)
    for (const [number, module] of modules.entries()) {
      if (!module.mesh) continue
      const current = working && number === index
      const preassembled = working && carrier > 0 && module.id === 'front-bumper'
      const stagedFascia = fasciaIds.has(module.id) && index <= bumperIndex
      module.mesh.visible = (number < index || current || preassembled) && (!stagedFascia || working)
      module.mesh.position.copy(module.position)
      if (fasciaIds.has(module.id)) module.mesh.position.z += carrier
      if (current && module.id !== 'front-bumper') {
        module.mesh.position.addScaledVector(module.approach, 1 - distance)
      }
    }
    if (power !== lit) {
      lit = power
      for (const guide of guides) guide.emissiveIntensity = power * 2.65
      for (const material of screen) material.emissiveIntensity = power * .94
    }
    marker.visible = Boolean(operation === 'place' && distance < .94 && selected?.mesh)
    if (marker.visible) {
      const { center, approach } = selected
      markerPositions.setXYZ(0, center.x, center.y + .028, center.z + carrier)
      focus.copy(center).addScaledVector(approach, 1 - distance)
      markerPositions.setXYZ(1, focus.x, focus.y + .028, focus.z + (selected.id === 'front-bumper' ? 0 : carrier))
      markerPositions.needsUpdate = true
      marker.computeLineDistances()
    }
    const points = selected?.points?.get(operation) ?? []
    if (selected) toolCenter.copy(selected.center).add(new THREE.Vector3(0, 0, carrier))
    tools.place({
      step: selected, operation, position: toolCenter, side: selected?.side ?? 1,
      done: state.fixed, current: state.activePoint, progress: state.actionProgress,
      points: carrier && points.length > 0 ? points.map(point => point.clone().add(new THREE.Vector3(0, 0, carrier))) : points
    })
  }

  function projectFixture(index, operation, point, camera, result) {
    const module = modules[index]
    const position = module?.points?.get(operation)?.[point]
    if (!position) return false
    result.copy(position)
    result.z += fasciaOffset(module, 1)
    car.localToWorld(result).project(camera)
    return true
  }

  function view(index, state, yaw, reversed) {
    const module = modules[index]
    const mode = module?.view ?? 'overview'
    if (mode === 'overview') localFocus.set(0, .71, .22)
    else {
      const distance = placement(module, state)
      const carrier = fasciaOffset(module, distance)
      localFocus.copy(module.center).addScaledVector(module.approach, (1 - distance) * .45)
      localFocus.z += carrier * (module.id === 'front-bumper' ? .45 : 1)
    }
    const side = (module?.side ?? 1) * (reversed ? -1 : 1)
    let fov = 39
    if (mode === 'front') {
      const close = module.id === 'badge' || module.id.startsWith('headlamp')
      if (module.id === 'electrical-test') eyeOffset.set(side * .31, .37, 2.38)
      else eyeOffset.set(side * (close ? .97 : 1.70), close ? .37 : .72, close ? 1.97 : 2.80)
    } else if (mode === 'rear') {
      eyeOffset.set(side * 1.84, .64, -2.76)
    } else if (mode === 'dashboard') {
      const wiring = module.id === 'display' && state.operationIndex < module.operations.indexOf('place')
      eyeOffset.set(side * (wiring ? .63 : .43), .18, wiring ? -.57 : -.70)
      fov = 42
    } else if (mode === 'console') {
      eyeOffset.set(side * .66, .60, -.42)
    } else if (mode === 'cabin') {
      eyeOffset.set(side * 2.00, 1.33, .81)
    } else if (mode === 'wheel') {
      eyeOffset.set(side * 1.52, .13, .30)
    } else if (mode === 'side') {
      eyeOffset.set(side * 2.62, .53, .68)
    } else {
      eyeOffset.set(side * 5.10, 1.54, 3.55)
      fov = 35
    }
    eyeOffset.applyAxisAngle(THREE.Object3D.DEFAULT_UP, Math.abs(yaw) - (reversed ? 1.12 : 1.05))
    focus.copy(localFocus)
    eye.copy(localFocus).add(eyeOffset)
    return { eye: car.localToWorld(eye), target: car.localToWorld(focus), fov }
  }

  pose(0, { travel: 0, operationIndex: 0, fixed: [] }, false, 0)
  return { pose, view, projectFixture }
}
