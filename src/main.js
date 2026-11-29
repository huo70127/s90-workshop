import './style.css'
import { createPhotoScene } from './photo-scene.js'
import { assemblies } from './assembly.js'

const byId = id => document.getElementById(id)
const steps = byId('steps')
const controls = byId('controls')
const action = byId('action')
const feedback = byId('feedback')
const prefersReduced = matchMedia('(prefers-reduced-motion: reduce)')
const freshState = (station = 0) => ({
  station, phase: 0, height: .95, pitch: -6, x: .24, push: 0,
  loaded: false, seated: false, released: false, bolts: [0, 0, 0, 0], links: [0, 0]
})
let state = { ...freshState(), sound: false, motion: !prefersReduced.matches }
let side = false
let useStructure = false
let animation = null
let audio
let soundOutput
let photo
let structure

const showPhotoError = () => {
  byId('scene-error').textContent = '旧版工位素材加载失败，请刷新重试。'
  byId('scene-error').hidden = false
}
try {
  photo = createPhotoScene(byId('photo-view'), showPhotoError)
} catch (error) {
  showPhotoError()
  console.error(error)
}

const assembly = () => assemblies[state.station]
const connecting = () => state.station === 1 && state.phase === 6
const linkNames = ['车左连杆', '车右连杆']
const viewLabel = () => connecting() && !side
  ? '连杆近景'
  : useStructure
    ? (side ? '反侧低视角' : assembly().view)
    : '旧版车底工位'
const withinSetup = () => Math.abs(Math.round(state.height * 100) - 178) <= 12 && Math.abs(state.pitch) <= 2
const withinAlignment = () => state.push >= .97 && Math.abs(state.x) <= .06
const inProgress = () => animation !== null

function playSound(kind) {
  if (!state.sound) return
  const Audio = window.AudioContext || window.webkitAudioContext
  if (!Audio) return
  if (!audio) {
    audio = new Audio()
    soundOutput = audio.createGain()
    soundOutput.connect(audio.destination)
  }
  soundOutput.gain.value = 1
  if (audio.state === 'suspended') void audio.resume().catch(() => {})
  const start = audio.currentTime
  const hits = kind === 'tighten' ? [0, .095, .19, .30] : [0]
  for (const [i, delay] of hits.entries()) {
    const oscillator = audio.createOscillator()
    const volume = audio.createGain()
    oscillator.type = 'triangle'
    const time = start + delay
    oscillator.frequency.setValueAtTime(kind === 'check' ? 490 : 178 + i * 43, time)
    oscillator.frequency.exponentialRampToValueAtTime(kind === 'check' ? 630 : 65, time + .08)
    volume.gain.setValueAtTime(.085, time)
    volume.gain.exponentialRampToValueAtTime(.001, time + .105)
    oscillator.connect(volume).connect(soundOutput)
    oscillator.start(time)
    oscillator.stop(time + .11)
  }
}

function refreshStatus() {
  const phase = state.phase
  const busy = inProgress()
  const names = assembly().bolts
  let label
  let message
  let allowed = false

  if (phase === 0) {
    label = '放上承托架'
    message = busy ? '总成正在下放至托垫。' : '总成悬在承托架上方。'
    allowed = true
  } else if (phase === 1) {
    label = '确认推入高度'
    allowed = withinSetup()
    message = allowed ? '高度与倾角均在可推入范围内。' : '将升降和倾角调进各自的目标区间。'
  } else if (phase === 2) {
    label = '确认对位'
    allowed = withinAlignment()
    message = allowed ? '定位销已进入导向孔的对位容差。' : '推至定位端，并修正横向偏移。'
  } else if (phase === 3) {
    label = '升入安装位'
    message = busy ? '定位销进入导向孔，安装面正在靠近。' : '已在容差内完成导向校正，可以垂直升入。'
    allowed = true
  } else if (phase <= 5) {
    const count = state.bolts.filter(value => value >= (phase === 4 ? 1 : 2)).length
    const operation = phase === 4 ? '预紧' : '最终紧固'
    message = busy ? `${names[count]} · ${operation}中` : `已${operation} ${count} / 4 · 下一颗 ${names[count]}`
  } else if (connecting()) {
    const count = state.links.filter(value => value === 1).length
    message = busy ? '连杆正在对孔并插销。' : `已连接 ${count} / 2 · 下一侧 ${linkNames[count]}`
  } else {
    label = '撤架并检查'
    message = busy ? '托台下降，承托架退出。' : '四颗螺栓已完成最终紧固。'
    allowed = true
  }

  if (state.released && !busy) {
    label = state.station === 0 ? '继续装配后副车架' : '从前副车架重玩'
    message = state.station === 0
      ? '前副车架保持落座，可以转到车尾。'
      : '前后副车架均通过模拟检查。'
  }
  action.hidden = phase === 4 || phase === 5 || connecting()
  action.textContent = label ?? ''
  action.disabled = !allowed || busy
  feedback.classList.toggle('ready', allowed && !busy)
  if (feedback.textContent !== message) feedback.textContent = message
  controls.querySelectorAll('button[data-bolt]').forEach((button, index) => {
    const target = phase === 4 ? 1 : 2
    const complete = state.bolts[index] >= target
    const next = state.bolts.findIndex(value => value < target)
    button.disabled = busy || index !== next
    button.classList.toggle('completed', complete)
    button.textContent = `${names[index]} · ${complete ? '完成 ✓' : index === next ? (busy ? '旋入中' : '旋入') : '待操作'}`
  })
  controls.querySelectorAll('button[data-link]').forEach((button, index) => {
    const complete = state.links[index] === 1
    const next = state.links.findIndex(value => value < 1)
    button.disabled = busy || index !== next
    button.classList.toggle('completed', complete)
    button.textContent = `${linkNames[index]} · ${complete ? '完成 ✓' : busy && index === next ? '连接中' : '对孔插销'}`
  })
}

function dial(key, label, min, max, increment, format, target) {
  const wrapper = document.createElement('div')
  wrapper.innerHTML = `
    <label class="control-label" for="${key}"><span>${label}</span><output></output></label>
    <div class="range-row">
      <button type="button" aria-label="减小${label}">−</button>
      <input id="${key}" type="range" min="${min}" max="${max}" step="${increment}" aria-describedby="${key}-target">
      <button type="button" aria-label="增加${label}">+</button>
    </div>
    <small class="target" id="${key}-target">${target}</small>`
  const input = wrapper.querySelector('input')
  const output = wrapper.querySelector('output')
  const [less, more] = wrapper.querySelectorAll('button')
  input.value = state[key]
  function sync() {
    state[key] = Number(input.value)
    const value = format(state[key])
    input.setAttribute('aria-valuetext', value)
    output.value = value
    less.disabled = state[key] <= min
    more.disabled = state[key] >= max
    refreshStatus()
  }
  input.addEventListener('input', sync)
  less.addEventListener('click', () => { input.stepDown(); sync() })
  more.addEventListener('click', () => { input.stepUp(); sync() })
  controls.append(wrapper)
  sync()
}

function render() {
  controls.replaceChildren()
  steps.replaceChildren()
  const { title, phases, bolts: names } = assembly()
  byId('assembly-title').textContent = title
  byId('view-label').textContent = viewLabel()
  phases.forEach(([label], index) => {
    const item = document.createElement('li')
    item.textContent = label
    if (index === state.phase && !state.released) item.setAttribute('aria-current', 'step')
    if (index < state.phase || state.released) item.className = 'done'
    steps.append(item)
  })
  byId('step-title').textContent = state.released ? '完成检查' : phases[state.phase][0]
  byId('guide').textContent = state.released ? '确认定位、贴合和紧固状态。' : phases[state.phase][1]

  if (state.phase === 1) {
    dial('height', '托台升降', .75, 2.05, .01, value => `${Math.round(value * 100)} 格`, '目标 166–190 格（模拟刻度）')
    dial('pitch', '前后倾角', -12, 12, 1, value => `${value}°`, '目标 −2° 至 +2°')
  } else if (state.phase === 2) {
    dial('push', '推入行程', 0, 1, .01, value => `${Math.round(value * 100)}%`, '目标 97%–100%')
    dial('x', '横向偏移', -.45, .45, .01, value => `${Math.round(value * 100)} 格`, '目标 −6 至 +6 格（模拟刻度）')
  } else if (state.phase === 4 || state.phase === 5 || connecting()) {
    const grid = document.createElement('div')
    grid.className = 'fasteners'
    const links = connecting()
    const labels = links ? linkNames : names
    labels.forEach((name, i) => {
      const button = document.createElement('button')
      button.type = 'button'
      button.dataset[links ? 'link' : 'bolt'] = String(i)
      button.setAttribute('aria-label', name)
      button.addEventListener('click', () => links ? connectLink(i) : fasten(i))
      grid.append(button)
    })
    controls.append(grid)
  } else if (state.released) {
    const links = state.station === 1 ? '<li>两侧连杆连接销已入孔</li>' : ''
    controls.innerHTML = `<ul class="checklist"><li>定位销已入孔</li><li>四处安装面已贴合</li><li>四颗螺栓均已完成最终紧固</li>${links}</ul>`
  }

  refreshStatus()
}

function animate(duration, update, finish) {
  animation = { start: performance.now(), duration, update, finish }
  refreshStatus()
}

function transition(duration, finish) {
  animate(duration, () => {}, finish)
}

function fasten(index) {
  if (inProgress() || (state.phase !== 4 && state.phase !== 5)) return
  const target = state.phase === 4 ? 1 : 2
  if (index !== state.bolts.findIndex(value => value < target)) return
  const start = state.bolts[index]
  playSound(target === 2 ? 'tighten' : 'place')
  animate(target === 2 ? 720 : 540, progress => {
    state.bolts[index] = start + progress * (2 - progress)
  }, () => {
    state.bolts[index] = target
    if (state.bolts.every(value => value === target)) {
      advance()
    } else {
      refreshStatus()
    }
  })
}

function connectLink(index) {
  if (inProgress() || !connecting() || index !== state.links.findIndex(value => value < 1)) return
  playSound('place')
  animate(840, progress => {
    state.links[index] = progress
  }, () => {
    if (state.links.every(value => value === 1)) advance()
    else refreshStatus()
  })
}

function inspect() {
  if (state.released) {
    state = { ...state, ...freshState(1 - state.station) }
    side = false
    structure?.setSide(false)
    render()
  } else {
    state.released = true
    playSound('check')
    transition(770, render)
  }
}

action.addEventListener('click', () => {
  if (inProgress()) return
  switch (state.phase) {
    case 0:
      state.loaded = true
      playSound('place')
      transition(480, advance)
      break
    case 1:
      if (withinSetup()) advance()
      break
    case 2:
      if (withinAlignment()) advance()
      break
    case 3:
      state.seated = true
      playSound('place')
      transition(650, advance)
      break
    default:
      if (!connecting()) inspect()
  }
})
function advance() {
  state.phase++
  if (connecting()) {
    side = false
    structure?.setSide(false)
  }
  render()
}

function syncToggles() {
  byId('sound').setAttribute('aria-pressed', String(state.sound))
  byId('sound').textContent = state.sound ? '声音开' : '声音关'
  byId('motion').setAttribute('aria-pressed', String(state.motion))
  byId('motion').textContent = state.motion ? '动效开' : '动效关'
}
byId('sound').addEventListener('click', () => {
  state.sound = !state.sound
  syncToggles()
  if (state.sound) playSound('place')
  else if (soundOutput) soundOutput.gain.value = 0
})
byId('motion').addEventListener('click', () => {
  state.motion = !state.motion
  syncToggles()
})
function syncView() {
  byId('photo-view').hidden = useStructure
  byId('structure-view').hidden = !useStructure
  byId('orbit').hidden = !useStructure
  byId('view').setAttribute('aria-pressed', String(useStructure))
  byId('view').textContent = useStructure ? '返回原图' : '3D 结构'
  byId('view-label').textContent = viewLabel()
}

byId('view').addEventListener('click', async () => {
  if (useStructure) {
    useStructure = false
    side = false
    structure.setSide(false)
    syncView()
    return
  }
  if (!structure) {
    byId('view').disabled = true
    byId('view').textContent = '载入 3D'
    try {
      const { createScene } = await import('./scene.js')
      structure = createScene(byId('structure-view'))
      byId('scene-error').hidden = true
    } catch (error) {
      byId('scene-error').textContent = '3D 结构视图需要 WebGL 2。当前可继续使用旧版画面装配。'
      byId('scene-error').hidden = false
      console.error(error)
      syncView()
      return
    } finally {
      byId('view').disabled = false
    }
  }
  useStructure = true
  syncView()
})

byId('orbit').addEventListener('click', () => {
  side = !side
  structure?.setSide(side)
  byId('view-label').textContent = viewLabel()
})

function frame(now) {
  if (animation) {
    const { start, duration, update, finish } = animation
    const t = state.motion ? Math.min(1, Math.max(0, (now - start) / duration)) : 1
    update(t)
    if (t === 1) {
      animation = null
      finish()
    }
  }
  if (useStructure) structure?.draw(state, now)
  else photo?.draw(state, now)
  requestAnimationFrame(frame)
}

render()
syncView()
syncToggles()
requestAnimationFrame(frame)
