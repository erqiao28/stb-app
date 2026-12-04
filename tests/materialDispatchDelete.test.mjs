import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'

import {
  MATERIAL_APPLICATION_STATUS_FIELD,
  MATERIAL_DISPATCH_INVENTORY_DESTINATIONS,
  MATERIAL_DISPATCH_RELATION_FIELD,
  NORMAL_DISPATCH_MATERIAL_APPLICATION_FIELD,
  NORMAL_DISPATCH_MATERIAL_STATUS_FIELD,
  formatMaterialApplicationRelation,
  buildMaterialDeleteContext,
  getMaterialInventoryDestinations,
  validateMaterialInventoryDestination,
  submitMaterialDeleteHook
} from '../utils/materialDispatchDelete.js'

test('parses linked application rowid and keeps the relation display text', () => {
  const relation = [{ sid: 'application-1', name: '原材料物料申请-001' }]

  assert.equal(formatMaterialApplicationRelation(relation).rowid, 'application-1')
  assert.equal(formatMaterialApplicationRelation(relation).display, '原材料物料应用-001'.replace('应用', '申请'))
})

test('builds delete context from dispatch relation and on-row status', () => {
  assert.equal(MATERIAL_DISPATCH_RELATION_FIELD, '6b0165d1812c34dbc6f1cf99')
  assert.equal(MATERIAL_APPLICATION_STATUS_FIELD, '6b0fda59812c34dbc607b764')
  assert.equal(NORMAL_DISPATCH_MATERIAL_APPLICATION_FIELD, '6b03aa09812c34dbc6f2fcf4')
  assert.equal(NORMAL_DISPATCH_MATERIAL_STATUS_FIELD, '6b0d1853812c34dbc602666e')

  const context = buildMaterialDeleteContext({
    rowid: 'dispatch-1',
    materialApplication: [{ sid: 'application-1', name: '原材料物料申请-001' }],
    materialStatus: '待领料'
  })

  assert.deepEqual(context, {
    dispatchRowid: 'dispatch-1',
    applicationRowid: 'application-1',
    applicationDisplay: '原材料物料申请-001',
    status: '待领料'
  })
})
for (const status of ['待齐套', '部分齐套', '齐套待发起', '待领料']) {
  test(`requires 未领用 when status is ${status}`, () => {
    assert.equal(validateMaterialInventoryDestination(status, '未领用'), true)
    assert.equal(validateMaterialInventoryDestination(status, '留存车间'), false)
  })
}

test('allows 留存车间 or 退库仓库 when status is 已领料', () => {
  assert.equal(validateMaterialInventoryDestination('已领料', '留存车间'), true)
  assert.equal(validateMaterialInventoryDestination('已领料', '退库仓库'), true)
  assert.equal(validateMaterialInventoryDestination('已领料', '未领用'), false)
})

test('submits dispatch rowid, application status, and go value', async () => {
  const submitted = []
  await submitMaterialDeleteHook(
    { rowid: 'dispatch-1', status: '已领料', go: '留存车间', type: '多' },
    { post: async (url, data) => submitted.push({ url, data }) }
  )

  assert.equal(submitted.length, 1)
  assert.equal(submitted[0].url, 'https://www.dachen.vip/api/workflow/hooks/NmIxMjJjYjMzOGUyYWVlNDYzMzJjYTY1')
  assert.deepEqual(submitted[0].data, { rowid: 'dispatch-1', status: '已领料', go: '留存车间', type: '多' })
})

test('rejects an invalid material delete hook type', async () => {
  await assert.rejects(
    submitMaterialDeleteHook(
      { rowid: 'dispatch-1', status: '已领料', go: '留存车间', type: '错误类型' },
      { post: async () => {} }
    ),
    /无效的派工类型/
  )
})

test('returns selectable destinations according to material status', () => {
  assert.deepEqual(getMaterialInventoryDestinations('待领料'), ['未领用'])
  assert.deepEqual(getMaterialInventoryDestinations('已领料'), ['留存车间', '退库仓库'])
  assert.deepEqual(getMaterialInventoryDestinations('未知状态'), [])
})

test('material delete hook is followed by the separate dispatch delete request', () => {
  const page = readFileSync('pages/dispatchInquiryMore/dispatchInquiryMore.vue', 'utf8')
  const start = page.indexOf('const confirmMaterialDelete = async (go) => {')
  const end = page.indexOf('// 打开转派模态框', start)
  assert.ok(start >= 0 && end > start)
  const confirmBlock = page.slice(start, end)
  assert.match(confirmBlock, /type: '多'/)
  assert.match(confirmBlock, /await deleteDispatch\(item\)/)
  assert.doesNotMatch(confirmBlock, /handleDispatchDeleteSuccess\(item, hookResult\?\.msg\)/)
})

test('normal dispatch inquiry page wires the material delete modal into delete flow', () => {
  const page = readFileSync('pages/dispatchInquiry/dispatchInquiry.vue', 'utf8')

  assert.match(page, /NORMAL_DISPATCH_MATERIAL_APPLICATION_FIELD/)
  assert.match(page, /NORMAL_DISPATCH_MATERIAL_STATUS_FIELD/)
  assert.match(page, /buildMaterialDeleteContext/)
  assert.match(page, /MaterialDeleteModal/)
  assert.match(page, /submitMaterialDeleteHook/)
  assert.match(page, /DISPATCH_INQUIRY_DELETE_URL/)
  assert.match(page, /type: '单'/)
  assert.match(page, /await deleteDispatch\(item\)/)
  // 普通派工页的删除提示不能沿用“多对多派工”文案
  assert.doesNotMatch(page, /多对多派工单据/)
})

test('both dispatch pages use a scrollable shared material delete modal', () => {
  const modal = readFileSync('component/materialDeleteModal/materialDeleteModal.vue', 'utf8')
  const morePage = readFileSync('pages/dispatchInquiryMore/dispatchInquiryMore.vue', 'utf8')
  const normalPage = readFileSync('pages/dispatchInquiry/dispatchInquiry.vue', 'utf8')

  // 共享弹窗 class 均带 material- 前缀；全局样式可避免作用域属性未注入导致样式失效。
  assert.match(modal, /<style lang="scss">/)
  assert.doesNotMatch(modal, /<style[^>]*scoped[^>]*>/)

  // uni-app scroll-view 需要确定高度；max-height 会导致内容无法滚动。
  assert.match(modal, /height: 68vh/)
  assert.match(modal, /\.material-delete-scroll[\s\S]*?flex: 1;[\s\S]*?height: 0;[\s\S]*?min-height: 0/)

  assert.match(normalPage, /<MaterialDeleteModal/)
  assert.match(morePage, /<MaterialDeleteModal/)
  assert.doesNotMatch(morePage, /transfer-content material-delete-modal/)
})

test('dispatch inquiry page wires the shared material delete modal into delete flow', () => {
  const page = readFileSync('pages/dispatchInquiryMore/dispatchInquiryMore.vue', 'utf8')

  assert.match(page, /const showDeleteDispatchButton = true/)
  assert.match(page, /showMaterialDeleteModal/)
  assert.match(page, /MATERIAL_DISPATCH_RELATION_FIELD/)
  assert.match(page, /buildMaterialDeleteContext/)
  assert.doesNotMatch(page, /查询原材料物料申请失败/)
  assert.match(page, /submitMaterialDeleteHook/)
  assert.match(page, /<MaterialDeleteModal/)
})
