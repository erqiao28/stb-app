import http from './request.js'
import { MATERIAL_DISPATCH_DELETE_HOOK_URL } from './api.js'

/** 多对多派工表 dddpg：关联的原材料物料申请字段 */
export const MATERIAL_DISPATCH_RELATION_FIELD = '6b0165d1812c34dbc6f1cf99'

/** 多对多派工表 dddpg：领料单状态字段（由关联申请同步到派工单） */
export const MATERIAL_APPLICATION_STATUS_FIELD = '6b0fda59812c34dbc607b764'

/** 派工查询表 paigongrenyuan：关联的原材料物料申请字段 */
export const NORMAL_DISPATCH_MATERIAL_APPLICATION_FIELD = '6b03aa09812c34dbc6f2fcf4'

/** 派工查询表 paigongrenyuan：领料单状态字段（由关联申请同步到派工单） */
export const NORMAL_DISPATCH_MATERIAL_STATUS_FIELD = '6b0d1853812c34dbc602666e'

/** 弹窗可选的已领库存去向（云端 Hook 要求中文值） */
export const MATERIAL_DISPATCH_INVENTORY_DESTINATIONS = ['未领用', '留存车间', '退库仓库']

/** Hook 的派工来源：单=派工查询，多=多对多派工查询 */
export const MATERIAL_DISPATCH_TYPES = ['单', '多']

/** 未领料前状态：库存去向只能选择“未领用” */
const NOT_RECEIVED_STATUSES = ['待齐套', '部分齐套', '齐套待发起', '待领料']

/** 已领料后状态：库存去向只能选择“留存车间”或“退库仓库” */
const RECEIVED_STATUS = '已领料'

/**
 * 解析关联控件值并保留其展示文本。
 * @param {*} value 关联控件原始值，可能是对象、对象数组、JSON 字符串或纯文本
 * @returns {{ rowid: string, display: string }} 申请 rowid 与展示文案
 */
export function formatMaterialApplicationRelation(value) {
  let parsed = value

  if (typeof parsed === 'string' && parsed.trim()) {
    try {
      parsed = JSON.parse(parsed)
    } catch {
      return { rowid: '', display: parsed.trim() }
    }
  }

  const rows = Array.isArray(parsed) ? parsed : (parsed != null ? [parsed] : [])
  let rowid = ''
  const displays = []

  const appendDisplay = (text) => {
    const display = String(text ?? '').trim()
    if (display && !displays.includes(display)) displays.push(display)
  }
  const appendRowid = (id) => {
    const rid = String(id ?? '').trim()
    if (rid && !rowid) rowid = rid
  }

  rows.forEach((row) => {
    if (row == null) return
    if (typeof row === 'object') {
      appendRowid(row.sid || row.rowid || row.id)
      appendDisplay(row.name || row.title || row.text || row.value || row.fullname || row.label)
      return
    }
    appendDisplay(row)
  })

  return { rowid, display: displays.join('、') }
}

/**
 * 解析状态字段值。
 * @param {*} value 状态控件原始值
 * @returns {string} 状态文案
 */
function formatStatus(value) {
  if (value == null) return ''
  if (typeof value === 'object') {
    if (Array.isArray(value)) return value.map(formatStatus).filter(Boolean).join('、')
    return String(value.name || value.text || value.value || '').trim()
  }
  return String(value).trim()
}

/**
 * 从派工单行构造删除前原材料处理上下文。
 * @param {{ rowid: string, materialApplication: *, materialStatus: string }} dispatchRow 派工单展示行
 * @returns {{ dispatchRowid: string, applicationRowid: string, applicationDisplay: string, status: string }}
 */
export function buildMaterialDeleteContext(dispatchRow) {
  const relation = formatMaterialApplicationRelation(dispatchRow?.materialApplication)
  return {
    dispatchRowid: String(dispatchRow?.rowid || '').trim(),
    applicationRowid: relation.rowid,
    applicationDisplay: relation.display,
    status: String(dispatchRow?.materialStatus || '').trim(),
  }
}

/**
 * 获取当前领料单状态允许选择的库存去向。
 * @param {string} status 领料单状态
 * @returns {string[]} 可选择去向；未知状态返回空数组
 */
export function getMaterialInventoryDestinations(status) {
  const normalizedStatus = String(status || "").trim()
  if (NOT_RECEIVED_STATUSES.includes(normalizedStatus)) return [MATERIAL_DISPATCH_INVENTORY_DESTINATIONS[0]]
  if (normalizedStatus === RECEIVED_STATUS) return ["留存车间", "退库仓库"]
  return []
}

/**
 * 校验已领库存去向是否符合领料单状态。
 * @param {string} status 领料单状态
 * @param {string} go 已领库存去向
 * @returns {boolean} 是否允许提交
 */
export function validateMaterialInventoryDestination(status, go) {
  const normalizedStatus = String(status || '').trim()
  const normalizedGo = String(go || '').trim()

  return getMaterialInventoryDestinations(normalizedStatus).includes(normalizedGo)
}

/**
 * 提交删除前的原材料库存处理 Hook。
 * @param {{ rowid: string, status: string, go: string, type: string }} payload 派工 rowid、领料单状态、库存去向、派工来源
 * @param {{ post?: Function }} deps 可注入的 POST 函数
 */
export async function submitMaterialDeleteHook(payload, deps = {}) {
  const rowid = String(payload?.rowid || '').trim()
  const status = String(payload?.status || '').trim()
  const go = String(payload?.go || '').trim()
  const type = String(payload?.type || '').trim()

  if (!rowid) throw new Error('缺少多对多派工单据')
  if (!status) throw new Error('缺少领料单状态')
  if (!MATERIAL_DISPATCH_INVENTORY_DESTINATIONS.includes(go)) throw new Error('无效的已领库存去向')
  if (!MATERIAL_DISPATCH_TYPES.includes(type)) throw new Error('无效的派工类型')

  const post = deps.post || ((url, data) => http.post(url, data))
  await post(MATERIAL_DISPATCH_DELETE_HOOK_URL, { rowid, status, go, type })
}
