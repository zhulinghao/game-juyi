/**
 * 编译期 / 运行期画风切换工具
 * - classic: 原版暗黑水墨像素 HD-2D 画风（dist/pages/index.html）
 * - wow:     魔兽世界高分辨率抗锯齿手绘 3D 画风（dist/pages/wow/index.html），100% 复用原版玩法与人物人设
 */

/* global __JUYI_WOW_ART__, __JUYI_BUILD_STYLE__ */
export function isWowArt() {
  if (typeof __JUYI_WOW_ART__ !== 'undefined') return __JUYI_WOW_ART__
  if (typeof __JUYI_BUILD_STYLE__ !== 'undefined') return __JUYI_BUILD_STYLE__ === 'wow'
  return typeof window !== 'undefined' && window.__JUYI_ART_STYLE__ === 'wow'
}
