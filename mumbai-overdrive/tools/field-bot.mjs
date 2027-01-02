// Real touch inputs. No warping the actor or overwriting the camera angle.
export function walkSite(g, input, dir, tick) {
  for (let i = 0; i < 2400 && g.field; i++) {
    const a = dir(g.p, g.target) - g.yaw
    input.reset()
    if (g.here) input.press('interact')
    else if (g.field.aim) input.touch.x = -Math.sign(Math.sin(a))
    else {
      input.touch.x = -Math.sin(a)
      input.touch.y = Math.cos(a)
    }
    tick()
  }
  input.reset()
  if (g.field) throw Error('stalled ' + g.task.id + ' ' + JSON.stringify(g.field) + ' ' + JSON.stringify(g.p))
}
