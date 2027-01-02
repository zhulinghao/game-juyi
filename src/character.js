import * as THREE from 'three'
import { BALANCE } from './balance.js'
import { createPixelMaterial } from './pixelMaterial.js'
import { getTerrainHeight } from './world.js'
import { isWowArt } from './artStyle.js'

function evalCubicBezier(p0, p1, p2, p3, t, out = new THREE.Vector3()) {
  const u = 1 - t
  const tt = t * t
  const uu = u * u
  out.set(
    uu * u * p0.x + 3 * uu * t * p1.x + 3 * u * tt * p2.x + tt * t * p3.x,
    uu * u * p0.y + 3 * uu * t * p1.y + 3 * u * tt * p2.y + tt * t * p3.y,
    uu * u * p0.z + 3 * uu * t * p1.z + 3 * u * tt * p2.z + tt * t * p3.z,
  )
  return out
}

// Reusable scratch objects for zero-GC 2-Bone Analytic IK!
const _ikVec = new THREE.Vector3()
const _ikDir = new THREE.Vector3()
const _ikPolePerp = new THREE.Vector3()
const _ikKneePos = new THREE.Vector3()
const _ikUUpper = new THREE.Vector3()
const _ikYAxis = new THREE.Vector3()
const _ikZAxis = new THREE.Vector3()
const _ikXAxis = new THREE.Vector3()
const _ikMat = new THREE.Matrix4()
const _ikQ = new THREE.Quaternion()

/**
 * Exact Quaternion 2-Bone Analytic IK Solver (Zero gimbal lock, zero stretch!).
 * - upperJoint & lowerJoint sit along local -Y axes with lengths L1 & L2.
 * - targetLocal & poleLocal are expressed in upperJoint.parent's local space.
 * - bendSign = +1 for Knee (projects forward +Z along pole, bends shin backward -Z)
 * - bendSign = -1 for Elbow (projects backward -Z along pole, bends forearm forward +Z)
 * Returns the exact bendAngle (radians) so bisected knee/elbow caps and ankles can align cleanly!
 */
function solveTwoBoneIK(upperJoint, lowerJoint, L1, L2, targetLocal, poleLocal, bendSign = 1, capJoint = null) {
  _ikVec.subVectors(targetLocal, upperJoint.position)
  const rawDist = _ikVec.length()
  const minDist = Math.abs(L1 - L2) + 0.06
  const maxDist = L1 + L2 - 0.004
  const dist = Math.max(minDist, Math.min(maxDist, rawDist))
  if (rawDist < 0.0001) return 0

  _ikDir.copy(_ikVec).divideScalar(rawDist)

  // Project pole direction perpendicular to Hip->Ankle (or Shoulder->Wrist) line
  _ikPolePerp.copy(poleLocal).addScaledVector(_ikDir, -poleLocal.dot(_ikDir))
  if (_ikPolePerp.lengthSq() < 0.0001) {
    _ikPolePerp.set(0, 0, bendSign).addScaledVector(_ikDir, -bendSign * _ikDir.z)
  }
  _ikPolePerp.normalize()

  // Law of Cosines for exact hip alpha & knee/elbow bend
  const cosAlpha = Math.max(-1, Math.min(1, (L1 * L1 + dist * dist - L2 * L2) / (2 * L1 * dist)))
  const alpha = Math.acos(cosAlpha)
  const cosBeta = Math.max(-1, Math.min(1, (L1 * L1 + L2 * L2 - dist * dist) / (2 * L1 * L2)))
  const bendAngle = Math.PI - Math.acos(cosBeta)

  // Compute exact world-local knee/elbow vector
  _ikKneePos
    .copy(_ikDir)
    .multiplyScalar(L1 * Math.cos(alpha))
    .addScaledVector(_ikPolePerp, L1 * Math.sin(alpha))
  _ikUUpper.copy(_ikKneePos).normalize()

  // Build orthonormal upper-bone frame: -Y = bone axis, +Z = knee-cap forward (or elbow opposite)
  _ikYAxis.copy(_ikUUpper).negate()
  _ikZAxis.copy(_ikPolePerp).addScaledVector(_ikUUpper, -_ikPolePerp.dot(_ikUUpper))
  if (_ikZAxis.lengthSq() < 0.0001) _ikZAxis.set(0, 0, 1)
  _ikZAxis.normalize()
  if (bendSign < 0) _ikZAxis.negate()
  _ikXAxis.crossVectors(_ikYAxis, _ikZAxis).normalize()
  _ikZAxis.crossVectors(_ikXAxis, _ikYAxis).normalize()

  _ikMat.makeBasis(_ikXAxis, _ikYAxis, _ikZAxis)
  upperJoint.quaternion.setFromRotationMatrix(_ikMat)

  // Bend lower bone strictly around local +X hinge!
  lowerJoint.rotation.set(bendSign * bendAngle, 0, 0)

  // Bisected sculpted knee/elbow armor cap stays perfectly centered across 0..130° bend!
  if (capJoint) {
    capJoint.rotation.set(bendSign * bendAngle * 0.5, 0, 0)
  }
  return bendAngle
}

const SABRE_COMBO = [
  {
    name: '横扫千军', duration: 0.46, windupEnd: 0.22, activeEnd: 0.62, lungeSpeed: 5.6, damage: 22, reach: 2.35, trailColor: '#ffe8a2',
    p0: new THREE.Vector3(1.85, 1.32, -0.75), p1: new THREE.Vector3(2.05, 1.24, 1.75),
    p2: new THREE.Vector3(-1.15, 1.18, 2.25), p3: new THREE.Vector3(-1.95, 1.1, -0.45), torsoStart: -1.05, torsoEnd: 1.15,
  },
  {
    name: '回马反撩', duration: 0.42, windupEnd: 0.2, activeEnd: 0.6, lungeSpeed: 6.0, damage: 28, reach: 2.45, trailColor: '#ffc870',
    p0: new THREE.Vector3(-1.85, 1.05, -0.45), p1: new THREE.Vector3(-1.7, 1.18, 2.15),
    p2: new THREE.Vector3(1.45, 1.48, 2.15), p3: new THREE.Vector3(1.9, 1.72, -0.45), torsoStart: 1.1, torsoEnd: -1.05,
  },
  {
    name: '怒浪裂风', duration: 0.58, windupEnd: 0.26, activeEnd: 0.65, lungeSpeed: 8.6, damage: 42, reach: 2.8, trailColor: '#ff7d40',
    p0: new THREE.Vector3(1.55, 2.05, -1.15), p1: new THREE.Vector3(2.65, 1.55, 1.75),
    p2: new THREE.Vector3(-1.55, 1.05, 2.85), p3: new THREE.Vector3(-2.25, 0.96, -0.85), torsoStart: -1.35, torsoEnd: 1.5,
  },
]

const POLEARM_COMBO = [
  {
    name: '回马扫枪', duration: 0.5, windupEnd: 0.23, activeEnd: 0.62, lungeSpeed: 5.2, damage: 22, reach: 2.95, trailColor: '#96f2ff',
    p0: new THREE.Vector3(2.25, 1.28, -0.85), p1: new THREE.Vector3(2.65, 1.24, 2.25),
    p2: new THREE.Vector3(-1.45, 1.26, 2.85), p3: new THREE.Vector3(-2.35, 1.18, -0.45), torsoStart: -0.95, torsoEnd: 1.08,
  },
  {
    name: '青龙出水', duration: 0.44, windupEnd: 0.22, activeEnd: 0.6, lungeSpeed: 9.4, damage: 30, reach: 3.25, trailColor: '#cefaff',
    p0: new THREE.Vector3(0.55, 1.22, -1.55), p1: new THREE.Vector3(0.36, 1.25, 0.35),
    p2: new THREE.Vector3(0.16, 1.3, 2.95), p3: new THREE.Vector3(0.05, 1.32, 3.85), torsoStart: -0.85, torsoEnd: 0.45, isThrust: true,
  },
  {
    name: '风雪破阵', duration: 0.62, windupEnd: 0.26, activeEnd: 0.68, lungeSpeed: 8.2, damage: 44, reach: 3.2, trailColor: '#ff9658',
    p0: new THREE.Vector3(-2.25, 1.55, -1.15), p1: new THREE.Vector3(-2.6, 1.32, 2.75),
    p2: new THREE.Vector3(2.3, 1.2, 2.95), p3: new THREE.Vector3(2.45, 1.12, -1.05), torsoStart: 1.3, torsoEnd: -1.45,
  },
]

function createTaperedTorsoGeo(topW, topD, botW, botD, h) {
  if (isWowArt()) {
    // Smooth 12-segment organic sculpted Warcraft torso/armor profile (zero blocky cube edges!)
    const geo = new THREE.CylinderGeometry(0.5, 0.5, h, 12, 3)
    const pos = geo.attributes.position
    for (let i = 0; i < pos.count; i++) {
      const yNorm = Math.max(0, Math.min(1, (pos.getY(i) + h * 0.5) / h))
      const bulge = 1.0 + Math.sin(yNorm * Math.PI) * 0.08
      pos.setX(i, pos.getX(i) * THREE.MathUtils.lerp(botW, topW, Math.pow(yNorm, 0.72)) * bulge)
      pos.setZ(i, pos.getZ(i) * THREE.MathUtils.lerp(botD, topD, Math.pow(yNorm, 0.75)) * bulge)
    }
    geo.computeVertexNormals()
    return geo
  }
  const geo = new THREE.BoxGeometry(1, h, 1, 1, 2, 1)
  const pos = geo.attributes.position
  for (let i = 0; i < pos.count; i++) {
    const yNorm = Math.max(0, Math.min(1, (pos.getY(i) + h * 0.5) / h))
    pos.setX(i, pos.getX(i) * THREE.MathUtils.lerp(botW, topW, Math.pow(yNorm, 0.72)))
    pos.setZ(i, pos.getZ(i) * THREE.MathUtils.lerp(botD, topD, Math.pow(yNorm, 0.75)))
  }
  geo.computeVertexNormals()
  return geo
}

function createTaperedPanelGeo(topW, botW, h, thick = 0.045, swallowtail = false) {
  const geo = new THREE.BoxGeometry(1, h, thick, 2, 2, 1)
  const pos = geo.attributes.position
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i)
    const yNorm = Math.max(0, Math.min(1, (y + h * 0.5) / h))
    pos.setX(i, x * THREE.MathUtils.lerp(botW, topW, yNorm))
    if (swallowtail && yNorm < 0.05 && Math.abs(x) < 0.15) pos.setY(i, y + h * 0.18)
  }
  geo.computeVertexNormals()
  return geo
}

function createCurvedSabreBladeGeo() {
  const shape = new THREE.Shape()
  shape.moveTo(0, 0)
  shape.lineTo(0.065, 0)
  shape.quadraticCurveTo(0.085, 0.82, 0.135, 1.48)
  shape.lineTo(0.045, 1.78)
  shape.quadraticCurveTo(0.012, 1.15, -0.012, 0)
  shape.closePath()
  const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.026, bevelEnabled: false, curveSegments: 6 })
  geo.translate(0, 0, -0.013)
  geo.rotateY(-Math.PI * 0.5)
  geo.rotateX(Math.PI * 0.5)
  geo.computeVertexNormals()
  return geo
}

/**
 * Full Anatomical 7.8-Head Song Martial Skeleton:
 * root -> pelvis -> spine -> chest -> neck -> head
 *                -> hipL/R -> kneeL/R (joint sphere + bisected Song 护膝 knee cap!) -> ankleL/R (grounded boot!)
 *      chest     -> clavicleL/R -> shoulderL/R -> elbowL/R (joint sphere + elbow guard) -> wristL/R -> weaponSocket
 */
export function createHumanoidRig(globalUniforms, config) {
  const mats = []
  const makeMat = (color, opts = {}) => {
    const m = createPixelMaterial(globalUniforms, { color, edgeProfile: 1.0, ...opts })
    mats.push(m)
    return m
  }

  const skinMat = makeMat(config.skin || '#d9b592')
  const tunicMat = makeMat(config.tunic || '#1f2b3f')
  const robeMat = makeMat(config.robe || '#2b3a54', { side: THREE.DoubleSide })
  const innerCollarMat = makeMat(config.innerCollar || '#942b24')
  const accentMat = makeMat(config.accent || '#b89146')
  const armorMat = makeMat(config.armor || '#48505e')
  const kneeArmorMat = makeMat(config.kneeArmor || '#5d6678')
  const cloakMat = makeMat(config.cloak || '#6e2520', { side: THREE.DoubleSide })
  const pantsMat = makeMat(config.pants || '#191f2c')
  const shinMat = makeMat(config.shin || '#c9c2b2')
  const bootMat = makeMat('#1d191a')
  const hatMat = makeMat(config.hat || '#78694b')
  const hatTrimMat = makeMat('#3a3124')
  const hairMat = makeMat(config.hair || '#161820', { side: THREE.DoubleSide })
  const wow = isWowArt()
  const limbSeg = wow ? 12 : 6
  const steelMat = makeMat(wow ? '#eef4fc' : '#e2eaf2', { emissive: wow ? '#4c749a' : '#385068', emissiveIntensity: wow ? 0.38 : 0.25 })
  const goldMat = makeMat(wow ? '#ebb84e' : '#d6a84c', wow ? { emissive: '#6e4810', emissiveIntensity: 0.14 } : {})
  const woodMat = makeMat('#4c3020')
  const crimsonMat = makeMat('#ba2c24', { side: THREE.DoubleSide })
  const packMat = makeMat('#7a6850')

  const root = new THREE.Group()

  // Soft transparent grounded shadow under boots
  const shadowMat = createPixelMaterial(globalUniforms, { color: '#0e131c', edgeProfile: 0.0, receiveShadow: 0.0 })
  shadowMat.transparent = true
  shadowMat.depthWrite = false
  shadowMat.fragmentShader = shadowMat.fragmentShader.replace('fragColor = vec4(lit, 1.0);', 'fragColor = vec4(lit * 0.28, 0.35);')
  const contactShadow = new THREE.Mesh(new THREE.CircleGeometry(0.42, 12), shadowMat)
  contactShadow.rotation.x = -Math.PI / 2
  contactShadow.position.y = 0.04
  root.add(contactShadow)

  // === PELVIS (y = 1.14 standing relaxed height with natural knee bend!) ===
  const pelvis = new THREE.Group()
  pelvis.position.y = 1.14
  root.add(pelvis)

  pelvis.add(new THREE.Mesh(createTaperedTorsoGeo(0.35, 0.22, 0.38, 0.24, 0.22), tunicMat))
  const belt = new THREE.Mesh(new THREE.BoxGeometry(0.41, 0.1, 0.27), accentMat)
  belt.position.y = 0.06
  pelvis.add(belt)
  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.12, 0.29), goldMat)
  buckle.position.y = 0.06
  pelvis.add(buckle)

  // Split Song Martial Robe Panels (shortened slightly in front so bent knees & armored knee guards read crisply!)
  const skirtF = new THREE.Group(); skirtF.position.set(0, -0.05, 0.13); pelvis.add(skirtF)
  const sfm = new THREE.Mesh(createTaperedPanelGeo(0.22, 0.28, 0.44, 0.04), robeMat); sfm.position.y = -0.22; skirtF.add(sfm)
  const skirtB = new THREE.Group(); skirtB.position.set(0, -0.04, -0.13); pelvis.add(skirtB)
  const sbm = new THREE.Mesh(createTaperedPanelGeo(0.32, 0.48, 0.78, 0.045, true), robeMat); sbm.position.y = -0.39; skirtB.add(sbm)

  // === ARTICULATED 2-SEGMENT SPINE (spineLower -> chest) ===
  const spine = new THREE.Group()
  spine.position.y = 0.1
  pelvis.add(spine)

  const waistMesh = new THREE.Mesh(createTaperedTorsoGeo(0.4, 0.24, 0.34, 0.21, 0.24), tunicMat)
  waistMesh.position.y = 0.12
  spine.add(waistMesh)

  const torso = new THREE.Group() // Upper chest!
  torso.position.y = 0.22
  spine.add(torso)

  const chest = new THREE.Mesh(createTaperedTorsoGeo(0.56, 0.29, 0.4, 0.24, 0.44), tunicMat)
  chest.position.y = 0.22
  torso.add(chest)

  const collarL = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.42, 0.3), innerCollarMat)
  collarL.position.set(-0.07, 0.24, 0.01); collarL.rotation.z = -0.34; torso.add(collarL)
  const collarR = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.42, 0.3), robeMat)
  collarR.position.set(0.06, 0.22, 0.015); collarR.rotation.z = 0.34; torso.add(collarR)

  const style = config.heroStyle || null
  const whiteMat = makeMat('#eceae0', { side: THREE.DoubleSide })
  const indigoMat = makeMat('#1c243a', { side: THREE.DoubleSide })
  const amberMat = makeMat('#b05d22')
  const violetMat = makeMat('#7d3fa6')
  const gourdMat = makeMat('#662230')
  const leafMat = makeMat('#3a8c40', { side: THREE.DoubleSide })
  const umbrellaMat = makeMat('#3f3b26', { side: THREE.DoubleSide })
  const silverRibMat = makeMat('#cfd9e4')

  let backpackMesh = null
  if (config.isHero) {
    const chestPlate = new THREE.Mesh(createTaperedTorsoGeo(0.47, 0.31, 0.34, 0.24, 0.32), armorMat)
    chestPlate.position.set(0, 0.27, 0.01); torso.add(chestPlate)
    if (wow) {
      // Sculpted sleek Song ranger shoulder guard + gilded trim clasp (preserves young nimble hero silhouette!)
      const pDome = new THREE.Mesh(new THREE.SphereGeometry(0.175, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.65), armorMat)
      pDome.position.set(-0.34, 0.39, 0); pDome.rotation.z = 0.45; torso.add(pDome)
      const pRim = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.024, 7, 12), goldMat)
      pRim.rotation.x = Math.PI * 0.5; pRim.rotation.y = -0.45; pRim.position.set(-0.34, 0.36, 0); torso.add(pRim)
      const clasp = new THREE.Mesh(new THREE.OctahedronGeometry(0.058, 0), goldMat)
      clasp.position.set(0, 0.34, 0.175); torso.add(clasp)
    } else {
      const pauldronL = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.2, 0.24, 6), armorMat)
      pauldronL.position.set(-0.34, 0.38, 0); pauldronL.rotation.z = 0.42; torso.add(pauldronL)
    }

    backpackMesh = new THREE.Group()
    backpackMesh.position.set(0.08, 0.08, -0.22)
    backpackMesh.add(new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.38, 0.18), packMat))
    const bagRoll = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.36, limbSeg), accentMat)
    bagRoll.rotation.z = Math.PI * 0.5; bagRoll.position.y = 0.22; backpackMesh.add(bagRoll)
    torso.add(backpackMesh)
  } else if (!config.isNpc && style !== 'shixiu' && style !== 'shiqian' && style !== 'likui' && style !== 'wusong') {
    const breastplate = new THREE.Mesh(createTaperedTorsoGeo(0.5, 0.32, 0.38, 0.25, 0.42), armorMat)
    breastplate.position.set(0, 0.22, 0.01); torso.add(breastplate)
    for (const s of [-1, 1]) {
      if (wow) {
        // Sculpted domed Warcraft pauldrons with gilded trim rim for armored warriors & officers!
        const pDome = new THREE.Mesh(new THREE.SphereGeometry(0.175, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.65), accentMat)
        pDome.position.set(s * 0.35, 0.38, 0); pDome.rotation.z = -s * 0.42; torso.add(pDome)
        const pRim = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.025, 7, 12), goldMat)
        pRim.rotation.x = Math.PI * 0.5; pRim.rotation.y = s * 0.42; pRim.position.set(s * 0.35, 0.35, 0); torso.add(pRim)
      } else {
        const p = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.16, 0.28), accentMat)
        p.position.set(s * 0.35, 0.36, 0); p.rotation.z = -s * 0.34; torso.add(p)
      }
    }
  }

  // === 《绘卷水浒》 ICONIC CHARACTER TORSO / BACK SILHOUETTE TRAITS ===
  if (style === 'luzhishen') {
    // Stark black-and-white bordered monastic robes + oversized amber prayer beads & giant golden clasp!
    const bandL = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.46, 0.32), whiteMat)
    bandL.position.set(-0.1, 0.22, 0.015); bandL.rotation.z = -0.36; torso.add(bandL)
    const bandR = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.46, 0.32), whiteMat)
    bandR.position.set(0.1, 0.22, 0.015); bandR.rotation.z = 0.36; torso.add(bandR)
    const clasp = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.06, 8), goldMat)
    clasp.rotation.x = Math.PI * 0.5; clasp.position.set(0, 0.14, 0.18); torso.add(clasp)
    for (let i = 0; i < 9; i++) {
      const frac = i / 8
      const bx = THREE.MathUtils.lerp(-0.24, 0.22, frac)
      const by = THREE.MathUtils.lerp(0.42, 0.06, frac) + Math.sin(frac * Math.PI) * 0.08
      const bead = new THREE.Mesh(new THREE.IcosahedronGeometry(0.056, 0), amberMat)
      bead.position.set(bx, by, 0.175); torso.add(bead)
    }
  } else if (style === 'shixiu') {
    // Iconic woven wooden traveler backpack frame (背箱) + waist gourd + slanted oil-paper umbrella (油纸伞)!
    const boxFrame = new THREE.Group(); boxFrame.position.set(0, 0.18, -0.26); torso.add(boxFrame)
    boxFrame.add(new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.56, 0.28), woodMat))
    const lattice = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.26, 0.04), goldMat)
    lattice.position.set(0, 0.0, -0.15); boxFrame.add(lattice)
    const umb = new THREE.Group(); umb.position.set(0.18, 0.34, -0.32); umb.rotation.set(-0.2, 0.1, -0.45); torso.add(umb)
    const umbShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.15, 6), woodMat); umb.add(umbShaft)
    const umbTop = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.22, 10), umbrellaMat); umbTop.position.y = 0.52; umb.add(umbTop)
    const gourd = new THREE.Mesh(new THREE.IcosahedronGeometry(0.11, 0), amberMat)
    gourd.position.set(-0.22, -0.04, 0.14); pelvis.add(gourd)
  } else if (style === 'likui') {
    // Shaggy broad dark shoulder pelt emphasizing massive black-whirlwind silhouette!
    const pelt = new THREE.Mesh(createTaperedTorsoGeo(0.76, 0.42, 0.56, 0.34, 0.34), cloakMat)
    pelt.position.set(0, 0.3, -0.02); torso.add(pelt)
  } else if (style === 'wusong') {
    // 《聚义》 行者武松: Diagonal golden-ochre Tiger-Skin Pelt (虎皮斜披) + oversized Xingzhe prayer beads + waist wine gourd!
    const tigerPelt = new THREE.Mesh(createTaperedTorsoGeo(0.64, 0.36, 0.46, 0.28, 0.30), cloakMat)
    tigerPelt.position.set(-0.04, 0.31, -0.01); tigerPelt.rotation.z = 0.18; torso.add(tigerPelt)
    // Crisp dark tiger stripes across the golden pelt
    for (let s = 0; s < 3; s++) {
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.045, 0.36), hairMat)
      stripe.position.set(-0.04, 0.22 + s * 0.09, 0.02); stripe.rotation.z = 0.22; torso.add(stripe)
    }
    // Iconic Xingzhe large chest beads (行者大念珠)
    for (let i = 0; i < 8; i++) {
      const frac = i / 7
      const bx = THREE.MathUtils.lerp(-0.22, 0.22, frac)
      const by = THREE.MathUtils.lerp(0.40, 0.10, frac) + Math.sin(frac * Math.PI) * 0.06
      const bead = new THREE.Mesh(new THREE.IcosahedronGeometry(0.048, 0), i % 2 === 0 ? amberMat : hairMat)
      bead.position.set(bx, by, 0.175); torso.add(bead)
    }
    // Jingyang wine gourd at waist!
    const wg = new THREE.Mesh(new THREE.IcosahedronGeometry(0.115, 0), gourdMat)
    wg.position.set(0.24, -0.04, 0.13); pelvis.add(wg)
  } else if (style === 'zhugui') {
    // Giant arching emerald-green lotus/taro leaf canopy (大荷叶) + pale yellow robe hem!
    const hem = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.12, 0.36), accentMat)
    hem.position.set(0, -0.48, 0); pelvis.add(hem)
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.032, 1.65, 6), leafMat)
    stem.position.set(-0.22, 0.62, -0.14); stem.rotation.z = -0.18; torso.add(stem)
    const leafCanopy = new THREE.Mesh(new THREE.ConeGeometry(0.86, 0.24, 9), leafMat)
    leafCanopy.scale.set(1.15, 1.0, 0.85)
    leafCanopy.position.set(0.04, 1.38, -0.08); leafCanopy.rotation.set(0.18, 0.2, -0.22); torso.add(leafCanopy)
  }

  let cloakUpper = null, cloakMid = null, cloakLower = null
  if (config.hasCloak) {
    const wrap = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.34, 0.18, 8), cloakMat)
    wrap.position.set(-0.04, 0.42, -0.02); wrap.rotation.z = 0.14; torso.add(wrap)
    cloakUpper = new THREE.Group(); cloakUpper.position.set(-0.08, 0.4, -0.14); torso.add(cloakUpper)
    const cum = new THREE.Mesh(createTaperedPanelGeo(0.46, 0.58, 0.52, 0.045), cloakMat); cum.position.set(0, -0.26, -0.02); cloakUpper.add(cum)
    cloakMid = new THREE.Group(); cloakMid.position.set(0, -0.5, -0.02); cloakUpper.add(cloakMid)
    const cmm = new THREE.Mesh(createTaperedPanelGeo(0.58, 0.68, 0.5, 0.04), cloakMat); cmm.position.set(-0.02, -0.25, -0.01); cloakMid.add(cmm)
    cloakLower = new THREE.Group(); cloakLower.position.set(-0.02, -0.48, -0.01); cloakMid.add(cloakLower)
    const clm = new THREE.Mesh(createTaperedPanelGeo(0.68, 0.52, 0.46, 0.035, true), cloakMat); clm.position.set(-0.03, -0.23, 0); cloakLower.add(clm)
  }

  // === NECK & HEAD ===
  const neck = new THREE.Group()
  neck.position.y = 0.44
  torso.add(neck)
  const neckMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.095, 0.12, 6), skinMat)
  neckMesh.position.y = 0.04
  neck.add(neckMesh)

  const head = new THREE.Group()
  head.position.y = 0.08
  neck.add(head)

  const cranium = wow
    ? (() => {
        const m = new THREE.Mesh(new THREE.SphereGeometry(0.135, 14, 12), skinMat)
        m.scale.set(0.90, 1.08, 0.96)
        return m
      })()
    : new THREE.Mesh(createTaperedTorsoGeo(0.22, 0.23, 0.16, 0.19, 0.27), skinMat)
  cranium.position.y = 0.14; head.add(cranium)

  let bambooHat = null, ponytail = null, scarfTail = null
  if (!config.bald) {
    if (wow) {
      const hairCap = new THREE.Mesh(new THREE.SphereGeometry(0.145, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.62), hairMat)
      hairCap.scale.set(0.92, 1.04, 0.98); hairCap.position.set(0, 0.16, -0.015); head.add(hairCap)
    } else {
      const hairCap = new THREE.Mesh(createTaperedTorsoGeo(0.24, 0.25, 0.22, 0.24, 0.14), hairMat)
      hairCap.position.set(0, 0.24, -0.02); head.add(hairCap)
      const hairBack = new THREE.Mesh(createTaperedTorsoGeo(0.23, 0.12, 0.2, 0.1, 0.19), hairMat)
      hairBack.position.set(0, 0.16, -0.09); head.add(hairBack)
    }
  }

  if (config.isHero) {
    // 《绘卷水浒》 Lin Chong: Black fur-rimmed winter hat (黑毡帽) + delicate white tassel + indigo wind ribbons!
    const furHatCrown = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.23, 0.2, 9), hairMat)
    furHatCrown.position.set(0, 0.29, -0.01); head.add(furHatCrown)
    const furHatBrim = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.065, 6, 10), hairMat)
    furHatBrim.rotation.x = Math.PI * 0.5; furHatBrim.position.set(0, 0.25, -0.01); head.add(furHatBrim)
    const whiteAccent = new THREE.Mesh(new THREE.IcosahedronGeometry(0.055, 0), whiteMat)
    whiteAccent.position.set(0.14, 0.39, 0.04); head.add(whiteAccent)

    ponytail = new THREE.Group(); ponytail.position.set(0, 0.22, -0.14); head.add(ponytail)
    const hs = new THREE.Mesh(createTaperedPanelGeo(0.1, 0.03, 0.48, 0.03), hairMat)
    hs.position.set(0, -0.22, -0.04); hs.rotation.x = 0.24; ponytail.add(hs)

    // Dramatic dark-indigo wind ribbons sweeping across Lin Chong's snow-white cloak!
    scarfTail = new THREE.Group(); scarfTail.position.set(0.03, 0.24, -0.14); head.add(scarfTail)
    const rib1 = new THREE.Mesh(createTaperedPanelGeo(0.058, 0.02, 0.92, 0.018), indigoMat)
    rib1.rotation.x = 1.24; rib1.position.set(0.04, -0.12, -0.44); scarfTail.add(rib1)
    const rib2 = new THREE.Mesh(createTaperedPanelGeo(0.048, 0.018, 0.72, 0.018), indigoMat)
    rib2.rotation.x = 1.36; rib2.rotation.z = -0.18; rib2.position.set(-0.05, -0.08, -0.34); scarfTail.add(rib2)

    bambooHat = new THREE.Group(); bambooHat.position.set(0, 0.29, 0.02); bambooHat.rotation.x = 0.16
    const hc = new THREE.Mesh(new THREE.ConeGeometry(0.48, 0.18, 12), hatMat); hc.position.y = 0.05; bambooHat.add(hc)
    const he = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.5, 0.024, 12), hatTrimMat); he.position.y = -0.042; bambooHat.add(he)
    bambooHat.visible = false
    head.add(bambooHat)
  } else if (style === 'huarong') {
    // 《绘卷水浒》 Hua Rong: Gilded helmet + violet pommel + TWO TALL SWEEPING WHITE PHEASANT FEATHERS (双白翎)!
    const helm = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.22, 8), goldMat)
    helm.position.set(0, 0.31, -0.01); head.add(helm)
    const pommel = new THREE.Mesh(new THREE.IcosahedronGeometry(0.08, 0), violetMat)
    pommel.position.set(0, 0.44, -0.02); head.add(pommel)
    for (const s of [-1, 1]) {
      const feather = new THREE.Mesh(createTaperedPanelGeo(0.08, 0.025, 0.88, 0.02), whiteMat)
      feather.position.set(s * 0.14, 0.76, -0.18)
      feather.rotation.set(-0.42, 0, -s * 0.26)
      head.add(feather)
    }
  } else if (style === 'likui') {
    // 《绘卷水浒》 Li Kui: Wild spiky black mane + curved gleaming bronze OX-HORN CROWN (双牛角铜冠)!
    const wildTop = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.22, 7), hairMat)
    wildTop.position.set(0, 0.33, -0.02); head.add(wildTop)
    const browPlate = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.08, 0.08), goldMat)
    browPlate.position.set(0, 0.26, 0.12); head.add(browPlate)
    for (const s of [-1, 1]) {
      const hornBase = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.055, 0.26, 6), goldMat)
      hornBase.position.set(s * 0.2, 0.34, 0.06); hornBase.rotation.z = -s * 0.92; head.add(hornBase)
      const hornTip = new THREE.Mesh(new THREE.ConeGeometry(0.038, 0.32, 6), goldMat)
      hornTip.position.set(s * 0.31, 0.54, 0.08); hornTip.rotation.z = -s * 0.12; head.add(hornTip)
    }
  } else if (style === 'shiqian') {
    // 《绘卷水浒》 Shi Qian: Dark skullcap reinforced with bright vertical metallic silver ribs (银条瓜皮帽)!
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.19, 8, 6, 0, Math.PI * 2, 0, Math.PI * 0.55), hairMat)
    cap.position.set(0, 0.2, -0.01); head.add(cap)
    for (let k = -2; k <= 2; k++) {
      const rib = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.16, 0.03), silverRibMat)
      rib.position.set(k * 0.065, 0.3, 0.13 - Math.abs(k) * 0.025); head.add(rib)
    }
  } else if (style === 'shixiu') {
    // 《绘卷水浒》 Shi Xiu: Disheveled shoulder-length dark warrior hair framing his face!
    for (const s of [-1, 1]) {
      const lock = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.34, 0.14), hairMat)
      lock.position.set(s * 0.14, 0.11, -0.02); lock.rotation.z = s * 0.12; head.add(lock)
    }
  } else if (style === 'wusong') {
    // 《聚义》 行者武松: Gleaming Brass Xingzhe Forehead Circlet (镔铁戒箍) + vermilion jewel + wild sweeping shoulder hair!
    const circlet = new THREE.Mesh(new THREE.TorusGeometry(0.165, 0.028, 6, 12), goldMat)
    circlet.rotation.x = Math.PI * 0.5; circlet.position.set(0, 0.24, 0.01); head.add(circlet)
    const jewel = new THREE.Mesh(new THREE.IcosahedronGeometry(0.044, 0), crimsonMat)
    jewel.position.set(0, 0.24, 0.175); head.add(jewel)
    for (const s of [-1, 1]) {
      const mane = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.38, 0.16), hairMat)
      mane.position.set(s * 0.14, 0.09, -0.04); mane.rotation.z = s * 0.16; head.add(mane)
    }
    const backMane = new THREE.Mesh(createTaperedPanelGeo(0.24, 0.16, 0.44, 0.05), hairMat)
    backMane.position.set(0, 0.06, -0.15); backMane.rotation.x = 0.22; head.add(backMane)
  } else if (style === 'luzhishen') {
    // Fierce thick black monastic beard under bald head!
    const beard = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.11, 0.12), hairMat)
    beard.position.set(0, 0.05, 0.07); head.add(beard)
  } else if (!config.isNpc) {
    const helmDome = new THREE.Mesh(new THREE.ConeGeometry(0.23, 0.21, 8), hatMat)
    helmDome.position.set(0, 0.31, -0.01); head.add(helmDome)
    const helmBrim = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 0.038, 8), hatTrimMat)
    helmBrim.position.set(0, 0.22, -0.01); head.add(helmBrim)
    if (config.isCaptain) {
      const plume = new THREE.Mesh(createTaperedPanelGeo(0.08, 0.03, 0.44, 0.03), crimsonMat)
      plume.position.set(0, 0.44, -0.12); plume.rotation.x = 0.72; head.add(plume)
    }
  } else if (config.hatStyle === 'taoist') {
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 0.18, 6), robeMat)
    cap.position.y = 0.32; head.add(cap)
  } else if (config.hatStyle === 'bamboo') {
    const hc = new THREE.Mesh(new THREE.ConeGeometry(0.44, 0.16, 10), hatMat)
    hc.position.y = 0.3; head.add(hc)
  }

  // === FULL ARTICULATED ARMS (clavicle -> shoulder -> elbow joint sphere + guard -> wrist) ===
  const UPPER_ARM_LEN = 0.36
  const FOREARM_LEN = 0.36
  function buildArm(sideSign) {
    const clavicle = new THREE.Group()
    clavicle.position.set(sideSign * 0.16, 0.38, 0)
    torso.add(clavicle)

    const shoulder = new THREE.Group()
    shoulder.position.set(sideSign * 0.17, 0.0, 0)
    clavicle.add(shoulder)
    // Seamless spherical shoulder cap
    shoulder.add(new THREE.Mesh(wow ? new THREE.SphereGeometry(0.088, 10, 8) : new THREE.IcosahedronGeometry(0.085, 1), tunicMat))
    const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.084, 0.068, UPPER_ARM_LEN, limbSeg), tunicMat)
    upper.position.y = -UPPER_ARM_LEN * 0.5
    shoulder.add(upper)

    // Bisected elbow joint sphere + elbow pad (zero seam at 120° bend!)
    const elbowCap = new THREE.Group()
    elbowCap.position.y = -UPPER_ARM_LEN
    shoulder.add(elbowCap)
    elbowCap.add(new THREE.Mesh(wow ? new THREE.SphereGeometry(0.070, 10, 8) : new THREE.IcosahedronGeometry(0.068, 1), armorMat))

    const elbow = new THREE.Group()
    elbow.position.y = -UPPER_ARM_LEN
    shoulder.add(elbow)
    const forearm = new THREE.Mesh(new THREE.CylinderGeometry(0.070, 0.054, FOREARM_LEN, limbSeg), armorMat)
    forearm.position.y = -FOREARM_LEN * 0.5
    elbow.add(forearm)
    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.060, 0.060, 0.05, limbSeg), accentMat)
    cuff.position.y = -FOREARM_LEN + 0.04
    elbow.add(cuff)

    const wrist = new THREE.Group()
    wrist.position.y = -FOREARM_LEN
    elbow.add(wrist)
    const hand = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.1, 0.095), skinMat)
    hand.position.y = -0.03
    wrist.add(hand)
    return { clavicle, shoulder, elbow, elbowCap, wrist, hand, L1: UPPER_ARM_LEN, L2: FOREARM_LEN }
  }
  const armL = buildArm(-1), armR = buildArm(1)

  // === FULL ARTICULATED LEGS WITH TRUE SCULPTED KNEES, BISECTED KNEE GUARDS (护膝), & ANKLES! ===
  const THIGH_LEN = 0.54
  const SHIN_LEN = 0.54
  function buildLeg(sideSign) {
    const hip = new THREE.Group()
    hip.position.set(sideSign * 0.14, -0.05, 0)
    pelvis.add(hip)

    // Seamless hip ball joint + sculpted tapered muscular thigh / riding-trouser cuisse
    hip.add(new THREE.Mesh(wow ? new THREE.SphereGeometry(0.108, 10, 8) : new THREE.IcosahedronGeometry(0.105, 1), pantsMat))
    const thighUpper = new THREE.Mesh(new THREE.CylinderGeometry(0.116, 0.096, THIGH_LEN * 0.55, limbSeg), pantsMat)
    thighUpper.position.y = -THIGH_LEN * 0.26
    hip.add(thighUpper)
    const thighLower = new THREE.Mesh(new THREE.CylinderGeometry(0.096, 0.080, THIGH_LEN * 0.52, limbSeg), pantsMat)
    thighLower.position.y = -THIGH_LEN * 0.74
    hip.add(thighLower)

    // BISECTED KNEE JOINT & SCULPTED SONG KNEE GUARD (膝盖骨节 + 护膝甲 — rotates half the knee bend!)
    const kneeCap = new THREE.Group()
    kneeCap.position.y = -THIGH_LEN
    hip.add(kneeCap)
    // Inner knee ball joint prevents ANY hollow gap even at 120° crouch/sprint fold!
    kneeCap.add(new THREE.Mesh(wow ? new THREE.SphereGeometry(0.084, 10, 8) : new THREE.IcosahedronGeometry(0.082, 1), pantsMat))
    // Sculpted Song knee-cap armor plate projecting cleanly forward (+Z)!
    const patella = wow
      ? (() => { const m = new THREE.Mesh(new THREE.SphereGeometry(0.072, 10, 8), kneeArmorMat); m.scale.set(0.95, 1.05, 0.75); return m })()
      : new THREE.Mesh(new THREE.BoxGeometry(0.118, 0.13, 0.075), kneeArmorMat)
    patella.position.set(0, 0.005, 0.068)
    kneeCap.add(patella)
    if (!wow) {
      const patellaRim = new THREE.Mesh(new THREE.BoxGeometry(0.128, 0.032, 0.082), accentMat)
      patellaRim.position.set(0, 0.055, 0.068)
      kneeCap.add(patellaRim)
    }

    // Articulated Knee Hinge Pivot -> Sculpted Athletic Calf & Wrapped Song Gaiter (绑腿)
    const knee = new THREE.Group()
    knee.position.y = -THIGH_LEN
    hip.add(knee)

    const calfUpper = new THREE.Mesh(new THREE.CylinderGeometry(0.078, 0.086, SHIN_LEN * 0.36, limbSeg), shinMat)
    calfUpper.position.set(0, -SHIN_LEN * 0.18, -0.012) // Subtle natural gastrocnemius calf curve!
    knee.add(calfUpper)
    const calfLower = new THREE.Mesh(new THREE.CylinderGeometry(0.084, 0.058, SHIN_LEN * 0.68, limbSeg), shinMat)
    calfLower.position.set(0, -SHIN_LEN * 0.66, -0.004)
    knee.add(calfLower)

    // Articulated Ankle Joint -> Grounded Martial Boot (smooth cuff blend at any ankle flex!)
    const ankle = new THREE.Group()
    ankle.position.y = -SHIN_LEN
    knee.add(ankle)
    ankle.add(new THREE.Mesh(wow ? new THREE.SphereGeometry(0.064, 10, 8) : new THREE.IcosahedronGeometry(0.06, 1), bootMat))
    const bootShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.066, 0.070, 0.14, limbSeg), bootMat)
    bootShaft.position.y = -0.01
    ankle.add(bootShaft)
    const bootSole = wow
      ? (() => { const m = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 8), bootMat); m.scale.set(0.95, 0.62, 1.85); return m })()
      : new THREE.Mesh(new THREE.BoxGeometry(0.115, 0.085, 0.27), bootMat)
    bootSole.position.set(0, -0.075, 0.07)
    ankle.add(bootSole)

    return { hip, knee, kneeCap, ankle, L1: THIGH_LEN, L2: SHIN_LEN, side: sideSign }
  }
  const legL = buildLeg(-1), legR = buildLeg(1)

  // Weapon Socket attached to right WRIST!
  const weaponSocket = new THREE.Group()
  weaponSocket.position.set(0, -0.04, 0.05)
  armR.wrist.add(weaponSocket)

  // 4+ Heroic 3D Weapons (with off-hand polearm grip points for 2-Handed IK!)
  const attachHeroGourd = (parent, zPos) => {
    const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.24, 5), crimsonMat)
    cord.position.set(0, -0.14, zPos); parent.add(cord)
    const gTop = new THREE.Mesh(new THREE.IcosahedronGeometry(0.08, 0), gourdMat)
    gTop.position.set(0, -0.24, zPos); parent.add(gTop)
    const gBot = new THREE.Mesh(new THREE.IcosahedronGeometry(0.125, 1), gourdMat)
    gBot.position.set(0, -0.37, zPos); parent.add(gBot)
  }
  const weapons = {}
  {
    const w = new THREE.Group()
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 2.35, 6), woodMat)
    shaft.rotation.x = Math.PI * 0.5; shaft.position.z = 0.55; w.add(shaft)
    for (const z of [-0.58, 1.68]) {
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.044, 0.22, 6), armorMat)
      cap.rotation.x = Math.PI * 0.5; cap.position.z = z; w.add(cap)
    }
    if (config.isHero) attachHeroGourd(w, 1.48)
    weaponSocket.add(w)
    weapons.staff = { group: w, isPolearm: true, offHandLocal: new THREE.Vector3(0, 0, 0.38), baseLocal: new THREE.Vector3(0, 0, 1.0), tipLocal: new THREE.Vector3(0, 0, 1.82) }
  }
  {
    const w = new THREE.Group()
    const hilt = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.03, 0.42, 6), woodMat); hilt.rotation.x = Math.PI * 0.5; hilt.position.z = -0.06; w.add(hilt)
    const guard = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.035, 8), goldMat); guard.rotation.x = Math.PI * 0.5; guard.position.z = 0.15; w.add(guard)
    const blade = new THREE.Mesh(createCurvedSabreBladeGeo(), steelMat); blade.position.set(0, -0.02, 0.16); w.add(blade)
    const tassel = new THREE.Mesh(createTaperedPanelGeo(0.045, 0.02, 0.36, 0.02), crimsonMat); tassel.rotation.x = Math.PI * 0.5; tassel.position.set(0, -0.02, -0.46); w.add(tassel)
    weaponSocket.add(w)
    weapons.sabre = { group: w, isPolearm: false, baseLocal: new THREE.Vector3(0, 0.03, 0.35), tipLocal: new THREE.Vector3(0, 0.08, 1.94) }
  }
  {
    const w = new THREE.Group()
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.03, 3.05, 6), woodMat); shaft.rotation.x = Math.PI * 0.5; shaft.position.z = 0.62; w.add(shaft)
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.048, 0.16, 6), goldMat); collar.rotation.x = Math.PI * 0.5; collar.position.z = 2.18; w.add(collar)
    const headMesh = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.72, 4), steelMat); headMesh.scale.set(0.45, 1.0, 1.15); headMesh.rotation.x = Math.PI * 0.5; headMesh.position.z = 2.6; w.add(headMesh)
    const tassel = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.38, 6), crimsonMat); tassel.rotation.x = -Math.PI * 0.5; tassel.position.set(0, -0.05, 2.02); w.add(tassel)
    if (config.isHero) attachHeroGourd(w, 1.92)
    weaponSocket.add(w)
    weapons.spear = { group: w, isPolearm: true, offHandLocal: new THREE.Vector3(0, 0, 0.4), baseLocal: new THREE.Vector3(0, 0, 1.55), tipLocal: new THREE.Vector3(0, 0, 2.98) }
  }
  {
    const w = new THREE.Group()
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.032, 3.18, 6), goldMat); shaft.rotation.x = Math.PI * 0.5; shaft.position.z = 0.66; w.add(shaft)
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.76, 4), steelMat); tip.scale.set(0.45, 1.0, 1.15); tip.rotation.x = Math.PI * 0.5; tip.position.z = 2.66; w.add(tip)
    const crescent = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.52, 0.36), steelMat); crescent.position.set(0, 0.24, 2.26); crescent.rotation.x = 0.28; w.add(crescent)
    const tassel = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.42, 6), crimsonMat); tassel.rotation.x = -Math.PI * 0.5; tassel.position.set(0, -0.06, 2.04); w.add(tassel)
    if (config.isHero) attachHeroGourd(w, 1.94)
    weaponSocket.add(w)
    weapons.halberd = { group: w, isPolearm: true, offHandLocal: new THREE.Vector3(0, 0, 0.42), baseLocal: new THREE.Vector3(0, 0, 1.5), tipLocal: new THREE.Vector3(0, 0.1, 3.05) }
  }
  {
    // 《绘卷水浒》 Li Kui Broad Battle Axe (板斧) with bright gleaming silver crescent blade!
    const buildBroadAxe = () => {
      const g = new THREE.Group()
      const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.036, 1.25, 6), woodMat)
      handle.rotation.x = Math.PI * 0.5; handle.position.z = 0.44; g.add(handle)
      const headDark = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.44, 0.46), hairMat)
      headDark.position.set(0, -0.14, 0.94); g.add(headDark)
      const edgeBright = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.52, 0.18), steelMat)
      edgeBright.position.set(0, -0.22, 1.12); edgeBright.rotation.x = 0.22; g.add(edgeBright)
      return g
    }
    const w = buildBroadAxe()
    weaponSocket.add(w)
    weapons.axe = { group: w, isPolearm: false, baseLocal: new THREE.Vector3(0, -0.1, 0.45), tipLocal: new THREE.Vector3(0, -0.22, 1.25) }
    if (style === 'likui') {
      const offAxe = buildBroadAxe()
      offAxe.position.set(0, -0.04, 0.05)
      offAxe.rotation.set(-0.25, 0.15, 0)
      armL.wrist.add(offAxe)
    } else if (style === 'wusong') {
      // Twin Snow-Steel Xingzhe Monastic Sabre (副手雪花镔铁戒刀!)
      const offSabre = new THREE.Group()
      const oh = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.028, 0.38, 6), woodMat); oh.rotation.x = Math.PI * 0.5; oh.position.z = -0.04; offSabre.add(oh)
      const og = new THREE.Mesh(new THREE.CylinderGeometry(0.082, 0.082, 0.032, 8), goldMat); og.rotation.x = Math.PI * 0.5; og.position.z = 0.14; offSabre.add(og)
      const ob = new THREE.Mesh(createCurvedSabreBladeGeo(), steelMat); ob.position.set(0, -0.02, 0.15); ob.scale.set(0.95, 0.95, 0.88); offSabre.add(ob)
      offSabre.position.set(0, -0.04, 0.05)
      offSabre.rotation.set(-0.22, -0.18, 0.12)
      armL.wrist.add(offSabre)
    }
  }
  {
    // 《绘卷水浒》 Curved Recurve War-Bow (雕弓) + Dynamic String & Arrow!
    const w = new THREE.Group()
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.034, 0.28, 6), woodMat)
    grip.position.set(0, 0, 0.24); w.add(grip)
    const upperLimb = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.84, 0.072), goldMat)
    upperLimb.position.set(0, 0.42, 0.26); upperLimb.rotation.x = -0.34; w.add(upperLimb)
    const lowerLimb = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.84, 0.072), goldMat)
    lowerLimb.position.set(0, -0.42, 0.26); lowerLimb.rotation.x = 0.34; w.add(lowerLimb)
    const bString = new THREE.Mesh(new THREE.BoxGeometry(0.020, 1.44, 0.020), whiteMat)
    bString.position.set(0, 0, 0.08); w.add(bString)
    const arrow = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 1.24, 5), steelMat)
    arrow.rotation.x = Math.PI * 0.5; arrow.position.set(0, 0.04, 0.48); w.add(arrow)
    const fletch = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.075, 0.20), crimsonMat)
    fletch.position.set(0, -0.52, 0); arrow.add(fletch)
    weaponSocket.add(w)
    weapons.bow = {
      group: w, isPolearm: false, isRanged: true,
      stringMesh: bString, arrowMesh: arrow,
      baseLocal: new THREE.Vector3(0, 0, 0.2), tipLocal: new THREE.Vector3(0, 0, 1.0),
    }
  }
  {
    // 《大宋武备》 Song Heavy Arm-Crossbow (神臂弩): timber stock + steel prod + stirrup + bolt!
    const w = new THREE.Group()
    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.12, 1.08), woodMat)
    stock.position.set(0, 0, 0.32); w.add(stock)
    const butt = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.15, 0.36), woodMat)
    butt.position.set(0, -0.05, -0.26); butt.rotation.x = 0.22; w.add(butt)
    const latch = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.075, 0.14), goldMat)
    latch.position.set(0, 0.075, 0.10); w.add(latch)
    const prodL = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.058, 0.088), armorMat)
    prodL.position.set(-0.32, 0.02, 0.72); prodL.rotation.y = 0.26; w.add(prodL)
    const prodR = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.058, 0.088), armorMat)
    prodR.position.set(0.32, 0.02, 0.72); prodR.rotation.y = -0.26; w.add(prodR)
    const prodMount = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.13, 0.14), goldMat)
    prodMount.position.set(0, 0.02, 0.76); w.add(prodMount)
    const stirrup = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.022, 5, 8), steelMat)
    stirrup.rotation.x = Math.PI * 0.5; stirrup.position.set(0, -0.01, 0.96); w.add(stirrup)
    const cString = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.020, 0.020), whiteMat)
    cString.position.set(0, 0.05, 0.52); w.add(cString)
    const bolt = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.92, 5), steelMat)
    bolt.rotation.x = Math.PI * 0.5; bolt.position.set(0, 0.085, 0.54); w.add(bolt)
    const boltTip = new THREE.Mesh(new THREE.ConeGeometry(0.046, 0.18, 4), goldMat)
    boltTip.position.set(0, 0.50, 0); bolt.add(boltTip)
    weaponSocket.add(w)
    weapons.crossbow = {
      group: w, isPolearm: false, isRanged: true,
      stringMesh: cString, boltMesh: bolt,
      baseLocal: new THREE.Vector3(0, 0, 0.2), tipLocal: new THREE.Vector3(0, 0, 1.0),
    }
  }
  {
    // 《绘卷水浒》 Lu Zhishen Ringed Crescent-Spade Monk Staff (水磨禅杖)!
    const w = new THREE.Group()
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.038, 2.85, 6), armorMat)
    shaft.rotation.x = Math.PI * 0.5; shaft.position.z = 0.55; w.add(shaft)
    const spade = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.34, 0.42), steelMat)
    spade.position.set(0, 0, 2.02); w.add(spade)
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.022, 5, 8), goldMat)
    ring.position.set(0, 0.14, 1.76); w.add(ring)
    const moon = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.03, 5, 8, Math.PI * 1.15), steelMat)
    moon.rotation.y = Math.PI * 0.5; moon.position.set(0, 0, -0.92); w.add(moon)
    weaponSocket.add(w)
    weapons.monkStaff = { group: w, isPolearm: true, offHandLocal: new THREE.Vector3(0, 0, 0.38), baseLocal: new THREE.Vector3(0, 0, 1.1), tipLocal: new THREE.Vector3(0, 0, 2.15) }
  }
  {
    // 《绘卷水浒》 Zhu Gui Slender Bamboo Fishing Rod (竹钓竿)!
    const w = new THREE.Group()
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.024, 2.4, 5), goldMat)
    rod.rotation.x = Math.PI * 0.5; rod.position.z = 1.0; w.add(rod)
    weaponSocket.add(w)
    weapons.rod = { group: w, isPolearm: false, baseLocal: new THREE.Vector3(0, 0, 0.4), tipLocal: new THREE.Vector3(0, 0, 2.2) }
  }

  for (const k of Object.keys(weapons)) weapons[k].group.visible = k === (config.defaultWeapon || 'sabre')

  const telegraphMat = createPixelMaterial(globalUniforms, { color: '#ffe070', emissive: '#ff5e1a', emissiveIntensity: 2.6, edgeProfile: 0.0, receiveShadow: 0.0 })
  const telegraphStar = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), telegraphMat)
  telegraphStar.position.set(0, 2.75, 0); telegraphStar.visible = false; root.add(telegraphStar)

  return {
    root, pelvis, spine, torso, neck, head, bambooHat, ponytail, cloakUpper, cloakMid, cloakLower,
    skirtF, skirtB, scarfTail, armL, armR, legL, legR, weaponSocket, weapons, telegraphStar, telegraphMat,
    backpackMesh, packMat, tunicMat,
    setHitFlash(v) { for (const m of mats) m.uniforms.uHitFlash.value = v },
  }
}

/**
 * Helper to drive a Leg via exact 2-Bone IK from a desired Foot Sole position in ROOT local space
 * and automatically keep the boot grounded/angled naturally via the Ankle joint!
 */
const _pelvisInv = new THREE.Matrix4()
const _footInPelvis = new THREE.Vector3()
const _poleInPelvis = new THREE.Vector3()
const _footLocal = new THREE.Vector3()
const _poleLocal = new THREE.Vector3()
const _shinWorldQ = new THREE.Quaternion()
const _rootQ = new THREE.Quaternion()

function placeFootIK(rig, leg, footX, footY, footZ, kneeOutBias = 0.22, toePitch = 0) {
  // Ankle sits 0.11 above bottom of boot sole
  _footLocal.set(footX, footY + 0.11, footZ)
  _poleLocal.set(leg.side * kneeOutBias, 0.08, 1.0)

  // Convert foot target from root-local space into pelvis-local space!
  rig.pelvis.updateMatrix()
  _pelvisInv.copy(rig.pelvis.matrix).invert()
  _footInPelvis.copy(_footLocal).applyMatrix4(_pelvisInv)
  _poleInPelvis.copy(_poleLocal).transformDirection(_pelvisInv).normalize()

  solveTwoBoneIK(leg.hip, leg.knee, leg.L1, leg.L2, _footInPelvis, _poleInPelvis, +1, leg.kneeCap)

  // Counter-rotate Ankle so the martial boot stays flat on the earth (plus optional push-off toePitch!)
  leg.hip.updateMatrix()
  leg.knee.updateMatrix()
  _ikMat.multiplyMatrices(rig.pelvis.matrix, leg.hip.matrix).multiply(leg.knee.matrix)
  _shinWorldQ.setFromRotationMatrix(_ikMat)
  _rootQ.setFromEuler(new THREE.Euler(toePitch, rig.pelvis.rotation.y * 0.5 + leg.side * 0.12, 0))
  leg.ankle.quaternion.copy(_shinWorldQ).invert().multiply(_rootQ)
}

/**
 * Helper to lock Left Hand onto a 2-Handed Polearm grip point via exact 2-Bone Arm IK!
 */
const _gripWorld = new THREE.Vector3()
const _clavInv = new THREE.Matrix4()
const _gripInClav = new THREE.Vector3()
const _armPole = new THREE.Vector3()
const _shWorld = new THREE.Vector3()
const _shRoot = new THREE.Vector3()
const _rootInvMat = new THREE.Matrix4()
const _wristTargetRoot = new THREE.Vector3()
const _wristInClav = new THREE.Vector3()
const _wristWorld = new THREE.Vector3()
const _tipTargetWorld = new THREE.Vector3()
const _bladeDirWorld = new THREE.Vector3()
const _tanRoot = new THREE.Vector3()
const _tanWorld = new THREE.Vector3()
const _bladeUpWorld = new THREE.Vector3()
const _bladeRightWorld = new THREE.Vector3()
const _bladeBasisMat = new THREE.Matrix4()
const _bladeWorldQ = new THREE.Quaternion()
const _wristWorldQ = new THREE.Quaternion()
const _curBladeBase = new THREE.Vector3()
const _curBladeTip = new THREE.Vector3()
const _interpBase = new THREE.Vector3()
const _interpTip = new THREE.Vector3()

/**
 * Exact 3D Right-Arm IK + Weapon-Socket Orientation:
 * Points the physical 3D weapon (+Z blade axis) DIRECTLY along the attack Bezier arc
 * and aligns the cutting edge (+Y) with the swing tangent so weapon motion and slash VFX
 * share ONE exact 3D trajectory!
 */
function aimRightArmAndWeapon(rig, weaponObj, bezPtRoot, bezTanRoot, isThrust, curveT) {
  rig.root.updateMatrixWorld(true)
  _rootInvMat.copy(rig.root.matrixWorld).invert()
  rig.armR.shoulder.getWorldPosition(_shWorld)
  _shRoot.copy(_shWorld).applyMatrix4(_rootInvMat)

  const dirRoot = _ikVec.subVectors(bezPtRoot, _shRoot)
  if (dirRoot.lengthSq() < 0.0001) dirRoot.set(0, 0, 1)
  else dirRoot.normalize()

  if (isThrust) {
    // True martial spear/staff thrust: pull right hand tight at hip during windup, drive straight forward!
    const thrustReach = THREE.MathUtils.lerp(-0.28, 0.62, curveT)
    _wristTargetRoot.set(
      THREE.MathUtils.lerp(0.28, 0.14, curveT),
      THREE.MathUtils.lerp(1.18, 1.3, curveT),
      thrustReach,
    )
  } else {
    // Sweeping slash: extend right hand cleanly along shoulder -> blade arc
    const armReach = weaponObj.isPolearm ? 0.56 : 0.64
    _wristTargetRoot.copy(_shRoot).addScaledVector(dirRoot, armReach)
  }

  // Convert wrist target from root space into right clavicle local space & solve 2-Bone IK!
  const wristWorldTarget = _gripWorld.copy(_wristTargetRoot).applyMatrix4(rig.root.matrixWorld)
  _clavInv.copy(rig.armR.clavicle.matrixWorld).invert()
  _wristInClav.copy(wristWorldTarget).applyMatrix4(_clavInv)
  _armPole.set(0.75, -0.55, -0.55).normalize()
  solveTwoBoneIK(rig.armR.shoulder, rig.armR.elbow, rig.armR.L1, rig.armR.L2, _wristInClav, _armPole, -1, rig.armR.elbowCap)

  // Now orient weaponSocket in exact world space so weapon local +Z points at bezPtRoot
  // and weapon local +Y (blade cutting edge) points into the swing velocity tangent!
  rig.root.updateMatrixWorld(true)
  rig.armR.wrist.getWorldPosition(_wristWorld)
  _tipTargetWorld.copy(bezPtRoot).applyMatrix4(rig.root.matrixWorld)
  _bladeDirWorld.subVectors(_tipTargetWorld, _wristWorld)
  if (_bladeDirWorld.lengthSq() < 0.0001) _bladeDirWorld.set(0, 0, 1)
  else _bladeDirWorld.normalize()

  if (isThrust) {
    _bladeUpWorld.set(0, 1, 0)
  } else {
    _tanWorld.copy(bezTanRoot).transformDirection(rig.root.matrixWorld).normalize()
    // Curved sabre's sharp cutting edge lies along local -Y, so align -Y with swing tangent (+Y = -tangent)!
    _bladeUpWorld.copy(_tanWorld).negate()
    _bladeUpWorld.addScaledVector(_bladeDirWorld, -_bladeUpWorld.dot(_bladeDirWorld))
    if (_bladeUpWorld.lengthSq() < 0.001) _bladeUpWorld.set(0, 1, 0)
    else _bladeUpWorld.normalize()
  }

  _bladeRightWorld.crossVectors(_bladeUpWorld, _bladeDirWorld).normalize()
  _bladeUpWorld.crossVectors(_bladeDirWorld, _bladeRightWorld).normalize()
  _bladeBasisMat.makeBasis(_bladeRightWorld, _bladeUpWorld, _bladeDirWorld)
  _bladeWorldQ.setFromRotationMatrix(_bladeBasisMat)

  rig.armR.wrist.getWorldQuaternion(_wristWorldQ)
  rig.weaponSocket.quaternion.copy(_wristWorldQ).invert().multiply(_bladeWorldQ)
}

function lockLeftHandToPolearm(rig, weaponObj) {
  if (!weaponObj || !weaponObj.offHandLocal) return
  rig.root.updateMatrixWorld(true)
  _gripWorld.copy(weaponObj.offHandLocal).applyMatrix4(weaponObj.group.matrixWorld)
  _clavInv.copy(rig.armL.clavicle.matrixWorld).invert()
  _gripInClav.copy(_gripWorld).applyMatrix4(_clavInv)
  // Elbow projects naturally down-back-outward!
  _armPole.set(-0.65, -0.35, -0.75).normalize()
  solveTwoBoneIK(rig.armL.shoulder, rig.armL.elbow, rig.armL.L1, rig.armL.L2, _gripInClav, _armPole, -1, rig.armL.elbowCap)
}

/**
 * Shared procedural Knee-Driven Sprint Cycle (high forward knee drive + crisp 95° heel-fold knee bend!)
 */
function applyIKRunLegs(rig, cyc, strideLen, liftH, sprintAmt) {
  const sp = typeof sprintAmt === 'number' ? sprintAmt : (sprintAmt ? 1 : 0)
  const sL = Math.sin(cyc), cL = Math.cos(cyc)
  const sR = -sL, cR = -cL
  // Swing foot lifts cleanly with natural arc & bends knee up to ~95°!
  const liftL = Math.max(0, cL) * liftH
  const liftR = Math.max(0, cR) * liftH
  const zL = sL * strideLen
  const zR = sR * strideLen
  // Toe-off plantarflexion when trailing foot leaves the ground
  const toeL = sL < -0.25 ? -0.38 * Math.min(1, (-sL - 0.25) * 1.4) : liftL > 0.05 ? 0.15 : 0
  const toeR = sR < -0.25 ? -0.38 * Math.min(1, (-sR - 0.25) * 1.4) : liftR > 0.05 ? 0.15 : 0

  rig.pelvis.position.y = THREE.MathUtils.lerp(1.07, 1.03, sp) + Math.abs(cL) * 0.072
  rig.pelvis.rotation.z = sL * 0.065
  rig.pelvis.rotation.y = -sL * 0.16

  placeFootIK(rig, rig.legL, -0.15, liftL, zL, 0.18, toeL)
  placeFootIK(rig, rig.legR, 0.15, liftR, zR, 0.18, toeR)
}

export class HeroController {
  constructor(scene, globalUniforms, effects, audio) {
    this.scene = scene
    this.effects = effects
    this.audio = audio

    // 《绘卷水浒》 Lin Chong: Pure snow-white billowing cloak + black fur winter hat + dark indigo ribbons!
    this.rig = createHumanoidRig(globalUniforms, {
      isHero: true, heroStyle: 'linchong', hasCloak: true, defaultWeapon: 'spear',
      skin: '#deb57d', tunic: '#1e2636', robe: '#dce3ee', innerCollar: '#28324a',
      accent: '#222b42', armor: '#394254', kneeArmor: '#4c566b', cloak: '#e8eef5', pants: '#23283d',
      shin: '#cfd6e2', hat: '#1a1820', hair: '#14151c',
    })
    scene.add(this.rig.root)

    this.pos = new THREE.Vector3(0, 0, 0)
    this.vel = new THREE.Vector3()
    this.facing = Math.PI
    this.weaponId = 'staff'
    this.weaponName = '粗铁哨棒'
    this.weaponModel = 'staff'
    this.dmgMult = 0.86
    this.reachBonus = 0.0
    this.isRangedWeapon = false
    this.rangedMode = 'bow'
    this.rangedBaseDmg = 29
    this.rangedPoiseDmg = 24
    this.rangedDrawTime = 0.80
    this.rangedReloadTime = 1.55
    this.rangedRecoverTime = 0.24
    this.rangedDrawMoveMult = 0.44
    this.rangedReloadMoveMult = 0.45
    this.rangedStaminaCost = 14
    this.rangedRange = 17.5
    this.rangedArrowSpeed = 28
    this.crossbowLoaded = true
    this.rangedState = null // null | 'draw' | 'recover' | 'reload'
    this.rangedTimer = 0
    this.rangedAimDir = new THREE.Vector3(0, 0, -1)
    this.rangedReloadHalfTicked = false
    this.rangedShotNoiseTimer = 0
    this.dmgReduce = 0.05
    this.coldResist = 0.0
    this.hatVisible = false

    // MRT-safe 3D Hero Ranged Aim Sight-Line (visible only while drawing bow / aiming crossbow)
    {
      const geo = new THREE.PlaneGeometry(0.14, 1.0)
      geo.rotateX(-Math.PI * 0.5)
      geo.translate(0, 0, 0.5)
      this.rangedAimLineMat = new THREE.ShaderMaterial({
        glslVersion: THREE.GLSL3,
        transparent: true,
        depthWrite: false,
        depthTest: true,
        side: THREE.DoubleSide,
        uniforms: {
          uPassMode: globalUniforms.uPassMode,
          uTime: globalUniforms.uTime,
          uProgress: { value: 0.0 },
        },
        vertexShader: /* glsl */ `
          out vec2 vUv;
          void main() {
            vUv = uv;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: /* glsl */ `
          precision highp float;
          layout(location = 0) out vec4 fragColor;
          layout(location = 1) out vec4 fragNormal;
          uniform int uPassMode;
          uniform float uTime;
          uniform float uProgress;
          in vec2 vUv;
          void main() {
            if (uPassMode == 2 || uPassMode == 1) discard;
            float t = 1.0 - vUv.y;
            float halfW = mix(0.85, 0.42, uProgress);
            float edge = 1.0 - abs(vUv.x - 0.5) * (2.0 / max(0.25, halfW));
            float core = smoothstep(0.0, 0.82, edge);
            float fadeEnds = smoothstep(0.0, 0.06, t) * smoothstep(1.0, 0.72, t);
            float dash = mix(smoothstep(-0.1, 0.25, sin(t * 44.0 - uTime * 10.0)), 1.0, smoothstep(0.65, 0.98, uProgress));
            vec3 col = mix(vec3(0.74, 0.66, 0.34), vec3(1.18, 0.95, 0.44), uProgress);
            float alpha = core * fadeEnds * dash * mix(0.32, 0.76, uProgress);
            if (alpha < 0.04) discard;
            fragColor = vec4(col, alpha);
            fragNormal = vec4(0.5, 0.5, 1.0, 0.0);
          }
        `,
      })
      this.rangedAimLine = new THREE.Mesh(geo, this.rangedAimLineMat)
      this.rangedAimLine.position.set(0, 1.28, 0)
      this.rangedAimLine.visible = false
      this.rangedAimLine.frustumCulled = false
      this.rig.root.add(this.rangedAimLine)
    }

    this.maxHp = 100
    this.hp = 100
    this.warmth = 88
    this.stamina = 100
    this.bleeding = false
    this.bleedTick = 0
    this.carryingHeavy = false
    this.inShelter = null
    this.nearFire = false
    this.stealth = false
    this.noiseRadius = 0
    this.activeBuff = null
    this.dead = false

    this.steppedMode = true
    this.animClock = 0
    this.runPhase = 0
    this.sprintBlend = 0
    this.sprintExhausted = false
    this.staminaRegenDelay = 0
    this.stepSoundAccum = 0

    this.state = 'idle'
    this.attackIndex = 0
    this.attackTimer = 0
    this.prevCurveT = 0
    this.hasPrevBladeSample = false
    this.prevBladeBase = new THREE.Vector3()
    this.prevBladeTip = new THREE.Vector3()
    this.comboQueued = false
    this.comboResetTimer = 0
    this.hitTargetsThisSwing = new Set()
    this.dodgeTimer = 0
    this.dodgeDuration = 0.42
    this.dodgeMidDustDone = false
    this.dodgeLandDustDone = false
    this.dodgeDir = new THREE.Vector3(0, 0, -1)
    this.guardTimer = 0
    this.hurtTimer = 0
    this.hitFlash = 0
    this.cloakLag = 0
    this.cloakVel = 0
    this.consumeChannel = null
    this.blizzardSurge = false
    this.skillPose = null
    this.deathCause = null
  }

  startSkillPose(cfg) {
    if (!cfg) return
    this.consumeChannel = null
    this.cancelRangedAction()
    this.state = 'skill'
    this.skillPose = {
      skillId: cfg.skillId,
      t: 0,
      windup: cfg.windup || 0.36,
      active: cfg.active || 0.65,
      recover: cfg.recover || 0.25,
      total: (cfg.windup || 0.36) + (cfg.active || 0.65) + (cfg.recover || 0.25),
      steerSpeed: cfg.steerSpeed || 0,
      hyperArmor: Boolean(cfg.hyperArmor),
      dmgReduceBonus: cfg.dmgReduceBonus || 0,
      overrideWeapon: cfg.overrideWeapon || null,
      invisibility: Boolean(cfg.invisibility),
    }
    this.effects.resetSlashTrail()
    if (this.skillPose.overrideWeapon && this.rig.weapons[this.skillPose.overrideWeapon]) {
      for (const k of Object.keys(this.rig.weapons)) {
        this.rig.weapons[k].group.visible = k === this.skillPose.overrideWeapon
      }
    }
  }

  _endSkillPose() {
    if (!this.skillPose) return
    if (this.skillPose.overrideWeapon) {
      for (const k of Object.keys(this.rig.weapons)) {
        this.rig.weapons[k].group.visible = k === this.weaponModel
      }
    }
    this.rig.root.visible = true
    this.skillPose = null
    if (this.state === 'skill') this.state = 'idle'
    this.effects.fadeSlashTrail()
  }

  startConsumeChannel(label, duration, onComplete) {
    if (this.dead || this.state === 'hurt' || this.state === 'attack' || this.state === 'dodge') return false
    this.cancelRangedAction()
    this.consumeChannel = { label, duration, elapsed: 0, onComplete }
    return true
  }

  cancelRangedAction(onFloatingText = null, reason = null) {
    if (this.rangedAimLine) this.rangedAimLine.visible = false
    const wasBusy = Boolean(this.rangedState)
    this.rangedState = null
    this.rangedTimer = 0
    this.rangedReloadHalfTicked = false
    const bowW = this.rig?.weapons?.bow
    if (bowW) {
      if (bowW.stringMesh) bowW.stringMesh.position.z = 0.08
      if (bowW.arrowMesh) { bowW.arrowMesh.position.z = 0.42; bowW.arrowMesh.visible = true }
    }
    const xbW = this.rig?.weapons?.crossbow
    if (xbW) {
      if (xbW.stringMesh) xbW.stringMesh.position.z = this.crossbowLoaded ? 0.14 : 0.56
      if (xbW.boltMesh) xbW.boltMesh.visible = this.crossbowLoaded
    }
    if (wasBusy && reason && onFloatingText) onFloatingText(this.pos, reason, '#f0a868')
  }

  updateRangedAim(aimDir) {
    if (!aimDir || aimDir.lengthSq() <= 0.001) return
    this.rangedAimDir.copy(aimDir).setY(0).normalize()
  }

  cancelConsumeChannel(onFloatingText = null, reason = '被打断!') {
    if (!this.consumeChannel) return
    this.consumeChannel = null
    if (onFloatingText) onFloatingText(this.pos, reason, '#ff8e62')
  }

  applyEquipmentVisuals(weaponDef, armorDef, packDef) {
    if (weaponDef) {
      const prevMode = this.rangedMode
      this.weaponId = weaponDef.id || 'sabre'
      this.weaponName = weaponDef.name || '兵刃'
      this.weaponModel = weaponDef.weaponModel || 'sabre'
      this.dmgMult = weaponDef.dmgMult || 1.0
      this.reachBonus = weaponDef.reachBonus || 0.0
      this.isRangedWeapon = Boolean(weaponDef.ranged)
      this.rangedMode = weaponDef.rangedMode || (this.weaponModel === 'crossbow' ? 'crossbow' : 'bow')
      this.rangedBaseDmg = weaponDef.baseShotDmg || 29
      this.rangedPoiseDmg = weaponDef.poiseDmg || 24
      this.rangedDrawTime = weaponDef.drawTime || 0.80
      this.rangedReloadTime = weaponDef.reloadTime || 1.55
      this.rangedRecoverTime = weaponDef.recoverTime || 0.24
      this.rangedDrawMoveMult = weaponDef.drawMoveMult || 0.44
      this.rangedReloadMoveMult = weaponDef.reloadMoveMult || 0.45
      this.rangedStaminaCost = weaponDef.staminaCost || 14
      this.rangedRange = weaponDef.range || 17.5
      this.rangedArrowSpeed = weaponDef.arrowSpeed || 28
      if (this.rangedState) this.cancelRangedAction()
      if (this.isRangedWeapon && this.rangedMode === 'crossbow' && prevMode !== 'crossbow' && this.crossbowLoaded === undefined) {
        this.crossbowLoaded = true
      }
      for (const k of Object.keys(this.rig.weapons)) {
        this.rig.weapons[k].group.visible = k === this.weaponModel
      }
      const xbW = this.rig.weapons.crossbow
      if (xbW) {
        if (xbW.boltMesh) xbW.boltMesh.visible = this.crossbowLoaded
        if (xbW.stringMesh) xbW.stringMesh.position.z = this.crossbowLoaded ? 0.14 : 0.56
      }
    }
    if (armorDef) {
      this.dmgReduce = armorDef.dmgReduce || 0.05
      this.coldResist = armorDef.coldResist || 0.0
      if (armorDef.tunicColor) this.rig.tunicMat.uniforms.uBaseColor.value.set(armorDef.tunicColor)
    }
    if (packDef && this.rig.backpackMesh) {
      const sc = packDef.packScale || 0.8
      this.rig.backpackMesh.scale.setScalar(sc)
      if (packDef.packColor) this.rig.packMat.uniforms.uBaseColor.value.set(packDef.packColor)
    }
  }

  toggleHat() {
    this.hatVisible = !this.hatVisible
    if (this.rig.bambooHat) this.rig.bambooHat.visible = this.hatVisible
    return this.hatVisible
  }

  spawnAt(x, z, heightFn = getTerrainHeight) {
    this._endSkillPose()
    this.crossbowLoaded = true
    this.cancelRangedAction()
    this.pos.set(x, heightFn(x, z), z)
    this.vel.set(0, 0, 0)
    this.rig.root.position.copy(this.pos)
    this.state = 'idle'
    this.dead = false
    this.deathCause = null
    this.attackTimer = 0
    this.prevCurveT = 0
    this.dodgeTimer = 0
    this.effects.resetSlashTrail()
  }

  getComboSet() {
    const w = this.rig.weapons[this.weaponModel] || this.rig.weapons.sabre
    return w.isPolearm ? POLEARM_COMBO : SABRE_COMBO
  }

  requestAttack(aimDir = null) {
    if (this.dead || this.state === 'hurt' || this.state === 'skill' || this.state === 'dodge') return
    if (this.consumeChannel) this.consumeChannel = null

    if (this.isRangedWeapon) {
      if (this.state === 'guard') return
      if (this.rangedState === 'draw' || this.rangedState === 'reload' || this.rangedState === 'recover') return
      if (this.rangedMode === 'crossbow' && !this.crossbowLoaded) {
        this.rangedState = 'reload'
        this.rangedTimer = 0
        this.rangedReloadHalfTicked = false
        if (this.audio.playBowDraw) this.audio.playBowDraw(true)
        return
      }
      if (this.stamina < this.rangedStaminaCost) return
      if (aimDir && aimDir.lengthSq() > 0.01) {
        this.rangedAimDir.copy(aimDir).setY(0).normalize()
        this.facing = Math.atan2(this.rangedAimDir.x, this.rangedAimDir.z)
      } else {
        this.rangedAimDir.set(Math.sin(this.facing), 0, Math.cos(this.facing))
      }
      this.rangedState = 'draw'
      this.rangedTimer = 0
      if (this.audio.playBowDraw) this.audio.playBowDraw(this.rangedMode === 'crossbow')
      return
    }

    if (this.stamina < 12 && this.state !== 'attack') return
    if (this.state === 'attack') {
      const atk = this.getComboSet()[this.attackIndex]
      if (this.attackTimer >= atk.duration * 0.36) {
        this.comboQueued = true
        this.queuedAimDir = aimDir ? aimDir.clone() : null
      }
      return
    }
    this._startAttack(this.comboResetTimer > 0 ? this.attackIndex : 0, aimDir)
  }

  _startAttack(idx, aimDir = null) {
    const set = this.getComboSet()
    this.attackIndex = idx % set.length
    this.state = 'attack'
    this.attackTimer = 0
    this.prevCurveT = 0
    this.hasPrevBladeSample = false
    this.comboQueued = false
    this.queuedAimDir = null
    this.hitTargetsThisSwing.clear()
    this.stamina = Math.max(0, this.stamina - 15)
    this.effects.resetSlashTrail()
    if (aimDir && aimDir.lengthSq() > 0.01) this.facing = Math.atan2(aimDir.x, aimDir.z)
    this.audio.playWhoosh(this.attackIndex === 2 ? 0.78 : this.attackIndex === 1 ? 1.12 : 0.96)
  }

  requestDodge(moveDir) {
    if (this.dead || this.state === 'dodge' || this.state === 'hurt' || this.state === 'skill' || this.stamina < 22) return
    if (this.consumeChannel) this.consumeChannel = null
    if (this.rangedState) this.cancelRangedAction()
    this.stamina = Math.max(0, this.stamina - 24)
    this.state = 'dodge'
    this.dodgeDuration = 0.42
    this.dodgeTimer = this.dodgeDuration
    this.dodgeMidDustDone = false
    this.dodgeLandDustDone = false
    if (moveDir && moveDir.lengthSq() > 0.01) {
      this.dodgeDir.copy(moveDir).normalize()
      this.facing = Math.atan2(this.dodgeDir.x, this.dodgeDir.z)
    } else {
      this.dodgeDir.set(Math.sin(this.facing), 0, Math.cos(this.facing))
    }
    this.effects.spawnDust(this.pos.x, this.pos.y, this.pos.z, 8, '#cfd6e0')
    const surf = this.inShelter ? 'wood' : 'snow'
    if (this.audio.playRoll) this.audio.playRoll(surf)
    else this.audio.playWhoosh(1.25)
  }

  setGuarding(active) {
    if (this.dead) return
    if (active && (this.state === 'idle' || this.state === 'move' || this.state === 'guard')) {
      if (this.consumeChannel) this.consumeChannel = null
      if (this.rangedState) this.cancelRangedAction()
      if (this.state !== 'guard') this.guardTimer = 0
      this.state = 'guard'
    } else if (!active && this.state === 'guard') {
      this.state = 'idle'
    }
  }

  takeHit(rawDmg, fromPos, onParrySuccess, onFloatingText, opts = {}) {
    if (this.dead) return 'dodged'
    if (this.state === 'dodge') {
      const p = 1 - Math.max(0, this.dodgeTimer) / Math.max(0.01, this.dodgeDuration || 0.42)
      if (p <= 0.78) return 'dodged'
    }
    const isHeavy = Boolean(opts.isHeavy)
    const isArrow = Boolean(opts.isArrow)
    const toAtkX = fromPos.x - this.pos.x
    const toAtkZ = fromPos.z - this.pos.z
    const distAtk = Math.hypot(toAtkX, toAtkZ) || 1
    const fwdX = Math.sin(this.facing), fwdZ = Math.cos(this.facing)
    const frontDot = (toAtkX * fwdX + toAtkZ * fwdZ) / distAtk
    const fromFront = frontDot > 0.22
    const fromBehind = frontDot < -0.25

    if (this.consumeChannel) {
      this.cancelConsumeChannel(onFloatingText, '包扎被打断!')
    }
    if (this.rangedState === 'draw' || this.rangedState === 'reload') {
      const label = this.rangedState === 'reload' ? '上弦被打断!' : '拉弓被打断!'
      this.cancelRangedAction(onFloatingText, label)
    }

    if (this.state === 'guard' && fromFront) {
      if (this.guardTimer <= BALANCE.hero.parryWindow) {
        if (isArrow) {
          this.stamina = Math.min(100, this.stamina + 14)
          this.effects.spawnSparks(this.pos.x, this.pos.y + 1.45, this.pos.z, 18, '#fff6c2', '#e8c474')
          this.audio.playClang()
          if (onFloatingText) onFloatingText(this.pos, '拨箭格开!', '#ffe896')
          return 'parried'
        }
        this.stamina = Math.min(100, this.stamina + 28)
        this.effects.spawnSparks(this.pos.x, this.pos.y + 1.45, this.pos.z, 26, '#fff6a8', '#ff9c38')
        this.effects.spawnShockRing(this.pos.x, this.pos.y + 0.5, this.pos.z, '#ffe478', 18, 6.4)
        this.audio.playParry()
        if (onParrySuccess) onParrySuccess()
        if (onFloatingText) onFloatingText(this.pos, '弹反破招!', '#ffe878')
        return 'parried'
      }
      const guardCost = isHeavy ? 44 : isArrow ? 22 : 28
      if (this.stamina >= guardCost) {
        this.stamina = Math.max(0, this.stamina - guardCost)
        const blk = Math.max(4, Math.round(rawDmg * (isHeavy ? 0.42 : 0.30)))
        this.hp = Math.max(0, this.hp - blk)
        this.effects.spawnSparks(this.pos.x, this.pos.y + 1.35, this.pos.z, 10, '#d8e8ff', '#88b4ff')
        this.audio.playClang()
        if (onFloatingText) onFloatingText(this.pos, `格挡 -${blk}`, '#9ec4f0')
        if (this.hp <= 0) this.dead = true
        return 'blocked'
      }
      // GUARD BREAK! Holding right-click out of stamina shatters posture!
      this.stamina = 0
      this.state = 'hurt'
      this.hurtTimer = 0.92
      this.hitFlash = 1.0
      const buffRed = this.activeBuff?.dmgReduceBonus || 0
      const effReduce = Math.min(0.75, this.dmgReduce + buffRed)
      const gbDmg = Math.max(8, Math.round(rawDmg * 1.15 * (1 - effReduce)))
      this.hp = Math.max(0, this.hp - gbDmg)
      if (onFloatingText) onFloatingText(this.pos, `破防重创 -${gbDmg}!`, '#ff3a2a')
      this.effects.spawnShockRing(this.pos.x, this.pos.y + 1.0, this.pos.z, '#ff3a2a', 18, 5.2)
      this.audio.playImpact(0.6)
      if (this.hp <= 0) this.dead = true
      return 'guardBreak'
    }

    const buffRed = (this.activeBuff?.dmgReduceBonus || 0) + (this.state === 'skill' && this.skillPose ? (this.skillPose.dmgReduceBonus || 0) : 0)
    const effReduce = Math.min(0.82, this.dmgReduce + buffRed)
    const flankMult = fromBehind ? 1.30 : 1.0
    const dmg = Math.max(3, Math.round(rawDmg * flankMult * (1 - effReduce)))
    this.hp = Math.max(0, this.hp - dmg)
    const hasSkillArmor = this.state === 'skill' && this.skillPose && this.skillPose.hyperArmor
    if (!hasSkillArmor) {
      if (this.state === 'skill') this._endSkillPose()
      this.state = 'hurt'
      this.hurtTimer = isHeavy ? 0.42 : 0.28
    }
    this.hitFlash = 1.0

    const baseBleed = isArrow ? 0.48 : isHeavy ? 0.55 : 0.42
    const bleedChance = Math.max(0.10, baseBleed - this.dmgReduce * 0.62)
    if (!hasSkillArmor && rawDmg >= 15 && Math.random() < bleedChance && !this.bleeding) {
      this.bleeding = true
      if (onFloatingText) onFloatingText(this.pos, `${fromBehind ? '背袭' : ''}-${dmg} 流血!`, '#ff4848')
    } else if (onFloatingText) {
      onFloatingText(this.pos, hasSkillArmor ? `霸体 -${dmg}` : fromBehind ? `背袭 -${dmg}!` : isHeavy ? `重创 -${dmg}!` : `-${dmg}`, hasSkillArmor ? '#f2c87a' : fromBehind || isHeavy ? '#ff4a3a' : '#ff7866')
    }

    if (!hasSkillArmor) {
      const push = new THREE.Vector3().subVectors(this.pos, fromPos).setY(0)
      if (push.lengthSq() > 0.001) push.normalize()
      this.vel.copy(push).multiplyScalar(isHeavy ? 8.2 : 5.8)
    }
    this.effects.spawnSparks(this.pos.x, this.pos.y + 1.3, this.pos.z, isHeavy ? 20 : 14, '#ff543a', '#ffd098')
    this.audio.playImpact(isHeavy ? 0.68 : 0.88)
    if (this.hp <= 0) {
      this.dead = true
      this.deathCause = fromBehind ? '遭敌背袭重创阵亡' : isArrow ? '中箭身亡' : '力战重伤阵亡'
      this._endSkillPose()
    }
    return 'hit'
  }

  _fireRangedArrow(world, enemies, callbacks, arrowSys) {
    const dir = this.rangedAimDir.lengthSq() > 0.001
      ? this.rangedAimDir.clone().setY(0).normalize()
      : new THREE.Vector3(Math.sin(this.facing), 0, Math.cos(this.facing))
    this.facing = Math.atan2(dir.x, dir.z)
    const isCrossbow = this.rangedMode === 'crossbow'
    const buffDmg = this.activeBuff ? this.activeBuff.dmgMult : 1.0
    const totalDmg = Math.max(8, Math.round(this.rangedBaseDmg * this.dmgMult * buffDmg * BALANCE.hero.baseDamageMult))
    const origin = new THREE.Vector3(this.pos.x + dir.x * 0.72, this.pos.y + 1.38, this.pos.z + dir.z * 0.72)

    if (arrowSys) {
      arrowSys.spawnArrow(origin, dir, totalDmg, 'hero', this.pos, null, {
        speed: this.rangedArrowSpeed,
        range: this.rangedRange,
        poiseDmg: this.rangedPoiseDmg,
        heavy: isCrossbow,
        stealthShot: this.stealth,
        isCrossbow,
      })
    }
    this.effects.spawnSparks(origin.x, origin.y, origin.z, isCrossbow ? 10 : 6, '#fff0b2', isCrossbow ? '#e88b3a' : '#d6c89a')
    if (this.audio.playBowShot) this.audio.playBowShot(isCrossbow)
    this.rangedShotNoiseTimer = 0.45
    if (callbacks?.onHeroRangedFired) callbacks.onHeroRangedFired(isCrossbow)
  }

  update(dt, moveInput, sprinting, stealthInput, world, enemies, callbacks, mood = null, arrowSys = null) {
    if (this.dead) {
      if (this.rangedAimLine) this.rangedAimLine.visible = false
      // Dramatic collapse onto the snow during defeat slow-mo transition!
      this.deadFallT = Math.min(1, (this.deadFallT || 0) + dt * 2.4)
      const k = 1 - Math.pow(1 - this.deadFallT, 3)
      this.rig.root.position.set(this.pos.x, this.pos.y - k * 0.42, this.pos.z)
      this.rig.root.rotation.set(k * 1.18, this.facing, k * 0.18)
      return
    }
    this.deadFallT = 0
    this.animClock += dt
    this.hitFlash = Math.max(0, this.hitFlash - dt * 6.0)
    this.rig.setHitFlash(this.hitFlash)
    this.comboResetTimer = Math.max(0, this.comboResetTimer - dt)

    if (this.activeBuff) {
      this.activeBuff.remaining -= dt
      if (this.activeBuff.remaining <= 0) this.activeBuff = null
    }

    if (this.consumeChannel) {
      this.consumeChannel.elapsed += dt
      if (this.consumeChannel.elapsed >= this.consumeChannel.duration) {
        const done = this.consumeChannel.onComplete
        this.consumeChannel = null
        if (done) done()
      }
    }

    const isMoving = moveInput.lengthSq() > 0.04
    const inSafeHub = Boolean(world && (world.isCamp || world.isBlackMarket))
    if (inSafeHub) {
      this.stamina = 100
      this.sprintExhausted = false
      this.staminaRegenDelay = 0
    } else {
      // Hysteresis prevents 30Hz sprint<->walk thrashing when stamina hits bottom while holding Shift!
      if (this.sprintExhausted) {
        if (this.stamina >= 24 || (!sprinting && this.stamina >= 12)) this.sprintExhausted = false
      } else if (this.stamina <= 0.5) {
        this.sprintExhausted = true
      }
    }
    const isRangedSlow = this.isRangedWeapon && (this.rangedState === 'draw' || this.rangedState === 'reload')
    const canSprintState = this.state === 'move' || this.state === 'idle'
    const actualSprint = !stealthInput && !this.consumeChannel && !isRangedSlow && sprinting && isMoving && !this.sprintExhausted && this.stamina > 0.5 && canSprintState
    this.stealth = Boolean(stealthInput) && !actualSprint && this.state !== 'attack' && this.state !== 'dodge'
    if (this.rangedShotNoiseTimer > 0) this.rangedShotNoiseTimer = Math.max(0, this.rangedShotNoiseTimer - dt)

    // Streamlined Water Margin Survival: 「气血 + 寒意」(Blizzard Surge truly bites!)
    this.inShelter = world.isPointInShelter ? world.isPointInShelter(this.pos.x, this.pos.z) : null
    const fireHeat = world.getWarmthBoostAt ? world.getWarmthBoostAt(this.pos.x, this.pos.z) : 0
    this.nearFire = fireHeat > 1.2
    const surgeMult = this.blizzardSurge ? 2.15 : 1.0
    const envChill = (mood && mood.chillRate ? mood.chillRate : 0.72) * BALANCE.hero.chillDrainMult * surgeMult * (1 - this.coldResist) * (this.inShelter ? 0.22 : 1.0)
    const warmthDelta = fireHeat > 0 ? fireHeat : (this.inShelter ? 0.52 - envChill : -envChill)
    this.warmth = Math.max(0, Math.min(100, this.warmth + warmthDelta * dt))

    // Campfire warms you up & stabilizes up to 65% HP (NEVER replaces real bandages/salves!)
    if (this.warmth >= 55 && !this.bleeding && this.nearFire && this.hp < this.maxHp * 0.65) {
      this.hp = Math.min(this.maxHp * 0.65, this.hp + 1.6 * dt)
    }
    if (this.warmth <= 12.0) {
      this.hp = Math.max(0, this.hp - 5.2 * dt)
      if (this.hp <= 0) { this.dead = true; this.deathCause = '严寒失温冻毙（需烤炭火或饮酒暖身）' }
    }
    if (this.bleeding) {
      this.hp = Math.max(0, this.hp - 4.8 * dt)
      this.bleedTick += dt
      if (this.bleedTick > 0.58) {
        this.bleedTick = 0
        this.effects.spawnDust(this.pos.x, this.pos.y + 0.55, this.pos.z, 3, '#b51c1c')
      }
      if (this.hp <= 0) { this.dead = true; this.deathCause = '重伤流血过多力竭（需用金创药/绷带止血）' }
    }

    if (!inSafeHub) {
      if (actualSprint) {
        this.stamina = Math.max(0, this.stamina - 26 * BALANCE.hero.staminaDrainMult * dt)
        this.staminaRegenDelay = 0.28
        if (this.stamina <= 0.5) this.sprintExhausted = true
      } else if (this.state !== 'attack' && this.state !== 'dodge' && this.state !== 'guard' && this.rangedState !== 'draw') {
        if (this.staminaRegenDelay > 0) {
          this.staminaRegenDelay = Math.max(0, this.staminaRegenDelay - dt)
        } else {
          const coldPenalty = this.warmth < 25 ? 0.52 : 1.0
          this.stamina = Math.min(100, this.stamina + 25 * coldPenalty * dt)
        }
      }
    }

    // Advance Ranged Draw / Aim / Crossbow Crank-Reload State Machine
    if (this.isRangedWeapon && this.rangedState) {
      if (this.state === 'hurt' || this.state === 'dodge' || this.state === 'skill' || this.state === 'guard') {
        this.cancelRangedAction()
      } else if (this.rangedState === 'draw') {
        this.rangedTimer += dt
        const desiredYaw = Math.atan2(this.rangedAimDir.x, this.rangedAimDir.z)
        let dYaw = desiredYaw - this.facing
        while (dYaw > Math.PI) dYaw -= Math.PI * 2
        while (dYaw < -Math.PI) dYaw += Math.PI * 2
        this.facing += dYaw * Math.min(1, dt * 18)
        const prog = Math.min(1, this.rangedTimer / Math.max(0.05, this.rangedDrawTime))
        if (this.rangedAimLine) {
          this.rangedAimLine.visible = true
          const rayLen = Math.min(this.rangedRange, 15.5)
          this.rangedAimLine.scale.set(1, 1, rayLen)
          this.rangedAimLineMat.uniforms.uProgress.value = prog
        }
        if (this.rangedTimer >= this.rangedDrawTime) {
          if (this.rangedAimLine) this.rangedAimLine.visible = false
          this.stamina = Math.max(0, this.stamina - this.rangedStaminaCost)
          this.staminaRegenDelay = 0.42
          this._fireRangedArrow(world, enemies, callbacks, arrowSys)
          if (this.rangedMode === 'crossbow') {
            this.crossbowLoaded = false
            this.rangedState = 'reload'
            this.rangedTimer = 0
            this.rangedReloadHalfTicked = false
          } else {
            this.rangedState = 'recover'
            this.rangedTimer = 0
          }
        }
      } else if (this.rangedState === 'reload') {
        if (this.rangedAimLine) this.rangedAimLine.visible = false
        this.rangedTimer += dt
        if (!this.rangedReloadHalfTicked && this.rangedTimer >= this.rangedReloadTime * 0.48) {
          this.rangedReloadHalfTicked = true
          if (this.audio.playCrossbowReloadTick) this.audio.playCrossbowReloadTick(false)
        }
        if (this.rangedTimer >= this.rangedReloadTime) {
          this.crossbowLoaded = true
          this.rangedState = null
          this.rangedTimer = 0
          this.rangedReloadHalfTicked = false
          if (this.audio.playCrossbowReloadTick) this.audio.playCrossbowReloadTick(true)
          if (callbacks?.onFloatingText) callbacks.onFloatingText(this.pos, '弩弦已上', '#9ee0b8')
        }
      } else if (this.rangedState === 'recover') {
        if (this.rangedAimLine) this.rangedAimLine.visible = false
        this.rangedTimer += dt
        if (this.rangedTimer >= this.rangedRecoverTime) {
          this.rangedState = null
          this.rangedTimer = 0
        }
      }
    } else if (this.rangedAimLine && this.rangedAimLine.visible) {
      this.rangedAimLine.visible = false
    }

    // Dynamic Noise Radius (quiet walking won't wake enemies from behind; sprinting/fighting/shooting draws investigation!)
    const heavyNoise = this.carryingHeavy && isMoving ? 2.4 : 0
    const shotNoise = this.rangedShotNoiseTimer > 0 ? (this.rangedMode === 'crossbow' ? 12.8 : 10.2) : 0
    this.noiseRadius = Math.max(
      shotNoise,
      (this.state === 'attack' ? 11.5 : actualSprint ? 9.5 : isMoving ? (this.stealth ? 1.2 : 3.2) : 0.5) + heavyNoise,
    )

    const speedBuff = this.activeBuff ? this.activeBuff.speedMult : 1.0
    const coldSpeed = this.warmth < 20 ? 0.78 : 1.0
    const heavySpeed = this.carryingHeavy ? BALANCE.hero.heavySlowFactor : 1.0
    const channelSpeed = this.consumeChannel ? 0.48 : 1.0
    const rangedSpeed = this.rangedState === 'draw'
      ? this.rangedDrawMoveMult
      : this.rangedState === 'reload'
        ? this.rangedReloadMoveMult
        : this.rangedState === 'recover'
          ? 0.65
          : 1.0

    if (this.state === 'skill' && this.skillPose) {
      const sp = this.skillPose
      sp.t += dt
      const inActive = sp.t >= sp.windup && sp.t < sp.windup + sp.active
      if (inActive && sp.steerSpeed > 0 && isMoving) {
        this.vel.x = THREE.MathUtils.lerp(this.vel.x, moveInput.x * sp.steerSpeed, Math.min(1, dt * 10))
        this.vel.z = THREE.MathUtils.lerp(this.vel.z, moveInput.z * sp.steerSpeed, Math.min(1, dt * 10))
      } else {
        this.vel.multiplyScalar(Math.max(0, 1 - dt * 12))
      }
      if (sp.t >= sp.total) this._endSkillPose()
    } else if (this.state === 'dodge') {
      this.dodgeTimer -= dt
      const dur = this.dodgeDuration || 0.42
      const p = Math.max(0, Math.min(1, 1 - this.dodgeTimer / dur))
      // Authentic combat roll velocity envelope: explosive dive -> sustained tuck roll -> grounded stand-up brake
      const rollSpeed = p < 0.16
        ? THREE.MathUtils.lerp(7.5, 10.8, p / 0.16)
        : p < 0.72
          ? THREE.MathUtils.lerp(10.8, 8.2, (p - 0.16) / 0.56)
          : THREE.MathUtils.lerp(8.2, 2.4, (p - 0.72) / 0.28)
      this.vel.copy(this.dodgeDir).multiplyScalar(rollSpeed * speedBuff)
      if (!this.dodgeMidDustDone && p >= 0.34) {
        this.dodgeMidDustDone = true
        this.effects.spawnDust(this.pos.x, this.pos.y + 0.08, this.pos.z, 10, '#dce4ee')
      }
      if (!this.dodgeLandDustDone && p >= 0.80) {
        this.dodgeLandDustDone = true
        this.effects.spawnDust(this.pos.x, this.pos.y, this.pos.z, 4, '#c4ccd6')
      }
      if (this.dodgeTimer <= 0) this.state = 'idle'
    } else if (this.state === 'hurt') {
      this.hurtTimer -= dt
      this.vel.multiplyScalar(Math.max(0, 1 - dt * 10))
      if (this.hurtTimer <= 0) this.state = 'idle'
    } else if (this.state === 'guard') {
      this.guardTimer += dt
      this.vel.multiplyScalar(Math.max(0, 1 - dt * 14))
    } else if (this.state === 'attack') {
      const set = this.getComboSet()
      const atk = set[this.attackIndex]
      this.attackTimer += dt
      const p = Math.min(1, this.attackTimer / atk.duration)
      if (p >= atk.windupEnd && p <= atk.activeEnd) {
        const activeT = (p - atk.windupEnd) / (atk.activeEnd - atk.windupEnd)
        const fwdX = Math.sin(this.facing), fwdZ = Math.cos(this.facing)
        // Proximity lunge brake: NEVER lunge past/through a nearby enemy onto their backside!
        const wObj = this.rig.weapons[this.weaponModel] || this.rig.weapons.sabre
        const stopDist = wObj && wObj.isPolearm ? 1.85 : 1.38
        const rampSpan = 1.55
        let minGap = rampSpan
        if (enemies && enemies.length) {
          for (const en of enemies) {
            if (en.dead) continue
            const dx = en.pos.x - this.pos.x, dz = en.pos.z - this.pos.z
            const dist = Math.hypot(dx, dz)
            if (dist > stopDist + rampSpan) continue
            const fwdProj = dx * fwdX + dz * fwdZ
            const latDist = Math.abs(dx * fwdZ - dz * fwdX)
            if ((fwdProj > -0.25 && latDist < 1.35) || dist < 1.35) {
              minGap = Math.min(minGap, Math.max(0, dist - stopDist))
            }
          }
        }
        let lungeScale = minGap <= 0.02 ? 0.0 : Math.min(1.0, minGap / rampSpan)
        if (this.hitTargetsThisSwing.size > 0) lungeScale *= 0.12
        if (lungeScale > 0.01) {
          this.vel.set(fwdX, 0, fwdZ).multiplyScalar(atk.lungeSpeed * lungeScale * Math.sin(activeT * Math.PI))
        } else {
          this.vel.multiplyScalar(Math.max(0, 1 - dt * 18))
        }
        this._checkCombatHits(atk, world, enemies, callbacks)
      } else {
        this.vel.multiplyScalar(Math.max(0, 1 - dt * 14))
      }
      if (this.attackTimer >= atk.duration) {
        if (this.comboQueued) {
          // Re-lock onto nearest nearby enemy first during combo follow-up; fall back to queued mouse/move aim
          let followDir = null
          let bestD = 5.4
          if (enemies && enemies.length) {
            for (const en of enemies) {
              if (en.dead || (en.neutralShopGuard && en.alertState !== 'combat')) continue
              const dx = en.pos.x - this.pos.x, dz = en.pos.z - this.pos.z
              const d = Math.hypot(dx, dz)
              if (d > 0.01 && d <= bestD) { bestD = d; followDir = new THREE.Vector3(dx / d, 0, dz / d) }
            }
          }
          if (!followDir) followDir = this.queuedAimDir || (moveInput.lengthSq() > 0.01 ? moveInput : null)
          this._startAttack(this.attackIndex + 1, followDir)
        } else {
          this.state = 'idle'
          this.attackIndex = (this.attackIndex + 1) % set.length
          this.comboResetTimer = 0.65
          this.effects.fadeSlashTrail()
        }
      }
    } else if (isMoving) {
      this.state = 'move'
      const baseSpeed = this.stealth ? BALANCE.hero.stealthSpeed : actualSprint ? BALANCE.hero.sprintSpeed : BALANCE.hero.walkSpeed
      const runSpeed = baseSpeed * speedBuff * coldSpeed * heavySpeed * channelSpeed * rangedSpeed
      this.vel.x = THREE.MathUtils.lerp(this.vel.x, moveInput.x * runSpeed, Math.min(1, dt * 15))
      this.vel.z = THREE.MathUtils.lerp(this.vel.z, moveInput.z * runSpeed, Math.min(1, dt * 15))
      if (this.rangedState !== 'draw') {
        const desiredYaw = Math.atan2(moveInput.x, moveInput.z)
        let diff = desiredYaw - this.facing
        while (diff > Math.PI) diff -= Math.PI * 2
        while (diff < -Math.PI) diff += Math.PI * 2
        this.facing += diff * Math.min(1, dt * 16)
        while (this.facing > Math.PI) this.facing -= Math.PI * 2
        while (this.facing < -Math.PI) this.facing += Math.PI * 2
      }

      this.stepSoundAccum += dt * (actualSprint ? 1.36 : (this.stealth || isRangedSlow) ? 0.68 : 1.0)
      if (this.stepSoundAccum >= 0.42) {
        this.stepSoundAccum = 0
        if (!this.stealth) this.effects.spawnDust(this.pos.x, this.pos.y, this.pos.z, 2, '#b9c0c8')
        const stepSurface = this.inShelter ? 'wood' : (world && world.isUrban ? 'stone' : 'snow')
        this.audio.playFootstep(this.stealth, stepSurface)
      }
    } else {
      this.state = 'idle'
      this.vel.multiplyScalar(Math.max(0, 1 - dt * 14))
    }

    const res = world.resolveCollision(this.pos.x + this.vel.x * dt, this.pos.z + this.vel.z * dt, 0.46)
    this.pos.x = res.x
    this.pos.z = res.z

    // Solid body separation vs living enemies (prevents phasing through enemies onto their back; dodge roll passes cleanly!)
    if (this.state !== 'dodge' && enemies && enemies.length) {
      let pushed = false
      for (const en of enemies) {
        if (en.dead) continue
        const minSep = en.tier === 'boss' ? 1.08 : 0.96
        const dx = this.pos.x - en.pos.x, dz = this.pos.z - en.pos.z
        const d = Math.hypot(dx, dz)
        if (d < minSep) {
          const nx = d > 0.001 ? dx / d : -Math.sin(this.facing)
          const nz = d > 0.001 ? dz / d : -Math.cos(this.facing)
          this.pos.x = en.pos.x + nx * minSep
          this.pos.z = en.pos.z + nz * minSep
          const vDot = this.vel.x * nx + this.vel.z * nz
          if (vDot < 0) { this.vel.x -= nx * vDot; this.vel.z -= nz * vDot }
          pushed = true
        }
      }
      if (pushed) {
        const clamped = world.resolveCollision(this.pos.x, this.pos.z, 0.46)
        this.pos.x = clamped.x; this.pos.z = clamped.z
      }
    }

    const hFn = world.getTerrainHeight || getTerrainHeight
    this.pos.y = THREE.MathUtils.lerp(this.pos.y, hFn(this.pos.x, this.pos.z) + (world.isPointInShelter && world.isPointInShelter(this.pos.x, this.pos.z) ? 0.24 : 0), Math.min(1, dt * 22))

    const horizSpeed = Math.hypot(this.vel.x, this.vel.z)
    // Smoothly blend sprint intensity & continuously integrate runPhase (ZERO phase jumps when speed/sprint changes!)
    const targetSprintBlend = actualSprint && horizSpeed > 4.2 ? 1.0 : 0.0
    this.sprintBlend = THREE.MathUtils.lerp(this.sprintBlend, targetSprintBlend, Math.min(1, dt * 8.5))
    if (this.state === 'move' && horizSpeed > 0.35) {
      const freq = this.stealth ? 6.8 : THREE.MathUtils.lerp(9.2, 11.0, this.sprintBlend)
      const speedScale = Math.min(1.15, Math.max(0.55, horizSpeed / (this.stealth ? 3.9 : THREE.MathUtils.lerp(5.9, 8.8, this.sprintBlend))))
      this.runPhase = (this.runPhase + dt * freq * speedScale) % (Math.PI * 2)
    }
    const targetLag = Math.min(1.05, horizSpeed * 0.1 + (this.state === 'attack' ? 0.55 : 0) + (this.state === 'dodge' ? 0.85 : 0))
    this.cloakVel += ((targetLag - this.cloakLag) * 42 - this.cloakVel * 7.6) * dt
    this.cloakLag += this.cloakVel * dt

    this.rig.root.position.copy(this.pos)
    if (this.state === 'skill' && this.skillPose && this.skillPose.skillId === 'likui_whirlwind_axe') {
      const sp = this.skillPose
      const a = sp.t < sp.windup ? 0 : Math.min(1, (sp.t - sp.windup) / Math.max(0.01, sp.active * 0.86))
      this.rig.root.rotation.y = this.facing + a * Math.PI * 9.0
    } else {
      this.rig.root.rotation.y = this.facing
    }
    this._applySteppedPose(horizSpeed)
  }

  _checkCombatHits(atk, world, enemies, callbacks) {
    const fwd = new THREE.Vector3(Math.sin(this.facing), 0, Math.cos(this.facing))
    const buffDmg = this.activeBuff ? this.activeBuff.dmgMult : 1.0
    const baseDmg = atk.damage * this.dmgMult * buffDmg * BALANCE.hero.baseDamageMult
    const totalReach = atk.reach + this.reachBonus

    for (const enemy of enemies) {
      if (enemy.dead || this.hitTargetsThisSwing.has(enemy.id)) continue
      const toE = new THREE.Vector3(enemy.pos.x - this.pos.x, 0, enemy.pos.z - this.pos.z)
      const dist = toE.length()
      if (dist <= totalReach + 0.40) {
        const dirDot = dist > 0.01 ? toE.clone().divideScalar(dist).dot(fwd) : 1
        if (dirDot > -0.10 || dist < 1.45) {
          this.hitTargetsThisSwing.add(enemy.id)
          const isParryExec = enemy.exposedTimer > 0
          // True Stealth Backstab ONLY: must be asleep OR sneaking behind an unaware guard!
          const eFwdX = Math.sin(enemy.facing), eFwdZ = Math.cos(enemy.facing)
          const fromBehind = dist > 0.01 ? (((this.pos.x - enemy.pos.x) * eFwdX + (this.pos.z - enemy.pos.z) * eFwdZ) / dist) < 0.28 : true
          const isAmbush = !isParryExec && (enemy.sleepTimer > 0 || (this.stealth && enemy.alertState !== 'combat' && fromBehind))
          const mult = isParryExec
            ? BALANCE.hero.parryExecuteMult
            : isAmbush
              ? BALANCE.hero.ambushMult
              : 1.0
          if (isParryExec) enemy.exposedTimer = 0
          if (enemy.sleepTimer > 0) enemy.sleepTimer = 0
          const totalDmg = Math.max(4, Math.round(baseDmg * mult))
          const poiseDmg = (isParryExec || isAmbush) ? 999 : this.attackIndex === 2 ? 72 : this.weaponModel === 'halberd' ? 42 : 24
          const wasHyperArmored = enemy.state === 'windup' || enemy.state === 'strike'
          const hitRes = enemy.takeDamage(totalDmg, this.pos, this.attackIndex === 2 || isAmbush || isParryExec, poiseDmg, enemies)
          const killed = hitRes === true
          this.effects.spawnSparks(enemy.pos.x, enemy.pos.y + 1.35, enemy.pos.z, isParryExec ? 28 : this.attackIndex === 2 || isAmbush ? 22 : 14, isParryExec ? '#fff098' : atk.trailColor, '#ff6528')
          if (isParryExec) {
            this.effects.spawnShockRing(enemy.pos.x, enemy.pos.y + 0.7, enemy.pos.z, '#ffda66', 20, 6.0)
            this.audio.playParry()
          } else {
            this.audio.playImpact(this.attackIndex === 2 ? 0.72 : 1.0)
          }
          if (callbacks.onFloatingText) {
            const poweredThrough = !killed && wasHyperArmored && (enemy.state === 'windup' || enemy.state === 'strike')
            const label = isParryExec
              ? `弹反处决 ${totalDmg}!`
              : isAmbush
                ? `潜行背刺 ${totalDmg}!`
                : poweredThrough
                  ? `${totalDmg} (霸体!)`
                  : `${totalDmg}`
            const col = isParryExec ? '#ffea75' : isAmbush ? '#f0c45a' : poweredThrough ? '#ff9068' : this.attackIndex === 2 ? '#ffae44' : '#f2ead8'
            callbacks.onFloatingText(enemy.pos, label, col)
          }
          if (callbacks.onHitStop) callbacks.onHitStop(isParryExec ? 0.095 : this.attackIndex === 2 || isAmbush ? 0.075 : 0.036, isParryExec ? 0.36 : this.attackIndex === 2 ? 0.28 : 0.12)
          if (killed && callbacks.onEnemyKilled) callbacks.onEnemyKilled(enemy)
        }
      }
    }

    for (const jar of world.breakables) {
      if (jar.broken || this.hitTargetsThisSwing.has(jar.id)) continue
      if (Math.hypot(jar.x - this.pos.x, jar.z - this.pos.z) <= totalReach + 0.35) {
        this.hitTargetsThisSwing.add(jar.id)
        jar.broken = true
        jar.mesh.visible = false
        this.effects.spawnCeramicShards(jar.x, jar.y, jar.z)
        this.audio.playJarBreak()
        if (callbacks.onJarBroken) callbacks.onJarBroken(jar)
      }
    }

    if (callbacks.onCheckNpcHits) {
      callbacks.onCheckNpcHits(this.pos, fwd, totalReach, this.hitTargetsThisSwing, this.attackIndex === 2)
    }
  }

  _applySteppedPose(horizSpeed) {
    const t = this.steppedMode ? Math.floor(this.animClock * 12) / 12 : this.animClock
    const rig = this.rig
    const weaponObj = rig.weapons[this.weaponModel] || rig.weapons.sabre
    const isPolearm = weaponObj.isPolearm

    // Reset spine, clavicles, wrists, skirts
    rig.pelvis.position.set(0, 1.12, 0); rig.pelvis.rotation.set(0, 0, 0)
    rig.spine.rotation.set(0, 0, 0); rig.torso.rotation.set(0, 0, 0)
    rig.neck.rotation.set(0, 0, 0); rig.head.rotation.set(0, 0, 0)
    rig.armL.clavicle.rotation.set(0, 0, 0); rig.armR.clavicle.rotation.set(0, 0, 0)
    rig.armL.shoulder.rotation.set(0, 0, 0); rig.armL.elbow.rotation.set(0, 0, 0); rig.armL.elbowCap.rotation.set(0, 0, 0); rig.armL.wrist.rotation.set(0, 0, 0)
    rig.armR.shoulder.rotation.set(0, 0, 0); rig.armR.elbow.rotation.set(0, 0, 0); rig.armR.elbowCap.rotation.set(0, 0, 0); rig.armR.wrist.rotation.set(0, 0, 0)
    rig.weaponSocket.rotation.set(0, 0, 0)
    rig.skirtF.rotation.set(0, 0, 0); rig.skirtB.rotation.set(0, 0, 0)

    let gripPolearmTwoHand = false

    if (this.state === 'skill' && this.skillPose) {
      const sp = this.skillPose
      const wP = Math.min(1, sp.t / Math.max(0.01, sp.windup))
      const aP = sp.t <= sp.windup ? 0 : Math.min(1, (sp.t - sp.windup) / Math.max(0.01, sp.active))
      const rP = sp.t <= sp.windup + sp.active ? 0 : Math.min(1, (sp.t - sp.windup - sp.active) / Math.max(0.01, sp.recover))
      const activeWeaponKey = sp.overrideWeapon || this.weaponModel
      const actW = rig.weapons[activeWeaponKey] || weaponObj
      const sid = sp.skillId

      if (sid === 'basic_snow_slash') {
        // 林冲·孤鸿破雪斩: Coiled Low Spear Crouch -> Lightning Thrust -> Wide 210° Moon Crescent Sweep!
        if (sp.t < sp.windup) {
          rig.pelvis.position.y = 1.06 - 0.22 * wP
          rig.spine.rotation.set(0.16 * wP, -0.58 * wP, 0)
          rig.torso.rotation.set(0.12 * wP, -0.62 * wP, 0)
          rig.head.rotation.y = 0.82 * wP
          placeFootIK(rig, rig.legL, -0.26, 0, 0.44 * wP + 0.16, 0.34, 0)
          placeFootIK(rig, rig.legR, 0.28, 0, -0.52 * wP - 0.14, 0.24, -0.18 * wP)
          const pt = new THREE.Vector3(0.68, 1.06, -1.25 * wP + 0.4)
          aimRightArmAndWeapon(rig, actW, pt, new THREE.Vector3(0, 0, 1), true, 0)
          if (actW.isPolearm) gripPolearmTwoHand = true
        } else if (sp.t < sp.windup + sp.active) {
          if (aP < 0.44) {
            // Beat 1: Piercing Frost Spear Thrust!
            const k = aP / 0.44
            const snap = 1 - Math.pow(1 - k, 3)
            rig.pelvis.position.y = 0.86 + 0.06 * snap
            rig.spine.rotation.set(0.28, THREE.MathUtils.lerp(-0.55, 0.25, snap), 0)
            rig.torso.rotation.set(0.22, THREE.MathUtils.lerp(-0.6, 0.35, snap), 0)
            placeFootIK(rig, rig.legL, -0.24, 0, 0.64, 0.34, 0)
            placeFootIK(rig, rig.legR, 0.26, 0, -0.66, 0.22, -0.25)
            const pt = new THREE.Vector3(0.08, 1.26, THREE.MathUtils.lerp(-0.6, 3.85, snap))
            aimRightArmAndWeapon(rig, actW, pt, new THREE.Vector3(0, 0, 1), true, snap)
          } else {
            // Beat 2: Wide 210° Sweeping Snow Crescent!
            const k = (aP - 0.44) / 0.56
            const sw = 1 - Math.pow(1 - k, 2.6)
            const ang = THREE.MathUtils.lerp(1.75, -1.85, sw)
            rig.pelvis.position.y = 0.90
            rig.spine.rotation.set(0.16, THREE.MathUtils.lerp(-0.55, 0.72, sw), 0)
            rig.torso.rotation.set(0.14, THREE.MathUtils.lerp(-0.65, 0.82, sw), 0)
            placeFootIK(rig, rig.legL, -0.28, 0, 0.52, 0.36, 0)
            placeFootIK(rig, rig.legR, 0.30, 0, -0.54, 0.28, 0)
            const pt = new THREE.Vector3(Math.sin(ang) * 2.8, 1.28, Math.cos(ang) * 2.8)
            const tan = new THREE.Vector3(-Math.cos(ang), 0, Math.sin(ang))
            aimRightArmAndWeapon(rig, actW, pt, tan, false, sw)
          }
          if (actW.isPolearm) gripPolearmTwoHand = true
        } else {
          rig.pelvis.position.y = THREE.MathUtils.lerp(0.92, 1.08, rP)
          rig.spine.rotation.y = 0.55 * (1 - rP); rig.torso.rotation.y = 0.65 * (1 - rP)
          placeFootIK(rig, rig.legL, -0.24, 0, 0.42 * (1 - rP) + 0.14, 0.3, 0)
          placeFootIK(rig, rig.legR, 0.24, 0, -0.40 * (1 - rP) - 0.14, 0.25, 0)
          aimRightArmAndWeapon(rig, actW, new THREE.Vector3(-1.4, 1.22, 1.6), new THREE.Vector3(-1, 0, 0.4), false, 1)
          if (actW.isPolearm) gripPolearmTwoHand = true
        }
      } else if (sid === 'shixiu_triple_cleave') {
        // 石秀·拼命三叠斩: Berserker Lean -> Slash 1 -> Cross Slash 2 -> Airborne Overhead Slam 3!
        if (sp.t < sp.windup) {
          rig.pelvis.position.y = 1.04 - 0.22 * wP
          rig.spine.rotation.set(0.28 * wP, -0.78 * wP, -0.14 * wP)
          rig.torso.rotation.set(0.22 * wP, -0.72 * wP, 0)
          rig.head.rotation.y = 0.95 * wP
          placeFootIK(rig, rig.legL, -0.28, 0, 0.48, 0.36, 0)
          placeFootIK(rig, rig.legR, 0.30, 0, -0.54, 0.26, -0.2)
          aimRightArmAndWeapon(rig, actW, new THREE.Vector3(1.9, 1.65, -0.9), new THREE.Vector3(-0.3, -0.2, 1), false, 0)
        } else if (sp.t < sp.windup + sp.active) {
          if (aP < 0.32) {
            const k = 1 - Math.pow(1 - aP / 0.32, 2.5)
            rig.pelvis.position.y = 0.88
            rig.spine.rotation.y = THREE.MathUtils.lerp(-0.7, 0.72, k)
            rig.torso.rotation.y = THREE.MathUtils.lerp(-0.75, 0.78, k)
            placeFootIK(rig, rig.legL, -0.26, 0, 0.56, 0.35, 0)
            placeFootIK(rig, rig.legR, 0.28, 0, -0.56, 0.24, 0)
            const ang = THREE.MathUtils.lerp(1.5, -1.5, k)
            aimRightArmAndWeapon(rig, actW, new THREE.Vector3(Math.sin(ang) * 2.2, 1.0 + k * 0.5, Math.cos(ang) * 2.2), new THREE.Vector3(-1, 0.3, 0), false, k)
          } else if (aP < 0.64) {
            const k = 1 - Math.pow(1 - (aP - 0.32) / 0.32, 2.5)
            rig.pelvis.position.y = 0.90
            rig.spine.rotation.y = THREE.MathUtils.lerp(0.72, -0.75, k)
            rig.torso.rotation.y = THREE.MathUtils.lerp(0.78, -0.80, k)
            placeFootIK(rig, rig.legL, -0.26, 0, 0.54, 0.35, 0)
            placeFootIK(rig, rig.legR, 0.28, 0, -0.54, 0.24, 0)
            const ang = THREE.MathUtils.lerp(-1.55, 1.55, k)
            aimRightArmAndWeapon(rig, actW, new THREE.Vector3(Math.sin(ang) * 2.3, 1.65 - k * 0.55, Math.cos(ang) * 2.2), new THREE.Vector3(1, -0.35, 0), false, k)
          } else {
            // Beat 3: Dramatic Airborne Overhead Blood-Lotus Slam!
            const k = (aP - 0.64) / 0.36
            const jump = Math.sin(Math.min(1, k * 1.15) * Math.PI)
            rig.pelvis.position.y = 0.92 + jump * 0.72
            rig.spine.rotation.set(THREE.MathUtils.lerp(-0.35, 0.52, k), 0, 0)
            rig.torso.rotation.set(THREE.MathUtils.lerp(-0.38, 0.45, k), 0, 0)
            placeFootIK(rig, rig.legL, -0.26, jump * 0.38, 0.42, 0.34, 0)
            placeFootIK(rig, rig.legR, 0.26, jump * 0.52, -0.46, 0.28, -0.25)
            const yBlade = THREE.MathUtils.lerp(2.95, 0.45, Math.pow(k, 2.2))
            const zBlade = THREE.MathUtils.lerp(-0.4, 2.65, Math.pow(k, 1.7))
            aimRightArmAndWeapon(rig, actW, new THREE.Vector3(0.08, yBlade, zBlade), new THREE.Vector3(0, -1, 0.4), false, k)
          }
          rig.armL.shoulder.rotation.set(-0.5, 0.3, 0.65); rig.armL.elbow.rotation.x = -0.65
        } else {
          rig.pelvis.position.y = THREE.MathUtils.lerp(0.84, 1.08, rP)
          rig.spine.rotation.x = 0.42 * (1 - rP)
          placeFootIK(rig, rig.legL, -0.26, 0, 0.48, 0.32, 0)
          placeFootIK(rig, rig.legR, 0.26, 0, -0.46, 0.26, 0)
          aimRightArmAndWeapon(rig, actW, new THREE.Vector3(0.15, 0.65 + rP * 0.7, 2.1), new THREE.Vector3(0, -1, 0.3), false, 1)
        }
      } else if (sid === 'shiqian_shadow_step') {
        // 时迁·踏雪无痕影: Low Roof-Thief Smoke Bomb Toss -> Agile Shadow Flash Cut!
        const lowY = sp.t < sp.windup ? THREE.MathUtils.lerp(1.06, 0.68, wP) : sp.t < sp.windup + sp.active ? 0.78 : THREE.MathUtils.lerp(0.78, 1.08, rP)
        rig.pelvis.position.y = lowY
        rig.spine.rotation.set(0.38 * (1 - rP * 0.8), sp.t < sp.windup ? -0.35 * wP : 0.45 * (1 - rP), 0)
        rig.torso.rotation.set(0.32 * (1 - rP * 0.8), sp.t < sp.windup ? -0.25 * wP : 0.55 * (1 - rP), 0)
        rig.head.rotation.set(-0.42 * (1 - rP), 0.25, 0)
        placeFootIK(rig, rig.legL, -0.28, 0, 0.46, 0.42, 0)
        placeFootIK(rig, rig.legR, 0.30, 0, -0.58, 0.24, -0.35)
        if (sp.t < sp.windup) {
          rig.armL.shoulder.rotation.set(0.65 - wP * 1.4, 0.2, 0.35); rig.armL.elbow.rotation.x = -0.35
          rig.armR.shoulder.rotation.set(0.85, 0.35, -0.45); rig.armR.elbow.rotation.x = -0.3
        } else {
          rig.armL.shoulder.rotation.set(-0.8, 0.6, 1.05); rig.armL.elbow.rotation.x = -0.4
          rig.armR.shoulder.rotation.set(-0.8, -0.6, -1.05); rig.armR.elbow.rotation.x = -0.4
        }
      } else if (sid === 'huarong_star_volley') {
        // 花荣·穿杨七星箭: Heroic Archer Side-Stance -> Draw Gilded War-Bow HIGH Skyward -> Celestial Release!
        rig.pelvis.position.y = 1.00
        rig.pelvis.rotation.y = -0.55 * (1 - rP * 0.7)
        rig.spine.rotation.set(sp.t < sp.windup ? -0.24 * wP : -0.14 * (1 - rP), -0.32 * (1 - rP), 0)
        rig.torso.rotation.set(sp.t < sp.windup ? -0.22 * wP : -0.10 * (1 - rP), -0.36 * (1 - rP), 0)
        rig.head.rotation.set(sp.t < sp.windup ? -0.45 * wP : -0.25 * (1 - rP), 0.75 * (1 - rP), 0)
        placeFootIK(rig, rig.legL, -0.30, 0, 0.42, 0.32, 0)
        placeFootIK(rig, rig.legR, 0.32, 0, -0.44, 0.30, 0)
        if (sp.t < sp.windup) {
          // Raising golden war-bow high toward the Big Dipper Dome!
          rig.armR.shoulder.rotation.set(-2.35 * wP - 0.3, -0.12, -0.15); rig.armR.elbow.rotation.x = -0.12
          rig.armL.shoulder.rotation.set(-1.95 * wP - 0.2, 0.45, 0.22); rig.armL.elbow.rotation.x = -1.45 * wP
        } else if (sp.t < sp.windup + sp.active) {
          // Snapped bowstring recoil holding heroic archer pose as 7 Starlight Spears rain down!
          const settle = Math.min(1, aP * 2.2)
          rig.armR.shoulder.rotation.set(THREE.MathUtils.lerp(-2.5, -1.55, settle), -0.1, -0.12); rig.armR.elbow.rotation.x = -0.15
          rig.armL.shoulder.rotation.set(-1.15, 0.72, 0.65); rig.armL.elbow.rotation.x = -0.35
        } else {
          rig.armR.shoulder.rotation.set(THREE.MathUtils.lerp(-1.55, 0.1, rP), 0, -0.2); rig.armR.elbow.rotation.x = -0.4
          rig.armL.shoulder.rotation.set(THREE.MathUtils.lerp(-1.15, 0.1, rP), 0, 0.2); rig.armL.elbow.rotation.x = -0.4
        }
      } else if (sid === 'likui_whirlwind_axe') {
        // 李逵·旋风排头砍: Crossed Broadaxes Roar Overhead -> Continuous High-RPM Spinning Tornado -> Ground Slam!
        if (sp.t < sp.windup) {
          rig.pelvis.position.y = 1.04 - 0.12 * wP
          rig.spine.rotation.set(-0.26 * wP, 0, 0); rig.torso.rotation.set(-0.22 * wP, 0, 0)
          rig.head.rotation.set(-0.32 * wP, 0, 0)
          rig.armL.shoulder.rotation.set(-2.45 * wP, 0.2, 0.35); rig.armL.elbow.rotation.x = -0.45
          rig.armR.shoulder.rotation.set(-2.45 * wP, -0.2, -0.35); rig.armR.elbow.rotation.x = -0.45
          placeFootIK(rig, rig.legL, -0.36, 0, 0.28, 0.48, 0)
          placeFootIK(rig, rig.legR, 0.36, 0, -0.28, 0.48, 0)
        } else if (sp.t < sp.windup + sp.active) {
          const isFinish = aP > 0.85
          const hop = isFinish ? Math.sin(((aP - 0.85) / 0.15) * Math.PI) * 0.42 : 0.08 * Math.abs(Math.sin(aP * Math.PI * 8))
          rig.pelvis.position.y = 0.94 + hop
          rig.spine.rotation.set(isFinish ? 0.36 : 0.16, 0, 0)
          rig.torso.rotation.set(isFinish ? 0.30 : 0.14, 0, 0)
          // Arms flung wide horizontally wielding axes like a spinning human cyclone!
          rig.armL.shoulder.rotation.set(-0.25, 0, 1.44); rig.armL.elbow.rotation.x = -0.22
          rig.armR.shoulder.rotation.set(-0.25, 0, -1.44); rig.armR.elbow.rotation.x = -0.22
          rig.weaponSocket.rotation.set(0.35, 0, 0.4)
          placeFootIK(rig, rig.legL, -0.32, hop * 0.5, 0.30, 0.42, 0)
          placeFootIK(rig, rig.legR, 0.32, hop * 0.5, -0.30, 0.42, 0)
        } else {
          rig.pelvis.position.y = THREE.MathUtils.lerp(0.88, 1.08, rP)
          rig.spine.rotation.x = 0.32 * (1 - rP)
          placeFootIK(rig, rig.legL, -0.30, 0, 0.32, 0.38, 0)
          placeFootIK(rig, rig.legR, 0.30, 0, -0.30, 0.38, 0)
        }
      } else if (sid === 'wusong_tiger_palm') {
        // 武松·醉步伏虎杀: Drunken Sway Tip-Cup -> Coiled Tiger Crouch -> Blur Pounce -> Twin Tiger Claws -> Leaping Tiger Slam!
        if (sp.t < sp.windup) {
          if (wP < 0.62) {
            // Iconic Drunken Boxing Sway!
            const dr = wP / 0.62
            const sway = Math.sin(dr * Math.PI * 2.0) * 0.34
            rig.pelvis.position.set(sway * 0.35, 1.04 - Math.abs(sway) * 0.18, 0)
            rig.spine.rotation.set(-0.18, sway * 0.6, sway)
            rig.torso.rotation.set(-0.14, sway * 0.5, sway * 0.7)
            rig.head.rotation.set(-0.2, -sway * 0.8, -sway * 0.4)
            rig.armR.shoulder.rotation.set(-1.68, -0.35, -0.25); rig.armR.elbow.rotation.x = -1.15 // tipping wine bowl!
            rig.armL.shoulder.rotation.set(-0.55, 0.4, 0.85); rig.armL.elbow.rotation.x = -0.6
            placeFootIK(rig, rig.legL, -0.28 + sway * 0.2, 0, 0.34, 0.38, 0)
            placeFootIK(rig, rig.legR, 0.28 + sway * 0.2, 0, -0.32, 0.32, 0)
          } else {
            // Sudden dead-serious Crouching Mountain-Tiger Coil!
            const c = (wP - 0.62) / 0.38
            rig.pelvis.position.y = THREE.MathUtils.lerp(1.0, 0.72, c)
            rig.spine.rotation.set(0.36 * c, -0.3 * c, 0)
            rig.torso.rotation.set(0.28 * c, -0.25 * c, 0)
            rig.head.rotation.set(-0.42 * c, 0.4 * c, 0)
            rig.armL.shoulder.rotation.set(-1.15, 0.35, 0.55); rig.armL.elbow.rotation.x = -0.95
            rig.armR.shoulder.rotation.set(-1.15, -0.35, -0.55); rig.armR.elbow.rotation.x = -0.95
            placeFootIK(rig, rig.legL, -0.32, 0, 0.52, 0.45, 0)
            placeFootIK(rig, rig.legR, 0.32, 0, -0.56, 0.32, -0.28)
          }
        } else if (sp.t < sp.windup + sp.active) {
          if (aP < 0.28) {
            // Beat 1: Blurring Low Tiger Pounce!
            rig.pelvis.position.y = 0.78
            rig.spine.rotation.set(0.42, 0.12, 0); rig.torso.rotation.set(0.34, 0.18, 0)
            rig.armL.shoulder.rotation.set(0.8, 0.2, 0.65); rig.armR.shoulder.rotation.set(0.8, -0.2, -0.65)
            placeFootIK(rig, rig.legL, -0.26, 0.04, 0.58, 0.36, 0)
            placeFootIK(rig, rig.legR, 0.28, 0.14, -0.68, 0.22, -0.45)
          } else if (aP < 0.62) {
            // Beat 2: Twin Crossed Tiger-Claw Rends!
            const k = (aP - 0.28) / 0.34
            const twist = Math.sin(k * Math.PI * 2) * 0.85
            rig.pelvis.position.y = 0.88
            rig.spine.rotation.set(0.22, twist * 0.6, 0); rig.torso.rotation.set(0.18, twist * 0.75, 0)
            rig.armL.shoulder.rotation.set(-1.45, 0.45 + twist * 0.5, 0.45); rig.armL.elbow.rotation.x = -0.35
            rig.armR.shoulder.rotation.set(-1.45, -0.45 + twist * 0.5, -0.45); rig.armR.elbow.rotation.x = -0.35
            placeFootIK(rig, rig.legL, -0.30, 0, 0.54, 0.40, 0)
            placeFootIK(rig, rig.legR, 0.30, 0, -0.52, 0.32, 0)
          } else {
            // Beat 3: Colossal Leaping 景阳冈伏虎镇岳掌 Slam!
            const k = (aP - 0.62) / 0.38
            const leap = Math.sin(Math.min(1, k * 1.15) * Math.PI)
            rig.pelvis.position.y = 0.84 + leap * 0.80
            rig.spine.rotation.set(THREE.MathUtils.lerp(-0.32, 0.56, k), 0, 0)
            rig.torso.rotation.set(THREE.MathUtils.lerp(-0.28, 0.48, k), 0, 0)
            const armPitch = THREE.MathUtils.lerp(-2.55, -0.45, Math.pow(k, 2.0))
            rig.armL.shoulder.rotation.set(armPitch, 0.22, 0.26); rig.armL.elbow.rotation.x = -0.22
            rig.armR.shoulder.rotation.set(armPitch, -0.22, -0.26); rig.armR.elbow.rotation.x = -0.22
            placeFootIK(rig, rig.legL, -0.32, leap * 0.42, 0.46, 0.42, 0)
            placeFootIK(rig, rig.legR, 0.32, leap * 0.55, -0.48, 0.34, -0.3)
          }
        } else {
          rig.pelvis.position.y = THREE.MathUtils.lerp(0.80, 1.08, rP)
          rig.spine.rotation.x = 0.44 * (1 - rP)
          placeFootIK(rig, rig.legL, -0.30, 0, 0.46, 0.38, 0)
          placeFootIK(rig, rig.legR, 0.30, 0, -0.44, 0.30, 0)
        }
      } else if (sid === 'luzhishen_zen_smash') {
        if (sp.t < sp.windup) {
          rig.pelvis.position.y = THREE.MathUtils.lerp(1.08, 0.86, wP)
          rig.spine.rotation.set(-0.24 * wP, -0.35 * wP, 0)
          rig.armR.shoulder.rotation.set(-2.45 * wP, 0.2, -0.25); rig.armL.shoulder.rotation.set(-2.2 * wP, -0.2, 0.25)
        } else if (sp.t < sp.windup + sp.active) {
          const leap = Math.sin(Math.min(1, aP * 1.1) * Math.PI)
          rig.pelvis.position.y = 0.86 + leap * 0.72
          rig.spine.rotation.set(THREE.MathUtils.lerp(-0.28, 0.52, aP), 0, 0)
          const swingP = THREE.MathUtils.lerp(-2.55, -0.35, Math.pow(aP, 1.8))
          rig.armR.shoulder.rotation.set(swingP, 0.12, -0.18); rig.armL.shoulder.rotation.set(swingP, -0.12, 0.18)
        } else {
          rig.pelvis.position.y = THREE.MathUtils.lerp(0.86, 1.08, rP)
          rig.spine.rotation.x = 0.42 * (1 - rP)
        }
        placeFootIK(rig, rig.legL, -0.30, 0, 0.44, 0.38, 0)
        placeFootIK(rig, rig.legR, 0.30, 0, -0.42, 0.32, 0)
      } else if (sid === 'lujunyi_qilin_spear') {
        if (sp.t < sp.windup) {
          rig.pelvis.position.y = THREE.MathUtils.lerp(1.08, 0.88, wP)
          rig.torso.rotation.set(0.18 * wP, -0.65 * wP, 0)
          rig.armR.shoulder.rotation.set(-0.55, -0.35, -0.25); rig.armR.elbow.rotation.x = -1.25
        } else if (sp.t < sp.windup + sp.active) {
          const thrust = Math.sin((aP * 3) * Math.PI)
          rig.pelvis.position.y = 0.88
          rig.torso.rotation.set(0.24, 0.48 + thrust * 0.25, 0)
          rig.armR.shoulder.rotation.set(-1.42, 0.15, -0.18); rig.armR.elbow.rotation.x = -0.12
          rig.armL.shoulder.rotation.set(-1.25, 0.28, 0.24); rig.armL.elbow.rotation.x = -0.45
        } else {
          rig.pelvis.position.y = THREE.MathUtils.lerp(0.88, 1.08, rP)
          rig.torso.rotation.y = 0.48 * (1 - rP)
        }
        placeFootIK(rig, rig.legL, -0.28, 0, 0.50, 0.38, 0)
        placeFootIK(rig, rig.legR, 0.28, 0, -0.52, 0.30, 0)
      } else if (sid === 'gongsunsheng_five_thunder') {
        const lift = sp.t < sp.windup ? wP : sp.t < sp.windup + sp.active ? 1.0 : (1 - rP)
        rig.pelvis.position.y = 1.06 + Math.sin(sp.t * 4.5) * 0.04 * lift
        rig.spine.rotation.set(-0.16 * lift, 0, 0)
        rig.armR.shoulder.rotation.set(-2.55 * lift, -0.15, -0.22); rig.armR.elbow.rotation.x = -0.18
        rig.armL.shoulder.rotation.set(-1.25 * lift, 0.45, 0.32); rig.armL.elbow.rotation.x = -1.1
        placeFootIK(rig, rig.legL, -0.24, 0, 0.28, 0.34, 0)
        placeFootIK(rig, rig.legR, 0.24, 0, -0.28, 0.34, 0)
      }
      this.effects.fadeSlashTrail()
    } else if (this.state === 'attack') {
      const atk = this.getComboSet()[this.attackIndex]
      const rawP = Math.min(1, this.attackTimer / atk.duration)
      // Use smooth continuous curve during active swing so weapon blade and glowing trail lock 100% together!
      const inActiveWindow = rawP >= atk.windupEnd && rawP <= atk.activeEnd + 0.06
      const p = (this.steppedMode && !inActiveWindow) ? Math.floor(rawP * 12) / 12 : rawP
      let curveT = 0
      if (p < atk.windupEnd) {
        const w = p / atk.windupEnd
        rig.spine.rotation.y = THREE.MathUtils.lerp(0, atk.torsoStart * 0.45, w)
        rig.torso.rotation.y = THREE.MathUtils.lerp(0, atk.torsoStart * 0.55, w)
        rig.spine.rotation.x = -0.1 * w
        rig.pelvis.position.y = 1.1 - 0.16 * w
      } else if (p < atk.activeEnd) {
        const a = (p - atk.windupEnd) / (atk.activeEnd - atk.windupEnd)
        curveT = 1 - Math.pow(1 - a, 2.35)
        const twist = THREE.MathUtils.lerp(atk.torsoStart, atk.torsoEnd, curveT)
        rig.spine.rotation.y = twist * 0.45
        rig.torso.rotation.y = twist * 0.55
        rig.spine.rotation.x = 0.18 * Math.sin(a * Math.PI)
        rig.torso.rotation.x = 0.12 * Math.sin(a * Math.PI)
        rig.pelvis.position.y = 1.08 - 0.2 * Math.sin(a * Math.PI)
      } else {
        const r = (p - atk.activeEnd) / (1 - atk.activeEnd)
        curveT = 1
        const twist = THREE.MathUtils.lerp(atk.torsoEnd, atk.torsoEnd * 0.62, r)
        rig.spine.rotation.y = twist * 0.45
        rig.torso.rotation.y = twist * 0.55
        rig.spine.rotation.x = 0.12 * (1 - r)
        rig.pelvis.position.y = 1.08 - 0.14 * (1 - r)
      }

      // Deep Grounded Martial Bow-Stance (弓步屈膝!) via exact 2-Bone Leg IK!
      const stride = Math.sin(Math.min(1, p * 1.4) * Math.PI * 0.5)
      placeFootIK(rig, rig.legL, -0.22, 0.0, 0.52 * stride + 0.12, 0.28, 0)
      placeFootIK(rig, rig.legR, 0.24, 0.0, -0.58 * stride - 0.12, 0.22, -0.12 * stride)
      rig.skirtF.rotation.x = -0.45 * stride
      rig.skirtB.rotation.x = 0.52 * stride

      // Evaluate exact Bezier target & swing tangent, then drive RIGHT ARM IK + WEAPON SOCKET directly!
      const bezPt = evalCubicBezier(atk.p0, atk.p1, atk.p2, atk.p3, curveT)
      if (p < atk.windupEnd) {
        // Smooth pull-back into windup pose p0 instead of a 1-frame snap!
        const wEase = 1 - Math.pow(1 - p / atk.windupEnd, 2)
        const readyPt = new THREE.Vector3(0.45, 1.38, 1.55)
        bezPt.lerpVectors(readyPt, atk.p0, wEase)
      }
      const ptPrev = evalCubicBezier(atk.p0, atk.p1, atk.p2, atk.p3, Math.max(0, curveT - 0.025))
      const ptNext = evalCubicBezier(atk.p0, atk.p1, atk.p2, atk.p3, Math.min(1, curveT + 0.025))
      _tanRoot.subVectors(ptNext, ptPrev)
      const swingYaw = Math.atan2(bezPt.x, bezPt.z)
      rig.armR.clavicle.rotation.y = Math.max(-0.22, Math.min(0.22, swingYaw * 0.2))
      rig.head.rotation.y = -(rig.spine.rotation.y + rig.torso.rotation.y) * 0.55

      aimRightArmAndWeapon(rig, weaponObj, bezPt, _tanRoot, Boolean(atk.isThrust), curveT)

      if (isPolearm) {
        gripPolearmTwoHand = true
      } else {
        rig.armL.shoulder.rotation.set(-0.35, -swingYaw * 0.45 - 0.35, 0.7)
        rig.armL.elbow.rotation.x = -0.62
        rig.armL.elbowCap.rotation.x = -0.31
      }

      // Sample Slash VFX Trail DIRECTLY from the real 3D weapon's baseLocal & tipLocal world transforms!
      this.rig.root.updateMatrixWorld(true)
      if (inActiveWindow) {
        _curBladeBase.copy(weaponObj.baseLocal).applyMatrix4(weaponObj.group.matrixWorld)
        _curBladeTip.copy(weaponObj.tipLocal).applyMatrix4(weaponObj.group.matrixWorld)
        if (this.hasPrevBladeSample) {
          // Sub-step 3 samples along actual physical blade path for silky-smooth curved trail!
          for (let s = 1; s <= 3; s++) {
            const frac = s / 3
            _interpBase.lerpVectors(this.prevBladeBase, _curBladeBase, frac)
            _interpTip.lerpVectors(this.prevBladeTip, _curBladeTip, frac)
            this.effects.pushSlashSample(_interpBase, _interpTip, atk.trailColor)
          }
        } else {
          this.effects.pushSlashSample(_curBladeBase, _curBladeTip, atk.trailColor)
          this.hasPrevBladeSample = true
        }
        this.prevBladeBase.copy(_curBladeBase)
        this.prevBladeTip.copy(_curBladeTip)
        this.prevCurveT = curveT
      } else {
        this.hasPrevBladeSample = false
        this.effects.fadeSlashTrail()
      }
    } else if (this.state === 'dodge') {
      // Authentic 3D 360° Martial Shoulder Combat Roll (前滚翻 / 受身翻滚):
      // Phase 1 (0.00–0.14): Explosive dive-in & chin tuck
      // Phase 2 (0.14–0.74): Tight 360° tucked shoulder somersault skimming the snow
      // Phase 3 (0.74–1.00): Grounded athletic stand-up recovery!
      const dur = this.dodgeDuration || 0.42
      const p = Math.max(0, Math.min(1, 1 - Math.max(0, this.dodgeTimer) / dur))
      if (p < 0.14) {
        const u = p / 0.14
        const ease = u * u * (3 - 2 * u)
        rig.pelvis.position.y = THREE.MathUtils.lerp(0.96, 0.62, ease)
        rig.pelvis.rotation.set(ease * 0.96, -0.18 * ease, 0.22 * ease)
        rig.spine.rotation.set(0.48 * ease, -0.10 * ease, 0)
        rig.torso.rotation.set(0.44 * ease, -0.12 * ease, 0)
        rig.head.rotation.set(0.56 * ease, 0.18 * ease, 0)
        rig.legL.hip.rotation.set(THREE.MathUtils.lerp(-0.45, -1.62, ease), 0, -0.06)
        rig.legL.knee.rotation.set(THREE.MathUtils.lerp(0.65, 2.08, ease), 0, 0)
        rig.legL.kneeCap.rotation.set(rig.legL.knee.rotation.x * 0.5, 0, 0)
        rig.legL.ankle.rotation.set(0.32 * ease, 0, 0)
        rig.legR.hip.rotation.set(THREE.MathUtils.lerp(0.28, -1.45, ease), 0, 0.06)
        rig.legR.knee.rotation.set(THREE.MathUtils.lerp(0.55, 1.98, ease), 0, 0)
        rig.legR.kneeCap.rotation.set(rig.legR.knee.rotation.x * 0.5, 0, 0)
        rig.legR.ankle.rotation.set(0.32 * ease, 0, 0)
        rig.armL.shoulder.rotation.set(-1.35 * ease, 0.58 * ease, 0.32 * ease)
        rig.armL.elbow.rotation.set(-1.42 * ease, 0, 0); rig.armL.elbowCap.rotation.x = rig.armL.elbow.rotation.x * 0.5
        rig.armR.shoulder.rotation.set(-0.62 * ease, -0.45 * ease, -0.35 * ease)
        rig.armR.elbow.rotation.set(-1.35 * ease, 0, 0); rig.armR.elbowCap.rotation.x = rig.armR.elbow.rotation.x * 0.5
        rig.weaponSocket.rotation.set(0.75 * ease, 0.32 * ease, 0.45 * ease)
      } else if (p < 0.74) {
        const r = (p - 0.14) / 0.60
        const sCurve = r < 0.5 ? 2 * r * r : 1 - Math.pow(-2 * r + 2, 2) * 0.5
        const spinT = r * 0.52 + sCurve * 0.48
        const rollPitch = THREE.MathUtils.lerp(0.96, Math.PI * 2.0 + 0.24, spinT)
        const arc = Math.sin(r * Math.PI)
        rig.pelvis.position.y = 0.57 + arc * 0.08
        rig.pelvis.rotation.set(rollPitch, -0.20 * arc, 0.26 * arc)
        rig.spine.rotation.set(0.52, -0.10, 0)
        rig.torso.rotation.set(0.48, -0.12, 0)
        rig.head.rotation.set(0.62, 0.20, 0)
        // Tight tucked knees & heels pulled neatly into center of mass
        rig.legL.hip.rotation.set(-1.72, 0, -0.08)
        rig.legL.knee.rotation.set(2.16, 0, 0); rig.legL.kneeCap.rotation.set(1.08, 0, 0)
        rig.legL.ankle.rotation.set(0.38, 0, 0)
        rig.legR.hip.rotation.set(-1.56, 0, 0.08)
        rig.legR.knee.rotation.set(2.04, 0, 0); rig.legR.kneeCap.rotation.set(1.02, 0, 0)
        rig.legR.ankle.rotation.set(0.38, 0, 0)
        // Arms wrapped tightly around knees/shoulder, weapon safely tucked along flank
        rig.armL.shoulder.rotation.set(-1.42, 0.62, 0.36)
        rig.armL.elbow.rotation.set(-1.55, 0, 0); rig.armL.elbowCap.rotation.x = -0.78
        rig.armR.shoulder.rotation.set(-0.72, -0.52, -0.38)
        rig.armR.elbow.rotation.set(-1.48, 0, 0); rig.armR.elbowCap.rotation.x = -0.74
        rig.weaponSocket.rotation.set(0.85, 0.35, 0.52)
        rig.skirtF.rotation.x = -0.35
        rig.skirtB.rotation.x = 0.22
      } else {
        const k = (p - 0.74) / 0.26
        const ease = 1 - Math.pow(1 - k, 2)
        rig.pelvis.position.y = THREE.MathUtils.lerp(0.66, 1.02, ease)
        rig.pelvis.rotation.set(THREE.MathUtils.lerp(0.32, 0.0, ease), THREE.MathUtils.lerp(-0.18, -0.14, ease), THREE.MathUtils.lerp(0.12, 0.0, ease))
        rig.spine.rotation.set(THREE.MathUtils.lerp(0.42, 0.08, ease), -0.08, 0)
        rig.torso.rotation.set(THREE.MathUtils.lerp(0.36, 0.06, ease), -0.10, 0)
        rig.head.rotation.set(THREE.MathUtils.lerp(0.34, 0.0, ease), 0.16, 0)
        placeFootIK(rig, rig.legL, -0.22, 0.0, THREE.MathUtils.lerp(0.46, 0.32, ease), 0.34, 0)
        placeFootIK(rig, rig.legR, 0.22, 0.0, THREE.MathUtils.lerp(-0.42, -0.26, ease), 0.26, -0.12 * (1 - ease))
        rig.armL.shoulder.rotation.set(THREE.MathUtils.lerp(-1.05, 0.12, ease), 0.28, 0.24)
        rig.armL.elbow.rotation.set(THREE.MathUtils.lerp(-1.12, -0.68, ease), 0, 0); rig.armL.elbowCap.rotation.x = rig.armL.elbow.rotation.x * 0.5
        rig.armR.shoulder.rotation.set(THREE.MathUtils.lerp(-0.48, 0.22, ease), 0.22, -0.36)
        rig.armR.elbow.rotation.set(THREE.MathUtils.lerp(-1.08, -0.46, ease), 0, 0); rig.armR.elbowCap.rotation.x = rig.armR.elbow.rotation.x * 0.5
        rig.weaponSocket.rotation.set(THREE.MathUtils.lerp(0.55, -0.16, ease), 0.24, 0.0)
        rig.skirtB.rotation.x = THREE.MathUtils.lerp(0.55, 0.12, ease)
      }
      this.effects.fadeSlashTrail()
    } else if (this.state === 'guard') {
      // Rooted Low Martial Horse-Stance (低马步双膝微曲扎根!)
      rig.pelvis.position.y = 0.94
      rig.pelvis.rotation.y = -0.22
      rig.spine.rotation.set(0.1, -0.2, 0); rig.torso.rotation.set(0.08, -0.22, 0)
      rig.head.rotation.y = 0.48
      placeFootIK(rig, rig.legL, -0.32, 0.0, 0.34, 0.48, 0)
      placeFootIK(rig, rig.legR, 0.32, 0.0, -0.28, 0.48, 0)

      rig.armR.shoulder.rotation.set(-1.25, -0.58, 0.32); rig.armR.elbow.rotation.set(-0.72, 0, -0.55); rig.armR.elbowCap.rotation.x = -0.36
      if (isPolearm) gripPolearmTwoHand = true
      else { rig.armL.shoulder.rotation.set(-0.92, 0.55, -0.2); rig.armL.elbow.rotation.x = -0.65; rig.armL.elbowCap.rotation.x = -0.32 }
      this.effects.fadeSlashTrail()
    } else if (this.state === 'hurt') {
      rig.pelvis.position.y = 1.02
      rig.spine.rotation.x = -0.22; rig.torso.rotation.x = -0.2
      placeFootIK(rig, rig.legL, -0.2, 0.0, 0.18, 0.25, 0)
      placeFootIK(rig, rig.legR, 0.22, 0.0, -0.24, 0.25, 0)
      rig.armL.shoulder.rotation.z = 0.75; rig.armR.shoulder.rotation.z = -0.75
      this.effects.fadeSlashTrail()
    } else if (horizSpeed > 0.35) {
      // Smooth continuous integrated phase + smooth sprintBlend (eliminates WA+Shift phase-jump & 12fps leg strobe!)
      const sp = this.sprintBlend
      const cyc = this.runPhase
      const s = Math.sin(cyc)
      if (this.stealth) {
        applyIKRunLegs(rig, cyc, 0.3, 0.15, 0)
        rig.pelvis.position.y = 0.85 + Math.abs(Math.cos(cyc)) * 0.04
        rig.spine.rotation.set(0.28, -s * 0.1, 0)
        rig.torso.rotation.set(0.22, -0.14 - s * 0.1, 0)
        rig.head.rotation.set(-0.34, 0.18, 0)
        rig.armL.shoulder.rotation.set(-0.4, 0.2, 0.25); rig.armL.elbow.rotation.x = -0.82; rig.armL.elbowCap.rotation.x = -0.41
        rig.armR.shoulder.rotation.set(0.45, 0.28, -0.35); rig.armR.elbow.rotation.x = -0.48; rig.armR.elbowCap.rotation.x = -0.24
        rig.weaponSocket.rotation.x = 0.22
      } else {
        applyIKRunLegs(
          rig,
          cyc,
          THREE.MathUtils.lerp(0.44, 0.55, sp),
          THREE.MathUtils.lerp(0.24, 0.34, sp),
          sp,
        )

        rig.spine.rotation.set(THREE.MathUtils.lerp(0.15, 0.22, sp), -s * 0.14, 0)
        rig.torso.rotation.set(THREE.MathUtils.lerp(0.12, 0.18, sp), -0.18 - s * 0.16, 0)
        rig.head.rotation.set(THREE.MathUtils.lerp(-0.18, -0.26, sp), 0.22, 0)

        rig.armL.shoulder.rotation.set(-0.2 - s * 0.72, 0, 0.14)
        rig.armL.elbow.rotation.x = -0.88 - Math.max(0, -s) * 0.35
        rig.armL.elbowCap.rotation.x = rig.armL.elbow.rotation.x * 0.5

        rig.armR.shoulder.rotation.set(0.64 + s * 0.14, 0.22, -0.28)
        rig.armR.elbow.rotation.x = -0.26; rig.armR.elbowCap.rotation.x = -0.13
        rig.weaponSocket.rotation.x = isPolearm ? 0.32 : 0.42
        rig.skirtF.rotation.x = -0.22 - Math.abs(s) * 0.25
        rig.skirtB.rotation.x = 0.52 + Math.abs(s) * 0.25
      }
      this.effects.fadeSlashTrail()
    } else {
      // Dashing Wuxia Master Idle OR Low Stealth Crouch Wait!
      const breath = Math.sin(t * 2.1)
      rig.pelvis.position.y = (this.stealth ? 0.84 : 1.07) + breath * 0.018
      rig.pelvis.rotation.y = -0.28
      rig.spine.rotation.set(this.stealth ? 0.26 : 0.03, -0.1, 0)
      rig.torso.rotation.set((this.stealth ? 0.18 : 0.03) + breath * 0.015, -0.14, 0)
      rig.head.rotation.set(this.stealth ? -0.28 : 0.04, 0.46, 0)

      placeFootIK(rig, rig.legL, -0.22, 0.0, this.stealth ? 0.36 : 0.3, 0.28, 0)
      placeFootIK(rig, rig.legR, 0.22, 0.0, this.stealth ? -0.28 : -0.22, 0.24, 0)

      if (isPolearm) {
        // Poised 2-handed diagonal spear hold: right hand at front-lower hip, left hand gripping shaft cleanly above!
        rig.armR.shoulder.rotation.set(-0.22 + breath * 0.03, -0.25, -0.18)
        rig.armR.elbow.rotation.set(-0.72, 0, 0.12); rig.armR.elbowCap.rotation.x = -0.36
        rig.weaponSocket.rotation.set(-0.68, -0.1, 0.18)
        gripPolearmTwoHand = true
      } else {
        rig.armR.shoulder.rotation.set(0.22 + breath * 0.03, 0.34, -0.48)
        rig.armR.elbow.rotation.set(-0.46, 0.18, -0.1); rig.armR.elbowCap.rotation.x = -0.23
        rig.weaponSocket.rotation.set(-0.18, 0.42, -0.22)
        rig.armL.shoulder.rotation.set(0.16, 0.18, 0.22); rig.armL.elbow.rotation.set(-0.72, 0.32, 0); rig.armL.elbowCap.rotation.x = -0.36
      }
      this.effects.fadeSlashTrail()
    }

    // Two-Handed Polearm Left-Hand IK Coupling (left hand physically grips spear/halberd shaft!)
    if (gripPolearmTwoHand) {
      lockLeftHandToPolearm(rig, weaponObj)
    }

    // Ranged Upper-Body Bow Draw / Crossbow Aim / Crossbow Crank-Reload Pose Override!
    if (this.isRangedWeapon && this.state !== 'dodge' && this.state !== 'hurt' && this.state !== 'skill' && this.state !== 'guard') {
      const bowW = rig.weapons.bow
      const xbW = rig.weapons.crossbow
      if (xbW) {
        if (xbW.boltMesh) xbW.boltMesh.visible = this.crossbowLoaded
        if (xbW.stringMesh) {
          if (this.rangedState === 'reload') {
            const rp = Math.min(1, this.rangedTimer / Math.max(0.05, this.rangedReloadTime))
            xbW.stringMesh.position.z = THREE.MathUtils.lerp(0.56, 0.14, rp)
          } else {
            xbW.stringMesh.position.z = this.crossbowLoaded ? 0.14 : 0.56
          }
        }
      }
      if (bowW) {
        if (this.rangedState === 'draw') {
          const dp = Math.min(1, this.rangedTimer / Math.max(0.05, this.rangedDrawTime))
          if (bowW.stringMesh) bowW.stringMesh.position.z = THREE.MathUtils.lerp(0.08, -0.18, dp)
          if (bowW.arrowMesh) { bowW.arrowMesh.visible = true; bowW.arrowMesh.position.z = THREE.MathUtils.lerp(0.42, 0.18, dp) }
        } else {
          if (bowW.stringMesh) bowW.stringMesh.position.z = 0.08
          if (bowW.arrowMesh) { bowW.arrowMesh.visible = this.rangedState !== 'recover'; bowW.arrowMesh.position.z = 0.42 }
        }
      }

      if (this.rangedState === 'draw') {
        const dp = Math.min(1, this.rangedTimer / Math.max(0.05, this.rangedDrawTime))
        if (this.rangedMode === 'crossbow') {
          // Braced two-hand Song Crossbow leveled horizontally straight along +Z toward target!
          rig.spine.rotation.set(0.08, -0.14, 0)
          rig.torso.rotation.set(0.06, -0.16, 0)
          rig.head.rotation.set(-0.04, 0.28, 0)
          rig.armR.shoulder.rotation.set(-1.34, -0.10, -0.04)
          rig.armR.elbow.rotation.set(-0.22, 0, 0); rig.armR.elbowCap.rotation.x = -0.11
          rig.weaponSocket.rotation.set(1.52, 0.14, 0)
          rig.armL.shoulder.rotation.set(-1.26, 0.52, 0.10)
          rig.armL.elbow.rotation.set(-0.48, 0, 0); rig.armL.elbowCap.rotation.x = -0.24
        } else {
          // Classic Arching Bowstring Pull: bow extended cleanly forward along +Z, left hand draws string & arrow back!
          rig.spine.rotation.set(0.04, 0.22 * dp + 0.12, 0)
          rig.torso.rotation.set(0.03, 0.22 * dp + 0.10, 0)
          rig.head.rotation.set(-0.02, -0.36 * dp - 0.14, 0)
          rig.armR.shoulder.rotation.set(-1.48, 0.10 - 0.14 * dp, -0.04)
          rig.armR.elbow.rotation.set(-0.06, 0, 0); rig.armR.elbowCap.rotation.x = -0.03
          rig.weaponSocket.rotation.set(1.52, -0.06 * dp, 0.04)
          rig.armL.shoulder.rotation.set(THREE.MathUtils.lerp(-1.32, -0.96, dp), THREE.MathUtils.lerp(0.56, 0.24, dp), THREE.MathUtils.lerp(0.14, 0.48, dp))
          rig.armL.elbow.rotation.set(THREE.MathUtils.lerp(-0.36, -1.58, dp), 0, 0)
          rig.armL.elbowCap.rotation.x = rig.armL.elbow.rotation.x * 0.5
        }
      } else if (this.rangedState === 'reload') {
        // Heavy Song Crossbow Cranking / String-Tensioning Reload (crossbow pitched downward ~40° while cranking string!)
        const rp = Math.min(1, this.rangedTimer / Math.max(0.05, this.rangedReloadTime))
        const pullWave = Math.sin(rp * Math.PI * 2.0) * 0.5 + 0.5
        rig.spine.rotation.set(0.24, -0.08, 0)
        rig.torso.rotation.set(0.22, -0.08, 0)
        rig.head.rotation.set(0.32, 0.12, 0)
        rig.armR.shoulder.rotation.set(-0.56, -0.22, -0.14)
        rig.armR.elbow.rotation.set(-0.52, 0, 0); rig.armR.elbowCap.rotation.x = -0.26
        rig.weaponSocket.rotation.set(1.78, 0.12, 0.10)
        rig.armL.shoulder.rotation.set(-0.88 + pullWave * 0.36, 0.44, 0.18)
        rig.armL.elbow.rotation.set(-0.72 - pullWave * 0.52, 0, 0)
        rig.armL.elbowCap.rotation.x = rig.armL.elbow.rotation.x * 0.5
      } else if (this.rangedState === 'recover') {
        // Crisp post-release follow-through
        rig.armR.shoulder.rotation.set(-1.32, -0.14, -0.08)
        rig.armR.elbow.rotation.set(-0.18, 0, 0); rig.armR.elbowCap.rotation.x = -0.09
        rig.weaponSocket.rotation.set(1.48, 0.08, 0)
        rig.armL.shoulder.rotation.set(-0.58, -0.15, 0.42)
        rig.armL.elbow.rotation.set(-1.12, 0, 0); rig.armL.elbowCap.rotation.x = -0.56
      } else if (this.rangedMode === 'crossbow' && horizSpeed <= 0.35) {
        // Poised crossbow ready hold leveled at hip/chest
        rig.armR.shoulder.rotation.set(-0.52, -0.16, -0.14)
        rig.armR.elbow.rotation.set(-0.62, 0, 0); rig.armR.elbowCap.rotation.x = -0.31
        rig.weaponSocket.rotation.set(1.24, 0.14, 0)
        rig.armL.shoulder.rotation.set(-0.62, 0.48, 0.16)
        rig.armL.elbow.rotation.set(-0.82, 0, 0); rig.armL.elbowCap.rotation.x = -0.41
      }
    }

    // Flowing 3-Segment Asymmetric Cloak, Ponytail & Crimson Ribbons (smooth continuous motion!)
    const wt = this.animClock
    const cloakQ = this.cloakLag
    const wind1 = Math.sin(wt * 3.8) * 0.14
    const wind2 = Math.sin(wt * 3.8 - 0.85) * 0.18
    const wind3 = Math.sin(wt * 3.8 - 1.7) * 0.22
    const sideGust = Math.cos(wt * 2.3) * 0.12
    if (rig.cloakUpper) {
      if (this.state === 'dodge') {
        const dp = Math.max(0, Math.min(1, 1 - Math.max(0, this.dodgeTimer) / Math.max(0.01, this.dodgeDuration || 0.42)))
        if (dp < 0.72) {
          // Wrap cloak snugly along curled spine during the 360° somersault (no stiff protruding wings!)
          rig.cloakUpper.rotation.set(0.14, 0, -0.06)
          rig.cloakMid.rotation.set(0.42, 0, 0)
          rig.cloakLower.rotation.set(0.48, 0, 0)
        } else {
          // Dramatic billowing whip-out as hero springs upright from the roll!
          const u = (dp - 0.72) / 0.28
          rig.cloakUpper.rotation.set(THREE.MathUtils.lerp(0.22, 0.78, u), 0, -0.08)
          rig.cloakMid.rotation.set(THREE.MathUtils.lerp(0.38, 0.48, u), 0, 0)
          rig.cloakLower.rotation.set(THREE.MathUtils.lerp(0.42, 0.36, u), 0, 0)
        }
      } else {
        rig.cloakUpper.rotation.set(0.34 + cloakQ * 0.56 + wind1, 0, -0.1 + sideGust * 0.65)
        rig.cloakMid.rotation.set(0.2 + cloakQ * 0.4 + wind2, 0, -0.06 + sideGust * 0.78)
        rig.cloakLower.rotation.set(0.14 + cloakQ * 0.32 + wind3, 0, sideGust * 0.9)
      }
    }
    if (rig.ponytail) rig.ponytail.rotation.set(0.26 + cloakQ * 0.62 + wind2 * 1.15, 0, sideGust * 0.9)
    if (rig.scarfTail) rig.scarfTail.rotation.set(0.18 + cloakQ * 0.52 + Math.sin(t * 5.0) * 0.16, Math.cos(t * 3.8) * 0.26, 0)
    rig.skirtB.rotation.x += 0.1 + cloakQ * 0.28 + wind2 * 0.4
  }
}

export const ENEMY_VISION_HALF_ANGLE = (32 * Math.PI) / 180 // ±32° (64° crisp triangular vision cone!)
export const ENEMY_VISION_COS = Math.cos(ENEMY_VISION_HALF_ANGLE)
export const ENEMY_BASE_SIGHT = 11.0

let _sharedVisionConeGeo = null
function getSharedVisionConeGeo() {
  if (_sharedVisionConeGeo) return _sharedVisionConeGeo
  const segs = 12
  const positions = [0, 0, 0]
  const indices = []
  for (let i = 0; i <= segs; i++) {
    const u = i / segs
    const a = -ENEMY_VISION_HALF_ANGLE + u * (ENEMY_VISION_HALF_ANGLE * 2)
    positions.push(Math.sin(a), 0, Math.cos(a))
  }
  for (let i = 1; i <= segs; i++) indices.push(0, i, i + 1)
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geo.setIndex(indices)
  _sharedVisionConeGeo = geo
  return geo
}

function hasWorldLineOfSight(world, ax, az, bx, bz) {
  if (!world) return true
  const dx = bx - ax, dz = bz - az
  const dist2 = dx * dx + dz * dz
  if (dist2 < 0.25) return true
  if (world.boxColliders) {
    for (const b of world.boxColliders) {
      let tmin = 0.0, tmax = 1.0
      if (Math.abs(dx) < 1e-6) {
        if (ax < b.minX || ax > b.maxX) continue
      } else {
        const inv = 1 / dx
        let t1 = (b.minX - ax) * inv, t2 = (b.maxX - ax) * inv
        if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp }
        tmin = Math.max(tmin, t1); tmax = Math.min(tmax, t2)
        if (tmin > tmax) continue
      }
      if (Math.abs(dz) < 1e-6) {
        if (az < b.minZ || az > b.maxZ) continue
      } else {
        const inv = 1 / dz
        let t1 = (b.minZ - az) * inv, t2 = (b.maxZ - az) * inv
        if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp }
        tmin = Math.max(tmin, t1); tmax = Math.min(tmax, t2)
        if (tmin > tmax) continue
      }
      if (tmax > 0.03 && tmin < 0.97) return false
    }
  }
  if (world.colliders) {
    for (const c of world.colliders) {
      if (c.r < 1.05) continue
      const t = Math.max(0.04, Math.min(0.96, ((c.x - ax) * dx + (c.z - az) * dz) / dist2))
      const px = ax + dx * t - c.x, pz = az + dz * t - c.z
      if (px * px + pz * pz < c.r * c.r * 0.72) return false
    }
  }
  return true
}

export class EnemyAgent {
  constructor(scene, globalUniforms, effects, audio, spec) {
    this.id = spec.id
    this.name = spec.name
    this.tier = spec.tier || 'soldier'
    this.faction = spec.faction || (this.tier === 'bandit' ? 'bandit' : 'imperial')
    this.isPolice = Boolean(spec.isPolice)
    this.isConvoyEscort = Boolean(spec.isConvoyEscort)
    this.shopId = spec.shopId || null
    this.neutralShopGuard = Boolean(spec.neutralShopGuard)
    this.shopHostile = !this.neutralShopGuard
    this.restrictedZone = spec.restrictedZone || null
    this.tutorialZone = spec.tutorialZone || 0
    this.stationaryGuard = Boolean(spec.stationaryGuard)
    this.guardFacing = typeof spec.facing === 'number' ? spec.facing : 0
    this.sightRangeOverride = typeof spec.sightRange === 'number' ? spec.sightRange : null
    this.yOffset = spec.yOffset || 0
    this.isArcher = this.tier === 'archer'
    this.isCaptain = this.tier === 'boss' || this.tier === 'elite'
    this.effects = effects
    this.audio = audio
    const initHeightFn = spec.heightFn || getTerrainHeight
    this.home = new THREE.Vector3(spec.x, initHeightFn(spec.x, spec.z) + this.yOffset, spec.z)
    this.pos = this.home.clone()
    this.vel = new THREE.Vector3()
    if (typeof spec.facing === 'number') {
      this.facing = spec.facing
    } else if (spec.patrol && spec.patrol.length >= 2) {
      this.facing = Math.atan2(spec.patrol[1][0] - spec.x, spec.patrol[1][1] - spec.z)
    } else {
      this.facing = 0
    }
    this.lostSightTimer = 0
    this.lastKnownPos = null
    this.currentSightRange = ENEMY_BASE_SIGHT * BALANCE.enemies.visionMult
    const baseMax = this.tier === 'boss' ? 320 : this.tier === 'elite' ? 165 : this.tier === 'archer' ? 76 : this.tier === 'soldier' ? 98 : 78
    this.maxHp = Math.round(baseMax * BALANCE.enemies.hpMult)
    this.hp = this.maxHp
    this.maxPoise = this.tier === 'boss' ? 190 : this.tier === 'elite' ? 105 : this.tier === 'soldier' ? 62 : this.tier === 'archer' ? 36 : 44
    this.poise = this.maxPoise
    this.poiseRegenDelay = 0
    this.dead = false
    this.animClock = Math.random() * 5
    this.steppedMode = true
    this.state = 'patrol'
    this.alertState = 'unaware'
    this.awareness = 0
    this.stateTimer = 0
    this.exposedTimer = 0 // Perfect-parry stagger window for 2.8x execution!
    this.sleepTimer = 0   // Sleep Wine silent knockout window (0 alarm!)
    this.chillTimer = 0   // Frost slow from Lin Chong's snow spear!
    this.burnTimer = 0    // Flame DoT from Shi Xiu's burning cleave!
    this.burnTick = 0
    this.arrowCooldown = 0.65 + Math.random() * 0.7
    this.didStrike = false
    this.heavyStrike = false
    this.strikeCount = 0
    this.flankSign = Math.random() < 0.5 ? -1 : 1
    this.flankOffset = 0.26 + Math.random() * 0.36
    this.alertedSquad = false
    this.hitFlash = 0
    this.patrolPoints = spec.patrol && spec.patrol.length >= 2
      ? spec.patrol
      : [[spec.x, spec.z], [spec.x + 4.2, spec.z + 2.8], [spec.x - 3.6, spec.z + 3.2]]
    this.patrolIdx = 0
    this.patrolWait = 0
    this.investigatePos = null
    this.rivalTarget = null

    const palettes = {
      bandit: { tunic: '#3b3328', robe: '#4a3d2d', armor: '#46413b', kneeArmor: '#585046', accent: '#8e7346', hat: '#5c5448', defaultWeapon: 'sabre' },
      soldier: { tunic: '#3d2222', robe: '#4a2826', armor: '#4f5460', kneeArmor: '#646a78', accent: '#8e7048', hat: '#687280', defaultWeapon: 'sabre' },
      archer: { tunic: '#2c362e', robe: '#3a463b', armor: '#5a5042', kneeArmor: '#6e6250', accent: '#b89448', hat: '#5c665c', defaultWeapon: 'bow' },
      elite: { tunic: '#28263b', robe: '#322b48', armor: '#5c6475', kneeArmor: '#747e94', accent: '#c49642', hat: '#8e98aa', defaultWeapon: 'spear' },
      boss: { tunic: '#261b2e', robe: '#3a2238', armor: '#584e66', kneeArmor: '#8e7442', accent: '#d8a846', hat: '#b89448', defaultWeapon: 'halberd' },
    }
    const p = palettes[this.tier] || palettes.soldier
    this.weaponKey = p.defaultWeapon
    this.rig = createHumanoidRig(globalUniforms, {
      isHero: false, isCaptain: this.isCaptain, hasCloak: this.tier === 'boss',
      ...p, skin: '#cfab86', cloak: '#2c1c34', pants: '#1c1e26', shin: '#9b968a',
    })
    if (this.tier === 'boss') this.rig.root.scale.setScalar(1.12)
    scene.add(this.rig.root)

    // Archer honest dodgeable aim-line telegraph (MRT-safe GLSL3 crossed ribbon: amber dash -> locked crimson line!)
    this.lockedAimDir = null
    this.lockedAimLen = 12.0
    this.aimLocked = false
    this.aimLine = null
    this.aimLineMat = null
    if (this.isArcher) {
      // Crossed horizontal + vertical ultra-slim ribbon so sightline reads crisply at any camera angle
      const pH = new THREE.PlaneGeometry(0.10, 1.0)
      pH.rotateX(-Math.PI * 0.5)
      pH.translate(0, 0, 0.5)
      const pV = new THREE.PlaneGeometry(0.10, 1.0)
      pV.rotateX(-Math.PI * 0.5)
      pV.rotateZ(Math.PI * 0.5)
      pV.translate(0, 0, 0.5)
      const posA = pH.attributes.position.array, posB = pV.attributes.position.array
      const uvA = pH.attributes.uv.array, uvB = pV.attributes.uv.array
      const idxA = pH.index.array, idxB = pV.index.array
      const mergedPos = new Float32Array(posA.length + posB.length)
      mergedPos.set(posA, 0); mergedPos.set(posB, posA.length)
      const mergedUv = new Float32Array(uvA.length + uvB.length)
      mergedUv.set(uvA, 0); mergedUv.set(uvB, uvA.length)
      const vOff = posA.length / 3
      const mergedIdx = new Uint16Array(idxA.length + idxB.length)
      mergedIdx.set(idxA, 0)
      for (let k = 0; k < idxB.length; k++) mergedIdx[idxA.length + k] = idxB[k] + vOff
      const geo = new THREE.BufferGeometry()
      geo.setAttribute('position', new THREE.BufferAttribute(mergedPos, 3))
      geo.setAttribute('uv', new THREE.BufferAttribute(mergedUv, 2))
      geo.setIndex(new THREE.BufferAttribute(mergedIdx, 1))
      pH.dispose(); pV.dispose()

      this.aimLineMat = new THREE.ShaderMaterial({
        glslVersion: THREE.GLSL3,
        transparent: true,
        depthWrite: false,
        depthTest: true,
        side: THREE.DoubleSide,
        uniforms: {
          uPassMode: globalUniforms.uPassMode,
          uTime: globalUniforms.uTime,
          uLocked: { value: 0.0 },
          uPulse: { value: 0.0 },
        },
        vertexShader: /* glsl */ `
          out vec2 vUv;
          void main() {
            vUv = uv;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: /* glsl */ `
          precision highp float;
          layout(location = 0) out vec4 fragColor;
          layout(location = 1) out vec4 fragNormal;
          uniform int uPassMode;
          uniform float uTime;
          uniform float uLocked;
          uniform float uPulse;
          in vec2 vUv;
          void main() {
            if (uPassMode == 2) discard;
            // After rotateX(-PI/2) + translate(+0.5), uv.y=1 is at bow (z=0), uv.y=0 is at tip (z=1)
            float t = 1.0 - vUv.y;
            float edge = 1.0 - abs(vUv.x - 0.5) * 2.0;
            float core = smoothstep(0.05, 0.72, edge);
            float innerCore = smoothstep(0.72, 1.0, edge);
            float fadeEnds = smoothstep(0.0, 0.05, t) * smoothstep(1.0, 0.76, t);
            float dash = mix(smoothstep(-0.15, 0.25, sin(t * 54.0 - uTime * 11.0)), 1.0, uLocked);
            // Calibrated LINEAR HDR colors (stay rich amber / vivid crimson after ACES + sRGB!)
            vec3 colTrack = vec3(0.76, 0.22, 0.03);
            vec3 colLockOuter = vec3(1.15, 0.04, 0.02);
            vec3 colLockCore = mix(vec3(1.35, 0.14, 0.03), vec3(1.55, 0.34, 0.07), uPulse);
            vec3 colLock = mix(colLockOuter, colLockCore, innerCore * 0.85);
            vec3 col = mix(colTrack, colLock, uLocked);
            float alpha = core * fadeEnds * dash * mix(0.42, 0.84, uLocked);
            if (alpha < 0.06) discard;
            fragColor = vec4(col, alpha);
            fragNormal = vec4(0.5, 0.5, 1.0, 0.0);
          }
        `,
      })
      this.aimLine = new THREE.Mesh(geo, this.aimLineMat)
      this.aimLine.position.set(0, 1.36, 0)
      this.aimLine.visible = false
      this.aimLine.frustumCulled = false
      this.rig.root.add(this.aimLine)
    }

    // 3D Ground Triangular Vision Cone (MRT-safe GLSL3 wedge matching detection angle & distance 1:1!)
    this.visionConeMat = new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3,
      transparent: true,
      depthWrite: false,
      depthTest: true,
      side: THREE.DoubleSide,
      uniforms: {
        uPassMode: globalUniforms.uPassMode,
        uTime: globalUniforms.uTime,
        uMode: { value: this.neutralShopGuard ? 3.0 : 0.0 }, // 0=unaware, 1=suspicious, 2=combat, 3=peaceful guard
        uAwareness: { value: 0.0 },
        uDistFade: { value: 1.0 },
      },
      vertexShader: /* glsl */ `
        out vec2 vLocalXZ;
        void main() {
          vLocalXZ = position.xz;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        precision highp float;
        layout(location = 0) out vec4 fragColor;
        layout(location = 1) out vec4 fragNormal;
        uniform int uPassMode;
        uniform float uTime;
        uniform float uMode;
        uniform float uAwareness;
        uniform float uDistFade;
        in vec2 vLocalXZ;
        void main() {
          if (uPassMode == 2 || uPassMode == 1) discard;
          if (uDistFade < 0.02) discard;
          float r = length(vLocalXZ);
          if (r < 0.05 || r > 1.0) discard;
          float ang = abs(atan(vLocalXZ.x, max(0.0001, vLocalXZ.y)));
          float halfAng = 0.55850536; // 32 deg
          float sideDist = max(0.0, (halfAng - ang) * r);
          float sideBorder = smoothstep(0.030, 0.005, sideDist) * smoothstep(0.05, 0.14, r);
          float farBorder = smoothstep(0.955, 0.992, r);
          float border = max(sideBorder, farBorder * 0.85);
          float body = smoothstep(0.05, 0.14, r) * (1.0 - r * 0.42);

          // Linear HDR calibrated colors (crisp antique gold -> amber -> crimson, peaceful steel-blue)
          vec3 baseFill = vec3(0.52, 0.38, 0.11);
          vec3 baseRim  = vec3(0.88, 0.68, 0.24);
          float bodyAlpha = 0.19;
          float rimAlpha = 0.54;

          if (uMode > 2.5) {
            baseFill = vec3(0.09, 0.25, 0.46);
            baseRim  = vec3(0.22, 0.52, 0.82);
            bodyAlpha = 0.15;
            rimAlpha = 0.44;
          } else if (uMode > 1.5) {
            baseFill = vec3(0.92, 0.06, 0.03);
            baseRim  = vec3(1.25, 0.14, 0.05);
            bodyAlpha = 0.18;
            rimAlpha = 0.48;
          } else if (uMode > 0.5) {
            baseFill = vec3(0.88, 0.42, 0.04);
            baseRim  = vec3(1.18, 0.62, 0.09);
            bodyAlpha = 0.24;
            rimAlpha = 0.62;
          }

          // Rising alertness fill wave sweeps outward from feet to tip as awareness fills 0 -> 1!
          float fillWave = (uMode < 1.5 && uAwareness > 0.02)
            ? smoothstep(uAwareness + 0.03, uAwareness - 0.02, r)
            : 0.0;
          float waveEdge = (uMode < 1.5 && uAwareness > 0.03 && uAwareness < 0.99)
            ? smoothstep(0.035, 0.0, abs(r - uAwareness))
            : 0.0;
          vec3 alertFill = mix(vec3(0.95, 0.45, 0.04), vec3(1.12, 0.09, 0.03), smoothstep(0.45, 0.95, uAwareness));
          vec3 col = mix(baseFill, alertFill, fillWave * 0.85);
          col = mix(col, baseRim, clamp(border + waveEdge * 0.9, 0.0, 1.0));

          float alpha = (body * bodyAlpha + border * rimAlpha + fillWave * 0.16 + waveEdge * 0.42) * uDistFade;
          if (alpha < 0.03) discard;
          fragColor = vec4(col, clamp(alpha, 0.0, 0.78));
          fragNormal = vec4(0.5, 0.5, 1.0, 0.0);
        }
      `,
    })
    this.visionCone = new THREE.Mesh(getSharedVisionConeGeo(), this.visionConeMat)
    this.visionCone.position.set(0, 0.16, 0)
    this.visionCone.scale.set(this.currentSightRange, 1, this.currentSightRange)
    this.visionCone.frustumCulled = false
    this.rig.root.add(this.visionCone)
  }

  _hideAimLine() {
    if (this.aimLine) this.aimLine.visible = false
    this.aimLocked = false
  }

  alertTo(worldPos, immediateCombat = false) {
    if (this.dead) return
    this.investigatePos = worldPos.clone()
    this.lastKnownPos = worldPos.clone()
    this.lostSightTimer = 0
    if (immediateCombat) {
      this.shopHostile = true
      this.awareness = 1.0
      this.alertState = 'combat'
    } else if (this.alertState === 'unaware') {
      this.awareness = Math.max(this.awareness, 0.48)
      this.alertState = 'suspicious'
    }
  }

  applyChill(dur = 3.5) {
    if (this.dead) return
    this.chillTimer = Math.max(this.chillTimer, dur)
  }

  applyBurn(dur = 3.6) {
    if (this.dead) return
    this.burnTimer = Math.max(this.burnTimer, dur)
  }

  blindStagger(dur = 3.5) {
    if (this.dead) return
    this.state = 'stagger'; this.stateTimer = Math.max(this.stateTimer, dur); this.rig.telegraphStar.visible = false
    this._hideAimLine()
  }

  putToSleep(dur = 7.0) {
    if (this.dead) return
    this.sleepTimer = Math.max(this.sleepTimer, dur)
    this.state = 'stagger'; this.stateTimer = Math.max(this.stateTimer, dur)
    this.awareness = 0; this.alertState = 'unaware'; this.investigatePos = null; this.lastKnownPos = null; this.lostSightTimer = 0
    this.rig.telegraphStar.visible = false
    if (this.visionCone) this.visionCone.visible = false
    this._hideAimLine()
  }

  _alertNearbySquad(allEnemies, targetPos) {
    if (this.alertedSquad || !allEnemies || !allEnemies.length) return
    this.alertedSquad = true
    const rad = BALANCE.enemies.squadAlertRadius || 9.5
    const directRad = rad * 0.65
    for (const other of allEnemies) {
      if (other === this || other.dead || other.sleepTimer > 0) continue
      if (other.faction !== this.faction) continue
      if (other.neutralShopGuard && !other.shopHostile && other.shopId !== this.shopId) continue
      const d = Math.hypot(other.pos.x - this.pos.x, other.pos.z - this.pos.z)
      if (d <= directRad) {
        other.alertTo(targetPos, true)
      } else if (d <= rad && other.alertState !== 'combat') {
        // Slightly further buddies turn suspicious '?' to check out the shout instead of telepathic instant chase!
        other.alertTo(targetPos, false)
        other.awareness = Math.max(other.awareness, 0.62)
      }
    }
  }

  takeDamage(dmg, fromPos, heavy = false, poiseDmg = 28, allEnemies = null) {
    if (this.dead) return false
    this.hp -= dmg; this.hitFlash = 1.0
    this.shopHostile = true
    this.awareness = 1.0
    this.alertState = 'combat'
    this.lostSightTimer = 0
    this.investigatePos = fromPos.clone()
    this.lastKnownPos = fromPos.clone()
    this.poise = Math.max(0, this.poise - poiseDmg)
    this.poiseRegenDelay = 2.2
    const push = new THREE.Vector3().subVectors(this.pos, fromPos).setY(0)
    if (push.lengthSq() > 0.001) push.normalize()

    if (this.hp <= 0) {
      this.dead = true; this.rig.root.visible = false; this.rig.telegraphStar.visible = false; this._hideAimLine()
      if (this.visionCone) this.visionCone.visible = false
      this.effects.spawnShockRing(this.pos.x, this.pos.y + 0.5, this.pos.z, '#d97834', 16, 4.4)
      this.effects.spawnDust(this.pos.x, this.pos.y + 0.6, this.pos.z, 10, '#a6aab2')
      return true
    }

    // Surviving a hit shouts to alert nearby squadmates!
    if (allEnemies) this._alertNearbySquad(allEnemies, fromPos)

    // REAL HYPER-ARMOR & POISE: Enemies CANNOT be perma-stunlocked out of windup/strike by light spam!
    const inCommitSwing = this.state === 'windup' || this.state === 'strike'
    const poiseBroken = this.poise <= 0
    if (poiseBroken) {
      this.poise = this.maxPoise
      this.vel.copy(push).multiplyScalar(heavy ? 6.8 : 4.2)
      this.state = 'stagger'; this.stateTimer = heavy ? 0.62 : 0.42; this.rig.telegraphStar.visible = false; this._hideAimLine()
    } else if (!inCommitSwing) {
      this.vel.copy(push).multiplyScalar(2.4)
      // Light hits outside windup only nudge briefly; never lock out enemy offense
      if (heavy && this.tier !== 'boss' && this.tier !== 'elite') {
        this.state = 'stagger'; this.stateTimer = 0.28; this.rig.telegraphStar.visible = false; this._hideAimLine()
      }
    } else {
      // Powered straight through your light spam with Hyper-Armor!
      this.vel.addScaledVector(push, 0.9)
    }
    return false
  }

  staggerFromParry() {
    this.state = 'stagger'; this.stateTimer = 2.4; this.exposedTimer = 2.6; this.hitFlash = 1.0; this.rig.telegraphStar.visible = false; this._hideAimLine()
    this.vel.set(-Math.sin(this.facing), 0, -Math.cos(this.facing)).multiplyScalar(5.8)
  }

  update(dt, hero, world, callbacks, allEnemies = [], allies = [], arrowSys = null) {
    if (this.dead) return
    this.animClock += dt
    this.hitFlash = Math.max(0, this.hitFlash - dt * 6.5)
    this.arrowCooldown = Math.max(0, this.arrowCooldown - dt)
    if (this.exposedTimer > 0) this.exposedTimer = Math.max(0, this.exposedTimer - dt)
    if (this.chillTimer > 0) this.chillTimer = Math.max(0, this.chillTimer - dt)
    if (this.burnTimer > 0) {
      this.burnTimer = Math.max(0, this.burnTimer - dt)
      this.burnTick += dt
      if (this.burnTick >= 0.72) {
        this.burnTick = 0
        this.effects.spawnSparks(this.pos.x, this.pos.y + 1.15, this.pos.z, 6, '#ff9838', '#ff3b22')
        this.hp -= 6
        this.hitFlash = Math.max(this.hitFlash, 0.45)
        if (callbacks.onFloatingText) callbacks.onFloatingText(this.pos, '灼 -6', '#ff7842')
        if (this.hp <= 0) {
          this.dead = true; this.rig.root.visible = false; this.rig.telegraphStar.visible = false; this._hideAimLine()
          if (this.visionCone) this.visionCone.visible = false
          if (callbacks.onEnemyKilled) callbacks.onEnemyKilled(this, false)
          return
        }
      }
    }
    if (this.poiseRegenDelay > 0) this.poiseRegenDelay -= dt
    else this.poise = Math.min(this.maxPoise, this.poise + 22 * dt)
    this.rig.setHitFlash(this.hitFlash)

    if (this.sleepTimer > 0) {
      this.sleepTimer = Math.max(0, this.sleepTimer - dt)
      this.vel.multiplyScalar(0.8)
      this.rig.root.position.copy(this.pos)
      this.rig.root.rotation.y = this.facing
      this._applyPose(0)
      return
    }

    const toHero = new THREE.Vector3(hero.pos.x - this.pos.x, 0, hero.pos.z - this.pos.z)
    const distHero = toHero.length()
    const attackRange = this.isArcher ? 13.5 : this.isCaptain ? 2.95 : 2.35

    // 1. Honest Triangular Vision Cone + Wall Line-of-Sight + Shakeable Pursuit!
    // Enemies ONLY aggro when they actually spot you in their 64° ground triangle (with clear LOS),
    // or if you physically bump into them / sprint loudly to draw '?' investigation!
    let heroHasLOS = false
    const baseSight = this.sightRangeOverride || ENEMY_BASE_SIGHT
    const sightRange = baseSight * BALANCE.enemies.visionMult * (hero.stealth ? BALANCE.hero.stealthSightFactor : 1.0) * (hero.inShelter ? 0.76 : 1.0)
    this.currentSightRange = sightRange
    if (!hero.dead) {
      const fwdX = Math.sin(this.facing), fwdZ = Math.cos(this.facing)
      const dotFwd = distHero > 0.01 ? (toHero.x * fwdX + toHero.z * fwdZ) / distHero : 1
      heroHasLOS = distHero < 24.0 ? hasWorldLineOfSight(world, this.pos.x, this.pos.z, hero.pos.x, hero.pos.z) : false
      const inCone = dotFwd >= ENEMY_VISION_COS && distHero < sightRange && heroHasLOS
      const bumpClose = distHero < (hero.stealth ? 1.15 : 1.75) && heroHasLOS
      const heard = distHero < hero.noiseRadius && (heroHasLOS || distHero < hero.noiseRadius * 0.55)

      if (this.neutralShopGuard && !this.shopHostile) {
        if (distHero < 8.5 && heroHasLOS) {
          const wantYaw = Math.atan2(toHero.x, toHero.z)
          let dYaw = wantYaw - this.facing
          while (dYaw > Math.PI) dYaw -= Math.PI * 2
          while (dYaw < -Math.PI) dYaw += Math.PI * 2
          this.facing += dYaw * Math.min(1, dt * 3.5)
        }
        // Catch player trespassing into restricted back vault hall!
        const rz = this.restrictedZone
        const inRestricted = rz && hero.pos.x > rz.minX && hero.pos.x < rz.maxX && hero.pos.z > rz.minZ && hero.pos.z < rz.maxZ
        if (inRestricted && (inCone || bumpClose || heard)) {
          this.shopHostile = true
          this.awareness = 1.0
          this.alertState = 'combat'
          this.lostSightTimer = 0
          this.lastKnownPos = hero.pos.clone()
          this.audio.playAlert(true)
          if (callbacks.onShopSecurityTriggered) {
            callbacks.onShopSecurityTriggered(this.shopId, '擅闯后堂金库禁地', false)
          }
        }
      } else if (this.alertState === 'combat') {
        // Active chase: maintain lock ONLY while hero stays in sight & pursuit range;
        // breaking LOS behind walls or sprinting out of range cleanly shakes off pursuers!
        const keepSightDist = this.isPolice ? 17.5 : 14.5
        const seesInCombat = heroHasLOS && distHero < keepSightDist && (dotFwd > 0.05 || distHero < 6.5)
        if (seesInCombat) {
          this.lostSightTimer = 0
          this.awareness = 1.0
          this.lastKnownPos = hero.pos.clone()
          this.investigatePos = hero.pos.clone()
        } else {
          this.lostSightTimer += dt
          const distHome = Math.hypot(this.pos.x - this.home.x, this.pos.z - this.home.z)
          const maxChaseDist = this.isPolice ? 26.0 : 19.5
          const maxLostSec = this.isPolice ? 4.8 : 3.4
          const overLeash = !this.isPolice && !this.isConvoyEscort && distHome > 28.0 && distHero > 10.5
          if (distHero > maxChaseDist || this.lostSightTimer >= maxLostSec || overLeash) {
            this.lostSightTimer = 0
            this.alertedSquad = false
            this._hideAimLine()
            if (overLeash || distHero > maxChaseDist) {
              this.alertState = 'unaware'
              this.awareness = 0
              this.investigatePos = null
              this.lastKnownPos = null
            } else {
              this.alertState = 'suspicious'
              this.awareness = 0.54
              this.investigatePos = this.lastKnownPos ? this.lastKnownPos.clone() : null
            }
            if (callbacks.onEnemyLostTarget) callbacks.onEnemyLostTarget(this)
          }
        }
      } else if (inCone || bumpClose) {
        const distFrac = Math.min(1, distHero / Math.max(1, sightRange))
        const guardBoost = this.stationaryGuard ? 1.45 : 1.0
        const gain = (bumpClose ? 2.4 : (1.55 - distFrac * 0.80)) * BALANCE.enemies.awarenessSpeedMult * guardBoost
        const prevAlert = this.alertState
        this.awareness = Math.min(1.0, this.awareness + gain * dt)
        this.investigatePos = hero.pos.clone()
        this.lastKnownPos = hero.pos.clone()
        if (this.awareness >= 1.0) {
          this.alertState = 'combat'
          this.lostSightTimer = 0
          if (prevAlert !== 'combat') {
            this.audio.playAlert(true)
            this._alertNearbySquad(allEnemies, hero.pos)
          }
        } else if (this.awareness >= 0.28 && prevAlert === 'unaware') {
          this.alertState = 'suspicious'
          this.audio.playAlert(false)
        }
      } else if (heard) {
        // Sound alone only raises '?' suspicion (capped at 0.78) to turn & inspect — NEVER telepathic instant combat!
        const prevAlert = this.alertState
        this.awareness = Math.min(0.78, this.awareness + 0.52 * BALANCE.enemies.awarenessSpeedMult * dt)
        this.investigatePos = hero.pos.clone()
        if (this.awareness >= 0.28 && prevAlert === 'unaware') {
          this.alertState = 'suspicious'
          this.audio.playAlert(false)
        }
      } else if (this.awareness > 0) {
        // Stepping out of the vision triangle decays awareness cleanly back to patrol!
        this.awareness = Math.max(0, this.awareness - 0.34 * dt)
        if (this.awareness < 0.14) {
          this.alertState = 'unaware'
          this.investigatePos = null
          this.alertedSquad = false
        }
      }
    }

    if (this.aggroAllyTimer > 0) {
      this.aggroAllyTimer = Math.max(0, this.aggroAllyTimer - dt)
      if (this.aggroAllyTimer <= 0 || !this.aggroAlly || this.aggroAlly.downed) this.aggroAlly = null
    }
    // Check if an active Mercenary Ally (including ranged archers shooting us!) draws our aggro!
    let closestAlly = null, closestAllyD = 12.5
    if (this.alertState === 'combat' && allies && allies.length) {
      if (this.aggroAlly && !this.aggroAlly.downed) {
        const dAggro = Math.hypot(this.aggroAlly.pos.x - this.pos.x, this.aggroAlly.pos.z - this.pos.z)
        if (dAggro < 15.5) { closestAlly = this.aggroAlly; closestAllyD = dAggro }
      }
      if (!closestAlly) {
        for (const al of allies) {
          if (al.downed) continue
          const da = Math.hypot(al.pos.x - this.pos.x, al.pos.z - this.pos.z)
          const bias = al.ranged ? 1.05 : 0.88
          if (da < closestAllyD && da < distHero * bias) { closestAllyD = da; closestAlly = al }
        }
      }
    }

    // 2. Rival Faction Skirmish Detection (Bandits vs Imperial Troops!)
    if (this.alertState !== 'combat') {
      if (this.rivalTarget && (this.rivalTarget.dead || Math.hypot(this.rivalTarget.pos.x - this.pos.x, this.rivalTarget.pos.z - this.pos.z) > 16)) {
        this.rivalTarget = null
      }
      if (!this.rivalTarget && allEnemies.length > 1) {
        for (const other of allEnemies) {
          if (other === this || other.dead || other.faction === this.faction) continue
          if (Math.hypot(other.pos.x - this.pos.x, other.pos.z - this.pos.z) < 9.5) {
            this.rivalTarget = other
            break
          }
        }
      }
    } else {
      this.rivalTarget = null
    }

    const activeTarget = closestAlly
      ? { kind: 'ally', pos: closestAlly.pos, obj: closestAlly }
      : this.alertState === 'combat' && !hero.dead
        ? { kind: 'hero', pos: hero.pos, obj: hero }
        : this.rivalTarget && !this.rivalTarget.dead
          ? { kind: 'rival', pos: this.rivalTarget.pos, obj: this.rivalTarget }
          : null

    if (this.state === 'stagger') {
      this.stateTimer -= dt; this.vel.multiplyScalar(Math.max(0, 1 - dt * 9)); this._hideAimLine()
      if (this.stateTimer <= 0) this.state = 'patrol'
    } else if (this.state === 'windup') {
      this.stateTimer -= dt; this.vel.multiplyScalar(Math.max(0, 1 - dt * 12))
      if (this.isArcher) {
        // Honest two-phase ranged telegraph:
        // Phase A (stateTimer > 0.24): softly tracks current position (no psychic velocity lead!)
        // Phase B (stateTimer <= 0.24): LOCKS exact firing line — sidestepping cleanly dodges the bolt!
        if (!this.aimLocked && activeTarget) {
          const wantYaw = Math.atan2(activeTarget.pos.x - this.pos.x, activeTarget.pos.z - this.pos.z)
          let dYaw = wantYaw - this.facing
          while (dYaw > Math.PI) dYaw -= Math.PI * 2
          while (dYaw < -Math.PI) dYaw += Math.PI * 2
          this.facing += dYaw * Math.min(1, dt * 8.5)
          if (this.stateTimer <= 0.24) {
            this.aimLocked = true
            const spread = (Math.random() - 0.5) * 0.045 // subtle natural bow variance
            const lockYaw = Math.atan2(activeTarget.pos.x - this.pos.x, activeTarget.pos.z - this.pos.z) + spread
            this.facing = lockYaw
            this.lockedAimDir = new THREE.Vector3(Math.sin(lockYaw), 0, Math.cos(lockYaw))
            this.lockedAimLen = Math.min(16.0, Math.max(7.5, Math.hypot(activeTarget.pos.x - this.pos.x, activeTarget.pos.z - this.pos.z) + 3.0))
            if (this.audio.playTelegraphGlint) this.audio.playTelegraphGlint(false)
          }
        }
        if (this.aimLine && this.aimLineMat) {
          this.aimLine.visible = true
          const dLine = this.aimLocked
            ? this.lockedAimLen
            : (activeTarget ? Math.min(15.5, Math.max(6.0, Math.hypot(activeTarget.pos.x - this.pos.x, activeTarget.pos.z - this.pos.z) + 2.2)) : 11)
          const wScale = this.aimLocked ? 1.15 : 0.78
          this.aimLine.scale.set(wScale, wScale, dLine)
          this.aimLineMat.uniforms.uLocked.value = this.aimLocked ? 1.0 : 0.0
          this.aimLineMat.uniforms.uPulse.value = 0.5 + 0.5 * Math.sin(this.animClock * 36)
        }
      } else if (activeTarget) {
        this.facing = Math.atan2(activeTarget.pos.x - this.pos.x, activeTarget.pos.z - this.pos.z)
      }
      this.rig.telegraphStar.visible = true; this.rig.telegraphStar.rotation.y += dt * (this.heavyStrike || this.aimLocked ? 16 : 10)
      if (this.rig.telegraphMat) {
        const redAlert = this.heavyStrike || (this.isArcher && this.aimLocked)
        this.rig.telegraphMat.uniforms.uBaseColor.value.set(redAlert ? '#ff3a28' : '#ffe070')
        this.rig.telegraphMat.uniforms.uEmissive.value.set(redAlert ? '#ff1810' : '#ff5e1a')
      }
      this.rig.telegraphStar.scale.setScalar((this.heavyStrike || this.aimLocked ? 1.18 : 0.82) + Math.sin(this.animClock * 28) * 0.30)
      if (this.stateTimer <= 0) {
        this.state = 'strike'; this.stateTimer = 0.30; this.didStrike = false
        this.rig.telegraphStar.visible = false
        if (this.isArcher && this.audio.playBowShot) this.audio.playBowShot()
        else this.audio.playWhoosh(this.isCaptain ? 0.68 : 0.9)
      }
    } else if (this.state === 'strike') {
      this.stateTimer -= dt
      if (!this.isArcher) {
        const stopD = this.isCaptain ? 1.65 : 1.38
        const dT = activeTarget ? Math.hypot(activeTarget.pos.x - this.pos.x, activeTarget.pos.z - this.pos.z) : 99
        const lungeScale = this.didStrike ? 0.0 : dT <= stopD ? 0.0 : Math.min(1.0, (dT - stopD) / 1.45)
        if (lungeScale > 0.01) {
          const lungeSp = (this.heavyStrike ? 8.2 : this.isCaptain ? 7.2 : 6.4) * lungeScale
          this.vel.set(Math.sin(this.facing), 0, Math.cos(this.facing)).multiplyScalar(lungeSp)
        } else {
          this.vel.multiplyScalar(Math.max(0, 1 - dt * 15))
        }
      } else this.vel.multiplyScalar(0.85)
      if (!this.didStrike && this.stateTimer < 0.24 && (activeTarget || this.lockedAimDir)) {
        this.didStrike = true
        if (this.isArcher && arrowSys) {
          this.arrowCooldown = BALANCE.enemies.archerFireCooldown
          // Fire strictly along the pre-locked telegraph direction (ZERO release-frame aimbot snap!)
          const dir = this.lockedAimDir
            ? this.lockedAimDir.clone().normalize()
            : new THREE.Vector3(Math.sin(this.facing), 0, Math.cos(this.facing)).normalize()
          this._hideAimLine()
          this.lockedAimDir = null
          arrowSys.spawnArrow(
            new THREE.Vector3(this.pos.x, this.pos.y + 1.45, this.pos.z),
            dir,
            Math.round(BALANCE.enemies.arrowDamage * BALANCE.enemies.damageMult),
            'enemy',
            this.pos,
          )
        } else if (activeTarget) {
          const dT = Math.hypot(activeTarget.pos.x - this.pos.x, activeTarget.pos.z - this.pos.z)
          if (dT <= attackRange + (this.heavyStrike ? 1.05 : 0.72)) {
            const baseRaw = this.tier === 'boss' ? 34 : this.tier === 'elite' ? 24 : this.tier === 'soldier' ? 19 : 17
            const rawD = this.heavyStrike ? Math.round(baseRaw * 1.35) : baseRaw
            const dmg = Math.round(rawD * BALANCE.enemies.damageMult)
            if (activeTarget.kind === 'hero') {
              hero.takeHit(dmg, this.pos, () => this.staggerFromParry(), callbacks.onFloatingText, { isHeavy: this.heavyStrike })
            } else if (activeTarget.kind === 'ally') {
              activeTarget.obj.takeDamage(dmg, callbacks.onFloatingText)
            } else {
              const killed = activeTarget.obj.takeDamage(Math.round(dmg * 0.65), this.pos, this.heavyStrike, 30)
              this.effects.spawnSparks(activeTarget.pos.x, activeTarget.pos.y + 1.3, activeTarget.pos.z, 10, '#ffcf70', '#ff6428')
              if (killed && callbacks.onEnemyKilled) callbacks.onEnemyKilled(activeTarget.obj, true)
            }
          }
        }
      }
      if (this.stateTimer <= 0) { this._hideAimLine(); this.state = 'recover'; this.stateTimer = this.isArcher ? 0.36 : this.tier === 'boss' ? 0.38 : 0.44 }
    } else if (this.state === 'recover') {
      this.stateTimer -= dt; this.vel.multiplyScalar(Math.max(0, 1 - dt * 10)); this._hideAimLine()
      if (this.stateTimer <= 0) this.state = 'patrol'
    } else if (activeTarget) {
      // When chasing a hidden hero who broke sight, pursue lastKnownPos rather than wallhacking!
      const useLastKnown = activeTarget.kind === 'hero' && this.lostSightTimer > 0.35 && this.lastKnownPos
      const tgtPos = useLastKnown ? this.lastKnownPos : activeTarget.pos
      const dx = tgtPos.x - this.pos.x, dz = tgtPos.z - this.pos.z
      const d = Math.hypot(dx, dz)
      this.state = 'chase'
      if (d > 0.25) this.facing = Math.atan2(dx, dz)
      if (this.isArcher) {
        const canShoot = !useLastKnown && (activeTarget.kind !== 'hero' || heroHasLOS)
        if (canShoot && d <= attackRange && d >= 5.0 && this.arrowCooldown <= 0) {
          this.heavyStrike = false
          this.aimLocked = false
          this.lockedAimDir = null
          this.state = 'windup'; this.stateTimer = 0.56
        } else if (canShoot && d < 5.0) {
          const sp = 3.8 * BALANCE.enemies.speedMult
          this.vel.x = THREE.MathUtils.lerp(this.vel.x, -(dx / Math.max(0.1, d)) * sp, Math.min(1, dt * 7))
          this.vel.z = THREE.MathUtils.lerp(this.vel.z, -(dz / Math.max(0.1, d)) * sp, Math.min(1, dt * 7))
        } else if (d > (useLastKnown ? 1.2 : attackRange) || !canShoot) {
          const sp = 4.2 * BALANCE.enemies.speedMult
          const invD = 1 / Math.max(0.1, d)
          this.vel.x = THREE.MathUtils.lerp(this.vel.x, dx * invD * sp, Math.min(1, dt * 8))
          this.vel.z = THREE.MathUtils.lerp(this.vel.z, dz * invD * sp, Math.min(1, dt * 8))
        } else {
          this.vel.multiplyScalar(0.85)
        }
      } else if (!useLastKnown && d <= attackRange + 0.35) {
        this.strikeCount++
        this.heavyStrike = (this.tier === 'boss' && this.strikeCount % 2 === 0) || (this.tier === 'elite' && this.strikeCount % 3 === 0)
        this.state = 'windup'; this.stateTimer = this.heavyStrike ? 0.50 : this.isCaptain ? 0.38 : 0.35
        if (this.audio.playTelegraphGlint) this.audio.playTelegraphGlint(this.heavyStrike)
      } else if (d > 0.6) {
        const policeBoost = this.isPolice ? 0.30 : 0
        const chillMult = this.chillTimer > 0 ? 0.56 : 1.0
        const speed = ((this.tier === 'boss' ? 4.45 : this.tier === 'elite' ? 4.4 : this.tier === 'bandit' ? 4.45 : 4.2) + policeBoost) * BALANCE.enemies.speedMult * chillMult
        // Active flanking curve when closing from mid-distance so packs encircle instead of stacking!
        let moveYaw = Math.atan2(dx, dz)
        if (!useLastKnown && d > 2.8 && d < 10.5) moveYaw += this.flankSign * this.flankOffset * ((d - 2.8) / 7.7)
        this.vel.x = THREE.MathUtils.lerp(this.vel.x, Math.sin(moveYaw) * speed, Math.min(1, dt * 9))
        this.vel.z = THREE.MathUtils.lerp(this.vel.z, Math.cos(moveYaw) * speed, Math.min(1, dt * 9))
      } else {
        this.vel.multiplyScalar(0.82)
      }
    } else if (this.alertState === 'suspicious' && this.investigatePos) {
      this.state = 'patrol'
      const dx = this.investigatePos.x - this.pos.x, dz = this.investigatePos.z - this.pos.z
      const d = Math.hypot(dx, dz)
      if (d > 1.8) {
        this.vel.x = THREE.MathUtils.lerp(this.vel.x, (dx / d) * 2.45, Math.min(1, dt * 6))
        this.vel.z = THREE.MathUtils.lerp(this.vel.z, (dz / d) * 2.45, Math.min(1, dt * 6))
        this.facing = Math.atan2(dx, dz)
      } else {
        this.vel.multiplyScalar(0.8)
        this.awareness = Math.max(0, this.awareness - 0.16 * dt)
        if (this.awareness < 0.25) { this.alertState = 'unaware'; this.investigatePos = null }
      }
    } else if (this.stationaryGuard) {
      // Stationary gate sentinel: return to post if displaced, then hold facing with a gentle ±8° watch sweep!
      const hdx = this.home.x - this.pos.x, hdz = this.home.z - this.pos.z
      const hd = Math.hypot(hdx, hdz)
      if (hd > 0.65) {
        this.state = 'patrol'
        this.vel.x = THREE.MathUtils.lerp(this.vel.x, (hdx / hd) * 1.9, Math.min(1, dt * 6))
        this.vel.z = THREE.MathUtils.lerp(this.vel.z, (hdz / hd) * 1.9, Math.min(1, dt * 6))
        this.facing = Math.atan2(hdx, hdz)
      } else {
        this.state = 'idle'
        this.vel.multiplyScalar(0.78)
        const targetYaw = this.guardFacing + Math.sin(this.animClock * 0.85 + this.home.x) * 0.14
        let dYaw = targetYaw - this.facing
        while (dYaw > Math.PI) dYaw -= Math.PI * 2
        while (dYaw < -Math.PI) dYaw += Math.PI * 2
        this.facing += dYaw * Math.min(1, dt * 3.8)
      }
    } else {
      // Multi-waypoint organic snow patrol!
      this.state = 'patrol'
      if (this.patrolWait > 0) {
        this.patrolWait -= dt
        this.vel.multiplyScalar(0.82)
      } else {
        const wp = this.patrolPoints[this.patrolIdx]
        const dx = wp[0] - this.pos.x, dz = wp[1] - this.pos.z, d = Math.hypot(dx, dz)
        if (d > 0.7) {
          this.vel.x = THREE.MathUtils.lerp(this.vel.x, (dx / d) * 1.75, Math.min(1, dt * 6))
          this.vel.z = THREE.MathUtils.lerp(this.vel.z, (dz / d) * 1.75, Math.min(1, dt * 6))
          this.facing = Math.atan2(dx, dz)
        } else {
          this.patrolIdx = (this.patrolIdx + 1) % this.patrolPoints.length
          this.patrolWait = 1.4 + Math.random() * 1.8
        }
      }
    }

    const res = world.resolveCollision(this.pos.x + this.vel.x * dt, this.pos.z + this.vel.z * dt, 0.48)
    this.pos.x = res.x; this.pos.z = res.z
    if (!hero.dead && hero.state !== 'dodge') {
      const minSep = this.tier === 'boss' ? 1.08 : 0.96
      const dx = this.pos.x - hero.pos.x, dz = this.pos.z - hero.pos.z
      const d = Math.hypot(dx, dz)
      if (d < minSep) {
        const nx = d > 0.001 ? dx / d : -Math.sin(this.facing)
        const nz = d > 0.001 ? dz / d : -Math.cos(this.facing)
        this.pos.x = hero.pos.x + nx * minSep
        this.pos.z = hero.pos.z + nz * minSep
        const vDot = this.vel.x * nx + this.vel.z * nz
        if (vDot < 0) { this.vel.x -= nx * vDot; this.vel.z -= nz * vDot }
        const clamped = world.resolveCollision(this.pos.x, this.pos.z, 0.48)
        this.pos.x = clamped.x; this.pos.z = clamped.z
      }
    }
    const hFn = world.getTerrainHeight || getTerrainHeight
    this.pos.y = hFn(this.pos.x, this.pos.z) + (world.isPointInShelter && world.isPointInShelter(this.pos.x, this.pos.z) ? 0.24 : 0)
    this.rig.root.position.copy(this.pos)
    this.rig.root.rotation.y = this.facing
    if (this.visionCone && this.visionConeMat) {
      const distFade = Math.max(0, Math.min(1, (30.0 - distHero) / 8.0))
      const showCone = !this.dead && this.sleepTimer <= 0 && distFade > 0.02
      this.visionCone.visible = showCone
      if (showCone) {
        const displayLen = this.alertState === 'combat' ? Math.min(this.currentSightRange, 9.5) : this.currentSightRange
        this.visionCone.scale.set(displayLen, 1, displayLen)
        // Gently pitch triangle to hug local snow terrain slope ahead!
        const probeD = Math.min(6.0, displayLen * 0.55)
        const hAhead = hFn(this.pos.x + Math.sin(this.facing) * probeD, this.pos.z + Math.cos(this.facing) * probeD)
        const slopePitch = THREE.MathUtils.clamp(-Math.atan2(hAhead - this.pos.y, probeD), -0.26, 0.26)
        this.visionCone.rotation.x = slopePitch
        this.visionConeMat.uniforms.uMode.value = (this.neutralShopGuard && !this.shopHostile)
          ? 3.0
          : this.alertState === 'combat'
            ? 2.0
            : (this.alertState === 'suspicious' || this.awareness > 0.06)
              ? 1.0
              : 0.0
        this.visionConeMat.uniforms.uAwareness.value = this.awareness
        const cinemaDim = hero && hero.state === 'skill' ? 0.22 : 1.0
        this.visionConeMat.uniforms.uDistFade.value = distFade * cinemaDim
      }
    }
    this._applyPose(Math.hypot(this.vel.x, this.vel.z))
  }

  _applyPose(speed) {
    const t = this.steppedMode ? Math.floor(this.animClock * 12) / 12 : this.animClock
    const r = this.rig
    const wObj = r.weapons[this.weaponKey]
    r.pelvis.position.set(0, 1.1, 0); r.pelvis.rotation.set(0, 0, 0)
    r.spine.rotation.set(0, 0, 0); r.torso.rotation.set(0, 0, 0); r.head.rotation.set(0, 0, 0)
    r.armL.shoulder.rotation.set(0.1, 0, 0.16); r.armL.elbow.rotation.set(-0.4, 0, 0); r.armL.elbowCap.rotation.set(-0.2, 0, 0)
    r.armR.shoulder.rotation.set(0.22, 0.15, -0.22); r.armR.elbow.rotation.set(-0.4, 0, 0); r.armR.elbowCap.rotation.set(-0.2, 0, 0)
    r.weaponSocket.rotation.set(0, 0, 0)

    if (this.state === 'windup') {
      if (this.isArcher) {
        // Disciplined Song archer stance: steady braced knees, bow extended forward along aiming line!
        r.pelvis.position.y = 1.02
        r.spine.rotation.y = -0.32; r.torso.rotation.y = -0.36
        r.head.rotation.y = 0.62
        r.armR.shoulder.rotation.set(-1.38, -0.12, -0.12); r.armR.elbow.rotation.x = -0.16; r.armR.elbowCap.rotation.x = -0.08
        r.armL.shoulder.rotation.set(-1.26, 0.35, 0.25); r.armL.elbow.rotation.x = -1.25; r.armL.elbowCap.rotation.x = -0.55
        placeFootIK(r, r.legL, -0.24, 0.0, 0.32, 0.28, 0)
        placeFootIK(r, r.legR, 0.24, 0.0, -0.30, 0.26, 0)
      } else {
        r.pelvis.position.y = 0.98
        r.spine.rotation.y = -0.45; r.torso.rotation.y = -0.52
        r.armR.shoulder.rotation.set(-2.05, -0.35, -0.38); r.armR.elbow.rotation.x = -0.45; r.armR.elbowCap.rotation.x = -0.22
        placeFootIK(r, r.legL, -0.22, 0.0, 0.34, 0.3, 0)
        placeFootIK(r, r.legR, 0.24, 0.0, -0.36, 0.25, 0)
      }
    } else if (this.state === 'strike') {
      if (this.isArcher) {
        r.pelvis.position.y = 1.01
        r.spine.rotation.set(-0.08, -0.22, 0); r.torso.rotation.set(-0.06, -0.24, 0)
        r.head.rotation.y = 0.44
        r.armR.shoulder.rotation.set(-1.42, -0.08, -0.10); r.armR.elbow.rotation.x = -0.14
        r.armL.shoulder.rotation.set(-0.95, 0.55, 0.45); r.armL.elbow.rotation.x = -0.55
        placeFootIK(r, r.legL, -0.24, 0.0, 0.30, 0.28, 0)
        placeFootIK(r, r.legR, 0.24, 0.0, -0.32, 0.26, 0)
      } else {
        r.pelvis.position.y = 0.94
        r.spine.rotation.set(0.16, 0.5, 0); r.torso.rotation.set(0.14, 0.55, 0)
        r.armR.shoulder.rotation.set(-1.12, 0.82, -0.24)
        placeFootIK(r, r.legL, -0.22, 0.0, 0.54, 0.32, 0)
        placeFootIK(r, r.legR, 0.24, 0.0, -0.52, 0.2, -0.15)
      }
    } else if (this.state === 'stagger') {
      r.pelvis.position.y = 1.02; r.spine.rotation.x = -0.24; r.torso.rotation.x = -0.22
      r.armL.shoulder.rotation.z = 0.85; r.armR.shoulder.rotation.z = -0.85
      placeFootIK(r, r.legL, -0.22, 0.0, 0.15, 0.25, 0)
      placeFootIK(r, r.legR, 0.22, 0.0, -0.25, 0.25, 0)
    } else if (speed > 0.3) {
      applyIKRunLegs(r, t * 8.2, 0.38, 0.2, false)
      r.spine.rotation.x = 0.1; r.torso.rotation.x = 0.1
      const s = Math.sin(t * 8.2)
      r.armL.shoulder.rotation.x = -s * 0.52; r.armR.shoulder.rotation.x = 0.28 + s * 0.25
    } else {
      r.pelvis.position.y = 1.08 + Math.sin(t * 2.1) * 0.018
      r.pelvis.rotation.y = -0.2; r.head.rotation.y = 0.22
      placeFootIK(r, r.legL, -0.2, 0.0, 0.24, 0.26, 0)
      placeFootIK(r, r.legR, 0.2, 0.0, -0.18, 0.24, 0)
    }

    if (wObj && wObj.isPolearm && this.state !== 'stagger') {
      lockLeftHandToPolearm(r, wObj)
    }

    if (r.cloakUpper) {
      const w = Math.sin(t * 3.4) * 0.12
      r.cloakUpper.rotation.x = 0.24 + w; r.cloakMid.rotation.x = 0.14 + w * 1.2; r.cloakLower.rotation.x = 0.1 + w * 1.4
    }
  }
}

export function buildEncounterNpc(scene, globalUniforms, enc, heightFn = getTerrainHeight) {
  const styleMap = {
    scout: { heroStyle: 'zhugui', tunic: '#54594a', robe: '#474d3e', cloak: '#42473a', accent: '#dbc472', hasCloak: false, defaultWeapon: 'rod' },
    monk: { heroStyle: 'luzhishen', tunic: '#1a1c22', robe: '#1a1c22', armor: '#2c2e36', kneeArmor: '#3a3d46', accent: '#c89b44', bald: true, defaultWeapon: 'monkStaff' },
    merchant: { tunic: '#7a5d3b', robe: '#685038', armor: '#524436', accent: '#b89452', defaultWeapon: 'staff' },
    innkeeper: { tunic: '#5c2d24', robe: '#4a241d', armor: '#3e221e', accent: '#b87c42', defaultWeapon: 'sabre' },
    taoist: { tunic: '#223354', robe: '#2d446e', cloak: '#1c2a45', hasCloak: true, hatStyle: 'taoist', defaultWeapon: 'staff' },
  }
  const st = styleMap[enc.npcStyle] || styleMap.merchant
  const rig = createHumanoidRig(globalUniforms, { isNpc: true, ...st, skin: '#d8b28d', pants: '#232630', shin: '#b6ae9c' })
  if (enc.npcStyle === 'monk') rig.root.scale.set(1.18, 1.07, 1.18)
  const baseY = heightFn(enc.x, enc.z) + (enc.yOffset || 0)
  const pos = new THREE.Vector3(enc.x, baseY, enc.z)
  const vel = new THREE.Vector3()
  rig.root.position.copy(pos)
  rig.root.rotation.y = enc.facing || -0.35

  const agent = {
    rig,
    mesh: rig.root,
    marker: null,
    pos,
    vel,
    facing: enc.facing || -0.35,
    baseYOffset: enc.yOffset || 0,
    style: st,
    npcStyle: enc.npcStyle || 'merchant',
    state: 'idle', // 'idle' | 'cower' | 'flee_bell' | 'fled' | 'defensive' | 'hostile' | 'vanished'
    animClock: Math.random() * 5,
    hitFlash: 0,
    speechText: '',
    speechTimer: 0,
    speechColor: '#f6ecd2',
    barkCd: 0,
    fleeTarget: null,
    bellRung: false,
    subdued: false,
    hitCount: 0,
    hidden: false,

    say(text, dur = 3.2, color = '#f6ecd2') {
      this.speechText = text
      this.speechTimer = dur
      this.speechColor = color
    },

    setCowering(cower, line = '好汉饶命！银子全给你，小的绝不报官！') {
      if (cower) {
        this.state = 'cower'
        this.subdued = true
        this.fleeTarget = null
        if (line) this.say(line, 4.0, '#ffd878')
      } else {
        this.state = 'idle'
      }
    },

    startFleeToBell(waypoints, line = '救命啊！强盗抢劫啦！快来人拿贼！') {
      if (this.state === 'hostile' || this.state === 'vanished') return
      this.state = 'flee_bell'
      this.fleeWaypoints = Array.isArray(waypoints) ? waypoints.map(([wx, wz]) => new THREE.Vector3(wx, 0, wz)) : []
      this.fleeWpIdx = 0
      this.fleeTarget = this.fleeWaypoints[0] || null
      this.bellRung = false
      if (line) this.say(line, 3.6, '#ff9876')
    },

    guideTo(waypoints, line = null, color = '#f6e4b4') {
      this.state = 'guide'
      this.guideWaypoints = Array.isArray(waypoints) ? waypoints.map(([wx, wz]) => new THREE.Vector3(wx, 0, wz)) : []
      this.guideWpIdx = 0
      this.guideTarget = this.guideWaypoints[0] || null
      if (line) this.say(line, 4.6, color)
    },

    flashHit(fromPos, knock = 3.6) {
      this.hitFlash = 1.0
      this.hitCount++
      if (fromPos) {
        const dx = this.pos.x - fromPos.x, dz = this.pos.z - fromPos.z
        const d = Math.hypot(dx, dz) || 1
        this.vel.set((dx / d) * knock, 0, (dz / d) * knock)
      }
    },

    hideRig() {
      this.hidden = true
      this.rig.root.visible = false
      this.speechTimer = 0
    },

    update(dt, hero, world, opts = {}) {
      if (this.hidden) return
      this.animClock += dt
      this.hitFlash = Math.max(0, this.hitFlash - dt * 5.5)
      this.rig.setHitFlash(this.hitFlash)
      if (this.speechTimer > 0) this.speechTimer = Math.max(0, this.speechTimer - dt)
      if (this.barkCd > 0) this.barkCd = Math.max(0, this.barkCd - dt)

      const r = this.rig
      const t = Math.floor(this.animClock * 12) / 12
      const distHero = hero ? Math.hypot(hero.pos.x - this.pos.x, hero.pos.z - this.pos.z) : 99
      let moveSpd = 0

      if (this.state === 'guide' && this.guideTarget) {
        const dx = this.guideTarget.x - this.pos.x
        const dz = this.guideTarget.z - this.pos.z
        const d = Math.hypot(dx, dz)
        if (d > 0.75) {
          const spd = opts.guideSpeed || 5.2
          this.vel.x = THREE.MathUtils.lerp(this.vel.x, (dx / d) * spd, Math.min(1, dt * 10))
          this.vel.z = THREE.MathUtils.lerp(this.vel.z, (dz / d) * spd, Math.min(1, dt * 10))
          this.facing = Math.atan2(dx, dz)
        } else if (this.guideWaypoints && this.guideWpIdx + 1 < this.guideWaypoints.length) {
          this.guideWpIdx++
          this.guideTarget = this.guideWaypoints[this.guideWpIdx]
        } else {
          this.vel.multiplyScalar(0.5)
          this.guideTarget = null
          this.state = 'idle'
        }
      } else if (this.state === 'flee_bell' && this.fleeTarget) {
        const dx = this.fleeTarget.x - this.pos.x
        const dz = this.fleeTarget.z - this.pos.z
        const d = Math.hypot(dx, dz)
        if (d > 1.05) {
          const spd = opts.fleeSpeed || 4.35
          this.vel.x = THREE.MathUtils.lerp(this.vel.x, (dx / d) * spd, Math.min(1, dt * 8))
          this.vel.z = THREE.MathUtils.lerp(this.vel.z, (dz / d) * spd, Math.min(1, dt * 8))
          this.facing = Math.atan2(dx, dz)
          if (this.barkCd <= 0) {
            this.barkCd = 2.6
            const barks = opts.fleeBarks || ['来人啊！抢劫啦！', '护院快拦住这贼！', '鸣锣告官——！']
            this.say(barks[Math.floor(Math.random() * barks.length)], 2.3, '#ff9876')
          }
        } else if (this.fleeWaypoints && this.fleeWpIdx + 1 < this.fleeWaypoints.length) {
          this.fleeWpIdx++
          this.fleeTarget = this.fleeWaypoints[this.fleeWpIdx]
        } else {
          this.vel.multiplyScalar(0.6)
          if (!this.bellRung) {
            this.bellRung = true
            this.state = 'fled'
            if (opts.onReachedBell) opts.onReachedBell(this)
          }
        }
      } else if (this.state === 'fled' && hero) {
        // Run further away from hero if hero approaches after ringing alarm
        if (distHero < 9.5) {
          const dx = this.pos.x - hero.pos.x, dz = this.pos.z - hero.pos.z
          const d = Math.hypot(dx, dz) || 1
          this.vel.x = THREE.MathUtils.lerp(this.vel.x, (dx / d) * 3.9, Math.min(1, dt * 6))
          this.vel.z = THREE.MathUtils.lerp(this.vel.z, (dz / d) * 3.9, Math.min(1, dt * 6))
          this.facing = Math.atan2(dx, dz)
        } else {
          this.vel.multiplyScalar(Math.max(0, 1 - dt * 8))
        }
      } else if (this.state === 'cower') {
        this.vel.multiplyScalar(Math.max(0, 1 - dt * 9))
        if (hero && distHero < 12) {
          const wantYaw = Math.atan2(hero.pos.x - this.pos.x, hero.pos.z - this.pos.z)
          let diff = wantYaw - this.facing
          while (diff > Math.PI) diff -= Math.PI * 2
          while (diff < -Math.PI) diff += Math.PI * 2
          this.facing += diff * Math.min(1, dt * 5)
        }
        if (this.barkCd <= 0 && distHero < 8.5) {
          this.barkCd = 5.2
          const whimpers = opts.cowerBarks || ['好汉饶命，银子全拿走吧……', '莫杀小的，绝不报官！', '别打别打，求您高抬贵手！']
          this.say(whimpers[Math.floor(Math.random() * whimpers.length)], 2.8, '#f0cf84')
        }
      } else {
        this.vel.multiplyScalar(Math.max(0, 1 - dt * 9))
        // Subtle organic awareness: turn to watch hero when hero enters shop/near NPC!
        if (hero && distHero < 8.5) {
          const wantYaw = Math.atan2(hero.pos.x - this.pos.x, hero.pos.z - this.pos.z)
          let diff = wantYaw - this.facing
          while (diff > Math.PI) diff -= Math.PI * 2
          while (diff < -Math.PI) diff += Math.PI * 2
          this.facing += diff * Math.min(1, dt * 3.2)
          if (opts.warnRestricted && this.barkCd <= 0) {
            this.barkCd = 6.5
            this.say(opts.warnRestricted, 2.8, '#f5c26b')
          }
        }
      }

      if (world && world.resolveCollision && (Math.abs(this.vel.x) > 0.02 || Math.abs(this.vel.z) > 0.02)) {
        if (this.state === 'guide') {
          this.pos.x += this.vel.x * dt
          this.pos.z += this.vel.z * dt
        } else {
          const res = world.resolveCollision(this.pos.x + this.vel.x * dt, this.pos.z + this.vel.z * dt, 0.42)
          this.pos.x = res.x
          this.pos.z = res.z
        }
        enc.x = this.pos.x
        enc.z = this.pos.z
      }
      const hFn = (world && world.getTerrainHeight) || heightFn
      const inShelt = world && world.isPointInShelter ? world.isPointInShelter(this.pos.x, this.pos.z) : null
      this.pos.y = hFn(this.pos.x, this.pos.z) + (inShelt ? 0.24 : this.baseYOffset && distHero > 999 ? this.baseYOffset : 0)
      moveSpd = Math.hypot(this.vel.x, this.vel.z)

      r.root.position.copy(this.pos)
      r.root.rotation.y = this.facing

      // Expressive procedural 3D animation per NPC state!
      r.pelvis.rotation.set(0, 0, 0)
      r.spine.rotation.set(0, 0, 0)
      r.torso.rotation.set(0, 0, 0)
      r.head.rotation.set(0, 0, 0)
      r.weaponSocket.rotation.set(0, 0, 0)

      if (this.state === 'cower') {
        // Squatting low, arms clasped over head, visibly SHIVERING in fear!
        const shiver = Math.sin(this.animClock * 28) * 0.06
        r.pelvis.position.set(shiver * 0.25, 0.68, 0)
        r.spine.rotation.set(0.38, shiver, shiver * 0.7)
        r.torso.rotation.set(0.24, -shiver, 0)
        r.head.rotation.set(0.28, shiver * 1.6, 0)
        r.armL.shoulder.rotation.set(-2.35, 0.2, 0.42 + shiver)
        r.armL.elbow.rotation.set(-1.35, 0, 0); r.armL.elbowCap.rotation.x = -0.65
        r.armR.shoulder.rotation.set(-2.35, -0.2, -0.42 - shiver)
        r.armR.elbow.rotation.set(-1.35, 0, 0); r.armR.elbowCap.rotation.x = -0.65
        placeFootIK(r, r.legL, -0.25, 0, 0.34, 0.38, 0)
        placeFootIK(r, r.legR, 0.25, 0, -0.24, 0.38, 0)
      } else if (this.state === 'guide' && moveSpd > 0.35) {
        // Confident athletic jog leading the hero down the snow trail!
        applyIKRunLegs(r, this.animClock * 9.6, 0.42, 0.24, 0.35)
        const s = Math.sin(this.animClock * 9.6)
        r.spine.rotation.set(0.14, -s * 0.12, 0)
        r.torso.rotation.set(0.10, -s * 0.14, 0)
        r.head.rotation.set(-0.14, 0.12, 0)
        r.armL.shoulder.rotation.set(-0.2 - s * 0.55, 0, 0.16); r.armL.elbow.rotation.x = -0.75
        r.armR.shoulder.rotation.set(0.25 + s * 0.35, 0.18, -0.22); r.armR.elbow.rotation.x = -0.52
      } else if ((this.state === 'flee_bell' || this.state === 'fled') && moveSpd > 0.35) {
        // Panicked sprint waving arms overhead!
        applyIKRunLegs(r, t * 11.5, 0.42, 0.24, false)
        const wave = Math.sin(this.animClock * 18) * 0.32
        r.spine.rotation.set(0.22, wave * 0.25, 0)
        r.torso.rotation.set(0.16, -wave * 0.2, 0)
        r.head.rotation.set(-0.15, Math.sin(this.animClock * 9) * 0.35, 0)
        r.armL.shoulder.rotation.set(-2.45 + wave, 0.1, 0.45)
        r.armL.elbow.rotation.set(-0.55, 0, 0); r.armL.elbowCap.rotation.x = -0.28
        r.armR.shoulder.rotation.set(-2.45 - wave, -0.1, -0.45)
        r.armR.elbow.rotation.set(-0.55, 0, 0); r.armR.elbowCap.rotation.x = -0.28
      } else if (this.state === 'defensive') {
        r.pelvis.position.set(0, 0.96, 0)
        r.pelvis.rotation.y = -0.24
        r.spine.rotation.set(0.08, -0.18, 0)
        r.armL.shoulder.rotation.set(-1.1, 0.4, 0.35); r.armL.elbow.rotation.x = -0.85
        r.armR.shoulder.rotation.set(-1.25, -0.35, -0.2); r.armR.elbow.rotation.x = -0.7
        placeFootIK(r, r.legL, -0.28, 0, 0.34, 0.42, 0)
        placeFootIK(r, r.legR, 0.28, 0, -0.28, 0.42, 0)
      } else {
        // Grounded natural idle breathing pose
        const breath = Math.sin(t * 2.2) * 0.018
        r.pelvis.position.set(0, (this.npcStyle === 'monk' ? 0.96 : 1.08) + breath, 0)
        r.pelvis.rotation.y = -0.16
        placeFootIK(r, r.legL, -0.22, 0.0, 0.24, 0.3, 0)
        placeFootIK(r, r.legR, 0.22, 0.0, -0.18, 0.26, 0)
        r.armL.shoulder.rotation.set(0.14, 0.14, 0.2); r.armL.elbow.rotation.set(-0.55, 0.15, 0); r.armL.elbowCap.rotation.x = -0.28
        r.armR.shoulder.rotation.set(-0.24, 0.2, -0.24); r.armR.elbow.rotation.set(-0.58, 0, 0); r.armR.elbowCap.rotation.x = -0.29
        r.weaponSocket.rotation.set(-0.82, 0.1, 0.15)
        if (r.weapons[st.defaultWeapon]?.isPolearm) lockLeftHandToPolearm(r, r.weapons[st.defaultWeapon])
      }
    },
  }

  // Apply initial idle pose immediately
  agent.update(0.016, null, null)
  scene.add(rig.root)
  return agent
}

/**
 * Physical 3D Pixel Projectile Arrow System (shared by Imperial Crossbowmen & Hua Rong Ally!)
 */
export class ArrowSystem {
  constructor(scene, globalUniforms, effects, audio) {
    this.scene = scene
    this.effects = effects
    this.audio = audio
    this.arrows = []
    this.enemyMat = createPixelMaterial(globalUniforms, { color: '#ff8a52', emissive: '#e65224', emissiveIntensity: 1.4, edgeProfile: 0.2 })
    this.allyMat = createPixelMaterial(globalUniforms, { color: '#a8f0b8', emissive: '#54d478', emissiveIntensity: 1.4, edgeProfile: 0.2 })
    this.heroMat = createPixelMaterial(globalUniforms, { color: '#ffe9a8', emissive: '#e8a838', emissiveIntensity: 1.65, edgeProfile: 0.2 })
    this.geo = new THREE.BoxGeometry(0.08, 0.08, 0.95)
    this.boltGeo = new THREE.BoxGeometry(0.11, 0.11, 1.08)
  }

  spawnArrow(origin, dir, damage, team, shooterPos, shooterAlly = null, opts = null) {
    const mat = team === 'hero' ? this.heroMat : team === 'ally' ? this.allyMat : this.enemyMat
    const geo = opts?.isCrossbow ? this.boltGeo : this.geo
    const mesh = new THREE.Mesh(geo, mat)
    mesh.position.copy(origin)
    mesh.rotation.y = Math.atan2(dir.x, dir.z)
    this.scene.add(mesh)
    this.arrows.push({
      mesh, pos: origin.clone(), dir: dir.clone().normalize(),
      damage, team, shooterPos: shooterPos.clone(), shooterAlly,
      speed: opts?.speed || BALANCE.enemies.arrowSpeed,
      maxDist: opts?.range || 24,
      traveled: 0,
      poiseDmg: opts?.poiseDmg || 24,
      heavy: Boolean(opts?.heavy),
      stealthShot: Boolean(opts?.stealthShot),
      isCrossbow: Boolean(opts?.isCrossbow),
      life: 0, maxLife: 1.8,
    })
  }

  update(dt, hero, enemies, allies, world, callbacks) {
    const segDistSq = (ax, az, bx, bz, px, pz) => {
      const vx = bx - ax, vz = bz - az
      const len2 = vx * vx + vz * vz
      const t = len2 > 1e-6 ? Math.max(0, Math.min(1, ((px - ax) * vx + (pz - az) * vz) / len2)) : 0
      const dx = px - (ax + vx * t), dz = pz - (az + vz * t)
      return dx * dx + dz * dz
    }
    for (let i = this.arrows.length - 1; i >= 0; i--) {
      const a = this.arrows[i]
      a.life += dt
      const prevX = a.pos.x, prevZ = a.pos.z
      const stepDist = a.speed * dt
      a.pos.addScaledVector(a.dir, stepDist)
      a.traveled += stepDist
      a.mesh.position.copy(a.pos)
      let remove = a.life >= a.maxLife || a.traveled >= a.maxDist

      // Check solid wall hit
      if (!remove) {
        const res = world.resolveCollision(a.pos.x, a.pos.z, 0.12)
        if (Math.hypot(res.x - a.pos.x, res.z - a.pos.z) > 0.08) {
          this.effects.spawnSparks(a.pos.x, a.pos.y, a.pos.z, 6, '#e2d8be', '#8a7a62')
          remove = true
        }
      }

      if (!remove && a.team === 'enemy') {
        // Honest tight body hitbox (0.45m) so sidestepping visibly dodges fast bolts!
        if (!hero.dead && segDistSq(prevX, prevZ, a.pos.x, a.pos.z, hero.pos.x, hero.pos.z) < 0.45 * 0.45) {
          const hitRes = hero.takeHit(a.damage, a.shooterPos, null, callbacks.onFloatingText, { isArrow: true })
          if (hitRes !== 'dodged') remove = true
        }
        if (!remove && allies) {
          for (const al of allies) {
            if (!al.downed && segDistSq(prevX, prevZ, a.pos.x, a.pos.z, al.pos.x, al.pos.z) < 0.56 * 0.56) {
              al.takeDamage(a.damage, callbacks.onFloatingText)
              remove = true; break
            }
          }
        }
      } else if (!remove && a.team === 'hero') {
        // Hero Bow / Crossbow Arrow Hit vs Enemies!
        for (const en of enemies) {
          if (!en.dead && segDistSq(prevX, prevZ, a.pos.x, a.pos.z, en.pos.x, en.pos.z) < 0.58 * 0.58) {
            const isAmbush = en.sleepTimer > 0 || (a.stealthShot && en.alertState !== 'combat')
            if (en.sleepTimer > 0) en.sleepTimer = 0
            const finalDmg = Math.max(6, Math.round(a.damage * (isAmbush ? 1.55 : 1.0)))
            const killed = en.takeDamage(finalDmg, a.shooterPos, a.heavy || isAmbush, isAmbush ? Math.max(55, a.poiseDmg) : a.poiseDmg, enemies)
            this.effects.spawnSparks(en.pos.x, en.pos.y + 1.35, en.pos.z, a.isCrossbow || isAmbush ? 18 : 11, '#fff0b2', '#ff7a32')
            this.audio.playImpact(a.isCrossbow ? 0.78 : 1.06)
            if (callbacks.onFloatingText) {
              const lbl = isAmbush ? `暗箭偷袭 ${finalDmg}!` : a.isCrossbow ? `重矢 ${finalDmg}` : `${finalDmg}`
              const col = isAmbush ? '#f6d268' : a.isCrossbow ? '#ffb65c' : '#f5ebd4'
              callbacks.onFloatingText(en.pos, lbl, col)
            }
            if ((a.isCrossbow || isAmbush) && callbacks.onHitStop) callbacks.onHitStop(0.032, a.isCrossbow ? 0.16 : 0.10)
            if (killed && callbacks.onEnemyKilled) callbacks.onEnemyKilled(en, false)
            remove = true; break
          }
        }
        // Shooting explosive Oil Jars / ceramic jars from afar!
        if (!remove && world.breakables) {
          for (const jar of world.breakables) {
            if (!jar.broken && segDistSq(prevX, prevZ, a.pos.x, a.pos.z, jar.x, jar.z) < 0.65 * 0.65) {
              jar.broken = true
              jar.mesh.visible = false
              this.effects.spawnCeramicShards(jar.x, jar.y, jar.z)
              this.audio.playJarBreak()
              if (callbacks.onJarBroken) callbacks.onJarBroken(jar)
              remove = true; break
            }
          }
        }
      } else if (!remove && a.team === 'ally') {
        for (const en of enemies) {
          if (!en.dead && segDistSq(prevX, prevZ, a.pos.x, a.pos.z, en.pos.x, en.pos.z) < 0.54 * 0.54) {
            const killed = en.takeDamage(a.damage, a.shooterPos, false)
            if (!killed && a.shooterAlly && !a.shooterAlly.downed) {
              // Ranged ally shots draw real counter-aggro so Hua Rong isn't untouchable!
              en.aggroAlly = a.shooterAlly
              en.aggroAllyTimer = 5.5
              en.alertTo(a.shooterAlly.pos, true)
            }
            this.effects.spawnSparks(en.pos.x, en.pos.y + 1.35, en.pos.z, 10, '#a8f0b8', '#ffe48a')
            if (callbacks.onFloatingText) callbacks.onFloatingText(en.pos, `${a.damage}`, '#a8f0b8')
            if (killed && callbacks.onEnemyKilled) callbacks.onEnemyKilled(en, false)
            remove = true; break
          }
        }
      }

      if (remove) {
        this.scene.remove(a.mesh)
        this.arrows.splice(i, 1)
      }
    }
  }
}

/**
 * Full 3D Articulated Liangshan Mercenary Ally (石秀 / 时迁 / 花荣 / 李逵)
 * Follows Lin Chong, crouches when sneaking, fights enemies/police, and never permanently dies!
 */
export class MercenaryAlly {
  constructor(scene, globalUniforms, effects, audio, spec, offsetIdx = 0, hallBoost = 1.0) {
    this.id = spec.id
    this.name = spec.name
    this.spec = spec
    this.effects = effects
    this.audio = audio
    this.maxHp = Math.round(spec.hp * hallBoost)
    this.hp = this.maxHp
    this.damage = Math.round(spec.damage * hallBoost)
    this.ranged = Boolean(spec.ranged)
    this.downed = false
    this.pos = new THREE.Vector3()
    this.vel = new THREE.Vector3()
    this.facing = 0
    this.animClock = Math.random() * 4
    this.attackCd = 0
    this.skillCd = 2.6 + Math.random() * 2.2
    this.swingTimer = 0
    this.hitFlash = 0
    this.followAngle = offsetIdx === 0 ? 2.2 : -2.2

    const mercRigCfg = (m) => {
      if (m.id === 'huarong') return { heroStyle: 'huarong', hasCloak: true, defaultWeapon: 'bow', tunic: '#6b1e24', robe: '#54161c', cloak: '#252832', armor: '#9e752e', kneeArmor: '#b88c38', accent: '#e6be58', skin: '#e0ba94', pants: '#2a1a1c', shin: '#b89248' }
      if (m.id === 'wusong') return { heroStyle: 'wusong', hasCloak: true, defaultWeapon: 'sabre', tunic: '#1e2028', robe: '#262934', cloak: '#c4842e', armor: '#3b322a', kneeArmor: '#4c4034', accent: '#d8a642', skin: '#dca97c', pants: '#1a1c24', shin: '#cbbda0' }
      if (m.id === 'likui') return { heroStyle: 'likui', hasCloak: true, defaultWeapon: 'axe', tunic: '#1c181a', robe: '#181416', cloak: '#141114', armor: '#2a2224', kneeArmor: '#3a2d28', accent: '#c99848', skin: '#865e42', pants: '#1a1618', shin: '#865e42' }
      if (m.id === 'shixiu') return { heroStyle: 'shixiu', hasCloak: false, defaultWeapon: 'sabre', tunic: '#783226', robe: '#a67232', cloak: '#783226', armor: '#cfc3a6', kneeArmor: '#a89678', accent: '#c99a4a', skin: '#dba97a', pants: '#3b2e22', shin: '#d4c8aa' }
      if (m.id === 'shiqian') return { heroStyle: 'shiqian', hasCloak: false, defaultWeapon: 'sabre', tunic: '#4a5040', robe: '#3a4032', cloak: '#2a2e24', armor: '#cfa882', kneeArmor: '#424738', accent: '#9ca8b0', skin: '#d8b088', pants: '#222620', shin: '#42483c' }
      return { heroStyle: m.id, hasCloak: true, defaultWeapon: m.weapon || 'sabre', tunic: m.color, robe: m.color, cloak: m.cloak, armor: '#4a525e', kneeArmor: '#687080', accent: '#c8a048', skin: '#d8b490', pants: '#1a1e26', shin: '#b6ae9c' }
    }
    this.rig = createHumanoidRig(globalUniforms, { isHero: false, ...mercRigCfg(spec) })
    if (spec.id === 'likui') this.rig.root.scale.set(1.22, 1.04, 1.24)
    else if (spec.id === 'wusong') this.rig.root.scale.set(1.09, 1.08, 1.09)
    else if (spec.id === 'shiqian') this.rig.root.scale.set(0.91, 0.92, 0.91)
    scene.add(this.rig.root)
  }

  spawnNear(x, z, heightFn = getTerrainHeight) {
    const sx = x + Math.cos(this.followAngle) * 2.1
    const sz = z + Math.sin(this.followAngle) * 2.1
    this.pos.set(sx, heightFn(sx, sz), sz)
    this.rig.root.position.copy(this.pos)
    this.rig.root.visible = true
    this.downed = false
    this.hp = this.maxHp
  }

  takeDamage(dmg, onFloatingText) {
    if (this.downed) return
    this.hp = Math.max(0, this.hp - dmg)
    this.hitFlash = 1.0
    if (onFloatingText) onFloatingText(this.pos, `-${dmg}`, '#f0a688')
    if (this.hp <= 0) {
      this.downed = true
      this.rig.root.visible = false
      this.effects.spawnDust(this.pos.x, this.pos.y + 0.6, this.pos.z, 10, '#c8c4b8')
      if (onFloatingText) onFloatingText(this.pos, `${this.name}负伤退回山寨`, '#f2cf78')
    }
  }

  update(dt, hero, enemies, world, arrowSys, callbacks, skillMgr = null) {
    if (this.downed) return
    this.animClock += dt
    this.attackCd = Math.max(0, this.attackCd - dt)
    this.skillCd = Math.max(0, this.skillCd - dt)
    this.swingTimer = Math.max(0, this.swingTimer - dt)
    this.hitFlash = Math.max(0, this.hitFlash - dt * 6)
    this.rig.setHitFlash(this.hitFlash)

    // Pick closest active hostile enemy within honest engagement range! (NEVER attack peaceful in-store guards!)
    let target = null, bestD = this.ranged ? 12.2 : 12.8
    for (const en of enemies) {
      if (en.dead) continue
      if (en.neutralShopGuard && !en.shopHostile) continue
      const isHostile = en.alertState === 'combat' || en.isPolice || (!hero.stealth && Math.hypot(en.pos.x - hero.pos.x, en.pos.z - hero.pos.z) < 7.8)
      if (!isHostile) continue
      const d = Math.hypot(en.pos.x - this.pos.x, en.pos.z - this.pos.z)
      if (d < bestD) { bestD = d; target = en }
    }

    this.inCombat = Boolean(target)
    // Gentle companion recovery when warming beside a lit hearth out of combat!
    if (!this.inCombat && hero.nearFire && this.hp < this.maxHp) {
      this.hp = Math.min(this.maxHp, this.hp + 5.5 * dt)
    }
    const desiredRange = this.ranged ? 8.2 : 2.1
    if (target) {
      const dx = target.pos.x - this.pos.x, dz = target.pos.z - this.pos.z
      const d = Math.hypot(dx, dz)
      this.facing = Math.atan2(dx, dz)
      const skillRange = this.ranged ? 10.8 : this.id === 'wusong' ? 5.6 : 4.8
      if (skillMgr && this.spec.skillId && this.skillCd <= 0 && d <= skillRange) {
        const castOk = skillMgr.castSkill(this.spec.skillId, {
          caster: this, isHero: false,
          aimDir: new THREE.Vector3(dx, 0, dz).normalize(),
          world, enemies, arrowSys, callbacks,
        })
        if (castOk) {
          this.skillCd = this.ranged ? 22.0 : 15.0
          this.swingTimer = 0.45
          this.attackCd = Math.max(this.attackCd, this.ranged ? 1.85 : 1.15)
        }
      } else if (d <= desiredRange && this.attackCd <= 0) {
        this.swingTimer = 0.34
        // Ranged marksman has honest draw cadence (2.35s) and loses rhythm under close pressure (<3.6m)!
        this.attackCd = this.ranged ? (d < 3.6 ? 2.85 : 2.35) : 0.96
        if (this.ranged && this.audio.playBowShot) this.audio.playBowShot()
        else this.audio.playWhoosh(1.05)
        if (this.ranged && arrowSys) {
          arrowSys.spawnArrow(
            new THREE.Vector3(this.pos.x, this.pos.y + 1.45, this.pos.z),
            new THREE.Vector3(dx, 0, dz).normalize(),
            this.damage, 'ally', this.pos, this,
          )
        } else {
          const killed = target.takeDamage(this.damage, this.pos, this.id === 'likui')
          if (!killed) { target.aggroAlly = this; target.aggroAllyTimer = 4.0 }
          this.effects.spawnSparks(target.pos.x, target.pos.y + 1.35, target.pos.z, 12, '#ffe08a', '#ff7832')
          if (callbacks.onFloatingText) callbacks.onFloatingText(target.pos, `${this.damage}`, '#a8e8a8')
          if (killed && callbacks.onEnemyKilled) callbacks.onEnemyKilled(target, false)
        }
      } else if (d > desiredRange) {
        const sp = this.spec.speed
        this.vel.x = THREE.MathUtils.lerp(this.vel.x, (dx / d) * sp, Math.min(1, dt * 8))
        this.vel.z = THREE.MathUtils.lerp(this.vel.z, (dz / d) * sp, Math.min(1, dt * 8))
      } else {
        this.vel.multiplyScalar(0.84)
      }
    } else {
      // Smooth tactical follow beside Lin Chong!
      const gx = hero.pos.x - Math.sin(hero.facing + this.followAngle) * 2.5
      const gz = hero.pos.z - Math.cos(hero.facing + this.followAngle) * 2.5
      const dx = gx - this.pos.x, dz = gz - this.pos.z, d = Math.hypot(dx, dz)
      if (d > 22) {
        // Snap if hero teleported or got far ahead
        const snapH = world.getTerrainHeight || getTerrainHeight
        this.pos.set(gx, snapH(gx, gz), gz)
      } else if (d > 1.2) {
        const sp = Math.min(hero.stealth ? 4.0 : 7.8, d * 2.6)
        this.vel.x = THREE.MathUtils.lerp(this.vel.x, (dx / d) * sp, Math.min(1, dt * 8))
        this.vel.z = THREE.MathUtils.lerp(this.vel.z, (dz / d) * sp, Math.min(1, dt * 8))
        this.facing = Math.atan2(dx, dz)
      } else {
        this.vel.multiplyScalar(0.8)
      }
    }

    const res = world.resolveCollision(this.pos.x + this.vel.x * dt, this.pos.z + this.vel.z * dt, 0.44)
    this.pos.x = res.x; this.pos.z = res.z
    const hFn = world.getTerrainHeight || getTerrainHeight
    this.pos.y = hFn(this.pos.x, this.pos.z) + (world.isPointInShelter && world.isPointInShelter(this.pos.x, this.pos.z) ? 0.24 : 0)
    this.rig.root.position.copy(this.pos)
    this.rig.root.rotation.y = this.facing

    const t = Math.floor(this.animClock * 12) / 12
    const r = this.rig
    const spd = Math.hypot(this.vel.x, this.vel.z)
    r.pelvis.position.set(0, hero.stealth && !target ? 0.88 : 1.08, 0)
    r.pelvis.rotation.set(0, -0.18, 0)
    r.spine.rotation.set(hero.stealth && !target ? 0.22 : 0.06, 0, 0)
    r.torso.rotation.set(0.06, 0, 0); r.head.rotation.set(0, 0.2, 0)
    if (this.swingTimer > 0) {
      r.torso.rotation.y = 0.55
      r.armR.shoulder.rotation.set(-1.35, 0.7, -0.25)
      placeFootIK(r, r.legL, -0.22, 0, 0.44, 0.3, 0)
      placeFootIK(r, r.legR, 0.22, 0, -0.44, 0.24, 0)
    } else if (spd > 0.35) {
      applyIKRunLegs(r, t * 9.2, 0.4, 0.22, spd > 6.5)
      r.armL.shoulder.rotation.x = -Math.sin(t * 9.2) * 0.55
      r.armR.shoulder.rotation.set(0.4, 0.2, -0.25)
    } else {
      placeFootIK(r, r.legL, -0.2, 0, 0.26, 0.26, 0)
      placeFootIK(r, r.legR, 0.2, 0, -0.2, 0.24, 0)
      r.armL.shoulder.rotation.set(0.12, 0, 0.16); r.armL.elbow.rotation.x = -0.45
      r.armR.shoulder.rotation.set(0.24, 0.18, -0.26); r.armR.elbow.rotation.x = -0.42
    }
    const wObj = r.weapons[this.spec.weapon || 'sabre']
    if (wObj && wObj.isPolearm) lockLeftHandToPolearm(r, wObj)
    if (r.cloakUpper) {
      const w = Math.sin(t * 3.8) * 0.14
      r.cloakUpper.rotation.x = 0.28 + spd * 0.06 + w
      r.cloakMid.rotation.x = 0.16 + w * 1.2
    }
  }
}

/**
 * Living 3D Stronghold Mercenary Resident — patrols, warms up beside the Liangshan bonfire,
 * and greets Lin Chong when walking inside the 3D Stronghold scene!
 */
export class CampMercenaryWanderer {
  constructor(scene, globalUniforms, spec, idx, heightFn) {
    this.spec = spec
    this.id = spec.id
    this.name = spec.name
    this.heightFn = heightFn
    const ang = (idx / 5) * Math.PI * 2 + 0.5
    this.patrol = [
      [Math.cos(ang) * 7.2, Math.sin(ang) * 7.2],
      [Math.cos(ang + 1.1) * 9.5, Math.sin(ang + 1.1) * 9.5],
      [Math.cos(ang + 2.0) * 6.5, Math.sin(ang + 2.0) * 6.5],
    ]
    this.pIdx = 0
    this.wait = 1.5 + idx * 0.7
    this.pos = new THREE.Vector3(this.patrol[0][0], heightFn(this.patrol[0][0], this.patrol[0][1]), this.patrol[0][1])
    this.facing = Math.atan2(-this.pos.x, -this.pos.z)
    this.animClock = idx * 2.1
    const campRigCfg = (m) => {
      if (m.id === 'huarong') return { heroStyle: 'huarong', hasCloak: true, defaultWeapon: 'bow', tunic: '#6b1e24', robe: '#54161c', cloak: '#252832', armor: '#9e752e', kneeArmor: '#b88c38', accent: '#e6be58', skin: '#e0ba94', pants: '#2a1a1c', shin: '#b89248' }
      if (m.id === 'wusong') return { heroStyle: 'wusong', hasCloak: true, defaultWeapon: 'sabre', tunic: '#1e2028', robe: '#262934', cloak: '#c4842e', armor: '#3b322a', kneeArmor: '#4c4034', accent: '#d8a642', skin: '#dca97c', pants: '#1a1c24', shin: '#cbbda0' }
      if (m.id === 'likui') return { heroStyle: 'likui', hasCloak: true, defaultWeapon: 'axe', tunic: '#1c181a', robe: '#181416', cloak: '#141114', armor: '#2a2224', kneeArmor: '#3a2d28', accent: '#c99848', skin: '#865e42', pants: '#1a1618', shin: '#865e42' }
      if (m.id === 'shixiu') return { heroStyle: 'shixiu', hasCloak: false, defaultWeapon: 'sabre', tunic: '#783226', robe: '#a67232', cloak: '#783226', armor: '#cfc3a6', kneeArmor: '#a89678', accent: '#c99a4a', skin: '#dba97a', pants: '#3b2e22', shin: '#d4c8aa' }
      if (m.id === 'shiqian') return { heroStyle: 'shiqian', hasCloak: false, defaultWeapon: 'sabre', tunic: '#4a5040', robe: '#3a4032', cloak: '#2a2e24', armor: '#cfa882', kneeArmor: '#424738', accent: '#9ca8b0', skin: '#d8b088', pants: '#222620', shin: '#42483c' }
      return { heroStyle: m.id, hasCloak: true, defaultWeapon: m.weapon || 'sabre', tunic: m.color, robe: m.color, cloak: m.cloak, armor: '#4a525e', kneeArmor: '#687080', accent: '#c8a048', skin: '#d8b490', pants: '#1a1e26', shin: '#b6ae9c' }
    }
    this.rig = createHumanoidRig(globalUniforms, { isHero: false, ...campRigCfg(spec) })
    if (spec.id === 'likui') this.rig.root.scale.set(1.22, 1.04, 1.24)
    else if (spec.id === 'wusong') this.rig.root.scale.set(1.09, 1.08, 1.09)
    else if (spec.id === 'shiqian') this.rig.root.scale.set(0.91, 0.92, 0.91)
    this.rig.root.position.copy(this.pos)
    scene.add(this.rig.root)
  }

  update(dt, hero, world) {
    this.animClock += dt
    let spd = 0
    const dHero = Math.hypot(hero.pos.x - this.pos.x, hero.pos.z - this.pos.z)
    if (dHero < 3.6) {
      // Turn warmly to greet Lin Chong!
      const targetYaw = Math.atan2(hero.pos.x - this.pos.x, hero.pos.z - this.pos.z)
      let diff = targetYaw - this.facing
      while (diff > Math.PI) diff -= Math.PI * 2
      while (diff < -Math.PI) diff += Math.PI * 2
      this.facing += diff * Math.min(1, dt * 6)
    } else if (this.wait > 0) {
      this.wait -= dt
    } else {
      const wp = this.patrol[this.pIdx]
      const dx = wp[0] - this.pos.x, dz = wp[1] - this.pos.z
      const d = Math.hypot(dx, dz)
      if (d > 0.55) {
        spd = 2.2
        const res = world.resolveCollision(this.pos.x + (dx / d) * spd * dt, this.pos.z + (dz / d) * spd * dt, 0.45)
        this.pos.x = res.x; this.pos.z = res.z
        this.pos.y = this.heightFn(this.pos.x, this.pos.z)
        this.facing = Math.atan2(dx, dz)
      } else {
        this.pIdx = (this.pIdx + 1) % this.patrol.length
        this.wait = 2.4 + Math.random() * 2.6
      }
    }

    this.rig.root.position.copy(this.pos)
    this.rig.root.rotation.y = this.facing
    const t = Math.floor(this.animClock * 12) / 12
    const r = this.rig
    r.pelvis.position.set(0, 1.08, 0); r.pelvis.rotation.set(0, -0.15, 0)
    r.spine.rotation.set(0.05, 0, 0); r.torso.rotation.set(0.05, 0, 0); r.head.rotation.set(0, 0.15, 0)
    if (spd > 0.2) {
      applyIKRunLegs(r, t * 7.2, 0.34, 0.16, false)
      r.armL.shoulder.rotation.x = -Math.sin(t * 7.2) * 0.42
      r.armR.shoulder.rotation.set(0.28, 0.16, -0.22)
    } else {
      r.pelvis.position.y = 1.08 + Math.sin(t * 2.0) * 0.015
      placeFootIK(r, r.legL, -0.2, 0, 0.24, 0.26, 0)
      placeFootIK(r, r.legR, 0.2, 0, -0.2, 0.24, 0)
      r.armL.shoulder.rotation.set(0.12, 0, 0.16); r.armL.elbow.rotation.x = -0.45
      r.armR.shoulder.rotation.set(0.24, 0.18, -0.26); r.armR.elbow.rotation.x = -0.42
    }
    const wObj = r.weapons[this.spec.weapon || 'sabre']
    if (wObj && wObj.isPolearm) lockLeftHandToPolearm(r, wObj)
    if (r.cloakUpper) {
      const w = Math.sin(t * 3.2) * 0.1
      r.cloakUpper.rotation.x = 0.25 + w; r.cloakMid.rotation.x = 0.14 + w * 1.2
    }
  }
}

export function buildShopkeeperNpc(scene, globalUniforms, shop, heightFn = getTerrainHeight) {
  return buildEncounterNpc(scene, globalUniforms, { ...shop, facing: 0.1 }, heightFn)
}

/**
 * Living 3D Refugee Villager Resident gathered around the Liangshan Refugee Shelter Camp!
 * Warms hands near the soup cauldron, strolls calmly between shelters, and turns warmly toward hero!
 */
export class CampRefugeeVillager {
  constructor(scene, globalUniforms, idx, anchorX, anchorZ, heightFn) {
    const names = ['避雪老农', '寒村阿婶', '获救木匠', '逃荒铁匠', '受难挑夫', '流民少年']
    const palettes = [
      { tunic: '#5d5346', robe: '#4e453b', hatStyle: 'bamboo' },
      { tunic: '#5c3c36', robe: '#4a312c', hatStyle: null },
      { tunic: '#485249', robe: '#3c453d', hatStyle: null },
      { tunic: '#504b42', robe: '#3e3a32', hatStyle: 'bamboo' },
      { tunic: '#574636', robe: '#46382b', hatStyle: null },
      { tunic: '#444b57', robe: '#363c46', hatStyle: null },
    ]
    const p = palettes[idx % palettes.length]
    this.id = `refugee_${idx}`
    this.name = names[idx % names.length]
    this.heightFn = heightFn
    const a = (idx / 6) * Math.PI * 2 + 0.45
    const r0 = 3.2 + (idx % 2) * 1.45
    this.home = [anchorX + Math.cos(a) * r0, anchorZ + 3.2 + Math.sin(a) * (r0 * 0.65)]
    this.patrol = [
      this.home,
      [anchorX + Math.cos(a + 0.9) * (r0 + 1.2), anchorZ + 3.5 + Math.sin(a + 0.9) * 2.1],
      [anchorX + (idx % 2 === 0 ? -1.8 : 1.8), anchorZ + 4.4],
    ]
    this.pIdx = 0
    this.wait = 1.8 + idx * 0.85
    this.pos = new THREE.Vector3(this.home[0], heightFn(this.home[0], this.home[1]), this.home[1])
    this.facing = Math.atan2(anchorX - this.pos.x, (anchorZ + 1.5) - this.pos.z)
    this.animClock = idx * 1.7
    this.rig = createHumanoidRig(globalUniforms, {
      isHero: false, isNpc: true, hasCloak: false, defaultWeapon: 'staff',
      tunic: p.tunic, robe: p.robe, armor: p.tunic, kneeArmor: p.robe, accent: '#967c56',
      skin: '#d9b58f', pants: '#2c2620', shin: '#6e6254', hatStyle: p.hatStyle,
    })
    // Hide weapon so villagers look like authentic unarmed townsfolk!
    for (const k of Object.keys(this.rig.weapons)) this.rig.weapons[k].group.visible = false
    const sc = idx === 5 ? 0.88 : 0.96
    this.rig.root.scale.set(sc, sc, sc)
    this.rig.root.position.copy(this.pos)
    scene.add(this.rig.root)
  }

  update(dt, hero, world) {
    this.animClock += dt
    let spd = 0
    const dHero = Math.hypot(hero.pos.x - this.pos.x, hero.pos.z - this.pos.z)
    if (dHero < 3.4) {
      const targetYaw = Math.atan2(hero.pos.x - this.pos.x, hero.pos.z - this.pos.z)
      let diff = targetYaw - this.facing
      while (diff > Math.PI) diff -= Math.PI * 2
      while (diff < -Math.PI) diff += Math.PI * 2
      this.facing += diff * Math.min(1, dt * 6)
    } else if (this.wait > 0) {
      this.wait -= dt
    } else {
      const wp = this.patrol[this.pIdx]
      const dx = wp[0] - this.pos.x, dz = wp[1] - this.pos.z
      const d = Math.hypot(dx, dz)
      if (d > 0.5) {
        spd = 1.45
        const res = world.resolveCollision(this.pos.x + (dx / d) * spd * dt, this.pos.z + (dz / d) * spd * dt, 0.42)
        this.pos.x = res.x; this.pos.z = res.z
        this.pos.y = this.heightFn(this.pos.x, this.pos.z)
        this.facing = Math.atan2(dx, dz)
      } else {
        this.pIdx = (this.pIdx + 1) % this.patrol.length
        this.wait = 3.0 + Math.random() * 3.0
      }
    }

    this.rig.root.position.copy(this.pos)
    this.rig.root.rotation.y = this.facing
    const t = Math.floor(this.animClock * 10) / 10
    const r = this.rig
    r.pelvis.position.set(0, 1.06 + Math.sin(t * 2.2) * 0.015, 0)
    r.pelvis.rotation.set(0, 0, 0)
    r.spine.rotation.set(0.08, 0, 0); r.torso.rotation.set(0.06, 0, 0); r.head.rotation.set(0, 0, 0)
    if (spd > 0.15) {
      applyIKRunLegs(r, t * 5.8, 0.28, 0.12, false)
      r.armL.shoulder.rotation.set(-Math.sin(t * 5.8) * 0.3, 0, 0.12)
      r.armR.shoulder.rotation.set(Math.sin(t * 5.8) * 0.3, 0, -0.12)
    } else {
      placeFootIK(r, r.legL, -0.18, 0, 0.14, 0.22, 0)
      placeFootIK(r, r.legR, 0.18, 0, -0.12, 0.22, 0)
      // Hands tucked forward warming by the soup hearth!
      r.armL.shoulder.rotation.set(-0.55, 0.24, 0.22); r.armL.elbow.rotation.x = -0.75
      r.armR.shoulder.rotation.set(-0.55, -0.24, -0.22); r.armR.elbow.rotation.x = -0.75
    }
  }
}
