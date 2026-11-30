const { NodeIO } = require('@gltf-transform/core')
const { ALL_EXTENSIONS } = require('@gltf-transform/extensions')
const { meshopt, prune, simplifyPrimitive, weld } = require('@gltf-transform/functions')
const { MeshoptEncoder, MeshoptSimplifier } = require('meshoptimizer')

async function optimize(input, output) {
  await Promise.all([MeshoptEncoder.ready, MeshoptSimplifier.ready])
  const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder })
  const document = await io.read(input)
  await document.transform(weld())

  for (const mesh of document.getRoot().listMeshes()) {
    for (const primitive of mesh.listPrimitives()) {
      const material = primitive.getMaterial()
      const name = material.getName()
      const curvedFront = name === 'Workshop Front body paint'
      let ratio = .47
      if (name === 'Workshop Midnight blue') ratio = .57
      if (curvedFront) ratio = .50
      if (/Lamp internals|Daylight guide|Grille.*chrome|Front rotor|Cast caliper|upholstery|Dashboard|Steering wheel/.test(name)) ratio = .84
      if (/Lower grille slats|Lower bumper chrome/.test(name)) ratio = 1
      if (!material.getBaseColorTexture() && !material.getNormalTexture() && !material.getMetallicRoughnessTexture()) {
        primitive.setAttribute('TEXCOORD_0', null)
      }
      simplifyPrimitive(primitive, {
        simplifier: MeshoptSimplifier, ratio, error: curvedFront ? .00032 : .0012, lockBorder: curvedFront
      })
    }
  }

  await document.transform(prune(), meshopt({
    // High mode forces eight-bit octahedral normals, which show steps in narrow reflections.
    encoder: MeshoptEncoder, level: 'medium', quantizePosition: 16, quantizeNormal: 12
  }))
  const paintNormals = new Set()
  const otherNormals = new Set()
  for (const mesh of document.getRoot().listMeshes()) {
    for (const primitive of mesh.listPrimitives()) {
      const normal = primitive.getAttribute('NORMAL')
      if (!normal) continue
      const name = primitive.getMaterial().getName()
      const needsPrecision = name === 'Workshop Midnight blue' || name === 'Workshop Front body paint'
      const normals = needsPrecision ? paintNormals : otherNormals
      normals.add(normal)
    }
  }
  // Keep the higher precision where narrow body reflections need it.
  for (const normal of otherNormals) {
    const values = normal.getArray()
    if (paintNormals.has(normal) || !(values instanceof Int16Array) || !normal.getNormalized()) continue
    normal.setArray(Int8Array.from(values, value => Math.round(value * 127 / 32767)))
  }
  await io.write(output, document)
}

const [input, output] = process.argv.slice(2)
if (!input || !output) throw new Error('Usage: node tools/optimize-detail-model.cjs input.glb output.glb')
optimize(input, output).catch(error => {
  console.error(error)
  process.exitCode = 1
})
