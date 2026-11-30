import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

const metal = new THREE.MeshStandardMaterial({ color: 0x969c9e, metalness: .74, roughness: .41 })
const bright = new THREE.MeshStandardMaterial({ color: 0xc6c9c5, metalness: .72, roughness: .32 })
const graphite = new THREE.MeshStandardMaterial({ color: 0x292d2d, metalness: .26, roughness: .43 })
const rubber = new THREE.MeshStandardMaterial({ color: 0x1a2221, roughness: .78 })
const amber = new THREE.MeshStandardMaterial({ color: 0xaf7534, metalness: .26, roughness: .37 })
const green = new THREE.MeshStandardMaterial({ color: 0x3db5a0, metalness: .14, roughness: .3 })
const white = new THREE.MeshStandardMaterial({ color: 0xdedacc, roughness: .62 })
const up = new THREE.Vector3(0, 1, 0)
const vec = xyz => new THREE.Vector3(...xyz)

function solid(group, geometry, material, xyz) {
  const mesh = new THREE.Mesh(geometry, material)
  mesh.position.set(...xyz)
  mesh.castShadow = mesh.receiveShadow = true
  group.add(mesh)
  return mesh
}

function box(group, xyz, size, material, radius = .015) {
  return solid(group, new RoundedBoxGeometry(...size, 2, radius), material, xyz)
}

function cylinder(group, xyz, radius, length, material, across = false, sides = 16) {
  const mesh = solid(group, new THREE.CylinderGeometry(radius, radius, length, sides), material, xyz)
  if (across) mesh.rotation.z = Math.PI / 2
  return mesh
}

function tube(group, points, radius, material) {
  const curve = new THREE.CatmullRomCurve3(points.map(vec))
  return solid(group, new THREE.TubeGeometry(curve, Math.max(14, points.length), radius, 8, false),
    material, [0, 0, 0])
}

function rod(group, a, b, radius, material) {
  const from = vec(a)
  const axis = vec(b).sub(from)
  const mesh = cylinder(group, from.addScaledVector(axis, .5).toArray(), radius, axis.length(), material)
  mesh.quaternion.setFromUnitVectors(up, axis.normalize())
  return mesh
}

export const oilPort = [.22, .445, .10]
export const coolantPort = [-.60, .70, 1.76]
export const powertrainBench = [0, .12, 3.07]

function cap(group, point, material, radius) {
  const lid = new THREE.Group()
  group.add(lid)
  cylinder(lid, [0, 0, 0], radius, .024, material, false, 12)
  box(lid, [0, .015, 0], [radius * 1.4, .011, .018], bright, .003)
  lid.position.set(...point)
  return lid
}

export function createPowertrain() {
  const root = new THREE.Group()
  const gearbox = new THREE.Group()
  root.add(gearbox)
  box(root, [.25, .205, -.035], [.56, .27, .45], metal, .038)
  box(root, [.26, .068, -.03], [.50, .105, .39], graphite, .05)
  box(root, [.24, .37, -.027], [.59, .154, .47], graphite, .034)
  box(root, [.27, .447, -.07], [.37, .012, .074], metal, .004)
  for (const x of [.05, .18, .31, .44]) {
    box(root, [x, .23, .194], [.027, .148, .049], bright, .005)
    tube(root, [[x, .31, -.24], [x, .19, -.31], [.26, .14, -.35]], .022, metal)
  }
  cylinder(root, [.55, .23, .018], .108, .055, graphite, true)
  cylinder(root, [.584, .23, .018], .054, .019, bright, true)
  cylinder(root, [.54, .10, .10], .055, .065, metal, true)
  tube(root, [[.38, .40, -.24], [.47, .41, -.31], [.52, .32, -.33], [.48, .26, -.35]], .029, rubber)
  cylinder(root, oilPort.map((value, index) => index === 1 ? value - .021 : value), .041, .039, metal)
  const oilCap = cap(root, oilPort, graphite, .044)

  cylinder(gearbox, [-.077, .218, -.052], .181, .115, bright, true, 20)
  box(gearbox, [-.278, .196, -.062], [.38, .326, .348], metal, .073)
  box(gearbox, [-.427, .182, -.047], [.105, .232, .31], graphite, .034)
  for (const x of [-.19, -.245, -.30, -.355]) {
    box(gearbox, [x, .212, .113], [.022, .235, .046], bright, .007)
    box(gearbox, [x, .357, -.064], [.022, .023, .24], bright, .006)
  }
  cylinder(gearbox, [-.241, .15, .145], .079, .076, metal)
  return { root, gearbox, oilCap }
}

export function createPowertrainStand(car) {
  const group = new THREE.Group()
  group.position.set(...powertrainBench)
  box(group, [0, -.06, 0], [1.48, .085, .66], graphite)
  for (const x of [-.61, .61]) {
    box(group, [x, -.19, 0], [.07, .21, .52], metal)
    box(group, [x, .011, 0], [.14, .027, .44], rubber)
  }
  car.add(group)
  return group
}

export function createCoolingPack() {
  const group = new THREE.Group()
  group.position.set(0, .62, 2.01)
  box(group, [0, 0, 0], [1.17, .43, .114], graphite)
  box(group, [0, 0, .065], [1.08, .36, .025], metal)
  for (let i = 0; i < 12; i++) box(group, [0, -.161 + i * .029, .086], [1.045, .008, .012], graphite, .002)
  for (const x of [-.59, .59]) box(group, [x, -.025, -.005], [.095, .46, .12], metal)
  return group
}

export function createRearSuspension() {
  const group = new THREE.Group()
  group.position.set(0, .25, -1.32)
  box(group, [0, 0, -.13], [1.44, .102, .141], graphite)
  box(group, [0, .025, .19], [1.13, .086, .12], graphite)
  for (const side of [-1, 1]) {
    const x = side * .66
    box(group, [x, .008, .012], [.124, .111, .41], graphite)
    rod(group, [side * .45, .032, .19], [side * .77, .085, -.055], .033, bright)
    rod(group, [side * .38, .05, -.16], [side * .77, .12, -.029], .026, metal)
    cylinder(group, [side * .78, .102, -.015], .102, .077, bright, true)
    cylinder(group, [side * .69, .192, -.10], .044, .22, graphite)
    const coil = Array.from({ length: 57 }, (_, i) => {
      const angle = i / 56 * Math.PI * 12
      return [side * .69 + .047 * Math.cos(angle), .107 + i / 56 * .165, -.10 + .047 * Math.sin(angle)]
    })
    tube(group, coil, .010, metal)
  }
  return group
}

export function createEngineBay(car, hood, powertrain) {
  const hinge = new THREE.Group()
  hinge.position.set(0, .97, 1.018)
  car.add(hinge)
  hinge.attach(hood)
  const bulkhead = new THREE.Group()
  const profile = new THREE.Shape()
    .moveTo(-.71, .33).lineTo(.71, .33).lineTo(.72, .76).lineTo(.56, .84)
    .lineTo(-.56, .84).lineTo(-.72, .76).closePath()
  solid(bulkhead, new THREE.ExtrudeGeometry(profile, {
    depth: .033, bevelEnabled: true, bevelSize: .012, bevelThickness: .009, bevelSegments: 2
  }), metal, [0, 0, 1.055])
  box(bulkhead, [0, .832, 1.096], [1.18, .043, .10], graphite)
  for (const side of [-1, 1]) {
    cylinder(bulkhead, [side * .65, .59, 1.42], .116, .221, metal)
    cylinder(bulkhead, [side * .65, .706, 1.42], .097, .024, graphite)
    cylinder(bulkhead, [side * .65, .725, 1.42], .028, .02, bright, false, 6)
  }
  car.add(bulkhead)
  const bay = new THREE.Group()
  car.add(bay)
  const tank = new THREE.MeshPhysicalMaterial({
    color: 0xd7ded0, roughness: .42, transparent: true, opacity: .62, depthWrite: false
  })
  box(bay, [-.60, .605, 1.76], [.255, .155, .267], tank, .046)
  cylinder(bay, [-.60, .678, 1.76], .045, .045, white)
  const coolantCap = cap(bay, coolantPort, graphite, .050)
  const liquid = box(bay, [-.60, .543, 1.76], [.221, .113, .234], green, .025)
  box(bay, [-.466, .603, 1.85], [.013, .012, .061], graphite, .003)
  box(bay, [-.466, .644, 1.85], [.013, .012, .061], graphite, .003)
  box(bay, [-.63, .61, 1.28], [.25, .13, .30], graphite)
  box(bay, [.63, .62, 1.27], [.24, .15, .25], graphite)
  const cooling = new THREE.Group()
  const cable = new THREE.Group()
  bay.add(cooling, cable)
  tube(cooling, [[.24, .63, 1.79], [.28, .66, 1.91], [.54, .61, 1.93], [.54, .582, 2.01]], .034, rubber)
  cylinder(cooling, [.54, .596, 1.997], .041, .026, metal, true)
  tube(cooling, [[-.60, .558, 1.64], [-.53, .554, 1.59], [-.37, .53, 1.57]], .019, rubber)
  tube(cable, [[.59, .63, 1.24], [.56, .68, 1.37], [.48, .65, 1.47], [.43, .67, 1.50]], .013, rubber)
  box(cable, [.43, .67, 1.50], [.091, .053, .061], green)
  const target = new THREE.Group()
  car.add(target)
  solid(target, new THREE.TorusGeometry(.071, .006, 6, 24).rotateX(Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: 0xe3cca0 }), [0, 0, 0])
  const dispenser = new THREE.Group()
  car.add(dispenser)
  box(dispenser, [.11, .267, 0], [.15, .171, .104], white, .025).rotation.z = Math.PI / 5
  rod(dispenser, [.044, .214, 0], [0, .142, 0], .022, graphite)
  const stream = cylinder(dispenser, [0, .068, 0], .011, .133, amber, false, 10)
  stream.castShadow = false
  const oilTarget = new THREE.Vector3()
  const coolantTarget = vec(coolantPort)
  const pos = new THREE.Vector3()

  function pose({ operation, progress, hoodAngle, painted, installed, hoses, wired, oil, coolant }) {
    hinge.rotation.x = -THREE.MathUtils.degToRad(61 * hoodAngle)
    bulkhead.visible = painted
    bay.visible = installed
    cooling.visible = installed && (hoses || operation === 'coolant-connect')
    cooling.position.z = !hoses && operation === 'coolant-connect' ? .11 * (1 - progress) : 0
    cable.visible = installed && (wired || operation === 'harness-connect')
    cable.position.x = !wired && operation === 'harness-connect' ? .105 * (1 - progress) : 0
    liquid.visible = coolant > 0
    liquid.scale.y = Math.max(.01, coolant)
    liquid.position.y = .538 + .0565 * coolant
    const oilOperation = operation?.startsWith('oil-')
    const changeCap = (lid, name, point) => {
      const open = operation === name + '-fill' ? 1 : operation === name + '-open' ? progress
        : operation === name + '-close' ? 1 - progress : 0
      lid.position.set(point[0] + .095 * open, point[1] + .043 * open, point[2])
      lid.rotation.y = open * Math.PI * 2
    }
    changeCap(powertrain.oilCap, 'oil', oilPort)
    changeCap(coolantCap, 'coolant', coolantPort)
    if (oilOperation) {
      powertrain.root.localToWorld(oilTarget.set(...oilPort))
      car.worldToLocal(oilTarget)
    }
    const filling = operation === 'oil-fill' || operation === 'coolant-fill'
    target.visible = oilOperation || operation?.startsWith('coolant-') && operation !== 'coolant-connect'
    dispenser.visible = filling
    if (target.visible) {
      pos.copy(oilOperation ? oilTarget : coolantTarget)
      target.position.copy(pos)
      target.position.y += .031
      dispenser.position.copy(pos)
      stream.material = oilOperation ? amber : green
      stream.visible = filling && (oilOperation ? oil : coolant) > 0
    }
  }

  return { pose }
}
