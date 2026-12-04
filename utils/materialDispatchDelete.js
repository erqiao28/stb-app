import http from './request.js'
import { MATERIAL_DISPATCH_DELETE_HOOK_URL } from './api.js'
import { callWorkflowListAPIPaged } from './workflow.js'

/** 多对多派工表 dddpg：关联的原材料物料申请字段 */
export const MATERIAL_DISPATCH_RELATION_FIELD = '6b0165d1812c34dbc6f1cf99'

/** 原材料物料申请表：与 utils/materialRetention.js 保持同一张表 */
export const MATERIAL_APPLICATION_WORKSHEET_ID = '68f6f149c729de3f57a0a37b'

/** 原材料物料申请表：领料单状态字段 */
export const MATERIAL_APPLICATION_STATUS_FIELD = '6b0fda59812c34dbc607b764'

/** 弹窗可选的已领库存去向（云端 Hook 要求中文值） */
export const MATERIAL_DISPATCH_INVENTORY_DESTINATIONS = ['未领用', '留存车间', '退库仓库']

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
 * 按 rowid 查询派工单关联的原材料物料申请。
 * @param {string} applicationRowid 原材料物料申请 rowid
 * @param {{ listPaged?: Function }} deps 可注入的列表查询函数
 * @returns {Promise<{ rowid: string, status: string }>} 申请 rowid 与领料单状态
 */
export async function fetchMaterialApplicationForDispatch(applicationRowid, deps = {}) {
  const rowid = String(applicationRowid || '').trim()
  if (!rowid) throw new Error('缺少原材料物料申请记录')

  const listPaged = deps.listPaged || ((params) => callWorkflowListAPIPaged(params, params.pageSize, params.pageNum))
  const result = await listPaged({
    worksheetId: MATERIAL_APPLICATION_WORKSHEET_ID,
    filters: [{
      controlId: 'rowid',
      dataType: 30,
      spliceType: 1,
      filterType: 2,
      values: [rowid]
    }],
    pageSize: 1,
    pageNum: 1,
    silent: true
  })

  const rows = Array.isArray(result?.data) ? result.data : []
  const row = rows[0]
  if (!row) throw new Error('未找到关联的原材料物料申请')

  return {
    rowid: String(row.rowid || rowid),
    status: formatStatus(row[MATERIAL_APPLICATION_STATUS_FIELD])
  }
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

  if (NOT_RECEIVED_STATUSES.includes(normalizedStatus)) return normalizedGo === MATERIAL_DISPATCH_INVENTORY_DESTINATIONS[0]
  if (normalizedStatus === RECEIVED_STATUS) {
    return normalizedGo === '留存车间' || normalizedGo === '退库仓库'
  }
  return false
}

/**
 * 提交删除前的原材料库存处理 Hook。
 * @param {{ rowid: string, status: string, go: string }} payload 派工 rowid、领料单状态、库存去向
 * @param {{ post?: Function }} deps 可注入的 POST 函数
 */
export async function submitMaterialDeleteHook(payload, deps = {}) {
  const rowid = String(payload?.rowid || '').trim()
  const status = String(payload?.status || '').trim()
  const go = String(payload?.go || '').trim()

  if (!rowid) throw new Error('缺少多对多派工单据')
  if (!status) throw new Error('缺少领料单状态')
  if (!MATERIAL_DISPATCH_INVENTORY_DESTINATIONS.includes(go)) throw new Error('无效的已领库存去向')

  const post = deps.post || ((url, data) => http.post(url, data))
  await post(MATERIAL_DISPATCH_DELETE_HOOK_URL, { rowid, status, go })
}
