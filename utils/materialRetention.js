/**
 * 原材料留存处理：主页面自动弹窗的查询、装配与提交。
 *
 * 领域口径集中在这里，避免页面复制 worksheet/controlId；主页面只负责展示和交互。
 * 查询走通用工作流列表接口，提交走专用 Hook。
 */

import http from './request.js'
import { MATERIAL_RETENTION_SUBMIT_URL } from './api.js'
import { callWorkflowListAll } from './workflow.js'

/** 原材料物料申请表 */
export const MATERIAL_APPLICATION_WORKSHEET_ID = '68f6f149c729de3f57a0a37b'

/** 原材料物料申请字段 */
export const MATERIAL_APPLICATION_FIELD_MAP = {
  /** 留存状态（单选）：待选择 */
  retentionStatus: '6b0ea095812c34dbc6051ae7',
  /** 订单 */
  order: '6b0d1bee812c34dbc6026b1d',
  /** 产品 */
  product: '6b0d1bee812c34dbc6026b1e',
  /** 派工数量 */
  dispatchQty: '6b093137812c34dbc6ff7f7b',
  /** 使用单数 */
  useQty: '6b079f2a812c34dbc6f57019',
  /** 关联的领料单明细 */
  materialDetails: '66bb596f3f78a8b841f27d25'
}

/** 领料单明细表 */
export const MATERIAL_DETAIL_WORKSHEET_ID = '68f6f149c729de3f57a0a37c'

/** 领料单明细字段 */
export const MATERIAL_DETAIL_FIELD_MAP = {
  /** 分类 */
  category: '69ddb249665ab27f39149960',
  /** 物料 */
  material: '66bb4e8c3f78a8b841f27ccb',
  /** 领料单数 */
  receivingNoteCount: '68c5030d90294f7f17227f34',
  /** 领料总数 */
  receivingQty: '6b013e39812c34dbc6f194c4',
  /** 使用总数 */
  useQty: '6b0e87c7812c34dbc604f8eb',
  /** 留存数量 */
  retentionQty: '6b0ea045812c34dbc6051a96',
  /** 关联的原材料物料申请 */
  materialApplication: '66bb596f3f78a8b841f27d26'
}

/** 弹窗允许提交的操作值（云端工作流要求中文） */
export const MATERIAL_RETENTION_ACTIONS = {
  retention: '留存车间',
  return: '退料仓库'
}

/**
 * 构造“留存状态 = 待选择”的申请表筛选条件。
 * @returns {Array<Object>} 工作流列表接口 filters 数组
 */
export function buildPendingMaterialApplicationFilter() {
  return [{
    controlId: MATERIAL_APPLICATION_FIELD_MAP.retentionStatus,
    dataType: 30,
    spliceType: 1,
    filterType: 2,
    values: ['待选择']
  }]
}

/**
 * 解析接口返回的字段值：兼容字符串、JSON 字符串、对象、对象数组。
 * @param {*} value 接口字段值
 * @returns {string} 展示用文本
 */
export function formatMaterialFieldValue(value) {
  if (value == null || value === '') return ''
  if (typeof value === 'string') {
    const text = value.trim()
    if ((text.startsWith('{') && text.endsWith('}')) || (text.startsWith('[') && text.endsWith(']'))) {
      try {
        return formatMaterialFieldValue(JSON.parse(text))
      } catch {
        return text
      }
    }
    return text
  }
  if (Array.isArray(value)) {
    const first = value[0]
    if (first && typeof first === 'object') {
      return String(first.name || first.text || first.value || first.fullname || '').trim()
    }
    return value.filter(Boolean).map(item => (typeof item === 'string' ? item : '')).join('、').trim()
  }
  if (typeof value === 'object') {
    return String(value.name || value.text || value.value || value.label || '').trim()
  }
  return String(value).trim()
}

/**
 * 解析关联字段中的 rowid，兼容对象、数组、JSON 字符串和逗号分隔字符串。
 * @param {*} value 关联字段返回值
 * @returns {string[]} rowid 数组（去重保序）
 */
export function extractMaterialRelationSids(value) {
  if (value == null || value === '') return []
  if (typeof value === 'string') {
    const text = value.trim()
    if (text.startsWith('[') && text.endsWith(']')) {
      try {
        return extractMaterialRelationSids(JSON.parse(text))
      } catch {
        return []
      }
    }
    return [...new Set(text.split(',').map(item => item.trim()).filter(Boolean))]
  }
  if (Array.isArray(value)) {
    const sids = value
      .filter(item => item != null)
      .map(item => {
        if (typeof item === 'string') return item.trim()
        if (typeof item === 'object') return item.sid || item.value || item.id || ''
        return ''
      })
      .filter(Boolean)
    return [...new Set(sids)]
  }
  if (typeof value === 'object') {
    const sid = value.sid || value.value || value.id || ''
    return sid ? [String(sid).trim()] : []
  }
  return []
}

/**
 * 数量统一转换：空值和非法值按 0 显示，避免页面出现 NaN。
 * @param {*} value 接口数量字段
 * @returns {number}
 */
function toQuantity(value) {
  const text = formatMaterialFieldValue(value)
  const parsed = Number(text)
  return Number.isFinite(parsed) ? parsed : 0
}

/**
 * 把一条领料单明细转换成弹窗明细行。
 * @param {Object} row 领料单明细原始记录
 * @returns {Object} 弹窗明细行
 */
function mapMaterialDetail(row) {
  return {
    rowid: String(row.rowid),
    category: formatMaterialFieldValue(row[MATERIAL_DETAIL_FIELD_MAP.category]) || '-',
    material: formatMaterialFieldValue(row[MATERIAL_DETAIL_FIELD_MAP.material]) || '-',
    receivingNoteCount: toQuantity(row[MATERIAL_DETAIL_FIELD_MAP.receivingNoteCount]),
    receivingQty: toQuantity(row[MATERIAL_DETAIL_FIELD_MAP.receivingQty]),
    useQty: toQuantity(row[MATERIAL_DETAIL_FIELD_MAP.useQty]),
    retentionQty: toQuantity(row[MATERIAL_DETAIL_FIELD_MAP.retentionQty])
  }
}

/**
 * 把申请记录和关联领料明细组装成弹窗数据。
 * 明细按申请表关联字段的顺序返回，页面逐行展示分类、物料和数量。
 * @param {Array<Object>} applicationRows 申请表原始记录
 * @param {Array<Object>} detailRows 领料单明细原始记录
 * @returns {Array<Object>} 弹窗申请列表
 */
export function mapMaterialRetentionApplications(applicationRows = [], detailRows = []) {
  const detailMap = new Map(
    (Array.isArray(detailRows) ? detailRows : [])
      .map(row => [String(row.rowid || ''), row])
      .filter(([rowid]) => Boolean(rowid))
  )

  return (Array.isArray(applicationRows) ? applicationRows : [])
    .filter(row => row && row.rowid)
    .map(row => {
      const rowid = String(row.rowid)
      const relatedRowids = extractMaterialRelationSids(row[MATERIAL_APPLICATION_FIELD_MAP.materialDetails])
      const details = relatedRowids
        .map(id => detailMap.get(id))
        .filter(Boolean)
        .map(mapMaterialDetail)

      return {
        rowid,
        order: formatMaterialFieldValue(row[MATERIAL_APPLICATION_FIELD_MAP.order]) || '-',
        product: formatMaterialFieldValue(row[MATERIAL_APPLICATION_FIELD_MAP.product]) || '-',
        dispatchQty: formatMaterialFieldValue(row[MATERIAL_APPLICATION_FIELD_MAP.dispatchQty]) || '0',
        useQty: formatMaterialFieldValue(row[MATERIAL_APPLICATION_FIELD_MAP.useQty]) || '0',
        details
      }
    })
}

/**
 * 查询所有“待选择”的原材料物料申请。
 * @param {{ listAll?: Function }} [deps] injectable list query for tests
 * @returns {Promise<Array<Object>>} 申请表原始记录
 */
export async function fetchPendingMaterialApplications(deps = {}) {
  const listAll = deps.listAll || callWorkflowListAll
  const result = await listAll({
    worksheetId: MATERIAL_APPLICATION_WORKSHEET_ID,
    filters: buildPendingMaterialApplicationFilter(),
    silent: true
  }, 100)
  return Array.isArray(result?.data) ? result.data : []
}

/**
 * 按申请表关联字段批量查询领料单明细。
 * @param {Array<Object>} applicationRows 申请表原始记录
 * @param {{ listAll?: Function }} [deps] injectable list query for tests
 * @returns {Promise<Array<Object>>} 领料单明细原始记录
 */
export async function fetchMaterialDetailsForApplications(applicationRows = [], deps = {}) {
  const rowids = [...new Set(
    (Array.isArray(applicationRows) ? applicationRows : [])
      .flatMap(row => extractMaterialRelationSids(row[MATERIAL_APPLICATION_FIELD_MAP.materialDetails]))
      .filter(Boolean)
  )]
  if (rowids.length === 0) return []

  const listAll = deps.listAll || callWorkflowListAll
  const result = await listAll({
    worksheetId: MATERIAL_DETAIL_WORKSHEET_ID,
    filters: [{
      controlId: 'rowid',
      dataType: 30,
      spliceType: 1,
      filterType: 2,
      values: rowids
    }],
    silent: true
  }, 100)
  return Array.isArray(result?.data) ? result.data : []
}

/**
 * 查询“待选择”申请并装配领料明细。
 * @param {{ listAll?: Function }} [deps] injectable list query for tests
 * @returns {Promise<Array<Object>>} 弹窗申请列表
 */
export async function fetchPendingMaterialRetentionApplications(deps = {}) {
  const applicationRows = await fetchPendingMaterialApplications(deps)
  const detailRows = await fetchMaterialDetailsForApplications(applicationRows, deps)
  return mapMaterialRetentionApplications(applicationRows, detailRows)
}

/**
 * 提交当前申请的留存选择。
 * @param {{ rowid: string, type: string }} payload 申请 rowid 与操作值
 * @param {{ post?: Function }} [deps] 测试注入的 HTTP 提交函数
 */
export async function submitMaterialRetentionSelection(payload, deps = {}) {
  const rowid = String(payload?.rowid || '').trim()
  const type = String(payload?.type || '').trim()
  if (!rowid) throw new Error('缺少原材料物料申请记录')
  if (type !== MATERIAL_RETENTION_ACTIONS.retention && type !== MATERIAL_RETENTION_ACTIONS.return) {
    throw new Error('无效的留存处理操作')
  }

  const post = deps.post || ((url, data) => http.post(url, data))
  await post(MATERIAL_RETENTION_SUBMIT_URL, { rowid, type })
}
