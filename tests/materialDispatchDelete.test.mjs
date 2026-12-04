import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'

import {
  MATERIAL_APPLICATION_STATUS_FIELD,
  MATERIAL_DISPATCH_INVENTORY_DESTINATIONS,
  MATERIAL_DISPATCH_RELATION_FIELD,
  formatMaterialApplicationRelation,
  buildMaterialDeleteContext,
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
    { rowid: 'dispatch-1', status: '已领料', go: '留存车间' },
    { post: async (url, data) => submitted.push({ url, data }) }
  )

  assert.equal(submitted.length, 1)
  assert.equal(submitted[0].url, 'https://www.dachen.vip/api/workflow/hooks/NmIxMjJjYjMzOGUyYWVlNDYzMzJjYTY1')
  assert.deepEqual(submitted[0].data, { rowid: 'dispatch-1', status: '已领料', go: '留存车间' })
})

test('dispatch inquiry page wires the material delete modal into delete flow', () => {
  const page = readFileSync('pages/dispatchInquiryMore/dispatchInquiryMore.vue', 'utf8')

  assert.match(page, /const showDeleteDispatchButton = true/)
  assert.match(page, /showMaterialDeleteModal/)
  assert.match(page, /MATERIAL_DISPATCH_RELATION_FIELD/)
  assert.match(page, /buildMaterialDeleteContext/)
  assert.doesNotMatch(page, /查询原材料物料申请失败/)
  assert.match(page, /submitMaterialDeleteHook/)
  assert.match(page, /原材料物料申请/)
  assert.match(page, /领料单状态/)
  assert.match(page, /已领库存去向/)
})
