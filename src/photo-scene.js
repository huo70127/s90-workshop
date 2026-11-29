const width = 1536
const height = 1024
const assets = './model-assets/assembly/'
// Mount points and body lip masks use the original image's pixel coordinates.
const stations = [
  {
    x: 390, y: 541, width: 402, height: 298, entry: 115,
    holes: [[265, 671], [514, 458], [462, 668], [275, 528]],
    lip: [[35, 482], [315, 396], [468, 386], [529, 419], [521, 457], [465, 452], [428, 424],
      [364, 434], [334, 476], [310, 516], [248, 543], [200, 569], [148, 578], [104, 658], [42, 675]]
  },
  {
    x: 1231, y: 483, width: 398, height: 261, entry: -109,
    holes: [[1145, 628], [1318, 416], [1350, 602], [1164, 414]],
    lip: [[1071, 392], [1149, 248], [1424, 230], [1462, 358], [1475, 445], [1460, 477], [1437, 461],
      [1410, 407], [1360, 404], [1324, 372], [1251, 367], [1208, 396], [1197, 435], [1143, 453], [1102, 442]]
  }
]
const linkAnchors = [
  { pivot: [1136, 609], eye: [1096, 553] },
  { pivot: [1333, 548], eye: [1380, 482] }
]
const fullBolts = [2, 2, 2, 2]
const mix = (a, b, t) => a + (b - a) * t
const clamp = value => Math.min(1, Math.max(0, value))

function image(name, ready) {
  const element = new Image()
  element.onload = ready
  element.src = assets + name + '.webp'
  return element
}

function path(context, points) {
  context.beginPath()
  points.forEach(([x, y], index) => index ? context.lineTo(x, y) : context.moveTo(x, y))
  context.closePath()
}

function ellipse(context, x, y, rx, ry, color) {
  context.beginPath()
  context.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2)
  context.fillStyle = color
  context.fill()
}

function rail(context, x1, y1, x2, y2, thickness) {
  context.save()
  context.translate(x1, y1)
  context.rotate(Math.atan2(y2 - y1, x2 - x1))
  const gradient = context.createLinearGradient(0, -thickness / 2, 0, thickness / 2)
  gradient.addColorStop(0, '#ffe1a0')
  gradient.addColorStop(.18, '#d29229')
  gradient.addColorStop(.56, '#b27720')
  gradient.addColorStop(1, '#573011')
  context.fillStyle = gradient
  context.fillRect(0, -thickness / 2, Math.hypot(x2 - x1, y2 - y1), thickness)
  context.restore()
}

function drawCart(context, x, ground, deck, tilt, travel) {
  const left = x - 114
  const right = x + 114
  const bottom = ground - 21
  const offset = Math.sin(tilt) * 106
  const topLeft = deck - offset
  const topRight = deck + offset

  const shadow = context.createRadialGradient(0, 0, 4, 0, 0, 132)
  shadow.addColorStop(0, '#180d08b9')
  shadow.addColorStop(1, '#200e0700')
  context.save()
  context.translate(x, ground + 1)
  context.scale(1, .28)
  ellipse(context, 0, 0, 132, 132, shadow)
  context.restore()

  for (const wheelX of [left + 19, right - 19]) {
    ellipse(context, wheelX, ground - 11, 15, 18, '#201d18')
    ellipse(context, wheelX, ground - 12, 8, 10, '#a8a295')
    ellipse(context, wheelX + Math.sin(travel) * 3, ground - 12 + Math.cos(travel) * 3, 2.6, 3.4, '#332f26')
  }
  rail(context, left, bottom, right, bottom - 5, 15)
  rail(context, left + 21, bottom - 6, right - 21, topRight, 13)
  rail(context, right - 19, bottom - 8, left + 21, topLeft, 13)
  rail(context, left + 47, bottom - 14, right - 71, topRight + 8, 8)
  ellipse(context, x, (deck + bottom) / 2 - 4, 10, 9, '#342d25')
  ellipse(context, x, (deck + bottom) / 2 - 5, 5.2, 5, '#e2caa1')
  rail(context, left - 7, topLeft, right + 7, topRight, 18)
  rail(context, left - 7, topLeft - 12, right + 7, topRight - 12, 8)
  context.fillStyle = '#232321'
  context.fillRect(left + 13, topLeft - 20, 35, 12)
  context.fillRect(right - 44, topRight - 19, 32, 12)
}

function drawBolt(context, x, y, value) {
  if (value <= 0) return
  const depth = 24 * (1 - value / 2)
  const radius = 12
  const headY = y + depth
  const metal = context.createLinearGradient(x - 6, 0, x + 6, 0)
  metal.addColorStop(0, '#5d5445')
  metal.addColorStop(.4, '#f6e5ca')
  metal.addColorStop(.72, '#9b9380')
  metal.addColorStop(1, '#51483b')
  context.fillStyle = metal
  context.fillRect(x - 5, y, 10, depth)
  for (let i = 2; i < depth; i += 4) {
    context.fillStyle = '#3c352b'
    context.fillRect(x - 5, headY - i, 10, 1.25)
  }
  const head = offset => Array.from({ length: 6 }, (_, i) => {
    const angle = i * Math.PI / 3 + value * Math.PI * 5
    return [x + Math.cos(angle) * radius, headY + offset + Math.sin(angle) * radius * .59]
  })
  path(context, head(4))
  context.fillStyle = '#665b49'
  context.fill()
  path(context, head(0))
  context.fillStyle = metal
  context.fill()
  ellipse(context, x, headY, 3.7, 2.3, '#4b4538')
}

function drawPhotoPart(context, part, station, x, y, angle, seat) {
  const w = station.width * mix(1.04, 1, seat)
  const h = station.height * mix(1, .89, seat)
  context.save()
  context.translate(x, y)
  context.rotate(angle)
  if (part.complete && part.naturalWidth) {
    context.shadowColor = '#130d0ac7'
    context.shadowBlur = mix(15, 5, seat)
    context.shadowOffsetY = mix(18, 5, seat)
    context.drawImage(part, -w / 2, -h / 2, w, h)
  }
  context.restore()
}

function drawLip(context, photo, station, seat) {
  if (seat < .54) return
  context.save()
  context.globalAlpha = clamp((seat - .54) / .27)
  path(context, station.lip)
  context.clip()
  context.drawImage(photo, 0, 0, width, height)
  context.restore()
}

function drawTargets(context, station, partX, partY, push, seat) {
  for (const [index, [x, y]] of station.holes.entries()) {
    const pinX = x + (partX - station.x) * (1 - seat)
    const pinY = y + (partY - station.y) * (1 - seat)
    context.beginPath()
    context.setLineDash([7, 6])
    context.moveTo(pinX, pinY)
    context.lineTo(x, y)
    context.lineWidth = 2.5
    context.strokeStyle = '#93e8bc'
    context.stroke()
    context.setLineDash([])
    ellipse(context, pinX, pinY, 5, 5, '#c5f7d8')
    ellipse(context, x, y, 9, 7, '#22382bcb')
    context.beginPath()
    context.ellipse(x, y, 9, 7, 0, 0, 2 * Math.PI)
    context.strokeStyle = index % 2 === 0 || push >= .97 ? '#b4f3ce' : '#d7bb80'
    context.stroke()
  }
}

function drawLink(context, {pivot, eye}, value, active) {
  const align = clamp(value / .63)
  const [x, y] = pivot
  const [targetX, targetY] = eye
  const angle = Math.atan2(targetY - y, targetX - x) + (1 - align) * (x < 1200 ? .82 : -.82)
  const endX = x + Math.cos(angle) * Math.hypot(targetX - x, targetY - y)
  const endY = y + Math.sin(angle) * Math.hypot(targetX - x, targetY - y)
  context.beginPath()
  context.moveTo(x, y)
  context.lineTo(endX, endY)
  context.strokeStyle = '#2f2b24'
  context.lineCap = 'round'
  context.lineWidth = 16
  context.stroke()
  context.strokeStyle = '#adaca4'
  context.lineWidth = 8
  context.stroke()
  ellipse(context, endX, endY, 10, 9, '#a49e8e')
  ellipse(context, endX, endY, 4.8, 4.2, '#222521')
  if (value > .63) {
    ellipse(context, targetX, targetY + 19 * (1 - clamp((value - .63) / .37)), 6.7, 5.8, '#e3bf83')
  }
  if (active) {
    context.beginPath()
    context.arc(targetX, targetY, 14, 0, Math.PI * 2)
    context.strokeStyle = '#a9efc4'
    context.lineWidth = 2.5
    context.stroke()
  }
  context.lineCap = 'butt'
}

export function createPhotoScene(host, onError) {
  const canvas = document.createElement('canvas')
  canvas.setAttribute('aria-hidden', 'true')
  const context = canvas.getContext('2d')
  if (!context) throw new Error('Canvas 2D is unavailable')
  host.append(canvas)

  let dirty = true
  let failed = false
  const wake = () => { dirty = true }
  const photo = image('underside', wake)
  const parts = [image('front-axle', wake), image('rear-axle', wake)]
  const missing = () => { failed = true; onError() }
  for (const asset of [photo, ...parts]) asset.onerror = missing
  const observer = new ResizeObserver(wake)
  observer.observe(host)
  let previous
  let lastState
  let lastBolts = []
  let lastLinks = []
  let pose = {}
  let stationIndex = -1

  function draw(state, now) {
    if (failed || !host.clientWidth || !host.clientHeight) return
    const dt = Math.min(.12, Math.max(0, (now - (previous ?? now)) / 1000))
    previous = now
    const playback = state.motion ? 1 - Math.exp(-dt * 13) : 1
    const standard = state.phase >= 3
    const target = {
      push: standard ? 1 : state.push,
      offset: standard ? 0 : state.x,
      tilt: standard ? 0 : state.pitch * Math.PI / 180,
      height: state.height,
      load: Number(state.loaded),
      seat: Number(state.seated),
      released: Number(state.released)
    }
    let changed = dirty || lastState !== state ||
      state.phase !== pose.phase || state.bolts.some((value, i) => value !== lastBolts[i]) ||
      state.links.some((value, i) => value !== lastLinks[i])
    if (state.station !== stationIndex) {
      stationIndex = state.station
      pose = { ...target }
      changed = true
    }
    for (const key of Object.keys(target)) {
      const delta = target[key] - pose[key]
      if (!delta) continue
      pose[key] = Math.abs(delta) < .00025 ? target[key] : pose[key] + delta * playback
      changed = true
    }
    pose.phase = state.phase
    if (!changed) return
    lastState = state
    lastBolts = [...state.bolts]
    lastLinks = [...state.links]
    dirty = false

    const pixelRatio = Math.min(window.devicePixelRatio, 1.75)
    const w = Math.round(host.clientWidth * pixelRatio)
    const h = Math.round(host.clientHeight * pixelRatio)
    if (w !== canvas.width || h !== canvas.height) {
      canvas.width = w
      canvas.height = h
    }
    if (!photo.complete || !photo.naturalWidth) return

    const isConnecting = state.station === 1 && state.phase === 6
    const zoom = isConnecting ? 1.52 : 1
    const cropX = isConnecting ? width - width / zoom : 0
    const cropY = isConnecting ? 164 : 0
    const sx = w * zoom / width
    const sy = h * zoom / height
    context.setTransform(sx, 0, 0, sy, -cropX * sx, -cropY * sy)
    context.drawImage(photo, 0, 0, width, height)

    const station = stations[stationIndex]
    const installedFront = stations[0]
    if (stationIndex === 1) {
      drawPhotoPart(context, parts[0], installedFront, installedFront.x, installedFront.y, -.09, 1)
      drawLip(context, photo, installedFront, 1)
      installedFront.holes.forEach(([x, y], index) => drawBolt(context, x, y, fullBolts[index]))
    }
    const { push, offset, tilt, load, seat, released } = pose
    const tightening = state.bolts.reduce((sum, value) => sum + Math.max(0, value - 1), 0) / 4
    const cartX = station.x + station.entry * (1 - push) + offset * 134
    const ground = mix(941, 886, push)
    const lifted = 856 - (pose.height - .95) * 149 + (1 - push) * 11
    const seatedDeck = station.y + station.height * .38
    const deck = mix(lifted, seatedDeck, seat)
    const retreat = clamp((released - .35) / .65)
    const withdrawnGround = ground + retreat * 66
    const loweredDeck = mix(deck, withdrawnGround - 75, clamp(released / .38))
    const partY = mix(lifted - station.height * .37 - (1 - load) * 42,
      station.y + (1 - tightening) * 10, seat)
    const partX = mix(cartX, station.x, seat)

    drawCart(context, cartX + station.entry * retreat, withdrawnGround, loweredDeck, tilt, push * 5 + retreat * 5)
    drawPhotoPart(context, parts[stationIndex], station, partX, partY, tilt - .09, seat)
    drawLip(context, photo, station, seat)

    if ((state.phase === 2 || state.phase === 3) && seat < .98) {
      drawTargets(context, station, partX, partY, push, seat)
    }

    station.holes.forEach(([x, y], index) => drawBolt(context, x, y, state.bolts[index]))
    if (state.phase === 4 || state.phase === 5) {
      const target = state.phase === 4 ? 1 : 2
      const index = state.bolts.findIndex(value => value < target)
      if (index >= 0) {
        const [x, y] = station.holes[index]
        context.beginPath()
        context.ellipse(x, y + 7, 19, 16, 0, 0, 2 * Math.PI)
        context.strokeStyle = '#b3efc9'
        context.lineWidth = 3
        context.stroke()
      }
    }
    if (stationIndex === 1 && state.phase >= 6) {
      const next = state.links.findIndex(value => value < 1)
      linkAnchors.forEach((anchor, index) => drawLink(context, anchor, state.links[index], index === next))
    }
  }
  return { draw }
}
