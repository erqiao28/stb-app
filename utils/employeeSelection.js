/**
 * 员工选择模态框的通用员工列表处理逻辑。
 *
 * 提供岗位排序与跨车间姓名搜索的纯函数，便于在测试中锁定行为。
 */

/** 员工姓名/岗位的中文排序规则 */
const chineseCollator = new Intl.Collator('zh-Hans-CN', { numeric: true })

/**
 * 按姓名关键字在全量员工中查找第一个匹配项。
 * 与预派工页面的搜索规则一致：忽略大小写，不限制车间。
 *
 * @param {Array<{ label?: string }>} options 员工选项
 * @param {string} keyword 搜索关键字
 * @returns {object | null} 第一个匹配员工；无匹配返回 null
 */
export function findEmployeeByName(options, keyword) {
  const kw = String(keyword || '').trim().toLowerCase()
  if (!kw || !Array.isArray(options)) {
    return null
  }
  return options.find(option =>
    String(option?.label || '').toLowerCase().includes(kw)
  ) ?? null
}

/**
 * 根据员工选项推导“普/临”筛选目标。
 * 兼容后端返回数字 1 与字符串 '1'。
 *
 * @param {{ isTemp?: number | string }} option 员工选项
 * @returns {'normal' | 'temp'} 目标员工类型
 */
export function getEmployeeSearchTargetType(option) {
  return option?.isTemp == 1 ? 'temp' : 'normal'
}

/**
 * 将相同岗位的员工排在一起：
 * 1. 有岗位的员工按岗位中文名排序；
 * 2. 同岗位内部按员工姓名中文名排序；
 * 3. 没有岗位的员工统一排在最后，内部同样按姓名排序。
 *
 * 返回新数组，不修改调用方传入的列表。
 *
 * @param {Array<{ label?: string, position?: string }>} options 员工选项
 * @returns {Array<{ label?: string, position?: string }>} 排序后的员工选项
 */
export function sortEmployeeOptionsByPosition(options) {
  if (!Array.isArray(options)) {
    return []
  }

  const hasPosition = (option) => String(option?.position ?? '').trim() !== ''

  return [...options].sort((left, right) => {
    const leftPosition = String(left?.position ?? '').trim()
    const rightPosition = String(right?.position ?? '').trim()
    const leftHasPosition = hasPosition(left)
    const rightHasPosition = hasPosition(right)

    // 无岗位员工固定排在有岗位员工之后
    if (leftHasPosition !== rightHasPosition) {
      return leftHasPosition ? -1 : 1
    }

    // 先按岗位分组排序
    const byPosition = chineseCollator.compare(leftPosition, rightPosition)
    if (byPosition !== 0) {
      return byPosition
    }

    // 同岗位内按姓名排序，保持列表顺序稳定
    return chineseCollator.compare(
      String(left?.label ?? '').trim(),
      String(right?.label ?? '').trim()
    )
  })
}
