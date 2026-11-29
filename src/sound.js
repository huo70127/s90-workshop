import placeUrl from './sounds/place.mp3?no-inline'
import tightenUrl from './sounds/tighten.mp3?no-inline'
import finalTightenUrl from './sounds/final-tighten.mp3?no-inline'
import checkUrl from './sounds/check.mp3?no-inline'

const files = { place: placeUrl, tighten: tightenUrl, finalTighten: finalTightenUrl, check: checkUrl }
const clips = new Map()
let usingMediaSession = false

export function playSound(kind) {
  if (!usingMediaSession && navigator.audioSession) {
    try {
      navigator.audioSession.type = 'playback'
      usingMediaSession = true
    } catch {
      // The media element still falls back to the browser's normal audio policy.
    }
  }

  let clip = clips.get(kind)
  if (!clip) {
    clip = new Audio(files[kind])
    clips.set(kind, clip)
  }
  clip.currentTime = 0
  void clip.play().catch(() => {})
}
