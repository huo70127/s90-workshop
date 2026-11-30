import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

import { bodySteps, fixtureOrder, paintedPanels } from './assembly-process.js'
import { createFasciaStand, createHarness, createOperationTools } from './assembly-tools.js'
import { createHeadlampFinale } from './headlamp-finale.js'
import { coolantPort, createCoolingPack, createEngineBay, createPowertrain, createPowertrainStand,
  createRearSuspension, powertrainBench } from './powertrain.js'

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
  if (id === 'powertrain') {
    return [[-.01, .33, .09], [-.01, .32, -.16], [-.01, .151, .108]].map(offset =>
      new THREE.Vector3(...offset).add(new THREE.Vector3(...powertrainBench)))
  }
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
  else if (id === 'selector') offsets = [[-.077, .029, .028], [.077, .029, -.028]]
  else if (id.startsWith('seat-')) offsets = [[-.19, -.29, -.24], [.19, -.29, -.24], [-.19, -.29, .24], [.19, -.29, .24]]
  else if (id.includes('-door-')) offsets = [[0, -.12, .39], [0, .14, .39]]
  else if (id.includes('lamp-')) offsets = [[-.13, .065, -.06], [.13, .065, -.07], [0, .06, .16]]
  else if (id === 'harness') offsets = [[-.44, -.07, -.36], [.44, -.07, .42]]
  else if (id === 'cabin-liner') offsets = [[-.49, -.11, -.31], [.48, -.11, .25], [-.49, -.11, .47], [.49, -.11, -.47]]
  else if (id === 'cockpit') offsets = [[-.56, -.045, -.06], [.56, -.045, -.06], [0, -.19, -.11]]
  else if (id === 'roof') offsets = [[-.43, .025, -.32], [.43, .025, -.32], [-.43, .025, .30], [.43, .025, .30]]
  else if (id === 'rear-suspension') offsets = [[-.62, 0, -.20], [.62, 0, -.20], [-.61, 0, .185], [.61, 0, .185]]
  else if (id === 'grille') offsets = [[-.32, .09, .02], [.32, .09, .02], [-.30, -.09, .02], [.30, -.09, .02]]
  else if (id === 'front-bumper' && operation === 'clip') offsets = [[-.69, .11, -.09], [0, .12, .24], [.69, .11, -.09]]
  else if (id === 'rear-bumper' && operation === 'clip') offsets = [[-.69, .13, .02], [0, .12, -.22], [.69, .13, .02]]
  else if (id === 'undertray' || id === 'brakes') offsets = [[-.70, -.02, 1.16], [.70, -.02, 1.16]]
  else if (id === 'exhaust') offsets = [[-.34, .01, -.37], [.34, .01, -.37]]
  else offsets = [[-.28, .045, .02], [.28, .045, .02]]
  return fixtureOrder(operation, id).map(index => new THREE.Vector3(...offsets[index]).add(center))
}

export function createBodyAssembly(car) {
  addFrontRails(car)
  const harness = createHarness(car)
  const fasciaStand = createFasciaStand(car)
  const powertrain = createPowertrain()
  const powertrainStand = createPowertrainStand(car)
  powertrain.root.position.set(...powertrainBench)
  const coolingPack = createCoolingPack()
  const rearSuspension = createRearSuspension()
  const crystal = car.getObjectByName('Workshop-part-crystal-shifter')
  if (!crystal) throw new Error('Missing crystal shifter in the assembly model')
  const crystalBounds = new THREE.Box3().setFromObject(crystal)
  const crystalBase = crystalBounds.getCenter(new THREE.Vector3())
  crystalBase.y = crystalBounds.min.y
  car.worldToLocal(crystalBase)
  const selector = new THREE.Mesh(new RoundedBoxGeometry(.174, .053, .143, 1, .009),
    new THREE.MeshStandardMaterial({ color: 0x272d30, metalness: .34, roughness: .5 }))
  selector.position.copy(crystalBase).y -= .042
  selector.castShadow = selector.receiveShadow = true
  const bezel = new THREE.Mesh(new THREE.RingGeometry(.022, .028, 32),
    new THREE.MeshStandardMaterial({ color: 0xc3c6c2, metalness: .88, roughness: .20, envMapIntensity: 1.35 }))
  bezel.rotation.x = -Math.PI / 2
  bezel.position.y = .031
  bezel.scale.y = 1.14
  selector.add(bezel)
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(.014, .018, .032, 16),
    new THREE.MeshStandardMaterial({ color: 0x9ca4a6, metalness: .86, roughness: .27 }))
  stem.position.copy(crystalBase).y -= .006
  car.add(powertrain.root, coolingPack, rearSuspension, selector, stem)
  crystal.attach(stem)
  const procedural = { harness, selector, powertrain: powertrain.root, 'cooling-pack': coolingPack, 'rear-suspension': rearSuspension }
  const tools = createOperationTools(car)
  const getPart = id => {
    const mesh = procedural[id] ?? car.getObjectByName(`Workshop-part-${id}`)
    if (!mesh) throw new Error(`Missing part in S90 assembly model: ${id}`)
    if (mesh.parent !== car) car.attach(mesh)
    return mesh
  }
  const panels = paintedPanels.map(getPart)
  const engineBay = createEngineBay(car, getPart('hood'), powertrain)
  const guides = new Set()
  const projectors = new Set()
  const screen = new Set()
  const crystalMaterial = new THREE.MeshPhysicalMaterial({
    name: 'Orrefors crystal', color: 0xf5fbff, transmission: .94, thickness: .024, ior: 1.51,
    roughness: .061, attenuationColor: 0xe6f6fe, attenuationDistance: .35,
    envMapIntensity: 2.18, clearcoat: 1, clearcoatRoughness: .046,
    emissive: 0xc7e7ff, emissiveIntensity: 0,
  })
  const frostedMaterial = new THREE.MeshStandardMaterial({
    color: 0xc1d2d6, metalness: .18, roughness: .36, envMapIntensity: 1.44, emissive: 0xdcefff,
    emissiveIntensity: .10,
  })
  const distantCrystalMaterial = new THREE.MeshPhysicalMaterial({
    color: 0xb9d1dd, metalness: .22, roughness: .17, envMapIntensity: 1.48,
    clearcoat: .76, clearcoatRoughness: .09, emissive: 0xc7e7ff, emissiveIntensity: 0,
  })
  let crystalFacets
  const box = new THREE.Box3()
  const frontPoint = new THREE.Vector3(0, .74, 2.24)
  const fasciaIds = new Set(['grille', 'badge', 'front-bumper'])
  const bumperIndex = bodySteps.findIndex(step => step.id === 'front-bumper')
  const powertrainIndex = bodySteps.findIndex(step => step.id === 'powertrain')
  const bayIndex = bodySteps.findIndex(step => step.id === 'engine-bay')
  const fluidsIndex = bodySteps.findIndex(step => step.id === 'fluid-service')
  const modules = bodySteps.map(step => {
    const approach = new THREE.Vector3(...step.approach)
    if (['receive', 'marriage', 'lighting-finale', 'screen-test', 'engine-bay', 'fluid-service'].includes(step.id)) {
      const center = step.view === 'engine-bay' ? new THREE.Vector3(0, .78, 1.66) : frontPoint.clone()
      return { ...step, approach, center, side: 1 }
    }
    const mesh = getPart(step.id)
    const center = car.worldToLocal(box.setFromObject(mesh).getCenter(new THREE.Vector3()))
    mesh.traverse(part => {
      if (!part.isMesh) return
      const material = part.material
      if (step.id.startsWith('headlamp-') && material.name === 'Workshop Daylight guide') {
        material.emissive.set(0xd7edff)
        material.emissiveIntensity = 0
        guides.add(material)
      }
      if (step.id.startsWith('headlamp-') && material.name === 'Workshop Headlamp emitter') {
        material.emissive.set(0xe0efff)
        material.emissiveIntensity = 0
        projectors.add(material)
      }
      if (step.id === 'crystal-shifter' && material.name === 'Workshop Shifter crystal') {
        crystalFacets = part
        part.castShadow = false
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
      ...step, mesh, approach, center, position: mesh.position.clone(), rotation: mesh.rotation.clone(),
      side: Math.sign(center.x) || 1,
      points: new Map(step.operations.filter(op => fixtureOrder(op, step.id).length).map(op =>
        [op, mountPoints({ id: step.id, center, side: Math.sign(center.x) || 1 }, op)])),
    }
  })
  if (!guides.size || !projectors.size || !screen.size || !crystalFacets) {
    throw new Error('Missing illumination or shifter materials in the assembly model')
  }
  crystalFacets.geometry.computeBoundingBox()
  const crystalCenter = crystalFacets.geometry.boundingBox.getCenter(new THREE.Vector3())
  const frostedInsert = new THREE.Mesh(crystalFacets.geometry, frostedMaterial)
  frostedInsert.scale.set(.60, .76, .68)
  frostedInsert.position.copy(crystalCenter).sub(crystalCenter.clone().multiply(frostedInsert.scale))
  crystalFacets.add(frostedInsert)
  const headlamps = createHeadlampFinale(car, guides, projectors)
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
  let screenLit = -1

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

  function pose(index, state, working, screenPower, lampPower) {
    for (const panel of panels) panel.visible = index > 0
    const selected = modules[index]
    const operation = working ? selected?.operations[state.operationIndex] : null
    const distance = placement(selected ?? { operations: [] }, state)
    const carrier = working ? fasciaOffset(selected, distance) : 0
    fasciaStand.visible = working && fasciaIds.has(selected?.id)
    powertrainStand.visible = working && (index === powertrainIndex || index === powertrainIndex + 1 && powertrain.root.parent === car)
    for (const [number, module] of modules.entries()) {
      if (!module.mesh) continue
      const current = working && number === index
      if (module.id === 'powertrain') {
        if (powertrain.root.parent === car) {
          powertrain.root.visible = current || powertrainStand.visible
          powertrain.gearbox.position.x = current ? -.28 * (1 - distance) : 0
        }
        continue
      }
      const preassembled = working && carrier > 0 && module.id === 'front-bumper'
      const stagedFascia = fasciaIds.has(module.id) && index <= bumperIndex
      module.mesh.visible = (number < index || current || preassembled) && (!stagedFascia || working)
      module.mesh.position.copy(module.position)
      module.mesh.rotation.copy(module.rotation)
      if (fasciaIds.has(module.id)) module.mesh.position.z += carrier
      if (current && module.id !== 'front-bumper') {
        module.mesh.position.addScaledVector(module.approach, 1 - distance)
      }
      if (current && (operation === 'hook' || operation === 'snap' || operation === 'hinge')) {
        module.mesh.position.y += .049 * (1 - state.actionProgress)
        if (operation === 'hook') module.mesh.rotation.x += .08 * (1 - state.actionProgress)
      }
      if (current && operation === 'knob-lock') module.mesh.position.y += .009 * (1 - state.actionProgress)
    }
    const after = (station, id) => index > station ||
      (index === station && state.operationIndex > selected.operations.indexOf(id))
    const progress = state.actionProgress ?? 0
    const inBay = selected?.view === 'engine-bay' && working
    const hoodAngle = !inBay ? 0 : operation === 'hood-release' ? progress * .07
      : operation === 'hood-open' ? .07 + progress * .93 : operation === 'hood-close' ? 1 - progress : 1
    engineBay.pose({
      operation, progress, hoodAngle, painted: index > 0, installed: index >= bayIndex,
      hoses: after(bayIndex, 'coolant-connect'), wired: after(bayIndex, 'harness-connect'),
      oil: after(fluidsIndex, 'oil-fill') ? 1 : operation === 'oil-fill' ? state.travel : 0,
      coolant: after(fluidsIndex, 'coolant-fill') ? 1 : operation === 'coolant-fill' ? state.travel : 0,
    })
    headlamps.pose(lampPower, screenPower > 0)
    // Use transmission in the cabin close-ups and the simpler surface for the whole-car view.
    const closeToCrystal = working && (selected?.view === 'shifter' || selected?.id === 'screen-test')
    crystalFacets.material = closeToCrystal ? crystalMaterial : distantCrystalMaterial
    frostedInsert.visible = closeToCrystal
    if (screenPower !== screenLit) {
      screenLit = screenPower
      crystalMaterial.emissiveIntensity = screenPower * .22
      distantCrystalMaterial.emissiveIntensity = screenPower * .18
      frostedMaterial.emissiveIntensity = .10 + screenPower * .36
      for (const material of screen) material.emissiveIntensity = screenPower * .94
    }
    marker.visible = Boolean(operation === 'place' && distance < .94 && selected?.mesh && selected.id !== 'powertrain')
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
    const mode = module?.view ?? 'showroom'
    if (mode === 'showroom' || mode === 'overview') localFocus.set(0, .71, .22)
    else {
      const distance = placement(module, state)
      const carrier = fasciaOffset(module, distance)
      localFocus.copy(module.center).addScaledVector(module.approach, (1 - distance) * .45)
      localFocus.z += carrier * (module.id === 'front-bumper' ? .45 : 1)
    }
    const operation = module?.operations[state.operationIndex]
    if (mode === 'engine-bay' && operation?.startsWith('coolant-') && operation !== 'coolant-connect') {
      localFocus.set(...coolantPort)
    } else if (mode === 'engine-bay' && operation?.startsWith('oil-')) {
      localFocus.set(.20, .81, 1.72)
    } else if (mode === 'underbody' && (module.id === 'brakes' || module.id === 'undertray')) {
      localFocus.set(0, .27, module.id === 'brakes' ? 1.10 : .55)
    }
    const side = (module?.side ?? 1) * (reversed ? -1 : 1)
    let fov = 39
    if (mode === 'showroom') {
      eyeOffset.set(side * 4.08, 1.26, 4.68)
      fov = 34
    } else if (mode === 'shifter') {
      eyeOffset.set(side * .23, .20, -.28)
      fov = 39
    } else if (mode === 'bench') {
      eyeOffset.set(side * .73, .70, 1.88)
    } else if (mode === 'engine-bay') {
      if (operation?.startsWith('coolant-') && operation !== 'coolant-connect') {
        eyeOffset.set(side * -.48, .97, .71)
      } else {
        eyeOffset.set(side * .84, 1.18, 1.42)
      }
      fov = 36
    } else if (mode === 'underbody') {
      eyeOffset.set(side * 1.88, -.34, module.id === 'rear-suspension' ? -1.29 : 1.02)
      fov = 44
    } else if (mode === 'front') {
      const close = module.id === 'badge' || module.id.startsWith('headlamp')
      eyeOffset.set(side * (close ? .97 : 1.70), close ? .37 : .72, close ? 1.97 : 2.80)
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

  pose(0, { travel: 0, operationIndex: 0, fixed: [] }, false, 0, 0)
  return {
    pose, view, projectFixture, powertrain: powertrain.root,
    resetPowertrain() {
      car.add(powertrain.root)
      powertrain.root.position.set(...powertrainBench)
      powertrain.root.scale.setScalar(1)
      powertrain.gearbox.position.x = 0
    },
  }
}
