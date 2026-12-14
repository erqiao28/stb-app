import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readFileSync } from 'node:fs'

import { createRequire } from 'node:module'

const require = createRequire(import.meta.url)
const { compileScript, compileTemplate, parse } = require('../node_modules/.pnpm/@vue+compiler-sfc@3.5.24/node_modules/@vue/compiler-sfc/dist/compiler-sfc.cjs.js')

import {
  findEmployeeByName,
  getEmployeeSearchTargetType,
  sortEmployeeOptionsByPosition
} from '../utils/employeeSelection.js'

test('employees are grouped by position and sorted by name within each group', () => {
  const employees = [
    { value: '3', label: '陈三', position: '抛光' },
    { value: '1', label: '张一', position: '焊接' },
    { value: '2', label: '李二', position: '抛光' },
    { value: '4', label: '王四', position: '焊接' }
  ]

  // 中文 locale 排序下“焊接”排在“抛光”之前
  assert.deepEqual(sortEmployeeOptionsByPosition(employees), [
    { value: '4', label: '王四', position: '焊接' },
    { value: '1', label: '张一', position: '焊接' },
    { value: '3', label: '陈三', position: '抛光' },
    { value: '2', label: '李二', position: '抛光' }
  ])
})

test('employees without a position are placed at the end and sorted by name', () => {
  const employees = [
    { value: '2', label: '李二', position: '' },
    { value: '1', label: '张一', position: '焊接' },
    { value: '3', label: '陈三', position: undefined }
  ]

  assert.deepEqual(sortEmployeeOptionsByPosition(employees), [
    { value: '1', label: '张一', position: '焊接' },
    { value: '3', label: '陈三', position: undefined },
    { value: '2', label: '李二', position: '' }
  ])
})

test('employee name search finds the first matching employee across workshops', () => {
  const employees = [
    { value: '1', label: '张三', position: '', workshop: '喷涂车间' },
    { value: '2', label: '李三', position: '', workshop: '抛光车间' }
  ]

  assert.deepEqual(findEmployeeByName(employees, '三'), {
    value: '1',
    label: '张三',
    position: '',
    workshop: '喷涂车间'
  })
  assert.equal(findEmployeeByName(employees, '张'), employees[0])
  assert.equal(findEmployeeByName(employees, '王五'), null)
})

test('employee search target type maps temporary employees correctly', () => {
  assert.equal(getEmployeeSearchTargetType({ isTemp: 1 }), 'temp')
  assert.equal(getEmployeeSearchTargetType({ isTemp: '0' }), 'normal')
  assert.equal(getEmployeeSearchTargetType({}), 'normal')
})

test('all shared add-employee modals compile and provide cross-workshop search options', () => {
  const files = [
    'component/addWorkerRadiobox/addWorkerRadiobox.vue',
    'pages/dispatchWork/dispatchWork.vue',
    'pages/timeWork/timeWork.vue',
    'pages/dispatchInquiry/dispatchInquiry.vue',
    'pages/dispatchInquiryMore/dispatchInquiryMore.vue'
  ]

  for (const file of files) {
    const source = readFileSync(file, 'utf8')
    const { descriptor, errors } = parse(source, { filename: file })
    assert.equal(errors.length, 0, `${file}: ${errors.map(String).join('; ')}`)

    const script = compileScript(descriptor, { id: file })
    const template = compileTemplate({
      id: file,
      filename: file,
      source: descriptor.template.content,
      compilerOptions: { bindingMetadata: script.bindings }
    })
    assert.equal(template.errors.length, 0, `${file}: ${template.errors.map(String).join('; ')}`)
  }

  for (const file of files.slice(1)) {
    const source = readFileSync(file, 'utf8')
    assert.match(source, /<AddWorkerRadiobox[\s\S]*?:search-options="allEmployees(?:Search)?Options"/)
  }
})
