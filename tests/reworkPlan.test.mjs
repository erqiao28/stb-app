import assert from 'node:assert/strict'
import { test } from 'node:test'

import {
  SCHEDULE_PLAN_FIELD_MAP,
  getSchedulePlanProductNameParts,
  formatSchedulePlanProductName,
  buildSchedulePlanNotFullyOutboundFilter
} from '../utils/reworkPlan.js'

const { productName, suiteProductName } = SCHEDULE_PLAN_FIELD_MAP

test('产品名称包含套装产品且套装名称非空时使用英文括号拼接', () => {
  const row = {
    [productName]: '套装产品A',
    [suiteProductName]: 'XX套装'
  }
  assert.equal(formatSchedulePlanProductName(row), '套装产品A(XX套装)')
})

test('产品名称不包含套装产品时不拼接', () => {
  const row = {
    [productName]: '不锈钢盖子',
    [suiteProductName]: 'XX套装'
  }
  assert.equal(formatSchedulePlanProductName(row), '不锈钢盖子')
})

test('套装产品名称为空时保持原产品名称', () => {
  const row = {
    [productName]: '套装产品A',
    [suiteProductName]: ''
  }
  assert.equal(formatSchedulePlanProductName(row), '套装产品A')
})

test('字段值为关联对象时提取显示值后拼接', () => {
  const row = {
    [productName]: '套装产品A',
    [suiteProductName]: { name: 'XX套装' }
  }
  assert.equal(formatSchedulePlanProductName(row), '套装产品A(XX套装)')
})
test('产品名称与套装产品名称可拆分展示', () => {
  const row = {
    [productName]: '套装产品A',
    [suiteProductName]: 'XX套装'
  }
  assert.deepEqual(getSchedulePlanProductNameParts(row), {
    productName: '套装产品A',
    suiteProductName: 'XX套装'
  })
})

test('排产计划查询统一排除已全部出库的产品生产状态', () => {
  assert.deepEqual(buildSchedulePlanNotFullyOutboundFilter(), {
    controlId: '6b1a5488812c34dbc60f4b48',
    dataType: 30,
    spliceType: 1,
    filterType: 6,
    values: ['已全部出库']
  })
})
