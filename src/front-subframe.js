import * as THREE from 'three'
import { buildAxle, buildCart, buildFrontMounts, setBolts } from './scene.js'

const scale = .43
const travel = 1.52
const seatGap = .033
const tolerance = .043
const up = new THREE.Vector3(0, 1, 0)
const mix = THREE.MathUtils.lerp

export function createFrontSubframe(scene, car) {
  const fixture = new THREE.Group()
  fixture.position.set(0, .171, 1.62)
  fixture.scale.setScalar(scale)
  car.add(fixture)
  buildFrontMounts(fixture)

  const { cart, deck, scissors, wheels, jack, piston } = buildCart(scene)
  cart.rotation.y = -Math.PI / 2
  cart.scale.setScalar(scale)
  const { axle, bolts, marker } = buildAxle(deck, false)
  const fill = new THREE.DirectionalLight(0xe3e8eb, 0)
  fill.position.set(-3.9, .45, 2.1)
  fill.target.position.set(-1.62, .84, 0)
  const oppositeFill = new THREE.DirectionalLight(0xe9d8bf, 0)
  oppositeFill.position.set(-3.5, .8, -2)
  oppositeFill.target.position.copy(fill.target.position)
  scene.add(fill, fill.target, oppositeFill, oppositeFill.target)

  const guideMaterials = [
    new THREE.LineDashedMaterial({ color: 0xe9b575, dashSize: .025, gapSize: .017 }),
    new THREE.LineDashedMaterial({ color: 0xa6e8c5, dashSize: .025, gapSize: .017 })
  ]
  const guides = [-1.13, 1.13].map(x => {
    const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]))
    line.frustumCulled = false
    scene.add(line)
    return { x, line }
  })

  const installed = new THREE.Vector3()
  const lower = new THREE.Vector3()
  const upper = new THREE.Vector3()
  const axis = new THREE.Vector3()
  const tip = new THREE.Vector3()
  const hole = new THREE.Vector3()
  const target = new THREE.Vector3()
  const eye = new THREE.Vector3()

  function alignment(showGuides) {
    let aligned = true
    for (const { x, line } of guides) {
      axle.localToWorld(tip.set(x, .36, 0))
      fixture.localToWorld(hole.set(x, .25, 0))
      const within = Math.hypot(tip.x - hole.x, tip.z - hole.z) <= tolerance
      aligned &&= within
      line.visible = showGuides
      if (showGuides) {
        const position = line.geometry.getAttribute('position')
        position.setXYZ(0, tip.x, tip.y, tip.z)
        position.setXYZ(1, hole.x, hole.y, hole.z)
        position.needsUpdate = true
        line.material = guideMaterials[Number(within)]
        line.computeLineDistances()
      }
    }
    return aligned
  }

  function place(state, opening, activeBolt) {
    const working = opening > 0
    fixture.visible = working || state.complete
    cart.visible = working
    fill.intensity = opening * .97
    oppositeFill.intensity = opening * .72
    fixture.getWorldPosition(installed)
    const retreat = Math.max(0, (state.withdrawn - .46) / .54)
    const distance = travel * (1 - state.push + retreat)
    cart.position.set(installed.x - distance, 0, installed.z + state.offset)
    wheels.forEach(wheel => { wheel.rotation.x = distance / (.13 * scale) })
    deck.position.y = mix(state.height, 1.16, Math.min(1, state.withdrawn / .46))
    deck.rotation.x = THREE.MathUtils.degToRad(state.pitch)
    deck.updateMatrix()

    const rise = deck.position.y - .71
    const halfRun = Math.sqrt(Math.max(.04, 1.64 ** 2 - rise ** 2)) * .5
    for (const { x, direction, member } of scissors) {
      lower.set(x, .37, direction * halfRun)
      upper.set(x, -.34, -direction * halfRun).applyMatrix4(deck.matrix)
      member.position.copy(lower).lerp(upper, .5)
      axis.subVectors(upper, lower)
      member.scale.y = axis.length()
      member.quaternion.setFromUnitVectors(up, axis.normalize())
    }
    upper.set(0, -.34, -halfRun).applyMatrix4(deck.matrix)
    axis.subVectors(upper, jack.position)
    const stroke = Math.max(.025, axis.length() - .71)
    jack.quaternion.setFromUnitVectors(up, axis.normalize())
    piston.position.y = .71 + stroke * .5
    piston.scale.y = stroke + .025

    if (axle.parent === deck) {
      axle.position.set(0, (1 - state.loaded) * .45, (1 - state.loaded) * .14)
      axle.rotation.x = (1 - state.loaded) * .10
    } else {
      const tighten = state.bolts.reduce((total, value) => total + Math.max(0, value - 1), 0) / bolts.length
      axle.position.y = -seatGap / scale * (1 - tighten)
    }
    const aligned = alignment(working && (state.phase === 2 || state.phase === 3))
    setBolts(bolts, state.bolts)
    marker.visible = working && activeBolt >= 0
    if (marker.visible) {
      const { x, y, z } = bolts[activeBolt].position
      marker.position.set(x, y - .071, z)
    }
    return aligned
  }

  function attach() {
    fixture.attach(axle)
    axle.position.set(0, -seatGap / scale, 0)
    axle.quaternion.identity()
  }

  function view(state, activeBolt, yaw) {
    const overview = state.phase < 2
    target.set(installed.x - (overview ? .92 : .22 + (1 - state.push) * .48), .79, 0)
    if (activeBolt >= 0) {
      bolts[activeBolt].getWorldPosition(target)
      target.x -= .08
      target.y += .10
    }
    const distance = overview ? 3.45 : activeBolt >= 0 ? 1.90 : 2.68
    const elevation = overview ? .66 : activeBolt >= 0 ? -.31 : -.12
    eye.set(target.x - Math.cos(yaw) * distance, target.y + elevation, target.z + Math.sin(yaw) * distance)
    return { eye, target, fov: overview ? 36 : 40 }
  }

  function projectBolt(camera, point) {
    marker.getWorldPosition(point)
    return point.project(camera)
  }

  function reset() {
    deck.add(axle)
    axle.quaternion.identity()
  }

  return {
    place, attach, reset, view, projectBolt,
    loadPowertrain(powertrain) {
      axle.add(powertrain)
      powertrain.position.set(0, .21 / scale, 0)
      powertrain.scale.setScalar(1 / scale)
      powertrain.visible = true
    },
    seatHeight: () => (fixture.getWorldPosition(installed).y - seatGap) / scale
  }
}
