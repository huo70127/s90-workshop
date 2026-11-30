import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

const blue = new THREE.MeshStandardMaterial({ color: 0x35656e, roughness: .53 })
const green = new THREE.MeshStandardMaterial({ color: 0x94c99f, roughness: .48 })
const steel = new THREE.MeshStandardMaterial({ color: 0xc2c7c9, metalness: .76, roughness: .24 })
const rubber = new THREE.MeshStandardMaterial({ color: 0x292724, roughness: .8 })
const up = new THREE.Vector3(0, 1, 0)

function solid(parent, geometry, material, x = 0, y = 0, z = 0) {
  const mesh = new THREE.Mesh(geometry, material)
  mesh.position.set(x, y, z)
  mesh.castShadow = mesh.receiveShadow = true
  parent.add(mesh)
  return mesh
}

export function createHarness(car) {
  const harness = new THREE.Group()
  const lanes = [
    [[-.57, .35, -.94], [-.59, .36, -.32], [-.55, .38, .48], [-.40, .49, .82], [0, .67, .86]],
    [[.55, .35, -.91], [.58, .36, -.38], [.52, .40, .50], [.34, .51, .80], [0, .67, .86]],
    [[0, .34, -.25], [.04, .37, .12], [0, .50, .57], [0, .67, .86]],
  ]
  for (const lane of lanes) {
    const guide = new THREE.CatmullRomCurve3(lane.map(position => new THREE.Vector3(...position)))
    solid(harness, new THREE.TubeGeometry(guide, 25, .013, 8, false), rubber)
    for (const position of [lane[0], lane[2]]) {
      solid(harness, new RoundedBoxGeometry(.057, .034, .061, 1, .003), blue, ...position)
    }
  }
  car.add(harness)
  return harness
}

export function createFasciaStand(car) {
  const stand = new THREE.Group()
  const frame = new THREE.MeshStandardMaterial({ color: 0x454a42, metalness: .55, roughness: .5 })
  const post = new RoundedBoxGeometry(.045, .49, .045, 1, .005)
  const foot = new RoundedBoxGeometry(.14, .046, .31, 1, .006)
  const pad = new RoundedBoxGeometry(.15, .07, .16, 1, .016)
  stand.position.z = 2.68
  for (const x of [-.58, .58]) {
    solid(stand, post, frame, x, .019)
    solid(stand, foot, frame, x, -.237)
    solid(stand, pad, rubber, x, .279)
  }
  solid(stand, new RoundedBoxGeometry(1.20, .048, .046, 1, .005), frame, 0, -.105)
  car.add(stand)
  return stand
}

export function createOperationTools(car) {
  const fasteners = new THREE.Group()
  const pieces = Array.from({ length: 5 }, () => {
    const target = new THREE.Group()
    const bolt = new THREE.Group()
    const clip = new THREE.Group()
    solid(target, new THREE.TorusGeometry(.028, .004, 6, 18).rotateX(Math.PI / 2), green)
    solid(bolt, new THREE.CylinderGeometry(.011, .011, .039, 10), steel)
    solid(bolt, new THREE.CylinderGeometry(.020, .020, .013, 6), steel, 0, .021, 0)
    solid(bolt, new THREE.BoxGeometry(.012, .002, .006), blue, .008, .029, 0)
    solid(clip, new RoundedBoxGeometry(.042, .012, .032, 1, .004), blue)
    for (const side of [-1, 1]) {
      const leg = solid(clip, new THREE.BoxGeometry(.008, .030, .016), blue, side * .009, -.016, 0)
      leg.rotation.z = side * .18
    }
    target.add(bolt, clip)
    fasteners.add(target)
    return { target, bolt, clip }
  })
  car.add(fasteners)

  const guide = new THREE.Group()
  solid(guide, new THREE.TorusGeometry(.031, .007, 6, 16, Math.PI * 1.45), green, 0, 0, 0).rotation.z = .6
  car.add(guide)

  const connector = new THREE.Group()
  solid(connector, new RoundedBoxGeometry(.072, .045, .049, 1, .006), rubber)
  const plug = solid(connector, new RoundedBoxGeometry(.064, .037, .061, 1, .005), blue)
  const latch = solid(connector, new RoundedBoxGeometry(.047, .016, .036, 1, .003), green)
  const lead = new THREE.Line(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: 0x171a18 }))
  const leadPositions = new THREE.BufferAttribute(new Float32Array(12), 3)
  lead.geometry.setAttribute('position', leadPositions)
  lead.frustumCulled = false
  connector.add(lead)
  car.add(connector)

  const seal = new THREE.Line(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: 0xa3e9be }))
  const glassEdges = new Map([
    ['glass', [[-.68, .96, 1.20], [.68, .96, 1.20], [.53, 1.36, .63], [-.53, 1.36, .63], [-.68, .96, 1.20]]],
    ['rear-glass', [[-.56, .97, -1.91], [.56, .97, -1.91], [.52, 1.32, -1.22], [-.52, 1.32, -1.22], [-.56, .97, -1.91]]],
  ])
  const sealPositions = new THREE.BufferAttribute(new Float32Array(15), 3)
  seal.geometry.setAttribute('position', sealPositions)
  seal.frustumCulled = false
  car.add(seal)

  function place(frame) {
    const { step, operation, position, side, done, progress, points } = frame
    fasteners.visible = points.length > 0
    guide.visible = operation === 'hook' || operation === 'hinge' || operation === 'snap'
    if (guide.visible) {
      guide.position.copy(position)
      guide.position.z += operation === 'hinge' ? .41 : .19
      guide.position.y -= .08
      guide.scale.setScalar(1 - .40 * progress)
    }
    connector.visible = operation === 'plug' || operation === 'latch'
    seal.visible = operation === 'seal'
    if (seal.visible) {
      for (const [index, point] of glassEdges.get(step.id).entries()) sealPositions.setXYZ(index, ...point)
      sealPositions.needsUpdate = true
      seal.geometry.setDrawRange(0, 2 + Math.floor(progress * 3))
    }
    if (connector.visible) {
      connector.position.copy(position)
      let direction = -1
      if (step.id === 'display') {
        connector.position.add(new THREE.Vector3(side * .104, -.048, -.209))
        direction = 1
      } else if (step.id === 'selector') {
        connector.position.add(new THREE.Vector3(.11, -.04, -.03))
      } else if (step.id.includes('-door-')) {
        connector.position.add(new THREE.Vector3(-side * .068, -.075, .44))
        direction = 1
      } else {
        const front = step.id.startsWith('headlamp') ? 1 : -1
        connector.position.add(new THREE.Vector3(-side * .105, .058, -front * .16))
        direction = -front
      }
      const engagement = operation === 'plug' ? progress : 1
      plug.position.set(0, 0, direction * (.136 - .092 * engagement))
      latch.position.set(0, (operation === 'latch' ? .046 - progress * .021 : .046), plug.position.z)
      leadPositions.setXYZ(0, 0, 0, plug.position.z + direction * .030)
      leadPositions.setXYZ(1, 0, -.030, direction * .18)
      leadPositions.setXYZ(2, -side * .035, -.059, direction * .22)
      leadPositions.setXYZ(3, -side * .065, -.050, direction * .27)
      leadPositions.needsUpdate = true
    }
    if (!fasteners.visible) return
    const wheel = operation === 'wheel' || operation === 'wheel-start'
    let normal = up
    if (wheel || step.id.includes('-door-')) normal = new THREE.Vector3(side, 0, 0)
    else if (step.id === 'display') normal = new THREE.Vector3(0, 0, -1)
    else if (step.id === 'grille' || step.id === 'badge') normal = new THREE.Vector3(0, 0, 1)
    else if (step.id === 'powertrain') normal = new THREE.Vector3(-1, 0, 0)
    else if (step.id === 'undertray' || step.id === 'exhaust' || step.id === 'rear-suspension') {
      normal = new THREE.Vector3(0, -1, 0)
    }
    for (const [i, { target, bolt, clip }] of pieces.entries()) {
      target.visible = i < points.length
      if (!target.visible) continue
      target.position.copy(points[i])
      target.quaternion.setFromUnitVectors(up, normal)
      const tightened = done.includes(i) ? 1 : frame.current === i || frame.current === 'all' ? progress : 0
      const insertion = operation.endsWith('-start') ? tightened * .56
        : operation === 'wheel' || step.id === 'undertray' ? .56 + tightened * .44 : tightened
      clip.visible = operation === 'clip'
      clip.position.y = .042 * (1 - tightened)
      bolt.visible = !clip.visible
      bolt.position.y = .059 * (1 - insertion)
      bolt.rotation.y = insertion * Math.PI * 4.5
    }
  }

  return { place }
}
