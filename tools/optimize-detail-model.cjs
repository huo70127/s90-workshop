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
      let ratio = .47
      if (name === 'Workshop Midnight blue') ratio = .57
      if (/Lamp internals|Daylight guide|Grille.*chrome|Front rotor|Cast caliper|upholstery|Dashboard|Steering wheel/.test(name)) ratio = .84
      if (/Lower grille slats|Lower bumper chrome/.test(name)) ratio = 1
      if (!material.getBaseColorTexture() && !material.getNormalTexture() && !material.getMetallicRoughnessTexture()) {
        primitive.setAttribute('TEXCOORD_0', null)
      }
      simplifyPrimitive(primitive, { simplifier: MeshoptSimplifier, ratio, error: .0012 })
    }
  }

  await document.transform(prune(), meshopt({
    encoder: MeshoptEncoder, level: 'high', quantizePosition: 16, quantizeNormal: 12
  }))
  await io.write(output, document)
}

const [input, output] = process.argv.slice(2)
if (!input || !output) throw new Error('Usage: node tools/optimize-detail-model.cjs input.glb output.glb')
optimize(input, output).catch(error => {
  console.error(error)
  process.exitCode = 1
})
