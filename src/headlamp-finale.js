import * as THREE from 'three'

export function createHeadlampFinale(car, guides, projectors) {
  const beams = [-1, 1].map(side => {
    const beam = new THREE.SpotLight(0xd8eaff, 0, 3.8, .34, .77, 1.7)
    beam.position.set(side * .636, .72, 2.28)
    beam.target.position.set(side * .72, -.28, 3.66)
    beam.visible = false
    car.add(beam, beam.target)
    return beam
  })

  let lastProgress = -1
  function pose(progress, powered) {
    // Compile the lit scene during the screen check, before the car is presented.
    for (const beam of beams) beam.visible = powered
    if (lastProgress === progress) return
    lastProgress = progress
    const daylight = THREE.MathUtils.smoothstep(progress, .02, .39)
    const main = THREE.MathUtils.smoothstep(progress, .38, .91)
    for (const material of guides) material.emissiveIntensity = daylight * 3.35
    for (const material of projectors) material.emissiveIntensity = main * 2.25
    for (const beam of beams) beam.intensity = main * 6.8
  }

  return { pose }
}
