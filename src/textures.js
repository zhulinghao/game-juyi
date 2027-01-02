import * as THREE from 'three'
import { fbm2, hash2, mulberry32 } from './config.js'
import { isWowArt } from './artStyle.js'
import { WOW_ENV_TEXTURES } from '../wow/src/wowAssets.js'

function loadWowImageTexture(dataUri, repeatX = 1, repeatY = 1) {
  const tex = new THREE.TextureLoader().load(dataUri)
  tex.wrapS = THREE.RepeatWrapping
  tex.wrapT = THREE.RepeatWrapping
  tex.repeat.set(repeatX, repeatY)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.magFilter = THREE.LinearFilter
  tex.minFilter = THREE.LinearMipmapLinearFilter
  tex.generateMipmaps = true
  tex.anisotropy = 8
  return tex
}

function makeCanvasTexture(width, height, drawFn, repeat = true) {
  const wow = isWowArt()
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  drawFn(ctx, width, height)
  const tex = new THREE.CanvasTexture(canvas)
  tex.magFilter = wow ? THREE.LinearFilter : THREE.NearestFilter
  tex.minFilter = wow ? THREE.LinearMipmapLinearFilter : THREE.NearestFilter
  tex.generateMipmaps = wow
  if (wow) tex.anisotropy = 8
  tex.colorSpace = THREE.SRGBColorSpace
  tex.wrapS = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping
  tex.wrapT = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping
  tex.needsUpdate = true
  return tex
}

function clampByte(v) {
  return Math.max(0, Math.min(255, Math.round(v)))
}

function writePixels(ctx, w, h, fn) {
  const img = ctx.createImageData(w, h)
  const data = img.data
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const [r, g, b, a = 255] = fn(x, y, w, h)
      const idx = (y * w + x) * 4
      data[idx] = clampByte(r)
      data[idx + 1] = clampByte(g)
      data[idx + 2] = clampByte(b)
      data[idx + 3] = clampByte(a)
    }
  }
  ctx.putImageData(img, 0, 0)
}

export function createProceduralTextures() {
  // 寒秋枯草荒原（彻底告别卡通亮绿！）
  const grass = makeCanvasTexture(128, 128, (ctx, w, h) => {
    writePixels(ctx, w, h, (x, y) => {
      const u = x / w
      const v = y / h
      const n1 = fbm2(Math.sin(u * Math.PI * 2) * 1.5 + 3.1, Math.sin(v * Math.PI * 2) * 1.5 + 2.7, 3)
      const n2 = fbm2(Math.cos(u * Math.PI * 2) * 2.5 + 7.2, Math.cos(v * Math.PI * 2) * 2.5 + 5.1, 3)
      const blade = hash2(Math.floor(x / 4), Math.floor(y / 4))
      const patch = n1 * 0.7 + n2 * 0.3
      const q = Math.floor(patch * 4.2 + blade * 0.25)
      if (q <= 1) return [72, 68, 52]   // 枯褐寒苔
      if (q === 2) return [92, 84, 58]  // 枯黄秋草
      if (q === 3) return [112, 98, 66] // 苍金干草
      return [126, 114, 82]             // 霜打枯芒
    })
  })

  // 冻土泥泞官道
  const dirt = makeCanvasTexture(128, 128, (ctx, w, h) => {
    writePixels(ctx, w, h, (x, y) => {
      const u = x / w
      const v = y / h
      const n1 = fbm2(Math.sin(u * Math.PI * 2) * 1.6 + 1.5, Math.cos(v * Math.PI * 2) * 1.6 + 4.3, 3)
      const clump = hash2(Math.floor(x / 4), Math.floor(y / 4))
      const shade = Math.floor(n1 * 3.8 + clump * 0.25)
      if (shade <= 1) return [66, 56, 48]
      if (shade === 2) return [80, 68, 58]
      if (shade === 3) return [94, 80, 68]
      return [108, 94, 80]
    })
  })

  // 斑驳宋灰石砖
  const stone = makeCanvasTexture(128, 128, (ctx, w, h) => {
    writePixels(ctx, w, h, (x, y) => {
      const row = Math.floor(y / 32)
      const offset = (row % 2) * 24
      const bx = (x + offset) % 48
      const by = y % 32
      const blockId = hash2(Math.floor((x + offset) / 48), row)
      const isMortar = bx === 0 || by === 0
      const isBevel = bx === 1 || by === 1
      const n = fbm2(Math.floor(x / 4) * 0.16, Math.floor(y / 4) * 0.16, 2)
      let r = 128 + (blockId - 0.5) * 18 + (n - 0.5) * 12
      let g = 130 + (blockId - 0.5) * 16 + (n - 0.5) * 12
      let b = 136 + (blockId - 0.5) * 14 + (n - 0.5) * 10
      if (isMortar) { r *= 0.68; g *= 0.68; b *= 0.72 }
      else if (isBevel) { r += 10; g += 10; b += 10 }
      return [r, g, b]
    })
  })

  // 寒青石板地
  const flagstone = makeCanvasTexture(128, 128, (ctx, w, h) => {
    writePixels(ctx, w, h, (x, y) => {
      const row = Math.floor(y / 32)
      const off = (row % 2) * 16
      const bx = (x + off) % 32
      const by = y % 32
      const id = hash2(Math.floor((x + off) / 32), row)
      const seam = bx === 0 || by === 0
      const bevel = bx === 1 || by === 1
      const n = fbm2(Math.floor(x / 4) * 0.14, Math.floor(y / 4) * 0.14, 2)
      let r = 104 + (id - 0.5) * 16 + (n - 0.5) * 10
      let g = 108 + (id - 0.5) * 16 + (n - 0.5) * 10
      let b = 118 + (id - 0.5) * 14 + (n - 0.5) * 10
      if (seam) { r *= 0.68; g *= 0.68; b *= 0.74 }
      else if (bevel) { r += 10; g += 10; b += 10 }
      return [r, g, b]
    })
  })

  // 山神庙斑驳旧红墙
  const shrineWall = makeCanvasTexture(128, 128, (ctx, w, h) => {
    writePixels(ctx, w, h, (x, y) => {
      const n = fbm2(Math.floor(x / 4) * 0.22, Math.floor(y / 4) * 0.22, 3)
      const peel = n > 0.66
      if (peel) {
        return [118 + (n - 0.66) * 55, 110 + (n - 0.66) * 45, 102 + (n - 0.66) * 40] // 剥落灰泥
      }
      const shade = 0.85 + n * 0.3
      const seam = y % 32 === 0 ? 0.84 : 1.0
      return [118 * shade * seam, 42 * shade * seam, 38 * shade * seam]
    })
  })

  // 粗糙老树皮
  const bark = makeCanvasTexture(64, 64, (ctx, w, h) => {
    writePixels(ctx, w, h, (x, y) => {
      const ridge = fbm2(Math.floor(x / 2) * 0.4, Math.floor(y / 2) * 0.12, 3)
      const q = Math.floor(ridge * 3.8)
      return [
        [52, 42, 38],
        [66, 52, 46],
        [80, 64, 54],
        [94, 76, 64],
      ][Math.min(3, Math.max(0, q))]
    })
  })

  // 1. 寒松针叶簇（层次分明的松针锯齿剪影 + 顶梢微霜点缀，绝非灰色圆坨！）
  const pineLeafCluster = makeCanvasTexture(
    64,
    64,
    (ctx, w, h) => {
      const rng = mulberry32(4211)
      ctx.clearRect(0, 0, w, h)
      // Draw radial pixel pine-needle sprays in 3 depth layers (dark core -> mid emerald -> bright tips)
      const sprays = [
        [32, 36, 17, '#243d32'], [20, 34, 13, '#243d32'], [44, 34, 13, '#243d32'],
        [32, 28, 16, '#365c48'], [18, 28, 12, '#365c48'], [46, 28, 12, '#365c48'],
        [26, 22, 13, '#4b785c'], [38, 22, 13, '#4b785c'], [32, 17, 11, '#5e8e6e'],
        [14, 32, 8, '#365c48'], [50, 32, 8, '#365c48'], [32, 42, 10, '#20352b'],
      ]
      for (const [cx, cy, rad, col] of sprays) {
        ctx.fillStyle = col
        // 10 serrated needle spokes per spray so outer silhouette is crisp jagged pine needles!
        for (let k = 0; k < 12; k++) {
          const ang = (k / 12) * Math.PI * 2 + (rng() - 0.5) * 0.25
          const len = rad * (0.72 + rng() * 0.42)
          for (let r = 0; r <= len; r += 2) {
            const px = Math.floor((cx + Math.cos(ang) * r) / 2) * 2
            const py = Math.floor((cy + Math.sin(ang) * r) / 2) * 2
            const thick = r < len * 0.55 ? 4 : 2
            ctx.fillRect(px - (thick >> 1), py - (thick >> 1), thick, thick)
          }
        }
      }
      // Crisp sunlit needle highlights + upper-edge frost speckles
      for (let i = 0; i < 64; i++) {
        const px = Math.floor((12 + rng() * 40) / 2) * 2
        const py = Math.floor((10 + rng() * 34) / 2) * 2
        const d = Math.hypot(px - 32, py - 28)
        if (d < 22) {
          if (py < 20 && rng() < 0.45) ctx.fillStyle = '#d4e2ee' // crisp snow speck on top tips
          else if (py < 30) ctx.fillStyle = rng() < 0.6 ? '#76a882' : '#588668'
          else ctx.fillStyle = '#1b2e26'
          ctx.fillRect(px, py, 2, 2)
        }
      }
    },
    false,
  )

  // 2. 寒秋枫栎叶簇（由数十片交叠的微型像素菱形叶片组成，明暗通透有层次！）
  const oakLeafCluster = makeCanvasTexture(
    64,
    64,
    (ctx, w, h) => {
      const rng = mulberry32(7309)
      ctx.clearRect(0, 0, w, h)
      const palette = ['#5a3420', '#7e4826', '#a66430', '#cc863e', '#e2ac54']
      // Paint 46 overlapping jagged diamond pixel leaves from bottom-dark to top-lit
      const leaves = []
      for (let i = 0; i < 46; i++) {
        const ang = rng() * Math.PI * 2
        const dist = Math.sqrt(rng()) * 21
        const lx = 32 + Math.cos(ang) * dist
        const ly = 32 + Math.sin(ang) * dist * 0.88
        leaves.push({ lx, ly, sz: 4 + Math.floor(rng() * 3) * 2 })
      }
      leaves.sort((a, b) => b.ly - a.ly) // lower (shadowed) leaves first, upper sunlit leaves on top!
      for (const lf of leaves) {
        const lift = Math.max(0, Math.min(1, (48 - lf.ly) / 36))
        const ci = Math.min(4, Math.max(0, Math.floor(lift * 4.2 + (rng() - 0.5) * 1.1)))
        ctx.fillStyle = palette[ci]
        const x0 = Math.floor(lf.lx / 2) * 2
        const y0 = Math.floor(lf.ly / 2) * 2
        // Crisp 2px pixel-leaf diamond + stem notch
        ctx.fillRect(x0 - 2, y0 - 2, lf.sz, lf.sz - 2)
        ctx.fillRect(x0, y0 - 4, Math.max(2, lf.sz - 2), lf.sz + 2)
        if (lift > 0.72 && rng() < 0.38) {
          ctx.fillStyle = '#f2cc78'
          ctx.fillRect(x0, y0 - 2, 2, 2)
        }
      }
    },
    false,
  )

  const leafCluster = pineLeafCluster

  // 3. 3D 寒松针叶层叠纹理（苍松黛绿，纵向放射松针束，适配立体层松模型）
  const pineBough = makeCanvasTexture(64, 64, (ctx, w, h) => {
    const rng = mulberry32(9137)
    // Rich cold northern spruce-pine base (clearly evergreen without neon saturation!)
    ctx.fillStyle = '#213a31'
    ctx.fillRect(0, 0, w, h)

    // Draw layered radiating pine-needle fans from collar (top y=0) down to frond tips (y=64)
    const palette = ['#1b312a', '#26453a', '#325a4a', '#406e5a', '#4f8069']
    for (let row = 0; row < 16; row++) {
      const yBase = row * 4
      const depthLift = row / 15 // slightly brighter near outer overhanging needle fringe
      for (let col = 0; col < 16; col++) {
        const xBase = col * 4
        const n = fbm2(col * 0.42 + 1.3, row * 0.35 + 2.1, 2)
        const ci = Math.min(4, Math.max(0, Math.floor((n * 0.62 + depthLift * 0.50 + (rng() - 0.5) * 0.20) * 4.2)))
        ctx.fillStyle = palette[ci]
        // Crisp 2px downward-fanned pine needle strokes
        const lean = ((col % 3) - 1) * 2
        ctx.fillRect(xBase, yBase, 2, 4)
        ctx.fillRect((xBase + lean + w) % w, Math.min(h - 2, yBase + 2), 2, 4)
      }
    }
    // Crisp dark needle crevices + subtle cool needle highlights near outer tips
    for (let i = 0; i < 84; i++) {
      const px = Math.floor(rng() * 32) * 2
      const py = Math.floor(rng() * 32) * 2
      if (py > 44 && rng() < 0.34) {
        ctx.fillStyle = '#62907a'
      } else if (rng() < 0.45) {
        ctx.fillStyle = '#152721'
      } else {
        ctx.fillStyle = '#36604f'
      }
      ctx.fillRect(px, py, 2, 4)
    }
  })

  // 4. 3D 松枝厚雪层纹理（冷白带微青冰纹像素颗粒，贴合屋顶与雪地笔触）
  const pineSnow = makeCanvasTexture(64, 64, (ctx, w, h) => {
    writePixels(ctx, w, h, (x, y) => {
      const qx = Math.floor(x / 2) * 2
      const qy = Math.floor(y / 2) * 2
      const n = fbm2(qx * 0.14 + 4.2, qy * 0.14 + 1.9, 3)
      const grain = hash2(qx >> 1, qy >> 1)
      const v = n * 0.7 + grain * 0.3
      const q = Math.floor(v * 3.8)
      if (q <= 0) return [190, 204, 222] // cool shadow snow grain
      if (q === 1) return [210, 222, 236]
      if (q === 2) return [226, 235, 245]
      return [240, 245, 252]              // crisp sunlit snow crest
    })
  })

  // 梁山「替天行道」聚义大旗
  const strongholdBanner = makeCanvasTexture(
    64,
    128,
    (ctx, w, h) => {
      ctx.fillStyle = '#9e261f'
      ctx.fillRect(0, 0, w, h)
      ctx.fillStyle = '#e0b24c'
      ctx.fillRect(0, 0, w, 6); ctx.fillRect(0, h - 8, w, 8)
      ctx.fillRect(0, 0, 5, h); ctx.fillRect(w - 5, 0, 5, h)
      ctx.fillStyle = '#fae6b4'
      ctx.font = 'bold 24px "KaiTi", "STKaiti", "SimSun", serif'
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
      ;['替', '天', '行', '道'].forEach((ch, idx) => ctx.fillText(ch, w / 2, 22 + idx * 27))
    },
    false,
  )

  // 青灰古瓦（带微霜质感）
  const roofTile = makeCanvasTexture(64, 64, (ctx, w, h) => {
    writePixels(ctx, w, h, (x, y) => {
      const col = x % 8
      const row = y % 12
      const ridge = col === 0 || col === 7
      const lap = row === 0 || row === 1
      const v = hash2(Math.floor(x / 8), Math.floor(y / 12))
      let r = 58 + v * 16
      let g = 66 + v * 16
      let b = 78 + v * 18
      if (ridge) { r += 18; g += 20; b += 22 }
      if (lap) { r *= 0.65; g *= 0.65; b *= 0.7 }
      return [r, g, b]
    })
  })

  // 老旧暗木梁柱
  const wood = makeCanvasTexture(64, 64, (ctx, w, h) => {
    writePixels(ctx, w, h, (x, y) => {
      const plank = x % 16 === 0
      const grain = fbm2(x * 0.5, y * 0.08, 3)
      let r = 82 + grain * 26
      let g = 56 + grain * 18
      let b = 40 + grain * 12
      if (plank) { r *= 0.62; g *= 0.62; b *= 0.62 }
      return [r, g, b]
    })
  })

  // 室内温暖木板地
  const woodFloor = makeCanvasTexture(64, 64, (ctx, w, h) => {
    writePixels(ctx, w, h, (x, y) => {
      const plank = y % 16 === 0 || (x + Math.floor(y / 16) * 20) % 48 === 0
      const grain = fbm2(x * 0.14, y * 0.45, 2)
      let r = 98 + grain * 22
      let g = 72 + grain * 16
      let b = 50 + grain * 12
      if (plank) { r *= 0.68; g *= 0.68; b *= 0.68 }
      return [r, g, b]
    })
  })

  // 茅草/草料垛
  const hay = makeCanvasTexture(64, 64, (ctx, w, h) => {
    writePixels(ctx, w, h, (x, y) => {
      const s = fbm2(x * 0.45, y * 0.14, 3)
      const q = Math.floor(s * 3.8)
      return [
        [124, 102, 58],
        [146, 120, 70],
        [164, 136, 82],
        [178, 152, 96],
      ][Math.min(3, Math.max(0, q))]
    })
  })

  // 斑驳寒风酒幌
  const wineBanner = makeCanvasTexture(
    64,
    96,
    (ctx, w, h) => {
      ctx.fillStyle = '#b4a078'
      ctx.fillRect(0, 0, w, h)
      ctx.fillStyle = '#2c3d4e'
      ctx.fillRect(0, 0, w, 5)
      ctx.fillRect(0, h - 6, w, 6)
      ctx.fillRect(0, 0, 4, h)
      ctx.fillRect(w - 4, 0, 4, h)
      ctx.fillStyle = '#1b1815'
      ctx.font = 'bold 28px "KaiTi", "STKaiti", "SimSun", serif'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillText('酒', w / 2, 36)
      ctx.font = 'bold 13px "SimSun", serif'
      ctx.fillText('老店', w / 2, 70)
    },
    false,
  )

  // 沧桑焦旧官军破旗
  const banner = makeCanvasTexture(
    64,
    128,
    (ctx, w, h) => {
      ctx.fillStyle = '#a69674'
      ctx.fillRect(0, 0, w, h)
      ctx.fillStyle = '#752520'
      ctx.fillRect(0, 0, w, 6)
      ctx.fillRect(0, h - 8, w, 8)
      ctx.fillRect(0, 0, 5, h)
      ctx.fillRect(w - 5, 0, 5, h)
      ctx.fillStyle = '#1c1816'
      ctx.font = 'bold 22px "KaiTi", "STKaiti", "SimSun", serif'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ;['沧', '州', '军', '营'].forEach((ch, idx) => ctx.fillText(ch, w / 2, 22 + idx * 26))
    },
    false,
  )

  // 沧桑暗红焦痕镖车蓬布（低饱和写实，绝不刺眼！）
  const convoyCloth = makeCanvasTexture(
    64,
    64,
    (ctx, w, h) => {
      writePixels(ctx, w, h, (x, y) => {
        const n = fbm2(x * 0.14, y * 0.14, 3)
        const border = x < 5 || x >= w - 5 || y < 5 || y >= h - 5
        if (border) return [124, 96, 54]
        const s = 0.8 + n * 0.32
        return [102 * s, 38 * s, 34 * s]
      })
      ctx.fillStyle = 'rgba(210, 178, 114, 0.78)'
      ctx.font = 'bold 18px "KaiTi", "SimSun", serif'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillText('官纲', w / 2, w / 2)
    },
    false,
  )

  const white = makeCanvasTexture(2, 2, (ctx) => {
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(0, 0, 2, 2)
  })

  /* global __JUYI_WOW_ART__ */
  if (typeof __JUYI_WOW_ART__ !== 'undefined' ? __JUYI_WOW_ART__ : isWowArt()) {
    // World of Warcraft Blizzard Hand-Painted High-Res Seamless World Textures!
    // (Tree-shaken out of Classic build automatically via compile-time __JUYI_BUILD_STYLE__!)
    const wowSnow = loadWowImageTexture(WOW_ENV_TEXTURES.snowGround, 1, 1)
    const wowCobble = loadWowImageTexture(WOW_ENV_TEXTURES.cobbleRoad, 1, 1)
    const wowTimber = loadWowImageTexture(WOW_ENV_TEXTURES.timberWall, 1, 1)
    const wowRoof = loadWowImageTexture(WOW_ENV_TEXTURES.pagodaRoof, 1, 1)

    const wowShrineWall = makeCanvasTexture(256, 256, (ctx, w, h) => {
      const g = ctx.createLinearGradient(0, 0, 0, h)
      g.addColorStop(0, '#8d2d26'); g.addColorStop(0.55, '#76241f'); g.addColorStop(1, '#581a17')
      ctx.fillStyle = g; ctx.fillRect(0, 0, w, h)
      // Painterly weathered lime plaster patches & warm dark timber horizontal beams
      const rng = mulberry32(3197)
      for (let i = 0; i < 42; i++) {
        const px = rng() * w, py = rng() * h, r = 10 + rng() * 26
        const rg = ctx.createRadialGradient(px, py, 2, px, py, r)
        rg.addColorStop(0, i % 4 === 0 ? 'rgba(182,164,142,0.22)' : 'rgba(54,18,14,0.18)')
        rg.addColorStop(1, 'rgba(0,0,0,0)')
        ctx.fillStyle = rg; ctx.beginPath(); ctx.arc(px, py, r, 0, Math.PI * 2); ctx.fill()
      }
      ctx.fillStyle = '#382016'
      ctx.fillRect(0, 0, w, 12); ctx.fillRect(0, h - 14, w, 14)
      ctx.fillStyle = '#c49646'
      ctx.fillRect(0, 12, w, 3); ctx.fillRect(0, h - 17, w, 3)
    })

    const wowDirt = makeCanvasTexture(256, 256, (ctx, w, h) => {
      // Seamless multi-octave Blizzard hand-painted packed-earth & frosted trail texture (ZERO flat ovals!)
      writePixels(ctx, w, h, (x, y) => {
        const u = x / w
        const v = y / h
        const a = u * Math.PI * 2
        const b = v * Math.PI * 2
        // Torus-projected periodic coordinates for seamless tiling
        const nx1 = Math.cos(a) * 1.45 + 2.3
        const ny1 = Math.sin(a) * 1.45 + Math.cos(b) * 1.45 + 4.1
        const nx2 = Math.sin(b) * 2.6 + Math.cos(a * 2.0) * 0.9 + 6.7
        const ny2 = Math.cos(b * 2.0) * 1.8 + Math.sin(a) * 1.6 + 1.9
        const broad = fbm2(nx1, ny1, 4)
        const stroke = fbm2(nx2 * 1.8, ny2 * 0.85, 3)
        const grit = fbm2(nx1 * 4.2 + 9.1, ny2 * 4.2 + 3.7, 2)
        const pebble = hash2(Math.floor(x / 3), Math.floor(y / 3))
        const frost = Math.max(0, (broad - 0.63) * 2.5)
        let r = 82 + broad * 46 + (stroke - 0.5) * 26 + (grit - 0.5) * 14
        let g = 68 + broad * 38 + (stroke - 0.5) * 20 + (grit - 0.5) * 11
        let bl = 54 + broad * 28 + (stroke - 0.5) * 14 + (grit - 0.5) * 10
        if (pebble > 0.93) {
          r += 24; g += 22; bl += 18
        } else if (pebble < 0.06) {
          r -= 16; g -= 14; bl -= 12
        }
        // Soft winter frost-dust blend along edges of soil ridges
        r = r * (1 - frost * 0.42) + 214 * frost * 0.42
        g = g * (1 - frost * 0.42) + 224 * frost * 0.42
        bl = bl * (1 - frost * 0.42) + 236 * frost * 0.42
        return [r, g, bl]
      })
    })

    const wowPineBough = makeCanvasTexture(256, 256, (ctx, w, h) => {
      const g = ctx.createLinearGradient(0, 0, 0, h)
      g.addColorStop(0, '#1e4234'); g.addColorStop(0.6, '#2b5e49'); g.addColorStop(1, '#3b785c')
      ctx.fillStyle = g; ctx.fillRect(0, 0, w, h)
      const rng = mulberry32(8211)
      for (let i = 0; i < 240; i++) {
        const x = rng() * w, y = rng() * h, len = 14 + rng() * 26
        ctx.strokeStyle = i % 3 === 0 ? 'rgba(84,148,112,0.55)' : i % 3 === 1 ? 'rgba(22,52,40,0.65)' : 'rgba(54,112,84,0.55)'
        ctx.lineWidth = 2.5 + rng() * 2.5
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + (rng() - 0.5) * 16, y + len); ctx.stroke()
      }
    })

    const wowPineSnow = makeCanvasTexture(256, 256, (ctx, w, h) => {
      const g = ctx.createLinearGradient(0, 0, w, h)
      g.addColorStop(0, '#e6f0fa'); g.addColorStop(0.5, '#f4f8ff'); g.addColorStop(1, '#d2e2f2')
      ctx.fillStyle = g; ctx.fillRect(0, 0, w, h)
      const rng = mulberry32(4117)
      for (let i = 0; i < 70; i++) {
        const x = rng() * w, y = rng() * h, r = 12 + rng() * 32
        const rg = ctx.createRadialGradient(x, y, 2, x, y, r)
        rg.addColorStop(0, i % 2 === 0 ? 'rgba(255,255,255,0.45)' : 'rgba(164,190,222,0.28)')
        rg.addColorStop(1, 'rgba(255,255,255,0)')
        ctx.fillStyle = rg; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill()
      }
    })

    return {
      grass: wowSnow,
      dirt: wowDirt,
      stone: wowCobble,
      flagstone: wowCobble,
      shrineWall: wowShrineWall,
      bark,
      leafCluster,
      pineLeafCluster,
      oakLeafCluster,
      pineBough: wowPineBough,
      pineSnow: wowPineSnow,
      strongholdBanner,
      roofTile: wowRoof,
      wood: wowTimber,
      woodFloor: wowTimber,
      hay,
      banner,
      wineBanner,
      convoyCloth,
      white,
    }
  }

  return {
    grass,
    dirt,
    stone,
    flagstone,
    shrineWall,
    bark,
    leafCluster,
    pineLeafCluster,
    oakLeafCluster,
    pineBough,
    pineSnow,
    strongholdBanner,
    roofTile,
    wood,
    woodFloor,
    hay,
    banner,
    wineBanner,
    convoyCloth,
    white,
  }
}
