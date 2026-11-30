import * as THREE from 'three'
import { assemblies } from './assembly.js'
import { bodySteps, fixtureOrder, wheelOperation } from './assembly-process.js'
import { createBodyAssembly } from './body-assembly.js'
import { createFrontSubframe } from './front-subframe.js'
import { playSound } from './sound.js'

const { phases, bolts: boltNames } = assemblies[0]
const mix = THREE.MathUtils.lerp
const freshState = () => ({
  phase: 0, height: 1.48, pitch: -6, offset: .17, push: 0,
  loaded: 0, withdrawn: 0, bolts: [0, 0, 0, 0], complete: false
})
const freshOperation = (operationIndex = 0) => ({
  operationIndex, travel: 0, fixed: [], activePoint: -1, actionProgress: 0
})

const operationHints = {
  receive: '从涂装交接开始。机盖、翼子板和行李厢盖随车身进入总装，门洞给内饰留出操作空间。',
  place: '沿导向移动零件。让安装面贴合后再进入下一步。',
  screw: '点按高亮固定点。观察紧固件进入安装面。固定点为示意。',
  'screw-start': '托稳护板。先把螺栓带进螺纹，留一点调整余量，再紧固。',
  clip: '压入高亮卡扣，确认各处都已贴合。',
  hook: '先让挂钩扣住支点，再放低组件。',
  snap: '垂直压入，让卡舌扣住安装面。',
  hinge: '把门侧、车身侧的铰链合拢，确认转轴对齐。',
  'knob-lock': '把挡杆压到定位肩，确认挡杆在底座上卡牢。',
  plug: '对着插座送入插头，给线束留下可操作的空间。',
  latch: '推动锁扣，确认插头已经锁到位。',
  seal: '沿玻璃开口铺一道连续的示意密封线。',
  marriage: '发动机与变速箱随前副车架从下方合装。压低托台，先让总成越过车头横梁。',
  'wheel-start': '轮圈已经贴合。一键带入五颗轮栓，为最终紧固留出余量。',
  wheel: '按一次，逐颗演示交叉紧固，让轮圈均匀贴合。',
  'hood-release': '先解除机盖锁，观察前缘弹起。',
  'hood-open': '掀起机盖，从车头上方看完整机舱。',
  'hood-close': '降下机盖，确认前缘贴合。',
  'coolant-connect': '把散热器软管接到机舱接口，观察接头落座。',
  'harness-connect': '接上动力总成的线束插头。',
  'oil-open': '找到发动机上方的机油口，旋开盖子。',
  'oil-fill': '观察琥珀色机油进入发动机。滑块表示模拟加注进度。',
  'oil-close': '装回机油口盖。',
  'coolant-open': '找到冷却液膨胀壶，旋开壶盖。',
  'coolant-fill': '加注到模拟目标，观察膨胀壶中的液面升高。',
  'coolant-close': '装回膨胀壶盖，准备检查。',
  'fluid-check': '确认两个盖子已归位，并查看膨胀壶的模拟液面。',
  'screen-power': '接通电源，检查中控屏和水晶挡杆的背光。',
  'light-finale': '全车已经装好。点亮大灯，看看雷神之锤与主灯依次亮起。',
  verify: '观察当前部件的就位状态，再确认检查。',
}

const stationActions = {
  hook: ['挂入支点', 430], snap: ['压入卡舌', 280], hinge: ['合拢铰链', 430],
  'knob-lock': ['卡紧挡杆', 340],
  'hood-release': ['解锁机盖', 260], 'hood-open': ['抬起机盖', 680], 'hood-close': ['关闭机盖', 680],
  'coolant-connect': ['接上冷却软管', 470], 'harness-connect': ['接上动力线束', 420],
  'oil-open': ['旋开机油盖', 420], 'oil-close': ['旋紧机油盖', 420],
  'coolant-open': ['旋开冷却液壶盖', 420], 'coolant-close': ['旋紧壶盖', 420],
}
const isFill = operation => operation === 'oil-fill' || operation === 'coolant-fill'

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
  const sourceLink = byId('assembly-source')
  const inputs = byId('assembly-inputs')
  const action = byId('assembly-action')
  const side = byId('assembly-side')
  const motionToggle = byId('assembly-motion')
  const soundToggle = byId('assembly-sound')
  const hotspot = byId('assembly-hotspot')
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
  const orbitArm = new THREE.Vector3()
  const orbitAxis = new THREE.Vector3()
  const revealEye = new THREE.Vector3()
  const revealTarget = new THREE.Vector3()
  let revealFov = camera.fov
  let reveal = 1
  const body = createBodyAssembly(car)
  let state = freshState()
  let rig
  let active = false
  let failed = false
  let opening = 0
  let bodyStage = true
  let bodyBlend = 1
  let bodyIndex = 0
  let operationState = freshOperation()
  let screenPower = 0
  let lampPower = 0
  let clip = null
  let lastFrame
  let motion = !reducedMotion.matches
  let sound = true
  let aligned = false
  let reversed = false
  let yaw = 1.05
  let yawTarget = yaw
  let elevation = 0
  let elevationTarget = 0
  let drag = null
  let nextAction

  const setupReady = () => state.height >= 1.20 && state.height <= 1.37 && Math.abs(state.pitch) <= 2
  const boltTarget = () => state.phase === 4 ? 1 : 2
  const currentBolt = () => state.phase === 4 || state.phase === 5
    ? state.bolts.findIndex(value => value < boltTarget()) : -1
  const audio = name => { if (sound) playSound(name) }
  const work = () => bodySteps[bodyIndex]
  const operation = () => work()?.operations[operationState.operationIndex]
  const partReady = () => operationState.travel >= .94
  const nextFixture = () => fixtureOrder(operation(), work()?.id).find(index => !operationState.fixed.includes(index))

  function updateToggles() {
    motionToggle.setAttribute('aria-pressed', String(motion))
    motionToggle.textContent = motion ? '动效开' : '动效关'
    soundToggle.setAttribute('aria-pressed', String(sound))
    soundToggle.textContent = sound ? '声音开' : '声音关'
    side.setAttribute('aria-pressed', String(reversed))
    side.textContent = reversed ? '回到操作侧' : '查看反侧'
    const showroom = bodyStage && (!work() || work().id === 'lighting-finale')
    viewLabel.textContent = !active ? '车身预览' : showroom ? '整车展示' : bodyStage
      ? (reversed ? '车身反侧' : '车身工位') : (reversed ? '车底反侧' : '前副车架工位')
  }

  function updateControls() {
    const busy = Boolean(clip) || failed
    const { phase, complete } = state
    const bolt = currentBolt()
    let allowed = true
    let label
    let message
    if (bodyStage) {
      const part = work()
      const op = operation()
      if (!part) {
        label = '重新装配'
        message = '工位检查完成。'
      } else if (op === 'place') {
        label = '确认就位'
        allowed = partReady()
        message = busy ? '正在落座。' : allowed ? '安装面已对齐。' : '部件尚未贴合。'
      } else if (isFill(op)) {
        label = '确认加注'
        allowed = operationState.travel >= .98
        message = allowed ? '已达到模拟目标。' : '继续加注，观察进度。'
      } else if (wheelOperation(op)) {
        label = op === 'wheel-start' ? '放入五颗轮栓' : '交叉旋紧五颗轮栓'
        message = busy ? '正在操作五颗轮栓。' : ''
      } else if (fixtureOrder(op, part.id).length) {
        message = `已完成 ${operationState.fixed.length} / ${fixtureOrder(op, part.id).length}`
      } else {
        label = stationActions[op]?.[0] ?? {
          receive: '接收车身', plug: '插合插头', latch: '压下锁扣', seal: '铺设密封线',
          marriage: '进入合装工位', 'screen-power': '接通中控电源', 'light-finale': '点亮大灯',
          verify: '确认检查', 'fluid-check': '确认盖口与液面',
        }[op]
        if (op === 'light-finale') {
          message = reveal < 1 ? '镜头正在拉回整车。' : busy ? '日行灯和大灯正在点亮。' : '全车装配及检查完成。'
        } else {
          message = busy ? '操作中。' : op === 'verify' && part.id === 'screen-test' ? '中控屏已通电。' : ''
        }
      }
    } else if (complete) {
      label = '继续装配车身'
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
    inputs.querySelectorAll('[data-fixture]').forEach(button => {
      const index = Number(button.dataset.fixture)
      const done = operationState.fixed.includes(index)
      button.disabled = busy || index !== nextFixture()
      button.dataset.active = String(index === nextFixture())
      button.textContent = button.dataset.label + (done ? ' ✓' : '')
    })
    hotspot.disabled = busy
    if (bolt >= 0) hotspot.setAttribute('aria-label', `${boltNames[bolt]} · ${phase === 4 ? '预紧' : '最终紧固'}`)
  }

  function animate(duration, update, finish, useClock = false) {
    if (!motion) {
      update(1)
      finish()
    } else {
      clip = { duration, update, finish, elapsed: 0, started: useClock ? performance.now() : null }
      updateControls()
    }
    refresh()
  }

  function setPhase(phase) {
    state.phase = phase
    renderControls()
  }

  function dial(key, label, min, max, increment, format, hint, model = state) {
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
    input.value = model[key]
    function update() {
      model[key] = input.valueAsNumber
      const value = format(model[key])
      input.setAttribute('aria-valuetext', value)
      output.value = value
      less.disabled = model[key] <= min
      more.disabled = model[key] >= max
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
    audio(end === 2 ? 'finalTighten' : 'tighten')
    animate(end === 2 ? 690 : 560, t => { state.bolts[index] = mix(before, end, t) }, () => {
      if (state.bolts.every(value => value >= end)) setPhase(state.phase + 1)
      else updateControls()
    })
  }

  function reset() {
    rig.reset()
    body.resetPowertrain()
    state = freshState()
    bodyIndex = 0
    operationState = freshOperation()
    screenPower = 0
    lampPower = 0
    reveal = 1
    bodyStage = true
    bodyBlend = 1
    elevationTarget = 0
    updateToggles()
    renderControls()
    refresh()
  }

  function advanceStation() {
    bodyIndex++
    operationState = freshOperation()
    elevationTarget = 0
    const presenting = work()?.id === 'lighting-finale'
    if (presenting) {
      revealEye.copy(eye)
      revealTarget.copy(target)
      revealFov = camera.fov
      reveal = 0
      reversed = false
      yaw = yawTarget = 1.05
      elevation = 0
    }
    if (presenting || !work()) updateToggles()
    renderControls()
    if (presenting) animate(1120, value => { reveal = value }, updateControls, true)
  }

  function advanceOperation() {
    const next = operationState.operationIndex + 1
    if (next === work().operations.length) advanceStation()
    else {
      operationState = freshOperation(next)
      renderControls()
    }
  }

  function fixPoint(index) {
    if (failed || clip || wheelOperation(operation()) || index === undefined || index !== nextFixture()) return
    operationState.activePoint = index
    const op = operation()
    if (op === 'clip') audio('place')
    else audio(op.endsWith('-start') ? 'tighten' : 'finalTighten')
    animate(op === 'clip' ? 260 : 435, value => { operationState.actionProgress = value }, () => {
      operationState.fixed.push(index)
      operationState.actionProgress = 0
      operationState.activePoint = -1
      if (nextFixture() === undefined) advanceOperation()
      else updateControls()
    })
  }

  function renderFixtures(op) {
    const positions = fixtureOrder(op, work().id)
    const controls = document.createElement('div')
    controls.className = 'assembly-bolts'
    for (const index of positions) {
      const button = document.createElement('button')
      button.type = 'button'
      button.dataset.fixture = index
      button.dataset.label = work().id.includes('-door-') ? ['下铰链', '上铰链'][index]
        : `${op === 'clip' ? '卡扣' : '固定点'} ${index + 1}`
      button.addEventListener('click', () => fixPoint(index))
      controls.append(button)
    }
    inputs.append(controls)
  }

  function fastenWheel() {
    const op = operation()
    const order = fixtureOrder(op)
    const finishing = op === 'wheel'
    audio(finishing ? 'finalTighten' : 'tighten')
    animate(finishing ? 1230 : 460, progress => {
      if (finishing) {
        const cursor = Math.min(order.length - 1, Math.floor(progress * order.length))
        operationState.fixed = order.slice(0, cursor)
        operationState.activePoint = order[cursor]
        operationState.actionProgress = progress * order.length - cursor
      } else {
        operationState.activePoint = 'all'
        operationState.actionProgress = progress
      }
    }, advanceOperation)
  }

  function joinChassis() {
    rig.loadPowertrain(body.powertrain)
    bodyStage = false
    reversed = false
    yawTarget = 1.05
    elevationTarget = 0
    updateToggles()
    renderControls()
    animate(760, p => { bodyBlend = 1 - p }, updateControls)
  }

  function renderBodyControls() {
    const part = work()
    const op = operation()
    exit.textContent = part ? '返回车身' : '返回整车'
    step.textContent = part?.label ?? '模拟总装完成'
    progress.textContent = part ? `${part.section} · ${bodyIndex + 1} / ${bodySteps.length}` : '下线检查完成'
    panel.dataset.operation = part?.id ?? 'completed'
    panel.dataset.action = op ?? ''
    sourceLink.hidden = !part?.source
    if (part?.source) {
      const [label, url] = part.source
      sourceLink.textContent = label
      sourceLink.href = url
    }
    nextAction = null
    if (!part) {
      guide.textContent = '可查看反侧或返回整车。'
      inputs.innerHTML = '<ul class="assembly-checklist"><li>发动机、变速箱和底盘已合装</li><li>车轮已交叉紧固</li><li>机油与冷却液模拟加注完成</li><li>中控屏已通电，日行灯及大灯已点亮</li></ul>'
      nextAction = reset
    } else {
      guide.textContent = operationHints[op]
      if (part.id === 'grille' && op === 'place') guide.textContent = '先把格栅装进支架上的保险杠，再将这套总成上车。'
      if (part.id === 'display' && op === 'plug') guide.textContent = '趁屏幕后方留有空间，先连好插头，再将屏幕送入仪表台。'
      if (part.id === 'selector' && op === 'place') guide.textContent = '把换挡选择器对准中控台底座。固定并接牢插头后，再装饰板。'
      if (part.id === 'crystal-shifter' && op === 'place') guide.textContent = '把水晶挡杆沿轴线压到中控台，观察透明切面随角度改变的反光。'
      if (part.id.startsWith('seat-') && op === 'place') guide.textContent = '从门洞送入前座，把座椅导轨对准地板上的固定位置。'
      if (part.id === 'screen-test' && op === 'verify') guide.textContent = '确认中控屏显示正常，随后查看整车。'
      if (part.id === 'powertrain' && op === 'place') guide.textContent = '发动机由支架托住，把变速箱沿钟形壳轴线送入，再固定连接面。'
      if (wheelOperation(op)) {
        nextAction = fastenWheel
      } else if (fixtureOrder(op, part.id).length) {
        renderFixtures(op)
      } else if (isFill(op)) {
        dial('travel', '加注进度', 0, 1, .01, value => `${Math.round(value * 100)}%`,
          '模拟刻度', operationState)
        nextAction = () => { if (operationState.travel >= .98) advanceOperation() }
      } else if (op === 'place') {
        dial('travel', '送入行程', 0, 1, .01, value => `${Math.round(value * 100)}%`,
          '贴合后确认就位', operationState)
        nextAction = () => {
          if (!partReady()) return
          const before = operationState.travel
          audio('place')
          animate(320, value => { operationState.travel = mix(before, 1, value) }, advanceOperation)
        }
      } else if (op === 'marriage') {
        nextAction = joinChassis
      } else if (op === 'screen-power') {
        nextAction = () => {
          audio('check')
          animate(530, value => { screenPower = value }, advanceOperation)
        }
      } else if (op === 'light-finale') {
        nextAction = () => {
          audio('tighten')
          const daylight = .38
          animate(480, value => { lampPower = daylight * value }, () => {
            animate(850, value => { lampPower = mix(daylight, 1, value) }, advanceOperation, true)
          }, true)
        }
      } else if (op === 'plug' || op === 'latch' || op === 'seal') {
        nextAction = () => {
          audio('place')
          animate(op === 'seal' ? 650 : 390, value => { operationState.actionProgress = value }, advanceOperation)
        }
      } else if (stationActions[op]) {
        nextAction = () => {
          if (op !== 'hood-open') audio('place')
          animate(stationActions[op][1], value => { operationState.actionProgress = value }, advanceOperation)
        }
      } else {
        nextAction = advanceOperation
      }
    }
    updateControls()
  }

  function renderControls() {
    inputs.replaceChildren()
    refresh()
    if (bodyStage) return renderBodyControls()
    sourceLink.hidden = true
    exit.textContent = '返回车身'
    const { phase, complete } = state
    const [name, hint] = phases[phase]
    step.textContent = complete ? '动力与前副车架合装通过' : name
    progress.textContent = `动力与前副车架 · ${phase + 1} / ${phases.length}`
    guide.textContent = complete ? '切到反侧检查，或继续底部装配。' : hint
    panel.dataset.operation = complete ? 'subframe-check' : `subframe-${phase}`
    panel.dataset.action = ''

    if (complete) {
      inputs.innerHTML = '<ul class="assembly-checklist"><li>定位销已入孔</li><li>四处安装面已贴合</li><li>四颗螺栓已完成最终紧固</li></ul>'
      nextAction = () => {
        bodyStage = true
        reversed = false
        yawTarget = 1.05
        updateToggles()
        advanceStation()
        animate(800, p => { bodyBlend = p }, updateControls)
      }
    } else if (phase === 0) {
      nextAction = () => {
        audio('place')
        animate(640, p => { state.loaded = p }, () => setPhase(1))
      }
    } else if (phase === 1) {
      dial('height', '托台升降', 1.16, 2.02, .01, value => `${Math.round(value * 100)} 格`, '目标 120–137 格（模拟刻度）')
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
    exit.textContent = bodyIndex === bodySteps.length ? '返回整车' : '返回车身'
    angle.hidden = working
    canvas.setAttribute('aria-label', working ? '实时 3D 装配工位' : '木桌上的实时 3D S90 车身与承托架')
    enter.textContent = bodyIndex === bodySteps.length ? '查看装配结果'
      : bodyIndex > 0 ? '继续装配' : '开始总装'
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
  action.addEventListener('click', () => { if (!clip && !failed) nextAction?.() })
  hotspot.addEventListener('click', () => {
    if (bodyStage) fixPoint(nextFixture())
    else fasten(currentBolt())
  })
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
    drag = { id: event.pointerId, x: event.clientX, y: event.clientY, yaw: yawTarget, elevation: elevationTarget }
    canvas.setPointerCapture(event.pointerId)
  })
  canvas.addEventListener('pointermove', event => {
    if (drag?.id !== event.pointerId) return
    const base = reversed ? -1.12 : 1.05
    yawTarget = THREE.MathUtils.clamp(drag.yaw + (event.clientX - drag.x) * .004, base - .36, base + .36)
    elevationTarget = THREE.MathUtils.clamp(drag.elevation + (event.clientY - drag.y) * .004, -.32, .38)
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
      clip.elapsed = clip.started === null ? clip.elapsed + delta : Math.max(0, now - clip.started)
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
    elevation = Math.abs(elevation - elevationTarget) < .007 ? elevationTarget : mix(elevation, elevationTarget, smoothing)
    const liftProgress = opening * (1 - bodyBlend)
    cradle.position.y = mix(displayHeight, .99, liftProgress)
    const bolt = currentBolt()
    const isAligned = rig.place(state, liftProgress, bolt)
    if (isAligned !== aligned) {
      aligned = isAligned
      if (active && state.phase === 2) updateControls()
    }

    body.pose(bodyIndex, operationState, active && bodyStage, screenPower, lampPower)
    const workView = rig.view(state, bolt, yaw)
    let workFov = workView.fov
    nextEye.copy(workView.eye)
    nextTarget.copy(workView.target)
    if (bodyBlend > 0) {
      const bodyView = body.view(bodyIndex, operationState, yaw, reversed)
      nextEye.lerp(bodyView.eye, bodyBlend)
      nextTarget.lerp(bodyView.target, bodyBlend)
      workFov = mix(workFov, bodyView.fov, bodyBlend)
    }
    if (elevation !== 0) {
      orbitArm.subVectors(nextEye, nextTarget)
      orbitAxis.crossVectors(orbitArm, THREE.Object3D.DEFAULT_UP).normalize()
      nextEye.copy(nextTarget).add(orbitArm.applyAxisAngle(orbitAxis, elevation))
      nextEye.y = Math.max(.075, nextEye.y)
    }
    if (reveal < 1) {
      nextEye.lerp(revealEye, 1 - reveal)
      nextEye.y += Math.sin(Math.PI * reveal) * .78
      nextTarget.lerp(revealTarget, 1 - reveal)
      workFov = mix(revealFov, workFov, reveal)
    }
    nextEye.lerp(displayEye, 1 - opening)
    nextTarget.lerp(displayTarget, 1 - opening)
    const nextFov = mix(displayFov, workFov, opening)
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
    return Boolean(clip) || (moving && opening === 1) || Math.abs(yaw - yawTarget) > .007 ||
      Math.abs(elevation - elevationTarget) > .007
  }

  function positionHotspot() {
    if (!active || clip || failed) {
      hotspot.hidden = true
      return
    }
    if (bodyStage) {
      if (wheelOperation(operation())) {
        hotspot.hidden = true
        return
      }
      const index = nextFixture()
      if (index === undefined || !body.projectFixture(bodyIndex, operation(), index, camera, projected)) {
        hotspot.hidden = true
        return
      }
      const label = inputs.querySelector(`[data-fixture="${index}"]`).dataset.label
      hotspot.setAttribute('aria-label', label)
      hotspot.textContent = operation() === 'clip' ? '卡入' : operation().endsWith('-start') ? '带入' : '旋入'
    } else if (currentBolt() >= 0) {
      rig.projectBolt(camera, projected)
      hotspot.textContent = '旋入'
    } else {
      hotspot.hidden = true
      return
    }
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
    get presenting() { return active && bodyStage && work()?.id === 'lighting-finale' && Boolean(clip) },
    stop() {
      failed = true
      clip = null
      enter.disabled = motionToggle.disabled = soundToggle.disabled = true
      hotspot.hidden = true
      updateControls()
    }
  }
}
