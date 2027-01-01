// CPU renderer for systems without WebGL2. It consumes the very same Three meshes,
// skin weights, facial morphs and instance transforms as the hardware renderer.
import { facade, asphaltSurface } from './materials'
import * as T from 'three'
const bit = (v) => Math.min(255, Math.max(0, v)) | 0
const pix = (r, g, b) => 0xff000000 | (bit(b) << 16) | (bit(g) << 8) | bit(r)
const texels = new WeakMap()
function texture(t) {
  const im = t?.image
  if (!im?.width || !im.height) return null
  if (texels.has(im)) return texels.get(im)
  const canvas = document.createElement('canvas')
  const w = (canvas.width = im.width),
    h = (canvas.height = im.height)
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  ctx.drawImage(im, 0, 0)
  const m = { w, h, data: ctx.getImageData(0, 0, w, h).data }
  texels.set(im, m)
  return m
}
export function software(canvas) {
  const ctx = canvas.getContext('2d', { alpha: false })
  const vm = new T.Matrix4(),
    mat = new T.Matrix4(),
    mvp = new T.Matrix4(),
    fr = new T.Frustum(),
    sphere = new T.Sphere()
  let W, H, F, pixels, buffer, depth, night, ar, ag, ab, dr, dg, db
  let V = new Float32Array(12000 * 6),
    nCalls = 0,
    nTris = 0
  let shadowPass = false,
    stencil,
    useSkin = false,
    wallType = 0,
    skinR = 0,
    skinG = 0,
    skinB = 0
  // Perspective correct texture coordinates. The depth buffer stores reciprocal distance.
  function tri(i, j, k, r, g, b, tex, alpha) {
    if (V[i + 1] > V[j + 1]) {
      let t = i
      i = j
      j = t
    }
    if (V[j + 1] > V[k + 1]) {
      let t = j
      j = k
      k = t
    }
    if (V[i + 1] > V[j + 1]) {
      let t = i
      i = j
      j = t
    }
    const x0 = V[i],
      y0 = V[i + 1],
      x1 = V[j],
      y1 = V[j + 1],
      x2 = V[k],
      y2 = V[k + 1]
    const top = Math.max(Math.ceil(y0), 0),
      end = Math.min(H, Math.ceil(y2))
    if (end <= top || Math.max(x0, x1, x2) < 0 || Math.min(x0, x1, x2) >= W) return
    const a = x1 - x0,
      c = x2 - x0,
      d = y1 - y0,
      e = y2 - y0,
      det = a * e - c * d
    if (Math.abs(det) < 0.025) return
    const z0 = V[i + 2],
      z1 = V[j + 2] - z0,
      z2 = V[k + 2] - z0,
      zx = (z1 * e - z2 * d) / det,
      zy = (a * z2 - c * z1) / det
    const s0 = c / e,
      s1 = d ? a / d : 0,
      s2 = e === d ? 0 : (c - a) / (e - d)
    const solid = pix(r, g, b)
    let u0 = 0,
      v0 = 0,
      ux = 0,
      uy = 0,
      vx = 0,
      vy = 0
    if (tex) {
      u0 = V[i + 3]
      v0 = V[i + 4]
      const u1 = V[j + 3] - u0,
        u2 = V[k + 3] - u0,
        v1 = V[j + 4] - v0,
        v2 = V[k + 4] - v0
      ux = (u1 * e - u2 * d) / det
      uy = (a * u2 - c * u1) / det
      vx = (v1 * e - v2 * d) / det
      vy = (a * v2 - c * v1) / det
    }
    nTris++
    for (let y = top; y < end; y++) {
      const t = y - y0,
        L = x0 + s0 * t,
        R = y < y1 ? x0 + s1 * t : x1 + s2 * (y - y1)
      let start = Math.max(0, Math.ceil(Math.min(L, R))),
        stop = Math.min(W, Math.ceil(Math.max(L, R)))
      let z = z0 + zx * (start - x0) + zy * t,
        offset = y * W + start
      if (!tex) {
        for (let x = start; x < stop; x++, offset++, z += zx)
          if (z > depth[offset]) {
            if (shadowPass) {
              if (stencil[offset]) continue
              stencil[offset] = 1
              const c = pixels[offset]
              pixels[offset] = 0xff000000 | (((c >>> 1) & 0x7f7f7f) + ((c >>> 2) & 0x3f3f3f))
            } else {
              depth[offset] = z
              pixels[offset] = solid
            }
          }
      } else {
        let u = u0 + ux * (start - x0) + uy * t,
          v = v0 + vx * (start - x0) + vy * t
        const data = tex.data
        for (let x = start; x < stop; x++, offset++, z += zx, u += ux, v += vx)
          if (z > depth[offset]) {
            const tx = wallType ? (u * 0.5) / z : u / z,
              ty = wallType ? (v * 0.5) / z : v / z
            const ci =
              4 * ((((ty - Math.floor(ty)) * tex.h) | 0) * tex.w + (((tx - Math.floor(tx)) * tex.w) | 0))
            const opacity = data[ci + 3]
            if (opacity < alpha && !useSkin) continue
            depth[offset] = z
            if (useSkin && opacity < 254) {
              const l = opacity / 255
              pixels[offset] = pix(
                skinR + ((data[ci] * r) / 255 - skinR) * l,
                skinG + ((data[ci + 1] * g) / 255 - skinG) * l,
                skinB + ((data[ci + 2] * b) / 255 - skinB) * l,
              )
            } else if (wallType && data[ci] < 105) {
              pixels[offset] = pix(data[ci] * dr, data[ci + 1] * dg, data[ci + 2] * db)
            } else
              pixels[offset] = pix((r * data[ci]) / 255, (g * data[ci + 1]) / 255, (b * data[ci + 2]) / 255)
          }
      }
    }
  }
  function proj(i, x, y, z, u, v) {
    V[i + 5] = z
    const f = z < 0.12 ? 1 : 1 / z
    V[i] = z < 0.12 ? x : W * 0.5 + F * x * f
    V[i + 1] = z < 0.12 ? y : H * 0.5 - F * y * f
    V[i + 2] = f
    V[i + 3] = u * f
    V[i + 4] = v * f
  }
  const clip = new Int32Array(5)
  function clipped(i, j, k, r, g, b, base, tex = null, alpha = 0) {
    let a = k,
      n = 0
    for (let l = 0; l < 3; l++) {
      const c = l === 0 ? i : l === 1 ? j : k
      const z = V[a + 5],
        zz = V[c + 5]
      if (z < 0.12 !== zz < 0.12) {
        const d = (0.121 - z) / (zz - z),
          ax = z < 0.12 ? V[a] : ((V[a] - W * 0.5) * z) / F,
          ay = z < 0.12 ? V[a + 1] : ((H * 0.5 - V[a + 1]) * z) / F
        const bx = zz < 0.12 ? V[c] : ((V[c] - W * 0.5) * zz) / F,
          by = zz < 0.12 ? V[c + 1] : ((H * 0.5 - V[c + 1]) * zz) / F
        const u = V[a + 3] / V[a + 2],
          v = V[a + 4] / V[a + 2]
        proj(
          base,
          ax + (bx - ax) * d,
          ay + (by - ay) * d,
          0.121,
          u + (V[c + 3] / V[c + 2] - u) * d,
          v + (V[c + 4] / V[c + 2] - v) * d,
        )
        clip[n++] = base
        base += 6
      }
      if (zz >= 0.12) clip[n++] = c
      a = c
    }
    for (let q = 2; q < n; q++) tri(clip[0], clip[q - 1], clip[q], r, g, b, tex, alpha)
  }
  const color = new T.Color()
  function mesh(o, world, id, eye) {
    const geo = o.geometry,
      m = o.material,
      skin = o.isSkinnedMesh
    if (
      !geo.attributes.position ||
      m.opacity === 0 ||
      m.isShaderMaterial ||
      o.renderOrder < 0 ||
      o.userData.gpuOnly
    )
      return
    if (!skin) {
      if (!geo.boundingSphere) geo.computeBoundingSphere()
      sphere.copy(geo.boundingSphere).applyMatrix4(world)
      if (!fr.intersectsSphere(sphere)) return
      const distance = sphere.center.distanceTo(eye) - sphere.radius
      if (distance > 300 || (sphere.radius < 5 && distance > 145) || (sphere.radius < 1 && distance > 68))
        return
    }
    const at = geo.attributes,
      P = at.position.array,
      C = at.color?.array,
      A = at.aMat?.array
    const N = at.normal?.array,
      uv = at.uv?.array,
      fc = at.aFc?.array
    const idx = geo.index?.array,
      count = P.length / 3,
      sz = 6 * count
    if (sz + 24 > V.length) V = new Float32Array(sz + 48)
    const si = at.skinIndex?.array,
      sw = at.skinWeight?.array
    if (skin) o.skeleton.update()
    const bones = skin ? o.skeleton.boneMatrices : null
    const mo = geo.morphAttributes.position,
      weights = o.morphTargetInfluences
    if (skin) vm.copy(view)
    else vm.multiplyMatrices(view, world)
    const M = vm.elements,
      E = world.elements
    const tx = o.userData.street ? asphaltSurface() : texture(m.map),
      ft = texture(m.userData.face),
      tint = m.userData.tint
    const mask = (m.transparent ? 0.52 : m.alphaTest || 0.24) * 255
    const tintCar = o.instanceColor && id >= 0
    color.copy(m.color || white)
    if (tintCar) o.getColorAt(id, color)
    const r0 = color.r,
      g0 = color.g,
      b0 = color.b
    nCalls++
    let any = false
    for (let i = 0, b = 0; i < count; i++, b += 3) {
      let x = P[b],
        y = P[b + 1],
        z = P[b + 2]
      if (skin) {
        if (mo)
          for (let q = 0; q < mo.length; q++) {
            const a = weights[q]
            if (Math.abs(a) < 0.005) continue
            const D = mo[q].array
            x += a * D[b]
            y += a * D[b + 1]
            z += a * D[b + 2]
          }
        let px = 0,
          py = 0,
          pz = 0
        for (let l = i * 4; l < i * 4 + 4; l++) {
          const t = sw[l]
          if (!t) continue
          const j = si[l] * 16
          px += (x * bones[j] + y * bones[j + 4] + z * bones[j + 8] + bones[j + 12]) * t
          py += (x * bones[j + 1] + y * bones[j + 5] + z * bones[j + 9] + bones[j + 13]) * t
          pz += (x * bones[j + 2] + y * bones[j + 6] + z * bones[j + 10] + bones[j + 14]) * t
        }
        x = px
        y = py
        z = pz
      }
      const depth = -(M[2] * x + M[6] * y + M[10] * z + M[14])
      if (depth > 0.12) any = true
      const useFace = ft && fc[b + 2] > 0.06
      proj(
        i * 6,
        M[0] * x + M[4] * y + M[8] * z + M[12],
        M[1] * x + M[5] * y + M[9] * z + M[13],
        depth,
        useFace ? fc[b] : uv ? uv[i * 2] : 0,
        useFace ? 1 - fc[b + 1] : uv ? 1 - uv[i * 2 + 1] : 0,
      )
    }
    if (!any) return
    const len = idx ? idx.length : count
    const asphalt = o.userData.street,
      fac = at.aFac?.array
    const lx = 0.48 * E[0] + 0.78 * E[1] + 0.34 * E[2],
      ly = 0.48 * E[4] + 0.78 * E[5] + 0.34 * E[6],
      lz = 0.48 * E[8] + 0.78 * E[9] + 0.34 * E[10]
    const il = 1 / Math.max(0.001, Math.hypot(lx, ly, lz))
    for (let t = 0; t < len; t += 3) {
      const a = idx ? idx[t] : t,
        b = idx ? idx[t + 1] : t + 1,
        c = idx ? idx[t + 2] : t + 2
      const i = a * 6,
        j = b * 6,
        k = c * 6,
        z = V[i + 5],
        z1 = V[j + 5],
        z2 = V[k + 5]
      if ((z < 0.12 && z1 < 0.12 && z2 < 0.12) || (z > 320 && z1 > 320 && z2 > 320)) continue
      const near = z < 0.12 || z1 < 0.12 || z2 < 0.12
      if (!near) {
        const x = V[i],
          y = V[i + 1],
          p = V[j],
          q = V[j + 1],
          u = V[k],
          v = V[k + 1]
        if (
          (x < 0 && p < 0 && u < 0) ||
          (x >= W && p >= W && u >= W) ||
          (y < 0 && q < 0 && v < 0) ||
          (y >= H && q >= H && v >= H)
        )
          continue
        const det = (p - x) * (v - y) - (u - x) * (q - y)
        if ((m.side === 0 && det >= 0) || Math.abs(det) < 0.08) continue
      }
      const b3 = a * 3
      const light = N ? Math.max(-0.6, (lx * N[b3] + ly * N[b3 + 1] + lz * N[b3 + 2]) * il) : 1
      const car = A && tintCar ? A[b3 + 2] : 1
      const glow = A && A[b3] > 0.5 ? 0.32 + night : 0
      const intensity = (m.isMeshBasicMaterial ? 1 : skin ? 0.91 + light * 0.14 : 0.76 + 0.33 * light) + glow
      const fog = skin ? 0 : Math.max(0, Math.min(0.98, ((z + z1 + z2) / 3 - 18) / 280))
      let r = (C ? C[b3] : 1) * (1 + (r0 - 1) * car),
        g = (C ? C[b3 + 1] : 1) * (1 + (g0 - 1) * car),
        b1 = (C ? C[b3 + 2] : 1) * (1 + (b0 - 1) * car)
      const face = ft && fc[b3 + 2] > 0.06 && fc[b * 3 + 2] > 0.06 && fc[c * 3 + 2] > 0.06
      const s = intensity * (1 - fog)
      r = ar * fog + (asphalt ? 65 : 255 * Math.sqrt(r)) * s * (skin ? 1 : dr)
      g = ag * fog + (asphalt ? 70 : 255 * Math.sqrt(g)) * s * (skin ? 1 : dg)
      b1 = ab * fog + (asphalt ? 76 : 255 * Math.sqrt(b1)) * s * (skin ? 1 : db)
      if (tint && !face) {
        r *= tint[0] * 1.13
        g *= tint[1] * 1.12
        b1 *= tint[2] * 1.13
      }
      wallType = 0
      useSkin = !!tint
      if (useSkin) {
        skinR = 194 * tint[0]
        skinG = 141 * tint[1]
        skinB = 112 * tint[2]
        if (!face && ft) {
          for (let j = 0; j < 3; j++) {
            const v = j === 0 ? a : j === 1 ? b : c
            V[sz + 6 * j] = V[v * 6]
            V[sz + 6 * j + 1] = V[v * 6 + 1]
            V[sz + 6 * j + 2] = V[v * 6 + 2]
            V[sz + 6 * j + 3] = uv[v * 2] * V[v * 6 + 2]
            V[sz + 6 * j + 4] = (1 - uv[v * 2 + 1]) * V[v * 6 + 2]
          }
          if (!near) {
            tri(sz, sz + 6, sz + 12, r, g, b1, tx, 0)
            continue
          }
        }
      }
      wallType = fac && fac[a * 2] && z < 180 ? fac[a * 2] : 0
      if (asphalt) {
        r = 77 * dr
        g = 81 * dg
        b1 = 86 * db
      }
      const surface = wallType ? facade(wallType, fac[a * 2 + 1]) : face ? ft : tx
      if (near) clipped(i, j, k, r, g, b1, sz, surface, face ? 2 : mask)
      else tri(i, j, k, r, g, b1, surface, face ? 2 : mask)
    }
  }
  const view = new T.Matrix4(),
    white = new T.Color('#fff')
  function render(scene, cam) {
    if (canvas.width !== W || canvas.height !== H) {
      W = canvas.width
      H = canvas.height
      buffer = ctx.createImageData(W, H)
      pixels = new Uint32Array(buffer.data.buffer)
      depth = new Float32Array(W * H)
      stencil = new Uint8Array(W * H)
    }
    scene.updateMatrixWorld()
    cam.updateMatrixWorld()
    view.copy(cam.matrixWorldInverse)
    F = cam.projectionMatrix.elements[5] * H * 0.5
    mvp.multiplyMatrices(cam.projectionMatrix, view)
    fr.setFromProjectionMatrix(mvp)
    nCalls = nTris = 0
    depth.fill(0)
    night = scene.userData.night || 0
    const sun = scene.userData.sun ?? 0.75
    dr = 1 - night * 0.6
    dg = 1 - 0.09 * sun - night * 0.53
    db = 1 - 0.14 * sun - night * 0.39
    ar = 243 * dr
    ag = (228 - 31 * sun) * dg
    ab = (215 - 53 * sun) * db
    const horizon = H * 0.5 - view.elements[6] * F
    for (let y = 0; y < H; y++) {
      const u = Math.min(1, Math.max(0, ((horizon - y) * 1.8) / H))
      const sea = y > horizon,
        w = sea ? Math.sin(y * 0.7) * 3 : 0
      const ocean = Math.min(1, ((y - horizon) / H) * 4)
      const c = sea
        ? pix((137 - 97 * ocean + w) * dr, (151 - 49 * ocean + w) * dg, (169 - 49 * ocean + w) * db)
        : pix(ar * (1 - u) + 62 * u * dr, ag * (1 - u) + 138 * u * dg, ab * (1 - u) + 184 * u * db)
      pixels.fill(c, y * W, (y + 1) * W)
    }
    // The sun stays fixed over the Arabian Sea as the camera turns.
    const a = cam.matrixWorld.elements
    const sunZ = a[8] * 0.97 - a[10] * 0.23
    if (sunZ > 0.22 && night < 0.8) {
      const sx = W * 0.5 + (F * (-a[0] * 0.97 + a[2] * 0.23)) / sunZ
      const sy = horizon - H * (0.06 + 0.44 * (1 - sun))
      const rad = H * 0.043
      for (let y = Math.max(0, Math.floor(sy - 5 * rad)); y < Math.min(H, horizon, sy + 5 * rad); y++) {
        for (let x = Math.max(0, Math.floor(sx - 5 * rad)); x < Math.min(W, sx + 5 * rad); x++) {
          const d = ((x - sx) ** 2 + (y - sy) ** 2) / (rad * rad)
          if (d > 25) continue
          const o = y * W + x,
            c = pixels[o],
            l = (1 - night) * (d < 1 ? 1 : 0.47 / (1 + d * 0.31))
          pixels[o] = pix((c & 255) + 115 * l, ((c >>> 8) & 255) + 55 * l, ((c >>> 16) & 255) + 10 * l)
        }
      }
    }
    scene.traverseVisible((o) => {
      if (!o.isMesh || o.userData.gpuOnly) return
      if (o.isInstancedMesh) {
        for (let i = 0; i < o.count; i++) {
          o.getMatrixAt(i, mat)
          mat.premultiply(o.matrixWorld)
          mesh(o, mat, i, cam.position)
        }
      } else mesh(o, o.matrixWorld, -1, cam.position)
    })
    if (scene.userData.shadows) {
      const M = view.elements,
        y = 0.028
      shadowPass = true
      stencil.fill(0)
      for (const q of scene.userData.shadows) {
        for (let j = 0; j < 8; j += 2) {
          const x = q[j],
            z = q[j + 1]
          proj(
            j * 3,
            M[0] * x + M[4] * y + M[8] * z + M[12],
            M[1] * x + M[5] * y + M[9] * z + M[13],
            -(M[2] * x + M[6] * y + M[10] * z + M[14]),
            0,
            0,
          )
        }
        clipped(0, 6, 12, 0, 0, 0, 24)
        clipped(0, 12, 18, 0, 0, 0, 24)
      }
      shadowPass = false
    }
    ctx.putImageData(buffer, 0, 0)
    return [nCalls, nTris]
  }
  return { render, domElement: canvas, setViewport() {}, shadowMap: {}, dispose() {} }
}
