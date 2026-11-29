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
const mix = (a, b, t) => a + (b - a) * t
const clamp = value => Math.min(1, Math.max(0, value))

function image(name, ready) {
  const element = new Image()
  element.onload = ready
  element.src = assets + name + '.webp'
  return element
}

function path(context, points, append = false) {
  if (!append) context.beginPath()
  points.forEach(([x, y], index) => index ? context.lineTo(x, y) : context.moveTo(x, y))
  context.closePath()
}

function ellipse(context, x, y, rx, ry, color) {
  context.beginPath()
  context.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2)
  context.fillStyle = color
  context.fill()
}

function photoCut(photo, points) {
  const xs = points.map(([x]) => x)
  const ys = points.map(([, y]) => y)
  const x = Math.min(...xs)
  const y = Math.min(...ys)
  const layer = document.createElement('canvas')
  layer.width = Math.max(...xs) - x
  layer.height = Math.max(...ys) - y
  const context = layer.getContext('2d')
  path(context, points.map(([px, py]) => [px - x, py - y]))
  context.clip()
  context.drawImage(photo, -x, -y)
  return layer
}

function cutLift(shell) {
  const deck = photoCut(shell, [[334, 725], [442, 730], [1120, 717], [1173, 719], [1173, 739],
    [511, 783], [476, 788], [399, 772], [350, 762], [334, 755]])
  const base = photoCut(shell, [[332, 817], [358, 813], [477, 837], [1051, 791], [1067, 796],
    [1090, 810], [1093, 833], [1056, 837], [1051, 829], [548, 866], [545, 877], [482, 879],
    [479, 869], [355, 843], [332, 842]])
  const beam = document.createElement('canvas')
  beam.width = 96
  beam.height = 20
  const context = beam.getContext('2d')
  context.translate(0, 10)
  context.rotate(.43)
  context.drawImage(shell, -527, -813)
  return { deck, base, beam }
}

function drawBeam(context, beam, x1, y1, x2, y2, thickness) {
  context.save()
  context.translate(x1, y1)
  context.rotate(Math.atan2(y2 - y1, x2 - x1))
  context.drawImage(beam, 0, -thickness / 2, Math.hypot(x2 - x1, y2 - y1), thickness)
  context.restore()
}

function drawCart(context, lift, x, ground, deck, tilt) {
  if (!lift) return
  const left = x - 99
  const right = x + 99
  const bottom = ground - 22
  const offset = Math.sin(tilt) * 90
  drawBeam(context, lift.beam, left + 19, bottom, right - 16, deck + offset + 5, 11)
  drawBeam(context, lift.beam, right - 20, bottom, left + 16, deck - offset + 5, 11)
  context.drawImage(lift.base, x - 109, ground - 27, 218, 28)
  context.save()
  context.translate(x, deck)
  context.rotate(tilt)
  context.drawImage(lift.deck, -113, -12, 226, 25)
  context.restore()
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
    context.shadowColor = '#130d0a84'
    context.shadowBlur = mix(6, 2, seat)
    context.shadowOffsetY = mix(6, 2, seat)
    context.drawImage(part, -w / 2, -h / 2, w, h)
  }
  context.restore()
}

function drawSeatedPart(context, part, station, x, y, angle, seat) {
  const covered = clamp((seat - .54) / .27)
  if (!covered) {
    drawPhotoPart(context, part, station, x, y, angle, seat)
    return
  }

  context.save()
  context.beginPath()
  context.rect(0, 0, width, height)
  path(context, station.lip, true)
  context.clip('evenodd')
  drawPhotoPart(context, part, station, x, y, angle, seat)
  context.restore()

  if (covered < 1) {
    context.save()
    path(context, station.lip)
    context.clip()
    context.globalAlpha *= 1 - covered
    drawPhotoPart(context, part, station, x, y, angle, seat)
    context.restore()
  }
}

function drawTargets(context, station, partX, partY, close) {
  for (const [index, [x, y]] of station.holes.entries()) {
    if (index !== 0 && index !== 2) continue
    const pinX = x + partX - station.x
    const pinY = y + partY - station.y
    ellipse(context, x, y, 7, 5.1, '#ba9464')
    ellipse(context, x, y, 4.4, 3.2, '#332a21')
    ellipse(context, pinX, pinY, 3.4, 3.4, close ? '#e0c193' : '#aa9c86')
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
    context.strokeStyle = '#d1ab72'
    context.lineWidth = 2
    context.stroke()
  }
  context.lineCap = 'butt'
}

export function createPhotoScene(host, onError) {
  const original = host.querySelector('#exterior-photo')
  const photo = host.querySelector('#underbody-photo')
  const canvas = document.createElement('canvas')
  canvas.setAttribute('aria-hidden', 'true')
  canvas.hidden = true
  const context = canvas.getContext('2d')
  if (!context) throw new Error('Canvas 2D is unavailable')
  host.append(canvas)

  let dirty = true
  let failed = false
  const wake = () => { dirty = true }
  photo.addEventListener('load', wake)
  let bodyTurn
  let lift
  const shell = image('shell', () => {
    lift = cutLift(shell)
    wake()
  })
  const parts = [image('front-axle', wake), image('rear-axle', wake)]
  const missing = () => { failed = true; onError() }
  for (const asset of [original, shell, photo, ...parts]) asset.onerror = missing
  const observer = new ResizeObserver(wake)
  observer.observe(host)
  let previous
  let lastState
  let lastBolts = []
  let lastLinks = []
  let lastTurn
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
    let changed = dirty || lastState !== state || state.flip !== lastTurn ||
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
    lastTurn = state.flip
    dirty = false

    if (state.station === 0 && state.phase === 0 && !state.loaded) {
      canvas.hidden = true
      photo.hidden = true
      original.hidden = false
      if (state.flip > 0 && bodyTurn) {
        bodyTurn.draw(state.flip)
      } else {
        bodyTurn?.hide()
      }
      return
    }
    if (!photo.complete || !photo.naturalWidth) return

    bodyTurn?.dispose()
    bodyTurn = undefined
    original.hidden = true
    photo.hidden = false
    canvas.hidden = false
    const rect = host.getBoundingClientRect()
    const pixelRatio = Math.min(window.devicePixelRatio, width / rect.width, height / rect.height)
    const w = Math.round(rect.width * pixelRatio)
    const h = Math.round(rect.height * pixelRatio)
    if (w !== canvas.width || h !== canvas.height) {
      canvas.width = w
      canvas.height = h
    }

    const isConnecting = state.station === 1 && state.phase === 6
    const zoom = isConnecting ? 1.52 : 1
    const cropX = isConnecting ? width - width / zoom : 0
    const cropY = isConnecting ? 164 : 0
    const sx = w * zoom / width
    const sy = h * zoom / height
    photo.style.transform = isConnecting
      ? `translate(${-cropX * zoom / width * 100}%, ${-cropY * zoom / height * 100}%) scale(${zoom})`
      : 'none'
    context.setTransform(1, 0, 0, 1, 0, 0)
    context.clearRect(0, 0, w, h)
    context.setTransform(sx, 0, 0, sy, -cropX * sx, -cropY * sy)

    const station = stations[stationIndex]
    const installedFront = stations[0]
    if (stationIndex === 1) {
      drawSeatedPart(context, parts[0], installedFront, installedFront.x, installedFront.y, -.09, 1)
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

    if (released < .995) {
      context.save()
      context.globalAlpha = 1 - clamp((released - .78) / .22)
      drawCart(context, lift, cartX + station.entry * retreat, withdrawnGround, loweredDeck, tilt)
      context.restore()
    }
    drawSeatedPart(context, parts[stationIndex], station, partX, partY, tilt - .09, seat)

    if ((state.phase === 2 || state.phase === 3) && seat < .98) {
      drawTargets(context, station, partX, partY, push >= .97 && Math.abs(offset) <= .06)
    }

    if (state.phase === 4 || state.phase === 5) {
      station.holes.forEach(([x, y], index) => drawBolt(context, x, y, state.bolts[index]))
      const target = state.phase === 4 ? 1 : 2
      const index = state.bolts.findIndex(value => value < target)
      if (index >= 0) {
        const [x, y] = station.holes[index]
        context.beginPath()
        context.ellipse(x, y + 3, 14, 10, 0, 0, 2 * Math.PI)
        context.strokeStyle = '#d1ab72'
        context.lineWidth = 2
        context.stroke()
      }
    }
    if (isConnecting) {
      const next = state.links.findIndex(value => value < 1)
      linkAnchors.forEach((anchor, index) => drawLink(context, anchor, state.links[index], index === next))
    }
  }
  async function prepareTurn() {
    if (bodyTurn) return
    const [{ prepareBodyTurn }] = await Promise.all([
      import('./body-turn.js'), original.decode(), photo.decode()
    ])
    bodyTurn = await prepareBodyTurn(host, original, photo)
  }

  return { draw, prepareTurn }
}
