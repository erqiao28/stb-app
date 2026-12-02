import assert from 'node:assert/strict'
import test from 'node:test'

import {
  buildPendingMaterialApplicationFilter,
  fetchPendingMaterialRetentionApplications,
  mapMaterialRetentionApplications,
  submitMaterialRetentionSelection
} from '../utils/materialRetention.js'

test('builds the pending-selection filter for the material application worksheet', () => {
  assert.deepEqual(buildPendingMaterialApplicationFilter(), [
    {
      controlId: '6b0ea095812c34dbc6051ae7',
      dataType: 30,
      spliceType: 1,
      filterType: 2,
      values: ['待选择']
    }
  ])
})

test('maps applications and all linked detail rows for display', () => {
  const applications = [
    {
      rowid: 'application-1',
      '6b0d1bee812c34dbc6026b1d': [{ sid: 'order-1', name: 'SO-001' }],
      '6b0d1bee812c34dbc6026b1e': [{ sid: 'product-1', name: '金属杯' }],
      '6b093137812c34dbc6ff7f7b': '12',
      '6b079f2a812c34dbc6f57019': '3',
      '66bb596f3f78a8b841f27d25': [{ sid: 'detail-2' }, { sid: 'detail-1' }]
    }
  ]
  const details = [
    {
      rowid: 'detail-1',
      '69ddb249665ab27f39149960': '分类一',
      '66bb4e8c3f78a8b841f27ccb': [{ sid: 'material-1', name: '不锈钢' }],
      '68c5030d90294f7f17227f34': '2',
      '6b013e39812c34dbc6f194c4': '10',
      '6b0e87c7812c34dbc604f8eb': '5.5',
      '6b0ea045812c34dbc6051a96': '4.5'
    },
    {
      rowid: 'detail-2',
      '69ddb249665ab27f39149960': '分类二',
      '66bb4e8c3f78a8b841f27ccb': [{ sid: 'material-2', name: '铝板' }],
      '68c5030d90294f7f17227f34': 3,
      '6b013e39812c34dbc6f194c4': 6,
      '6b0e87c7812c34dbc604f8eb': 2,
      '6b0ea045812c34dbc6051a96': 4
    }
  ]

  assert.deepEqual(mapMaterialRetentionApplications(applications, details), [
    {
      rowid: 'application-1',
      order: 'SO-001',
      product: '金属杯',
      dispatchQty: '12',
      useQty: '3',
      details: [
        {
          rowid: 'detail-2',
          category: '分类二',
          material: '铝板',
          receivingNoteCount: 3,
          receivingQty: 6,
          useQty: 2,
          retentionQty: 4
        },
        {
          rowid: 'detail-1',
          category: '分类一',
          material: '不锈钢',
          receivingNoteCount: 2,
          receivingQty: 10,
          useQty: 5.5,
          retentionQty: 4.5
        }
      ]
    }
  ])
})

test('submits the selected application rowid and Chinese action value', async () => {
  const submitted = []
  await submitMaterialRetentionSelection(
    { rowid: 'application-1', type: '留存车间' },
    { post: async (url, data) => submitted.push({ url, data }) }
  )

  assert.equal(submitted.length, 1)
  assert.equal(submitted[0].url, 'https://www.dachen.vip/api/workflow/hooks/NmIwZmFiZTIzOGUyYWVlNDYzMTBlYzEz')
  assert.deepEqual(submitted[0].data, { rowid: 'application-1', type: '留存车间' })
})

test('fetches pending applications and their related details', async () => {
  const calls = []
  const applications = [
    {
      rowid: 'application-1',
      '6b0d1bee812c34dbc6026b1d': [{ sid: 'order-1', name: 'SO-001' }],
      '6b0d1bee812c34dbc6026b1e': [{ sid: 'product-1', name: '金属杯' }],
      '6b093137812c34dbc6ff7f7b': '12',
      '6b079f2a812c34dbc6f57019': '3',
      '66bb596f3f78a8b841f27d25': [{ sid: 'detail-1' }, { sid: 'detail-2' }]
    }
  ]
  const details = [
    {
      rowid: 'detail-1',
      '69ddb249665ab27f39149960': '分类一',
      '66bb4e8c3f78a8b841f27ccb': [{ sid: 'material-1', name: '不锈钢' }],
      '68c5030d90294f7f17227f34': '2',
      '6b013e39812c34dbc6f194c4': '10',
      '6b0e87c7812c34dbc604f8eb': '5.5',
      '6b0ea045812c34dbc6051a96': '4.5'
    },
    {
      rowid: 'detail-2',
      '69ddb249665ab27f39149960': '分类二',
      '66bb4e8c3f78a8b841f27ccb': [{ sid: 'material-2', name: '铝板' }],
      '68c5030d90294f7f17227f34': 3,
      '6b013e39812c34dbc6f194c4': 6,
      '6b0e87c7812c34dbc604f8eb': 2,
      '6b0ea045812c34dbc6051a96': 4
    }
  ]
  const listAll = async (params) => {
    calls.push(params)
    return { data: params.worksheetId === '68f6f149c729de3f57a0a37b' ? applications : details }
  }

  const result = await fetchPendingMaterialRetentionApplications({ listAll })

  assert.deepEqual(result, [
    {
      rowid: 'application-1',
      order: 'SO-001',
      product: '金属杯',
      dispatchQty: '12',
      useQty: '3',
      details: [
        {
          rowid: 'detail-1',
          category: '分类一',
          material: '不锈钢',
          receivingNoteCount: 2,
          receivingQty: 10,
          useQty: 5.5,
          retentionQty: 4.5
        },
        {
          rowid: 'detail-2',
          category: '分类二',
          material: '铝板',
          receivingNoteCount: 3,
          receivingQty: 6,
          useQty: 2,
          retentionQty: 4
        }
      ]
    }
  ])
  assert.equal(calls.length, 2)
  assert.deepEqual(calls[0].filters, buildPendingMaterialApplicationFilter())
  assert.deepEqual(calls[1].filters, [
    {
      controlId: 'rowid',
      dataType: 30,
      spliceType: 1,
      filterType: 2,
      values: ['detail-1', 'detail-2']
    }
  ])
})
