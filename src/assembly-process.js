const sources = {
  factory: ['沃尔沃大庆工厂', 'https://www.volvocars.com.cn/zh-cn/l/daqing_plant/'],
  selector: ['S90 换挡选择器维修公报', 'https://static.nhtsa.gov/odi/tsbs/2018/MC-10159062-9999.pdf'],
  crystal: ['S90 Orrefors 水晶挡杆参考', 'https://www.volvocars.com/intl/media/images/108d715f55f244e49c58b33e00359c37/'],
  display: ['S90 中央显示屏说明', 'https://www.volvocars.com/en-ca/support/car/s90/19w46/article/8d5ce21f8c14b3a6c0a81f6f7f757087/16c8c292c7f4a3bec0a81f6f7f757087/afa34ca77ebe80dbc0a80151054891d4/'],
  seat: ['S90 前座导轨维修公报', 'https://static.nhtsa.gov/odi/tsbs/2019/MC-10158653-9999.pdf'],
  wheel: ['S90 车轮安装说明', 'https://www.volvocars.com/uk/support/car/s90/article/12882562937910ddc0a8015168e0d715/'],
  marriage: ['沃尔沃总装的车身与传动系统合装', 'https://www.volvocars.com/se/media/images/cbdfc8af178f48288126b33e001f29ea/'],
  undertray: ['S90 发动机下护板附件安装说明', 'https://amp-production-assets.s3.us-west-1.amazonaws.com/docs/32289658.pdf'],
  fluids: ['S90 2024 用户手册 · 机油和冷却液', 'https://www.volvocars.com/static/support-content/pdfs/us_en-US_s90_2024_UM_713b042967e0b8b049e2d65d9d90b465.pdf'],
  bonnet: ['S90 机盖开启与关闭', 'https://www.volvocars.com/uk/support/car/s90/article/8416e1b970115e10c0a801511f237f0d/'],
  wiring: ['沃尔沃 2024 年款电路图', 'https://static.nhtsa.gov/odi/tsbs/2023/MC-10236766-9999.pdf'],
}

// The painted closures arrive from body preparation. Finished doors wait outside for trim access.
export const paintedPanels = ['fender-left', 'fender-right', 'hood', 'trunk']

const rows = [
  ['receive', '接收涂装车身', '车身交接', [0, 0, 0], 'overview', ['receive'], 'factory'],
  ['harness', '车身线束', '内饰与电气', [0, .22, .05], 'cabin', ['place', 'clip']],
  ['cabin-liner', '舱内地毯与饰件', '内饰与电气', [0, .22, -.08], 'cabin', ['place', 'clip']],
  ['cockpit', '仪表台总成', '内饰与电气', [0, .30, .30], 'cabin', ['place', 'screw']],
  ['display', '中控屏', '内饰与电气', [0, .02, -.26], 'dashboard', ['plug', 'latch', 'place', 'screw'], 'display'],
  ['selector', '换挡选择器底座', '内饰与电气', [0, .23, -.04], 'console', ['place', 'screw', 'plug', 'latch'], 'selector'],
  ['console', '中控台饰板', '内饰与电气', [0, .22, -.07], 'console', ['place', 'clip']],
  ['crystal-shifter', 'Orrefors 水晶挡杆', '内饰与电气', [0, .092, -.014], 'shifter', ['place', 'knob-lock'], 'crystal'],
  ['roof', '天窗组件', '内饰与电气', [0, .25, -.08], 'cabin', ['place', 'screw']],
  ['glass', '前风挡玻璃', '内饰与电气', [0, .32, .09], 'cabin', ['seal', 'place', 'verify']],
  ['rear-glass', '后风挡与固定侧窗', '内饰与电气', [0, .25, -.13], 'cabin', ['seal', 'place', 'verify']],
  ['powertrain', '发动机与变速箱预装', '动力与底盘', [0, 0, 0], 'bench', ['place', 'screw']],
  ['marriage', '前副车架与动力总成合装', '动力与底盘', [0, 0, 0], 'overview', ['marriage'], 'marriage'],
  ['rear-suspension', '后悬架总成', '动力与底盘', [0, -.25, -.10], 'underbody', ['place', 'screw']],
  ['cooling-pack', '散热器模块', '动力与底盘', [0, .05, .28], 'front', ['place', 'clip']],
  ['engine-bay', '发动机舱接驳', '动力与底盘', [0, 0, 0], 'engine-bay', ['hood-release', 'hood-open', 'coolant-connect', 'harness-connect', 'hood-close'], 'bonnet'],
  ['exhaust', '排气总成', '底盘合装', [0, -.16, -.30], 'underbody', ['place', 'hook', 'screw']],
  ['brakes', '制动器组', '底盘合装', [0, -.12, -.06], 'underbody', ['place', 'screw']],
  ['undertray', '底部护板', '底盘合装', [0, -.14, -.08], 'underbody', ['place', 'screw-start', 'screw'], 'undertray'],
  ['seat-left', '左前座椅', '座椅与外部件', [.42, .20, -.05], 'cabin', ['place', 'screw'], 'seat'],
  ['seat-right', '右前座椅', '座椅与外部件', [-.42, .20, -.05], 'cabin', ['place', 'screw'], 'seat'],
  ['rear-seat', '后座椅', '座椅与外部件', [.37, .23, -.04], 'cabin', ['place', 'hook', 'snap']],
  ['headlamp-left', '左前大灯', '座椅与外部件', [.08, .10, .36], 'front', ['place', 'screw', 'plug', 'latch'], 'wiring'],
  ['headlamp-right', '右前大灯', '座椅与外部件', [-.08, .10, .36], 'front', ['place', 'screw', 'plug', 'latch'], 'wiring'],
  ['grille', '格栅与保险杠预装', '座椅与外部件', [0, .02, .20], 'front', ['place', 'clip']],
  ['badge', '格栅车标', '座椅与外部件', [0, .00, .16], 'front', ['place', 'snap']],
  ['front-bumper', '前保险杠总成', '座椅与外部件', [0, .03, .57], 'front', ['place', 'clip', 'screw']],
  ['taillamp-left', '左后尾灯', '座椅与外部件', [.06, .04, -.31], 'rear', ['place', 'screw', 'plug', 'latch']],
  ['taillamp-right', '右后尾灯', '座椅与外部件', [-.06, .04, -.31], 'rear', ['place', 'screw', 'plug', 'latch']],
  ['rear-bumper', '后保险杠', '座椅与外部件', [0, .03, -.45], 'rear', ['place', 'clip', 'screw']],
  ['front-door-left', '左前车门', '车门与车轮', [.46, .05, 0], 'side', ['place', 'hinge', 'screw', 'plug', 'latch']],
  ['front-door-right', '右前车门', '车门与车轮', [-.46, .05, 0], 'side', ['place', 'hinge', 'screw', 'plug', 'latch']],
  ['rear-door-left', '左后车门', '车门与车轮', [.44, .05, 0], 'side', ['place', 'hinge', 'screw', 'plug', 'latch']],
  ['rear-door-right', '右后车门', '车门与车轮', [-.44, .05, 0], 'side', ['place', 'hinge', 'screw', 'plug', 'latch']],
  ['wheel-fl', '左前车轮', '车门与车轮', [.52, 0, 0], 'wheel', ['place', 'wheel-start', 'wheel'], 'wheel'],
  ['wheel-fr', '右前车轮', '车门与车轮', [-.52, 0, 0], 'wheel', ['place', 'wheel-start', 'wheel'], 'wheel'],
  ['wheel-rl', '左后车轮', '车门与车轮', [.52, 0, 0], 'wheel', ['place', 'wheel-start', 'wheel'], 'wheel'],
  ['wheel-rr', '右后车轮', '车门与车轮', [-.52, 0, 0], 'wheel', ['place', 'wheel-start', 'wheel'], 'wheel'],
  ['fluid-service', '机油与冷却液加注', '油液与下线检查', [0, 0, 0], 'engine-bay',
    ['hood-release', 'hood-open', 'oil-open', 'oil-fill', 'oil-close', 'coolant-open', 'coolant-fill', 'coolant-close', 'fluid-check', 'hood-close'], 'fluids'],
  ['screen-test', '中控屏检查', '下线检查', [0, 0, 0], 'dashboard', ['screen-power', 'verify'], 'display'],
  ['lighting-finale', '整车点灯', '下线检查', [0, 0, 0], 'showroom', ['light-finale']],
]

export const bodySteps = rows.map(([id, label, section, approach, view, operations, source]) => ({
  id, label, section, approach, view, operations, source: sources[source],
}))

const wheelOrder = [0, 2, 4, 1, 3]

export const wheelOperation = operation => operation === 'wheel' || operation === 'wheel-start'

const fixtureCounts = {
  'cabin-liner': { clip: 4 },
  'powertrain': { screw: 3 },
  'cockpit': { screw: 3 },
  'roof': { screw: 4 },
  'rear-suspension': { screw: 4 },
  'exhaust': { screw: 1 },
  'seat-left': { screw: 4 },
  'seat-right': { screw: 4 },
  'headlamp-left': { screw: 3 },
  'headlamp-right': { screw: 3 },
  'grille': { clip: 4 },
  'front-bumper': { clip: 3 },
  'rear-bumper': { clip: 3 },
}

export function fixtureOrder(operation, part) {
  if (operation === 'wheel') return wheelOrder
  if (operation === 'wheel-start') return [0, 1, 2, 3, 4]
  if (operation === 'clip' || operation === 'screw' || operation === 'screw-start') {
    return Array.from({ length: fixtureCounts[part]?.[operation] ?? 2 }, (_, index) => index)
  }
  return []
}
