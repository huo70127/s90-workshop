import * as THREE from 'three'
import { assemblies } from './assembly.js'
import { createFrontSubframe } from './front-subframe.js'
import { playSound } from './sound.js'

const { phases, bolts: boltNames } = assemblies[0]
const mix = THREE.MathUtils.lerp
const freshState = () => ({
  phase: 0, height: 1.25, pitch: -6, offset: .17, push: 0,
  loaded: 0, withdrawn: 0, bolts: [0, 0, 0, 0], complete: false
})

export function connectAssembly({ canvas, scene, car, cradle, camera, refresh, flatten, reducedMotion }) {
  const byId = id => document.getElementById(id)
  const enter = byId('assembly-enter')
  const exit = byId('assembly-exit')
  const panel = byId('assembly-panel')
  const layout = byId('detail-layout')
  const step = byId('assembly-step')
  const guide = byId('assembly-guide')
  const progress = byId('assembly-progress')
  const feedback = byId('assembly-feedback')
  const inputs = byId('assembly-inputs')
  const action = byId('assembly-action')
  const side = byId('assembly-side')
  const motionToggle = byId('assembly-motion')
  const soundToggle = byId('assembly-sound')
  const hotspot = byId('assembly-hotspot')
  const title = byId('detail-title')
  const viewLabel = byId('detail-view-label')
  const angle = byId('angle')

  const displayEye = camera.position.clone()
  const displayTarget = new THREE.Vector3(-.18, .94, -.11)
  const displayFov = camera.fov
  const displayHeight = cradle.position.y
  const eye = displayEye.clone()
  const target = displayTarget.clone()
  const nextEye = new THREE.Vector3()
  const nextTarget = new THREE.Vector3()
  const projected = new THREE.Vector3()
  let state = freshState()
  let rig
  let active = false
  let failed = false
  let opening = 0
  let clip = null
  let lastFrame
  let motion = !reducedMotion.matches
  let sound = true
  let aligned = false
  let reversed = false
  let yaw = 1.05
  let yawTarget = yaw
  let drag = null
  let nextAction

  const setupReady = () => state.height >= 1.66 && state.height <= 1.90 && Math.abs(state.pitch) <= 2
  const boltTarget = () => state.phase === 4 ? 1 : 2
  const currentBolt = () => state.phase === 4 || state.phase === 5
    ? state.bolts.findIndex(value => value < boltTarget()) : -1
  const audio = name => { if (sound) playSound(name) }

  function updateToggles() {
    motionToggle.setAttribute('aria-pressed', String(motion))
    motionToggle.textContent = motion ? '动效开' : '动效关'
    soundToggle.setAttribute('aria-pressed', String(sound))
    soundToggle.textContent = sound ? '声音开' : '声音关'
    side.setAttribute('aria-pressed', String(reversed))
    side.textContent = reversed ? '回到操作侧' : '查看反侧'
    viewLabel.textContent = !active ? '实时 3D' : reversed ? '车底反侧' : '前副车架工位'
  }

  function updateControls() {
    const busy = Boolean(clip) || failed
    const { phase, complete } = state
    const bolt = currentBolt()
    let allowed = true
    let label
    let message
    if (complete) {
      label = '重新装配'
      message = '检查通过，承托架已撤离。'
    } else if (phase === 0) {
      label = '放上承托架'
      message = opening < 1 ? '车身正在升至操作高度。'
        : busy ? '总成正在移向托垫。' : '承托架已就位。'
    } else if (phase === 1) {
      label = '确认推入高度'
      allowed = setupReady()
      message = allowed ? '高度和倾角已进入推入范围。' : '把高度和倾角调入目标区间。'
    } else if (phase === 2) {
      label = '确认对位'
      allowed = aligned
      message = aligned ? '两处定位销均已对准。' :
        state.push < .97 ? '继续向车底推进，观察定位销与孔的连线。' :
          state.offset > 0 ? '将横向偏移向负值方向微调。' : '将横向偏移向正值方向微调。'
    } else if (phase === 3) {
      label = '升入安装位'
      message = busy ? '定位销进入导向孔，安装面正在靠近。' : '已完成导向校正，可以升入。'
    } else if (bolt >= 0) {
      const operation = phase === 4 ? '预紧' : '最终紧固'
      message = busy ? `${boltNames[bolt]}正在${operation}。` : `已${operation} ${bolt} / 4 · 下一颗 ${boltNames[bolt]}`
    } else {
      label = '降下并撤架'
      message = busy ? '托垫先下降，随后退出车底。' : '四颗螺栓均已完成最终紧固。'
    }

    action.hidden = !label
    action.disabled = !allowed || busy
    action.textContent = label ?? ''
    feedback.dataset.ready = String(allowed && !busy)
    if (feedback.textContent !== message) feedback.textContent = message
    exit.disabled = busy
    side.disabled = busy
    inputs.querySelectorAll('.assembly-dial fieldset').forEach(fieldset => { fieldset.disabled = busy })
    inputs.querySelectorAll('[data-bolt]').forEach((button, index) => {
      const done = state.bolts[index] >= boltTarget()
      button.disabled = busy || index !== bolt
      button.dataset.active = String(index === bolt)
      button.textContent = `${boltNames[index]}${done ? ' ✓' : ''}`
    })
    hotspot.disabled = busy
    if (bolt >= 0) hotspot.setAttribute('aria-label', `${boltNames[bolt]} · ${phase === 4 ? '预紧' : '最终紧固'}`)
  }

  function animate(duration, update, finish) {
    if (!motion) {
      update(1)
      finish()
    } else {
      clip = { duration, update, finish, elapsed: 0 }
      updateControls()
    }
    refresh()
  }

  function setPhase(phase) {
    state.phase = phase
    renderControls()
  }

  function dial(key, label, min, max, increment, format, hint) {
    const wrapper = document.createElement('div')
    const id = `assembly-${key}`
    wrapper.className = 'assembly-dial'
    wrapper.innerHTML = `
      <label for="${id}"><span>${label}</span><output for="${id}"></output></label>
      <fieldset class="assembly-range">
        <button type="button" aria-label="减小${label}">−</button>
        <input id="${id}" type="range" min="${min}" max="${max}" step="${increment}" aria-describedby="${id}-hint">
        <button type="button" aria-label="增加${label}">+</button>
      </fieldset>
      <small id="${id}-hint">${hint}</small>`
    const input = wrapper.querySelector('input')
    const output = wrapper.querySelector('output')
    const [less, more] = wrapper.querySelectorAll('button')
    input.value = state[key]
    function update() {
      state[key] = input.valueAsNumber
      const value = format(state[key])
      input.setAttribute('aria-valuetext', value)
      output.value = value
      less.disabled = state[key] <= min
      more.disabled = state[key] >= max
      updateControls()
      refresh()
    }
    input.addEventListener('input', update)
    less.addEventListener('click', () => { input.stepDown(); update() })
    more.addEventListener('click', () => { input.stepUp(); update() })
    inputs.append(wrapper)
    update()
  }

  function fasten(index) {
    if (failed || clip || index < 0 || index !== currentBolt()) return
    const before = state.bolts[index]
    const end = boltTarget()
    audio(end === 2 ? 'finalTighten' : 'place')
    animate(end === 2 ? 690 : 560, t => { state.bolts[index] = mix(before, end, t) }, () => {
      if (state.bolts.every(value => value >= end)) setPhase(state.phase + 1)
      else updateControls()
    })
  }

  function renderControls() {
    const { phase, complete } = state
    const [name, hint] = phases[phase]
    step.textContent = complete ? '装配完成' : name
    progress.textContent = `工序 ${phase + 1} / ${phases.length}`
    guide.textContent = complete ? '切到反侧观察贴合，再返回整车。' : hint
    inputs.replaceChildren()

    if (complete) {
      inputs.innerHTML = '<ul class="assembly-checklist"><li>定位销已入孔</li><li>四处安装面已贴合</li><li>四颗螺栓已完成最终紧固</li></ul>'
      nextAction = () => {
        rig.reset()
        state = freshState()
        setPhase(0)
      }
    } else if (phase === 0) {
      nextAction = () => {
        audio('place')
        animate(640, p => { state.loaded = p }, () => setPhase(1))
      }
    } else if (phase === 1) {
      dial('height', '托台升降', 1.16, 2.02, .01, value => `${Math.round(value * 100)} 格`, '目标 166–190 格（模拟刻度）')
      dial('pitch', '前后倾角', -12, 12, 1, value => `${value}°`, '目标 −2° 至 +2°')
      nextAction = () => { if (setupReady()) setPhase(2) }
    } else if (phase === 2) {
      dial('push', '推入行程', 0, 1, .01, value => `${Math.round(value * 100)}%`, '推到接近行程终点')
      dial('offset', '横向偏移', -.21, .21, .01, value => `${Math.round(value * 100)} 格`, '微调到两条对位线变绿')
      nextAction = () => {
        aligned = rig.place(state, opening, -1)
        if (!aligned) {
          updateControls()
          refresh()
          return
        }
        const { push, offset, pitch } = state
        animate(360, p => {
          state.push = mix(push, 1, p)
          state.offset = mix(offset, 0, p)
          state.pitch = mix(pitch, 0, p)
        }, () => setPhase(3))
      }
    } else if (phase === 3) {
      nextAction = () => {
        const before = state.height
        const seat = rig.seatHeight()
        audio('place')
        animate(750, p => { state.height = mix(before, seat, p) }, () => {
          rig.attach()
          setPhase(4)
        })
      }
    } else if (phase === 4 || phase === 5) {
      const group = document.createElement('div')
      group.className = 'assembly-bolts'
      for (const [index, name] of boltNames.entries()) {
        const button = document.createElement('button')
        button.type = 'button'
        button.dataset.bolt = index
        button.setAttribute('aria-label', name)
        button.addEventListener('click', () => fasten(index))
        group.append(button)
      }
      inputs.append(group)
    } else {
      nextAction = () => {
        audio('check')
        animate(970, p => { state.withdrawn = p }, () => {
          state.complete = true
          renderControls()
        })
      }
    }
    updateControls()
  }

  function changeMode(working) {
    active = working
    panel.hidden = !working
    layout.classList.toggle('is-assembling', working)
    title.textContent = working ? 'S90 前副车架装配' : 'S90 画质对照'
    angle.hidden = working
    canvas.setAttribute('aria-label', working ? '前副车架实时 3D 装配工位' : '木桌上的实时 3D S90 车身与承托架')
    enter.textContent = state.complete ? '查看前副车架装配结果' : state.phase > 0 ? '继续前副车架装配' : '开始前副车架装配'
    updateToggles()
  }

  function begin() {
    if (clip || failed) return
    rig ??= createFrontSubframe(scene, car)
    flatten(motion)
    changeMode(true)
    renderControls()
    animate(710, p => { opening = p }, updateControls)
    step.focus({ preventScroll: true })
  }

  enter.addEventListener('click', begin)
  exit.addEventListener('click', () => {
    if (clip) return
    animate(690, p => { opening = 1 - p }, () => {
      changeMode(false)
      enter.focus({ preventScroll: true })
    })
  })
  action.addEventListener('click', () => { if (!clip && !failed) nextAction() })
  hotspot.addEventListener('click', () => fasten(currentBolt()))
  motionToggle.addEventListener('click', () => {
    motion = !motion
    updateToggles()
    refresh()
  })
  soundToggle.addEventListener('click', () => {
    sound = !sound
    updateToggles()
  })
  side.addEventListener('click', () => {
    reversed = !reversed
    yawTarget = reversed ? -1.12 : 1.05
    updateToggles()
    refresh()
  })
  canvas.addEventListener('pointerdown', event => {
    if (!active || failed || clip || event.button !== 0 || drag) return
    drag = { id: event.pointerId, start: event.clientX, yaw: yawTarget }
    canvas.setPointerCapture(event.pointerId)
  })
  canvas.addEventListener('pointermove', event => {
    if (drag?.id !== event.pointerId) return
    const base = reversed ? -1.12 : 1.05
    yawTarget = THREE.MathUtils.clamp(drag.yaw + (event.clientX - drag.start) * .004, base - .30, base + .30)
    refresh()
  })
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    canvas.addEventListener(type, event => { if (drag?.id === event.pointerId) drag = null })
  }
  updateToggles()

  function frame(now) {
    if (!rig) return false
    const delta = Math.min(100, now - (lastFrame ?? now - 16))
    lastFrame = now
    if (clip) {
      clip.elapsed += delta
      const p = motion ? Math.min(1, clip.elapsed / clip.duration) : 1
      clip.update(p * p * (3 - 2 * p))
      if (p === 1) {
        const { finish } = clip
        clip = null
        finish()
      }
    }
    const smoothing = motion ? 1 - Math.exp(-delta / 65) : 1
    yaw = Math.abs(yaw - yawTarget) < .007 ? yawTarget : mix(yaw, yawTarget, smoothing)
    cradle.position.y = mix(displayHeight, .99, opening)
    const bolt = currentBolt()
    const isAligned = rig.place(state, opening, bolt)
    if (isAligned !== aligned) {
      aligned = isAligned
      if (active && state.phase === 2) updateControls()
    }

    const workView = rig.view(state, bolt, yaw)
    nextEye.copy(displayEye).lerp(workView.eye, opening)
    nextTarget.copy(displayTarget).lerp(workView.target, opening)
    const nextFov = mix(displayFov, workView.fov, opening)
    const moving = eye.distanceTo(nextEye) + target.distanceTo(nextTarget) + Math.abs(camera.fov - nextFov) * .025 > .012
    const amount = moving && !clip && opening === 1 ? smoothing : 1
    eye.lerp(nextEye, amount)
    target.lerp(nextTarget, amount)
    camera.position.copy(eye)
    camera.lookAt(target)
    camera.updateMatrixWorld()
    const fov = mix(camera.fov, nextFov, amount)
    if (camera.fov !== fov) {
      camera.fov = fov
      camera.updateProjectionMatrix()
    }
    return Boolean(clip) || (moving && opening === 1) || Math.abs(yaw - yawTarget) > .007
  }

  function positionHotspot() {
    if (!active || clip || failed || currentBolt() < 0) {
      hotspot.hidden = true
      return
    }
    rig.projectBolt(camera, projected)
    if (Math.abs(projected.x) > .83 || Math.abs(projected.y) > .80 || Math.abs(projected.z) >= 1) {
      hotspot.hidden = true
      return
    }
    hotspot.style.left = `${(projected.x + 1) * 50}%`
    hotspot.style.top = `${(1 - projected.y) * 50}%`
    hotspot.hidden = false
  }

  return {
    begin, frame, positionHotspot,
    get active() { return active },
    stop() {
      failed = true
      clip = null
      enter.disabled = motionToggle.disabled = soundToggle.disabled = true
      hotspot.hidden = true
      updateControls()
    }
  }
}
