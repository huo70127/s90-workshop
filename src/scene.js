import * as T from 'three'

import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js'
import worktopUrl from './textures/worktop.webp'
import worktopNormalUrl from './textures/worktop-normal.webp'
import worktopRoughnessUrl from './textures/worktop-roughness.webp'
import brassRoughnessUrl from './textures/brass-roughness.webp'
import powderRoughnessUrl from './textures/powder-roughness.webp'
import studioUrl from './textures/studio-small-03.hdr?url'

const metal = (color, metalness, roughness) => new T.MeshStandardMaterial({ color, metalness, roughness })
const blue = new T.MeshPhysicalMaterial({
  color: 0x132d42, metalness: .58, roughness: .26, clearcoat: .63, clearcoatRoughness: .21
})
const dark = metal(0x272e32, .58, .46)
const steel = metal(0xb2b7b9, .78, .28)
const edge = metal(0x4e606b, .64, .4)
const rubber = metal(0x191c1c, 0, .96)
const amber = metal(0xb26c20, .05, .65)
const powderEdge = metal(0x8c6943, .68, .40)
const silver = metal(0xe4ded2, .9, .18)
const brass = new T.MeshPhysicalMaterial({
  color: 0xad6e3c, metalness: 1, roughness: .50, anisotropy: .42
})
const bronze = metal(0x7f502d, .95, .37)
const gold = metal(0xe6a63f, .72, .31)
const redLens = metal(0x991e19, .35, .22)
const mint = new T.MeshStandardMaterial({ color: 0x78d8a7, emissive: 0x318653, emissiveIntensity: .5 })

const mountingPoints = [[1.13, .80], [-1.13, -.80], [-1.13, .80], [1.13, -.80]]
const standX = 2.32
const axleSpacing = 5.44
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
const boxGeometry = new Map()
function box(p, w, h, l, m, x, y, z) {
  const key = [w, h, l].join()
  if (!boxGeometry.has(key)) {
    const radius = Math.min(.04, w * .18, h * .18, l * .18)
    boxGeometry.set(key, new RoundedBoxGeometry(w, h, l, 1, radius))
  }
  return shape(p, boxGeometry.get(key), m, x, y, z)
}
const cylinder = (p, r, h, m, x, y, z, sides = 24) =>
  shape(p, new T.CylinderGeometry(r, r, h, sides), m, x, y, z, sides)
const ring = (p, outer, inner, depth, m, x, y, z) => {
  const section = new T.Shape()
  section.absarc(0, 0, outer, 0, Math.PI * 2)
  const hole = new T.Path()
  hole.absarc(0, 0, inner, 0, Math.PI * 2, true)
  section.holes.push(hole)
  const geometry = new T.ExtrudeGeometry(section, {
    depth, bevelEnabled: true, bevelSize: Math.min(.005, depth * .15),
    bevelThickness: Math.min(.004, depth * .13), bevelSegments: 2, curveSegments: 20
  })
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

function fenderRail(parent, x) {
  const profile = new T.Shape()
  profile.moveTo(-2.47, 2.87)
  profile.lineTo(-1.40, 2.86)
  profile.quadraticCurveTo(-1.06, 3.37, -.56, 3.45)
  profile.quadraticCurveTo(.19, 3.55, .65, 3.21)
  profile.lineTo(1.16, 2.97)
  profile.quadraticCurveTo(1.45, 2.89, 1.43, 2.71)
  profile.lineTo(.89, 2.71)
  profile.quadraticCurveTo(.39, 3.19, -.37, 3.20)
  profile.quadraticCurveTo(-1.05, 3.20, -1.15, 2.72)
  profile.lineTo(-2.47, 2.72)
  shape(parent, new T.ExtrudeGeometry(profile, {
    depth: .10, bevelEnabled: true, bevelThickness: .021, bevelSize: .026, bevelSegments: 3
  }), blue, x, 0, 0).rotation.y = -Math.PI / 2
}

function buildBody(body, rear) {
  for (const x of [-1.13, 1.13]) {
    box(body, .33, .29, 3.78, blue, x, 2.88, -.6)
    box(body, .17, .065, 3.62, edge, x, 3.03, -.62)
    fenderRail(body, x * 1.51 + .05)
    beam(body, [x, 2.94, -.86], [x * 1.51, 2.96, -1.37], .20, .20, blue)
    beam(body, [x, 2.94, .9], [x * 1.51, 2.94, 1.20], .18, .22, blue)
    if (rear) {
      const y = seatedHeight + .35
      for (const offset of [-.083, .083]) {
        const clevis = ring(body, .098, .041, .045, steel, Math.sign(x) * 1.56 + offset, y, -.34)
        clevis.rotation.z = -Math.PI / 2
        box(body, .085, .28, .12, edge, clevis.position.x, y + .16, -.34)
      }
    } else {
      ring(body, .25, .13, .047, edge, x * 1.37, 3.095, -.36)
      ring(body, .146, .109, .018, silver, x * 1.37, 3.147, -.36)
    }
    for (const z of [-2.06, -1.64, .48, .92]) {
      cylinder(body, .047, .025, silver, x, 3.078, z, 6)
    }
    const postX = Math.sign(x) * standX
    cylinder(body, .11, 2.55, dark, postX, 1.4, -1.65)
    cylinder(body, .135, .22, brass, postX, 2.35, -1.65)
    cylinder(body, .078, .36, silver, postX, 2.59, -1.65)
    box(body, .55, .095, .51, dark, postX, .0475, -1.65)
    box(body, .7, .11, .32, edge, x * 1.78, 2.79, -1.65)
  }
  box(body, 2.85, .19, rear ? .34 : .29, blue, 0, 2.94, 1.16)
  if (rear) {
    for (const x of [-1.26, 1.26]) box(body, .32, .092, .049, redLens, x, 2.95, 1.337)
  }
  box(body, 2.70, .032, .18, edge, 0, 3.05, 1.16)
  box(body, 3.56, .14, 1.15, blue, 0, 2.98, -1.91)
  for (const x of [-.83, -.61, -.39, .39, .61, .83]) {
    box(body, .045, .027, .92, edge, x, 3.059, -1.91)
  }
  box(body, .54, .06, 1.16, blue, 0, 3.057, -1.91)
  for (const [x, z] of mountingPoints) {
    ring(body, .235, .122, .21, edge, x, mountBottom, z)
    ring(body, .142, .099, .018, mint, x, mountBottom - .018, z)
  }
  for (const x of [-1.13, 1.13]) {
    ring(body, .104, .066, .11, mint, x, 2.67, 0)
  }
}

function buildFrontAxle(axle) {
  for (const x of [-1.13, 1.13]) {
    box(axle, .25, .15, 1.6, edge, x, -.005, 0)
    cylinder(axle, .053, .31, mint, x, .205, 0)
    const knuckleX = x * 1.47
    const armX = x * 1.28
    beam(axle, [x, -.045, -.58], [armX, -.115, -.50], .15, .18, steel)
    beam(axle, [armX, -.115, -.50], [knuckleX, -.18, -.18], .14, .16, steel)
    beam(axle, [x, -.045, .53], [armX, -.10, .41], .16, .18, steel)
    beam(axle, [armX, -.10, .41], [knuckleX, -.18, -.18], .15, .16, steel)
    ring(axle, .144, .088, .10, steel, knuckleX, -.215, -.18)
    cylinder(axle, .083, .116, rubber, knuckleX, -.158, -.18)
    cylinder(axle, .049, .039, silver, knuckleX, -.094, -.18, 6)
  }
  for (const z of [-.62, .61]) {
    beam(axle, [-1.13, 0, z], [-.46, -.07, z * .62], .20, .24, edge)
    box(axle, .96, .145, .24, edge, 0, -.07, z * .62)
    beam(axle, [.46, -.07, z * .62], [1.13, 0, z], .20, .24, edge)
    box(axle, .81, .025, .108, steel, 0, .014, z * .62)
  }
  cylinder(axle, .066, 2.62, silver, 0, .025, -.29).rotation.z = Math.PI / 2
  cylinder(axle, .113, 1.42, steel, 0, .025, -.29).rotation.z = Math.PI / 2
  cylinder(axle, .145, .36, edge, -.37, .025, -.29).rotation.z = Math.PI / 2
  for (const side of [-1, 1]) {
    cylinder(axle, .081, .36, rubber, side * .91, .025, -.29).rotation.z = Math.PI / 2
    for (let i = 0; i < 6; i++) {
      shape(axle, new T.TorusGeometry(.079 + .003 * i, .012, 6, 16),
        rubber, side * (1.055 - i * .05), .025, -.29).rotation.y = Math.PI / 2
    }
  }
}

function buildRearAxle(axle) {
  const links = []
  for (const x of [-1, 1]) {
    box(axle, .22, .14, 1.66, blue, x * 1.13, -.01, 0)
    cylinder(axle, .053, .31, mint, x * 1.13, .205, 0)
    const hubX = x * 1.69
    beam(axle, [x * 1.12, -.055, -.58], [hubX, -.19, -.10], .15, .18, steel)
    beam(axle, [x * 1.12, -.02, .52], [hubX, -.13, -.10], .13, .14, steel)
    beam(axle, [x * 1.08, .075, -.29], [hubX, .095, -.10], .087, .094, edge)

    cylinder(axle, .165, .05, edge, x * 1.43, -.12, .18)
    cylinder(axle, .086, .34, dark, x * 1.43, .065, .18)
    const coil = []
    for (let i = 0; i <= 64; i++) {
      const angle = i * Math.PI / 8
      coil.push(new T.Vector3(Math.cos(angle) * .13, i * .0047, Math.sin(angle) * .13))
    }
    shape(axle, new T.TubeGeometry(new T.CatmullRomCurve3(coil), 60, .016, 6, false),
      silver, x * 1.43, -.10, .18)
    cylinder(axle, .146, .036, dark, x * 1.43, .21, .18)

    cylinder(axle, .20, .25, dark, hubX, .004, -.10).rotation.z = Math.PI / 2
    const discX = x * 1.79
    for (const offset of [-.032, .032]) {
      ring(axle, .286, .114, .026, silver, discX + offset, .004, -.10).rotation.z = -Math.PI / 2
    }
    cylinder(axle, .12, .16, edge, discX, .004, -.10).rotation.z = Math.PI / 2
    for (let i = 0; i < 5; i++) {
      const angle = i * Math.PI * .4
      cylinder(axle, .019, .048, silver, discX + x * .085,
        .004 + Math.cos(angle) * .077, -.10 + Math.sin(angle) * .077, 8).rotation.z = Math.PI / 2
    }
    box(axle, .16, .24, .13, edge, discX, .086, .15)

    const arm = group(axle)
    arm.position.set(x * 1.56, -.12, -.34)
    box(arm, .082, .45, .091, steel, 0, .224, 0)
    ring(arm, .087, .039, .058, silver, -.029, .47, 0).rotation.z = -Math.PI / 2
    const pin = cylinder(axle, .035, .25, brass, x * 1.56, .35, -.34)
    pin.rotation.z = Math.PI / 2
    links.push({ arm, pin, x })
  }
  for (const z of [-.57, .59]) {
    beam(axle, [-1.13, 0, z], [-.69, -.085, z], .22, .23, blue)
    box(axle, 1.4, .135, .29, blue, 0, -.073, z)
    beam(axle, [.69, -.085, z], [1.13, 0, z], .22, .23, blue)
    box(axle, 1.17, .018, .1, edge, 0, .001, z)
  }
  return links
}

export function buildAxle(parent, rear) {
  const axle = group(parent)
  const links = rear ? buildRearAxle(axle) : []
  if (!rear) buildFrontAxle(axle)
  const bolts = []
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
    ring(bolt, .088, .072, .006, edge, 0, -.055, 0)
    box(bolt, .088, .007, .018, gold, .021, -.058, 0)
    bolts.push(bolt)
  }
  const marker = ring(axle, .169, .151, .012, mint, 0, -.34, 0)
  return { axle, bolts, links, marker }
}

function buildScissorArm(member) {
  const plate = new T.Shape()
  plate.moveTo(-.066, -.43)
  plate.lineTo(-.042, -.50)
  plate.lineTo(.042, -.50)
  plate.lineTo(.066, -.43)
  plate.lineTo(.066, .43)
  plate.lineTo(.042, .50)
  plate.lineTo(-.042, .50)
  plate.lineTo(-.066, .43)
  plate.closePath()
  for (const y of [-.226, .226]) {
    const slot = new T.Path()
    slot.absellipse(0, y, .022, .126, 0, Math.PI * 2, true)
    plate.holes.push(slot)
  }
  const geometry = new T.ExtrudeGeometry(plate, {
    depth: .039, bevelThickness: .005, bevelSize: .005, bevelSegments: 2, curveSegments: 10
  })
  shape(member, geometry, amber, -.02, 0, 0).rotation.y = Math.PI / 2
  box(member, .046, .86, .012, powderEdge, 0, 0, .060)
  for (const y of [-.444, 0, .444]) {
    cylinder(member, .055, .069, dark, 0, y, 0, 18).rotation.z = Math.PI / 2
    cylinder(member, .038, .081, steel, 0, y, 0, 6).rotation.z = Math.PI / 2
  }
}

export function buildFrontMounts(parent) {
  for (const [x, z] of mountingPoints) {
    const depth = z > 0 ? .127 : .093
    ring(parent, .218, .103, depth, edge, x, .18, z)
    ring(parent, .201, .093, .017, steel, x, .18, z)
  }
  for (const x of [-1.13, 1.13]) {
    beam(parent, [x, .29, -.83], [x, .63, .77], .22, .14, dark)
    ring(parent, .106, .065, .24, steel, x, .25, 0)
    ring(parent, .085, .064, .015, mint, x, .25, 0)
  }
}

export function buildCart(scene) {
  const cart = group(scene)
  const wheels = []
  for (const x of [-.82, .82]) {
    box(cart, .19, .16, 1.9, amber, x, .26, 0)
    box(cart, .133, .034, 1.71, dark, x, .345, 0)
    for (const z of [-.94, .94]) box(cart, .195, .159, .030, dark, x, .26, z)
    for (const z of [-.77, .77]) {
      box(cart, .14, .12, .177, edge, x, .192, z)
      cylinder(cart, .063, .044, steel, x, .213, z, 16)
      cylinder(cart, .13, .09, rubber, x, .13, z).rotation.z = Math.PI / 2
      const wheel = group(cart)
      wheel.position.set(x, .13, z)
      cylinder(wheel, .071, .104, steel, 0, 0, 0).rotation.z = Math.PI / 2
      cylinder(wheel, .033, .121, silver, 0, 0, 0, 6).rotation.z = Math.PI / 2
      wheels.push(wheel)
    }
  }
  box(cart, 1.49, .14, .3, amber, 0, .30, 0)
  const deck = group(cart)
  box(deck, 1.97, .11, .31, amber, 0, -.3, -.59)
  box(deck, 1.97, .11, .31, amber, 0, -.3, .59)
  for (const x of [-.84, .84]) {
    box(deck, .22, .10, 1.37, amber, x, -.34, 0)
    for (const z of [-.60, .60]) {
      box(deck, .33, .030, .286, steel, x, -.257, z)
      box(deck, .29, .13, .26, rubber, x, -.192, z)
      for (const ridge of [-.08, 0, .08]) box(deck, .25, .012, .022, rubber, x, -.122, z + ridge)
    }
  }
  const scissors = [-.61, .61].flatMap(x =>
    [-1, 1].map(direction => {
      const member = group(cart)
      buildScissorArm(member)
      return { x: x + direction * .066, direction, member }
    }))
  const jack = group(cart)
  jack.position.set(0, .35, .59)
  cylinder(jack, .082, .72, dark, 0, .37, 0)
  cylinder(jack, .085, .07, edge, 0, .72, 0, 20)
  const piston = cylinder(jack, .038, 1, silver, 0, 0, 0)
  return { cart, deck, scissors, wheels, jack, piston }
}

function createContactShadows(scene, bays) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 64
  const ctx = canvas.getContext('2d')
  const gradient = ctx.createRadialGradient(32, 32, 3, 32, 32, 32)
  gradient.addColorStop(0, '#20160f')
  gradient.addColorStop(.36, '#20160fc9')
  gradient.addColorStop(1, '#20160f00')
  ctx.fillStyle = gradient
  ctx.fillRect(0, 0, 64, 64)
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  const geometry = new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2)
  const material = new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false, opacity: .59 })

  for (const bay of bays) {
    for (const x of [-standX, standX]) {
      const support = new T.Mesh(geometry, material)
      support.scale.set(1.08, 1, .93)
      support.position.set(x, .007, -1.65)
      bay.add(support)
    }
  }
  const cartShadow = new T.Mesh(geometry, material)
  cartShadow.scale.set(2.75, 1, 2.86)
  cartShadow.position.y = .007
  scene.add(cartShadow)
  return cartShadow
}

export function buildWorkbench(scene, refresh, {
  width = 11.7, depth = 15.8, x = 0, z = -axleSpacing / 2, yaw = 0, grain = 0
} = {}) {
  const worktop = new T.MeshPhysicalMaterial({
    color: 0x88745c, roughness: 1, envMapIntensity: .25, specularIntensity: .21,
    normalScale: new T.Vector2(.66, .66)
  })
  const bench = shape(scene, new RoundedBoxGeometry(width, .46, depth, 3, .105),
    worktop, x, -.23, z)
  bench.castShadow = false
  bench.rotation.y = yaw
  const maps = {
    map: worktopUrl,
    normalMap: worktopNormalUrl,
    roughnessMap: worktopRoughnessUrl
  }
  const loader = new T.TextureLoader()
  for (const [property, url] of Object.entries(maps)) {
    loader.load(url, texture => {
      texture.anisotropy = 8
      texture.center.set(.5, .5)
      texture.rotation = grain
      if (property === 'map') {
        texture.colorSpace = T.SRGBColorSpace
        worktop.color.setHex(0xfff9eb)
      }
      worktop[property] = texture
      worktop.needsUpdate = true
      refresh()
    })
  }
  for (const [material, url] of [[brass, brassRoughnessUrl], [amber, powderRoughnessUrl]]) {
    loader.load(url, texture => {
      material.roughnessMap = texture
      material.needsUpdate = true
      refresh()
    })
  }
  return worktop
}

export function buildDeskLamp(scene, { reach = 0, studio = false, aim = [1.95, -.26, .90] } = {}) {
  const lamp = group(scene)
  lamp.position.set(-3.42, 0, .21)
  const finish = studio ? new T.MeshPhysicalMaterial({
    color: 0xc59a5e, metalness: 1, roughness: .27, clearcoat: .24, clearcoatRoughness: .23
  }) : brass
  const armFinish = studio ? finish.clone() : finish
  const hardware = studio ? metal(0x9f703f, .92, .30) : bronze
  cylinder(lamp, .418, .063, dark, 0, .0315, 0, 48)
  if (studio) {
    const foot = [[.09, .015], [.456, .015], [.472, .026], [.474, .046], [.461, .059],
      [.444, .066], [.444, .134], [.434, .161], [.408, .18], [.34, .196], [.148, .202], [.11, .191]]
    shape(lamp, new T.LatheGeometry(foot.map(point => new T.Vector2(...point)), 72), finish, 0, 0, 0)
    cylinder(lamp, .158, .10, hardware, 0, .244, 0, 48)
    ring(lamp, .125, .087, .025, finish, 0, .295, 0)
  } else {
    cylinder(lamp, .398, .082, bronze, 0, .100, 0, 48)
    ring(lamp, .397, .33, .012, brass, 0, .147, 0)
  }
  cylinder(lamp, .092, .56, finish, 0, .415, 0)
  const hinge = [-.28, 1.98, -.11]
  const hingeTop = [.26 + reach, studio ? 2.77 : 2.97, -.17]
  for (const x of [-.036, .036]) {
    beam(lamp, [x, .63, 0], [hinge[0] + x, hinge[1], hinge[2]], .039, .055, armFinish)
    beam(lamp, [hinge[0] + x, hinge[1], hinge[2]], [hingeTop[0] + x, hingeTop[1], hingeTop[2]], .039, .054, armFinish)
  }
  cylinder(lamp, .103, .17, hardware, ...hinge, 24).rotation.z = Math.PI / 2
  cylinder(lamp, .056, .205, finish, ...hinge, 12).rotation.z = Math.PI / 2

  const head = group(lamp)
  head.position.set(...hingeTop)
  const target = new T.Object3D()
  target.position.set(...aim)
  lamp.add(target)
  const lightDirection = target.position.clone().sub(head.position).normalize()
  head.quaternion.setFromUnitVectors(new T.Vector3(0, -1, 0), lightDirection)
  const profile = studio ? [[.071, .629], [.102, .616], [.167, .589], [.244, .547], [.328, .491],
    [.413, .414], [.487, .318], [.546, .213], [.589, .114], [.605, .050], [.606, .020], [.598, .006],
    [.575, .006], [.568, .024], [.568, .055], [.551, .117], [.513, .205], [.457, .301], [.386, .391],
    [.305, .463], [.226, .513], [.150, .551], [.085, .575]]
    : [[.054, .452], [.096, .444], [.139, .403], [.185, .339], [.246, .247],
    [.348, .146], [.458, .068], [.506, .031], [.518, .014], [.517, 0], [.500, -.007],
    [.488, .009], [.449, .044], [.330, .115], [.227, .216], [.162, .319], [.112, .397], [.053, .429]]
  if (studio) profile.reverse()
  shape(head, new T.LatheGeometry(profile.map(point => new T.Vector2(...point)), studio ? 72 : 64), finish, 0, 0, 0)
  ring(head, studio ? .605 : .513, studio ? .572 : .485, studio ? .018 : .020, hardware, 0, -.006, 0)
  cylinder(head, studio ? .113 : .074, .13, hardware, 0, studio ? .663 : .48, 0, studio ? 32 : 24)
  if (studio) ring(head, .116, .092, .024, finish, 0, .726, 0)

  const enamel = new T.MeshStandardMaterial({
    color: studio ? 0xe0cfb1 : 0xcdac83, roughness: .74, emissive: studio ? 0xffc170 : 0x915426,
    emissiveIntensity: studio ? 1.04 : .31, side: T.DoubleSide
  })
  if (studio) {
    const shade = Object.assign(document.createElement('canvas'), { width: 4, height: 64 })
    const paint = shade.getContext('2d')
    const innerGlow = paint.createLinearGradient(0, 0, 0, shade.height)
    innerGlow.addColorStop(0, '#fff')
    innerGlow.addColorStop(.48, '#d8d8d8')
    innerGlow.addColorStop(1, '#838383')
    paint.fillStyle = innerGlow
    paint.fillRect(0, 0, shade.width, shade.height)
    enamel.emissiveMap = new T.CanvasTexture(shade)
    enamel.emissiveMap.colorSpace = T.SRGBColorSpace
  }
  const lining = studio ? [[.560, .034], [.544, .106], [.507, .194], [.450, .289], [.381, .378],
    [.299, .449], [.221, .497], [.145, .535], [.091, .558]]
    : [[.474, .025], [.425, .067], [.315, .138], [.214, .231], [.150, .331], [.10, .401]]
  shape(head, new T.LatheGeometry(lining.map(point => new T.Vector2(...point)), 48), enamel, 0, 0, 0)
  const bulb = new T.MeshBasicMaterial({ color: studio ? 0xfff2d9 : 0xffdda0, toneMapped: false })
  const globe = shape(head, new T.SphereGeometry(studio ? .16 : .115, studio ? 28 : 20, studio ? 16 : 12),
    bulb, 0, studio ? .195 : .17, 0)
  globe.castShadow = false
  globe.scale.y = 1.31

  const cable = [[-.06, .11, -.36], [-.17, .045, -.59], [-.47, .037, -.89], [-.40, .028, -1.31],
    [-.75, .021, -1.69], [-.95, .017, -2.36]]
  shape(lamp, new T.TubeGeometry(new T.CatmullRomCurve3(cable.map(point => new T.Vector3(...point))),
    25, .018, 7, false), rubber, 0, 0, 0)
  const bulbLight = studio ? new T.SpotLight(0xffc27e, 76, 10, .75, .82, 2)
    : new T.SpotLight(0xffc988, 73, 13, .69, .65)
  bulbLight.position.copy(head.position).addScaledVector(lightDirection, studio ? .032 : .18)
  bulbLight.target = target
  lamp.add(bulbLight)
  return { lamp, head, bulbLight, globe, enamel, finish, armFinish }
}

function buildChassis(scene) {
  const front = group(scene)
  const rear = group(scene)
  rear.position.z = -axleSpacing
  rear.rotation.y = Math.PI
  buildBody(front, false)
  buildBody(rear, true)
  for (const x of [-1.7, 1.7]) box(scene, .16, .17, 1.42, blue, x, 2.85, -axleSpacing / 2)
  box(scene, 3.50, .14, .88, blue, 0, 2.97, -axleSpacing / 2)
  return [front, rear]
}

export function setBolts(bolts, progress) {
  bolts.forEach((bolt, i) => {
    const value = progress[i]
    bolt.visible = value > 0
    bolt.position.y = -.46 + Math.min(1, value) * .22 + Math.max(0, value - 1) * .15
    bolt.rotation.y = value * Math.PI * 5
  })
}

export function createScene(host) {
  const scene = new T.Scene()
  const renderer = new T.WebGLRenderer({ antialias: true, alpha: true })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75))
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFShadowMap
  renderer.toneMapping = T.AgXToneMapping
  renderer.toneMappingExposure = 1.21
  renderer.domElement.setAttribute('aria-hidden', 'true')
  host.append(renderer.domElement)

  let dirty = true
  const worktop = buildWorkbench(scene, () => { dirty = true })
  new HDRLoader().load(studioUrl, texture => {
    texture.mapping = T.EquirectangularReflectionMapping
    scene.environment = texture
    scene.environmentIntensity = .74
    scene.environmentRotation.y = .63
    worktop.envMap = texture
    worktop.envMapRotation.y = .63
    worktop.needsUpdate = true
    dirty = true
  })

  const camera = new T.OrthographicCamera()
  const key = new T.DirectionalLight(0xffedda, 2.58)
  key.castShadow = true
  key.shadow.mapSize.set(1024, 1024)
  key.shadow.radius = 3
  key.shadow.normalBias = .016
  key.shadow.bias = -.0002
  Object.assign(key.shadow.camera, { left: -5.4, right: 5.4, top: 5.4, bottom: -5.4, far: 23 })
  key.shadow.camera.updateProjectionMatrix()
  scene.add(key.target)
  scene.add(new T.HemisphereLight(0xffefe0, 0x927f69, .46), key)
  const rim = new T.DirectionalLight(0xe5e8ed, .68)
  scene.add(rim)
  const bays = buildChassis(scene)
  const cartShadow = createContactShadows(scene, bays)
  const { lamp } = buildDeskLamp(scene)
  const { cart, deck, scissors, wheels, jack, piston } = buildCart(scene)
  const axles = bays.map((bay, station) => buildAxle(bay, station === 1))
  axles[1].axle.visible = false
  const linkMarker = ring(axles[1].axle, .118, .104, .009, mint, 0, .35, -.34)
  linkMarker.rotation.z = -Math.PI / 2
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
  const observer = new ResizeObserver(() => { resizePending = true })
  observer.observe(host)
  let poses
  let station = -1
  const focus = new T.Vector3()
  const lower = new T.Vector3()
  const upper = new T.Vector3()
  const direction = new T.Vector3()
  let previous

  function draw(state, now) {
    const delta = T.MathUtils.clamp((now - (previous ?? now)) / 1000, 0, .12)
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
    const linkFocus = state.station === 1 && state.phase === 6
      ? state.links.findIndex(value => value < 1)
      : -1
    if (linkFocus !== lastLinkFocus) {
      lastLinkFocus = linkFocus
      dirty = true
    }
    if (state.station !== station) {
      station = state.station
      const bay = bays[station]
      bay.add(cart, cartShadow, guides, lamp)
      axles[1].axle.visible = station === 1
      if (station === 1) {
        const front = axles[0]
        front.axle.position.set(0, seatedHeight, 0)
        front.axle.rotation.x = 0
        front.marker.visible = false
        setBolts(front.bolts, [2, 2, 2, 2])
      }
      const turn = station === 1 ? -1 : 1
      key.position.set(-3.7 * turn, 7.8, bay.position.z + 5.3 * turn)
      key.target.position.set(0, 0, bay.position.z)
      rim.position.set(-key.position.x, 4.5, bay.position.z - 2.7 * turn)
      poses = { ...target }
      dirty = true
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
    if (!changed && state.phase === lastPhase && !state.bolts.some((value, i) => value !== lastBolts[i]) &&
      !state.links.some((value, i) => value !== lastLinks[i])) return
    lastPhase = state.phase
    lastBolts = [...state.bolts]
    lastLinks = [...state.links]
    if (resizePending || dirty) {
      const width = host.clientWidth
      const height = host.clientHeight
      if (!width || !height) return
      const aspect = width / height
      const span = linkFocus >= 0 ? Math.max(2.85, 4.45 / aspect) : Math.max(5.15, 7.65 / aspect)
      camera.left = -span * aspect / 2
      camera.right = span * aspect / 2
      camera.top = span / 2
      camera.bottom = -span / 2
      camera.near = .1
      camera.far = 42
      const bay = bays[station]
      if (linkFocus >= 0) {
        const linkSide = axles[station].links[linkFocus].x
        camera.position.set(linkSide * (side ? -7 : 7), side ? 1.94 : 2.80, 4.9)
        focus.set(linkSide * .94, 2.17, -.29)
      } else {
        camera.position.set(side ? -7.1 : 6.5, side ? 2.02 : 4.18, side ? 4.85 : 8.0)
        focus.set(side ? 0 : -.24, 1.54, .75)
      }
      bay.localToWorld(camera.position)
      camera.lookAt(bay.localToWorld(focus))
      camera.updateProjectionMatrix()
      renderer.setSize(width, height, false)
      resizePending = dirty = false
    }

    const { axle, bolts, links, marker } = axles[station]
    const finalProgress = state.bolts.reduce((sum, value) => sum + Math.max(0, value - 1), 0) / 4
    const { x, z, pitch } = poses
    const supportedY = T.MathUtils.lerp(poses.height, seatedHeight - .055, poses.seat)
    const retreat = Math.max(0, (poses.release - .35) / .65)
    const lowering = Math.min(1, poses.release / .35)
    cart.position.set(x, 0, z + retreat * 2.35)
    cartShadow.position.set(cart.position.x, .007, cart.position.z)
    wheels.forEach(wheel => { wheel.rotation.x = cart.position.z / .13 })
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
    upper.set(0, deck.position.y - .34 + Math.sin(pitch) * .51, -.51)
    direction.subVectors(upper, jack.position)
    const stroke = direction.length() - .71
    jack.quaternion.setFromUnitVectors(up, direction.normalize())
    piston.position.y = .71 + stroke * .5
    piston.scale.y = stroke + .025
    axle.position.set(x, supportedY + (1 - poses.load) * .43 + .055 * finalProgress, z + (1 - poses.load) * .26)
    axle.rotation.x = pitch + (1 - poses.load) * .075
    setBolts(bolts, state.bolts)
    links.forEach(({ arm, pin, x }, index) => {
      const progress = state.links[index]
      arm.rotation.x = .96 * (1 - Math.min(1, progress / .62))
      pin.visible = progress > .62
      pin.position.x = x * (1.56 + .39 * (1 - Math.max(0, (progress - .62) / .38)))
    })
    const nextBolt = state.phase === 4 || state.phase === 5
      ? state.bolts.findIndex(value => value < (state.phase === 4 ? 1 : 2))
      : -1
    marker.visible = nextBolt >= 0
    if (marker.visible) {
      const [markerX, markerZ] = mountingPoints[nextBolt]
      marker.position.set(markerX, bolts[nextBolt].position.y - .065, markerZ)
    }
    linkMarker.visible = linkFocus >= 0
    if (linkMarker.visible) linkMarker.position.x = links[linkFocus].x * 1.69
    guides.visible = state.phase === 2 || state.phase === 3 && poses.seat < .99
    renderer.render(scene, camera)
  }

  const up = new T.Vector3(0, 1, 0)
  let lastPhase = -1
  let lastLinkFocus = -1
  let lastBolts = []
  let lastLinks = []
  return { draw, setSide(value) { side = value; dirty = true } }
}
