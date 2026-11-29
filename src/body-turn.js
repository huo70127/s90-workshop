// Silhouettes in the original 1536 × 1024 workbench photographs.
const sideOutline = [
  [42, 693], [46, 626], [47, 536], [58, 507], [107, 474], [187, 445], [311, 424], [458, 411],
  [558, 347], [675, 302], [815, 284], [1023, 284], [1154, 303], [1250, 339],
  [1388, 404], [1458, 416], [1483, 437], [1489, 560], [1500, 613], [1488, 634], [1404, 665],
  [1399, 704], [1379, 743], [1339, 762], [1294, 755], [1249, 726], [1217, 716], [678, 741],
  [566, 748], [460, 754], [334, 747], [300, 768], [238, 773], [185, 752], [160, 719], [75, 718]
]
const bottomOutline = [
  [38, 642], [32, 559], [37, 504], [59, 442], [112, 386], [177, 345], [263, 301],
  [173, 232], [96, 134], [76, 83], [76, 43], [111, 25], [158, 20], [218, 29], [293, 80],
  [361, 147], [436, 231], [491, 267], [585, 250], [625, 219], [692, 184], [775, 163],
  [945, 154], [1065, 166], [1151, 192], [1204, 218], [1337, 234], [1400, 254], [1430, 302],
  [1462, 344], [1472, 382], [1468, 443], [1452, 495], [1420, 555], [1381, 619], [1326, 647],
  [1208, 683], [1072, 700], [957, 718], [776, 731], [600, 749], [488, 753], [374, 760],
  [271, 768], [232, 760], [188, 739], [162, 687], [133, 655], [101, 687], [65, 696]
]

const width = 1536
const height = 1024
const unit = value => Math.min(1, Math.max(0, value))
const smooth = value => {
  const t = unit(value)
  return t * t * (3 - 2 * t)
}

function surface() {
  return Object.assign(document.createElement('canvas'), { width, height })
}

function silhouette(context, points) {
  context.beginPath()
  context.moveTo(...points[0])
  for (const point of points.slice(1)) context.lineTo(...point)
  context.closePath()
}

function buildFace(image, outline) {
  const face = surface()
  const context = face.getContext('2d')
  silhouette(context, outline)
  context.clip()
  context.drawImage(image, 0, 0, width, height)
  return face
}

function buildBackdrop(image, outline, tabletop) {
  const patch = surface()
  const repair = patch.getContext('2d')
  // Only fill the area previously concealed by the model. The lamp and visible desk are original pixels.
  const wall = repair.createLinearGradient(0, 0, width, tabletop)
  wall.addColorStop(0, '#27291f')
  wall.addColorStop(.64, '#302e20')
  wall.addColorStop(1, '#48402b')
  repair.fillStyle = wall
  repair.fillRect(0, 0, width, tabletop + 1)
  repair.drawImage(image, 290, 935, 850, 74, 0, tabletop, width, height - tabletop)

  const matte = surface()
  const stencil = matte.getContext('2d')
  stencil.filter = 'blur(5px)'
  stencil.lineWidth = 68
  stencil.lineJoin = 'round'
  silhouette(stencil, outline)
  stencil.fill()
  stencil.stroke()
  repair.globalCompositeOperation = 'destination-in'
  repair.drawImage(matte, 0, 0)

  const plate = surface()
  const context = plate.getContext('2d')
  context.drawImage(image, 0, 0, width, height)
  context.drawImage(patch, 0, 0)
  return plate
}

export function prepareBodyTurn(host, side, bottom) {
  const sideFace = buildFace(side, sideOutline)
  const bottomFace = buildFace(bottom, bottomOutline)
  const plates = [
    buildBackdrop(side, sideOutline, 700),
    buildBackdrop(bottom, bottomOutline, 699)
  ]
  const layer = document.createElement('div')
  layer.className = 'body-turn'
  layer.setAttribute('aria-hidden', 'true')
  layer.hidden = true
  sideFace.className = 'turn-side'
  bottomFace.className = 'turn-bottom'
  layer.append(...plates, sideFace, bottomFace)
  host.append(layer)

  return {
    draw(progress) {
      layer.hidden = false
      layer.style.perspective = `${host.clientWidth * 1.72}px`
      const turn = smooth(progress)
      const angle = 86 * turn
      const sideOpacity = 1 - smooth((turn - .34) / .27)
      const bottomOpacity = smooth((turn - .28) / .28)
      sideFace.style.transform = `rotate3d(1, -.085, 0, ${angle}deg)`
      bottomFace.style.transform = `rotate3d(1, -.085, 0, ${angle - 86}deg)`
      sideFace.style.opacity = sideOpacity
      bottomFace.style.opacity = bottomOpacity

      const edge = smooth((turn - .17) / .75) * 110 - 5
      const reveal = `linear-gradient(105deg, #000 ${edge - 2}%, transparent ${edge + 2}%)`
      plates[1].style.maskImage = reveal
      plates[1].style.webkitMaskImage = reveal
    },
    hide() {
      layer.hidden = true
    }
  }
}
