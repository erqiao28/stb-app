<template>
	<view class="dispatchInquiry-container" :style="{ paddingTop: statusBarHeight + 'px' }">
		<Radiobox v-model="report" :options="reportOptions" title="报工" v-model:visible="showReportModal"
			@confirm="handleReportConfirm" />
		<Radiobox v-model="isStop" :options="isStopOptions" title="终止否" v-model:visible="showIsStopModal"
			@confirm="handleIsStopConfirm" />
		
		<!-- 转派模态框 -->
		<view class="transfer-modal" v-if="showTransferModal" @click.self="closeTransferModal">
			<view class="transfer-content" @click.stop>
				<view class="modal-header">
					<text class="modal-title">转派</text>
					<view class="modal-close" @click="closeTransferModal">×</view>
				</view>
				
				<scroll-view scroll-y class="modal-scroll-content">
					<view class="modal-body">
						<!-- 机台和模具 -->
						<view class="row-group">
							<view class="form-group">
								<text class="label">机台：</text>
								<text class="value-readonly">{{ transferData.machineNumber || '无' }}</text>
							</view>
							<view class="form-group">
								<text class="label">模具：</text>
								<text class="value-readonly">{{ transferData.mouldNumber || '无' }}</text>
							</view>
						</view>
						
						<!-- 员工和转派数量 -->
						<view class="row-group">
							<view class="form-group">
								<text class="label">员工：</text>
								<view class="value" @click="openSelectEmployeeModal">
									{{ transferData.employee || '请选择员工' }}
								</view>
							</view>
							<view class="form-group">
								<text class="label">转派数量：</text>
								<text class="value-readonly">{{ transferData.remainCount || '0' }}</text>
							</view>
						</view>
						
						<!-- 转派日期 -->
						<view class="row-group">
							<view class="form-group">
								<text class="label">转派日期：</text>
								<text class="value-readonly">{{ transferData.transferDate || '' }}</text>
							</view>
							<view class="form-group">
								<text class="label">工序：</text>
								<text class="value-readonly">{{ transferData.processName || '' }}</text>
							</view>
						</view>

						<!-- 转派备注 -->
						<view class="row-group">
							<view class="form-group">
								<text class="label">转派备注：</text>
								<textarea 
									v-model="transferData.remark" 
									placeholder="请输入转派备注" 
									class="remark-textarea"
									maxlength="200"
								/>
							</view>
							<view class="form-group">
								<!-- 占位 -->
							</view>
						</view>
					</view>
				</scroll-view>
				
				<!-- 模态框底部按钮 -->
				<view class="modal-footer">
					<button class="btn-cancel" @click="closeTransferModal">取消</button>
					<button class="btn-confirm" @click="confirmTransfer">确定转派</button>
				</view>
			</view>
		</view>
		
		<!-- 修改派工数量模态框（与转派共用 transfer-modal 样式） -->
		<view class="transfer-modal" v-if="showEditQtyModal" @click.self="closeEditQtyModal">
			<view class="transfer-content edit-qty-modal" @click.stop>
				<view class="modal-header">
					<text class="modal-title">修改派工数量</text>
					<view class="modal-close" @click="closeEditQtyModal">×</view>
				</view>
				<scroll-view scroll-y class="modal-scroll-content">
					<view class="modal-body">
						<view class="row-group">
							<view class="form-group">
								<text class="label">生产数量：</text>
								<text class="value-readonly">{{ editQtyForm.productionQtyDisplay }}</text>
							</view>
						</view>
						<view class="row-group">
							<view class="form-group">
								<text class="label">当前派工数量：</text>
								<text class="value-readonly">{{ editQtyForm.currentQtyDisplay }}</text>
							</view>
						</view>
						<view class="row-group">
							<view class="form-group">
								<text class="label">修改后：</text>
								<input
									v-model="editQtyForm.newQty"
									type="number"
									class="qty-input-inline"
								/>
							</view>
						</view>
						<view class="row-group">
							<view class="form-group full">
								<text class="label">修改原因：</text>
								<textarea
									v-model="editQtyForm.reason"
									class="remark-textarea"
									maxlength="500"
								/>
							</view>
						</view>
					</view>
				</scroll-view>
				<view class="modal-footer">
					<button class="btn-cancel" @click="closeEditQtyModal">取消</button>
					<button class="btn-confirm" @click="confirmEditQty">提交</button>
				</view>
			</view>
		</view>

		<!-- 选择转派员工模态框 -->
		<AddWorkerRadiobox 
			v-model="selectedTransferEmployees"
			:options="displayEmployeeOptions"
			:search-options="allEmployeesOptions"
			title="选择转派员工"
			:max-selection="1"
			:visible="showSelectEmployeeModal"
			@update:visible="handleSelectEmployeeModalClose" 
			@confirm="handleSelectEmployeeConfirm" 
			:workshopOptions="workshopOptions"
			:workshop="modalWorkshop"
			@update:workshop="onModalWorkshopChange"
		/>
		<!-- 导航栏（与派工页面一致：仅左侧返回 + 中间标题） -->
		<view class="header">
			<image src="/static/left-arrow.svg" @click="quit"></image>
			<view class="title">
				派工查询
			</view>
			<view></view>
		</view>

		<!-- 车间：四个按钮切换，默认登录权限 -->
		<view class="workshop-tabs">
			<view
				v-for="name in workshopOptions"
				:key="name"
				class="workshop-tab"
				:class="{ 'workshop-tab--active': workshop === name }"
				@click="selectWorkshop(name)"
			>
				<text class="workshop-tab-text">{{ name }}</text>
			</view>
		</view>

		<!-- 搜索区域 -->
		<!-- <view class="search-box">
			<view class="startdate">
				<text class="startdate-text">开始日期</text>
				<view class="input-box">
					<input type="text" />
				</view>
			</view>
			<view class="enddate">
				<text class="enddate-text">结束日期</text>
				<view class="input-box">
					<input type="text" />
				</view>
			</view>
			<view class="worker">
				<text class="worker-text">加工人</text>
				<view class="input-box">
					<input type="text" />
				</view>
			</view>
			<view class="report">
				<text class="label">报工</text>
				<view class="picker-box" @click="showReportModal = true">
					<text class="picker-selected">{{ report }}</text>
				</view>
			</view>
			<view class="isStop">
				<text class="label">终止否</text>
				<view class="picker-box" @click="showIsStopModal = true">
					<text class="picker-selected">{{ isStop }}</text>
				</view>
			</view>
		</view> -->

		<!-- 派工单据列表 -->
		<view class="dispatchInquiry-list">
			<view class="dispatchInquiry-item" v-for="(item, idx) in dispatchInquiryList" :key="item.rowid || ('row-' + idx)">
				<view class="action-buttons">
					<button
						class="btn-transfer btn-edit-qty"
						@click="openEditQtyModal(item)"
					>修改数量</button>
					<button 
						class="btn-transfer" 
						@click="handleTransfer(item)"
					>转派</button>
					<button
						class="btn-transfer btn-delete-dispatch"
						@click="handleDeleteDispatch(item)"
					>删除</button>
				</view>
				<view class="dispatchInquiry-item-info">
					<view class="dispatchInquiry-item-info-top">
						<text class="productionOrder">生产订单：{{ item.productionOrder }}</text>
						<text class="orderCode">订单编码：{{ item.orderCode }}</text>
						<text class="date">日期：{{ item.date }}</text>
					</view>
					<view class="dispatchInquiry-item-info-bottom">
						<text class="goodsName">产品名称：{{ item.goodsName }}</text>
						<text class="goodsCode">产品编码：{{ item.goodsCode }}</text>
						<text class="processName">工序名称：{{ item.processName }}</text>
						<text class="worker">加工人：{{ item.worker }}</text>
						<text class="dispatchCount">派工数量：{{ item.dispatchCount }}</text>
						<text class="worktime">工时：{{ item.worktime }}</text>
						<text class="finishCount">完成数量：{{ item.finishCount }}</text>
						<text class="reworkCount">返工数量：{{ item.reworkCount }}</text>
						<text class="wasteCount">废品数量：{{ item.wasteCount }}</text>
						
					</view>
				</view>
				<view class="status-badge" v-if="item.status">
					{{ item.status }}
				</view>
			</view>
			<view class="load-more-wrap" v-if="dispatchInquiryList.length">
				<text v-if="loadingMore" class="load-more-text">加载中...</text>
				<text v-else-if="!hasMore" class="load-more-text">没有更多了</text>
				<text v-else class="load-more-text">上拉加载更多</text>
			</view>
		</view>

		<!-- 删除前原材料库存处理弹窗 -->
		<MaterialDeleteModal
			:visible="showMaterialDeleteModal"
			:application="materialDeleteForm.application"
			:status="materialDeleteForm.status"
			:submitting="materialDeleteSubmitting"
			@close="closeMaterialDeleteModal"
			@confirm="confirmMaterialDelete"
		/>
	</view>
</template>

<script setup>
import { useUserStore } from '../../store/user.store'
import { ref, computed } from 'vue'
import { onLoad, onReachBottom } from '@dcloudio/uni-app'
import { callWorkflowListAPIPaged } from '../../utils/workflow'
import { buildDateEnumFilter } from '../../utils/dateFilter'
import Radiobox from '../../component/radiobox/radiobox.vue'
import AddWorkerRadiobox from '../../component/addWorkerRadiobox/addWorkerRadiobox.vue'
import MaterialDeleteModal from '../../component/materialDeleteModal/materialDeleteModal.vue'
import http from '../../utils/request'
import {
	DISPATCH_INQUIRY_DELETE_URL,
	DISPATCH_TRANSFER_URL,
	DISPATCH_QTY_UPDATE_URL,
} from '../../utils/api'
import { useStatusBar } from '../../composables/useStatusBar'
import {
	NORMAL_DISPATCH_MATERIAL_APPLICATION_FIELD,
	NORMAL_DISPATCH_MATERIAL_STATUS_FIELD,
	buildMaterialDeleteContext,
	submitMaterialDeleteHook,
	validateMaterialInventoryDestination,
} from '../../utils/materialDispatchDelete.js'
const userStore = useUserStore()
const { statusBarHeight } = useStatusBar()

const workshop = ref('拉伸车间')
const workshopOptions = ref(['拉伸车间', '喷涂车间', '抛光车间', '组装车间'])

const selectWorkshop = (name) => {
	if (workshop.value === name) return
	workshop.value = name
	getDispatchInquiryList()
}

onLoad((options) => {
	// URL 带车间则以路由为准；否则默认登录权限车间（须在四个车间内）
	if (options?.workshop) {
		const w = decodeURIComponent(options.workshop).trim()
		if (workshopOptions.value.includes(w)) {
			workshop.value = w
		}
	} else {
		const lim = (userStore.loginLimits || '').trim()
		if (lim && workshopOptions.value.includes(lim)) {
			workshop.value = lim
		}
	}
	getDispatchInquiryList()
})

// 上拉触底加载更多
onReachBottom(() => {
	loadMore()
})

// 选择员工模态框中的车间选择（用于 AddWorkerRadiobox）
const modalWorkshop = ref('')

// 与 AddWorkerRadiobox 的 @update:workshop 对应；切换车间仅前端过滤，
// 员工数据在打开弹窗时已一次拉全，无需重新请求
const onModalWorkshopChange = (value) => {
	modalWorkshop.value = value || ''
}

// 需检验单选框
const report = ref('全部')
const reportOptions = ref(['全部', '已完成', '未完成'])
const showReportModal = ref(false)
const handleReportConfirm = (value) => {
	report.value = value
	showReportModal.value = false
}

// 终止否单选框
const isStop = ref('全部')
const isStopOptions = ref(['全部', '已终止', '未终止'])
const showIsStopModal = ref(false)
const handleIsStopConfirm = (value) => {
	isStop.value = value
	showIsStopModal.value = false
}

// 派工单据列表（分页）
const PAGE_SIZE = 100
const pageNum = ref(1)
const hasMore = ref(true)
const loadingMore = ref(false)
const loadingList = ref(false)

const dispatchInquiryList = ref([])

/** 将接口行映射为列表项 */
const mapRawRows = (raw) => {
	return raw
		.map((item) => ({
			goodsName: item['6944facfdc7b13304885b3ad'],
			goodsCode: item['6921596021066a9f124f6e63'],
			processName: item['6945061adc7b13304885b92a'],
			date: item['690d9ae28d797ee211e7e6a4'],
			orderCode: item['6593b04a666735003d33ba61'],
			productionOrder: item['6921596021066a9f124f6e61'],
			worker: item['6938dcf1da0981f67b352b55'],
			dispatchCount: item['655d9cd8cc4f25a27fb3e858'],
			finishCount: item['693fe07b284b84255a6ebda5'],
			worktime: item['693a7d580f64427fac25d070'],
			reworkCount: item['694e69638c7b5544ee6c3493'],
			wasteCount: item['694e69638c7b5544ee6c3494'],
			rowid: item['rowid'],
			machineNumber: item['695c9af59223cfe3a0c02d5f'],
			mouldNumber: item['695c9b009223cfe3a0c02d66'],
			remainCount: item['6901c87f7a33416aedfd6bc4'],
			workshop: item['66f130864a66ee0d85e400a9'],
			status: item['66c7f8866440b9d16c7bf908'],
			isRedeploy: item['695b7efca820885c2979af50'],
			isredeploy: item['695b7efca820885c2979af4f'],
			/** 生产数量（修改数量弹窗展示与上限校验，不在列表展示） */
			productionQty: item['69e1ee21665ab27f391683b7'],
			/** 派工单关联的原材料物料申请控件原始值 */
			materialApplication: item[NORMAL_DISPATCH_MATERIAL_APPLICATION_FIELD],
			/** 领料单状态：HAP 已同步到派工单，删除弹窗直接读取 */
			materialStatus: item[NORMAL_DISPATCH_MATERIAL_STATUS_FIELD],
		}))
}

/** 解析生产数量上限；无效则返回 null（不做客户端上限） */
const parseProductionQtyCap = (v) => {
	if (v === undefined || v === null || v === '') return null
	const n = parseFloat(String(v).replace(/,/g, '').trim())
	return Number.isFinite(n) ? n : null
}

/** 弹窗内展示用：可解析为数字则用数字文案，否则尽量展示原始值 */
const formatProductionQtyDisplay = (raw) => {
	const cap = parseProductionQtyCap(raw)
	if (Number.isFinite(cap)) return String(cap)
	if (raw !== undefined && raw !== null && String(raw).trim() !== '') return String(raw).trim()
	return '-'
}

/**
 * @param reset true 从第一页重新拉取；false 下一页追加
 */
const fetchDispatchInquiryPage = async (reset = false) => {
	if (reset) {
		if (loadingList.value) return
		loadingList.value = true
	} else {
		// 首屏仍在加载时禁止触底加载更多，避免与第 1 页并发请求第 2 页
		if (loadingList.value || loadingMore.value || !hasMore.value) return
		loadingMore.value = true
	}

	const nextPage = reset ? 1 : pageNum.value + 1

	try {
		const res = await callWorkflowListAPIPaged({
			worksheetId: 'paigongrenyuan',
			filters: [{
				controlId: '690c30aacf407aa3d9389791',
				dataType: 30,
				spliceType: 1,
				filterType: 2,
				values: [workshop.value]
			}, {
				controlId: '66c7f8866440b9d16c7bf908',
				dataType: 30,
				spliceType: 1,
				filterType: 6,
				values: ['全部报工','已转派']
			}],
			pageSize: PAGE_SIZE,
			pageNum: nextPage,
			silent: !reset
		})

		const raw = Array.isArray(res?.data) ? res.data : []
		const mapped = mapRawRows(raw)

		// 调试：打印本页接口返回的单据（原始行 + 映射后）
		console.log('[派工查询] 获取单据', {
			workshop: workshop.value,
			pageNum: nextPage,
			pageSize: PAGE_SIZE,
			apiTotal: res?.total,
			rawCount: raw.length,
			mappedCount: mapped.length,
			isLoadMore: !reset,
			rawRows: raw,
			mappedRows: mapped
		})

		if (reset) {
			dispatchInquiryList.value = mapped
		} else {
			dispatchInquiryList.value = [...dispatchInquiryList.value, ...mapped]
		}
		pageNum.value = nextPage

		// 是否还有下一页：优先用接口 total（与明道分页一致），避免只靠本页条数误判
		const total = typeof res?.total === 'number' ? res.total : 0
		if (total > 0) {
			// 已累计从服务端拉取条数 = 前面整页数 * pageSize + 本页条数
			const fetched = (nextPage - 1) * PAGE_SIZE + raw.length
			hasMore.value = fetched < total
		} else {
			hasMore.value = raw.length >= PAGE_SIZE
		}
	} catch (e) {
		console.error('派工查询列表请求失败:', e)
		if (reset) {
			dispatchInquiryList.value = []
			uni.showToast({ title: '加载失败', icon: 'none' })
		} else {
			uni.showToast({ title: '加载更多失败', icon: 'none' })
		}
	} finally {
		loadingList.value = false
		loadingMore.value = false
	}
}

/** 重新加载第一页（进入页面、删除/转派成功后调用） */
const getDispatchInquiryList = () => fetchDispatchInquiryPage(true)

/** 触底加载下一页 */
const loadMore = () => {
	if (loadingList.value) return
	fetchDispatchInquiryPage(false)
}

// 转派相关数据
const showTransferModal = ref(false)
const showSelectEmployeeModal = ref(false)
const selectedTransferEmployees = ref([])
const allEmployeesOptions = ref([])
const allEmployeesMap = ref({})

// 弹窗展示用的员工选项：modalWorkshop 为空展示全部车间员工，
// 否则仅展示所选车间（纯前端过滤，员工数据打开弹窗时已一次拉全）
const displayEmployeeOptions = computed(() => {
	if (!modalWorkshop.value) return allEmployeesOptions.value
	return allEmployeesOptions.value.filter(o => o.workshop === modalWorkshop.value)
})
const currentTransferItem = ref(null)

// 删除前原材料处理弹窗：display 使用关联控件自身文本，status 来自派工单行
const showMaterialDeleteModal = ref(false)
const materialDeleteSubmitting = ref(false)
const currentMaterialDeleteItem = ref(null)
const materialDeleteForm = ref({
	application: '',
	status: '',
})

// 转派表单数据
const transferData = ref({
	machineNumber: '',
	mouldNumber: '',
	employee: '',
	employeeId: '',
	remainCount: '',
	transferDate: '',
	processName: '',
	remark: '',
	rowid: '',
	loginCode: ''
})

/** 修改派工数量（派工查询 = 普通派工单据） */
const showEditQtyModal = ref(false)
const editQtyRowid = ref('')
const editQtyForm = ref({
	currentQtyDisplay: '',
	/** 提交接口用的原派工数量（可解析时为数字，否则为 null） */
	originalDispatchQuantity: null,
	/** 生产数量上限；可解析时修改后数量不可超过该值 */
	maxProductionQty: null,
	/** 生产数量（仅弹窗展示） */
	productionQtyDisplay: '-',
	newQty: '',
	reason: ''
})

const openEditQtyModal = (item) => {
	if (!item?.rowid) {
		uni.showToast({ title: '缺少单据标识', icon: 'none' })
		return
	}
	editQtyRowid.value = item.rowid
	const cur = item.dispatchCount
	const disp =
		cur === undefined || cur === null || cur === ''
			? '-'
			: String(cur)
	const origParsed = parseFloat(String(cur).replace(/,/g, ''))
	const originalDispatchQuantity =
		cur === undefined || cur === null || cur === '' || !Number.isFinite(origParsed)
			? null
			: origParsed
	editQtyForm.value = {
		currentQtyDisplay: disp,
		originalDispatchQuantity,
		maxProductionQty: parseProductionQtyCap(item.productionQty),
		productionQtyDisplay: formatProductionQtyDisplay(item.productionQty),
		newQty: '',
		reason: ''
	}
	showEditQtyModal.value = true
}

const closeEditQtyModal = () => {
	showEditQtyModal.value = false
	editQtyRowid.value = ''
	editQtyForm.value = {
		currentQtyDisplay: '',
		originalDispatchQuantity: null,
		maxProductionQty: null,
		productionQtyDisplay: '-',
		newQty: '',
		reason: ''
	}
}

const confirmEditQty = async () => {
	const reason = (editQtyForm.value.reason || '').trim()
	const rawNew = editQtyForm.value.newQty
	const newStr = rawNew === null || rawNew === undefined ? '' : String(rawNew).trim()
	if (newStr === '') {
		uni.showToast({ title: '请填写修改后的派工数量', icon: 'none' })
		return
	}
	if (reason === '') {
		uni.showToast({ title: '请填写修改原因', icon: 'none' })
		return
	}
	const n = parseFloat(newStr.replace(/,/g, ''))
	if (!Number.isFinite(n) || n < 0) {
		uni.showToast({ title: '修改后的派工数量无效', icon: 'none' })
		return
	}
	const cap = editQtyForm.value.maxProductionQty
	if (Number.isFinite(cap) && n > cap) {
		uni.showToast({
			title: `修改后数量不能超过生产数量（${cap}）`,
			icon: 'none'
		})
		return
	}
	if (!editQtyRowid.value) {
		uni.showToast({ title: '缺少单据标识', icon: 'none' })
		return
	}
	try {
		const result = await http.post(DISPATCH_QTY_UPDATE_URL, {
			dispatchBillType: '派工',
			rowid: editQtyRowid.value,
			originalDispatchQuantity: editQtyForm.value.originalDispatchQuantity,
			newDispatchQuantity: n,
			reason,
			loginCode: userStore.loginCode || ''
		})
		if (result && result.status === 1) {
			uni.showToast({ title: result.msg || result.message || '修改失败', icon: 'none' })
			return
		}
		closeEditQtyModal()
		try {
			await getDispatchInquiryList()
		} catch (e) {
			console.error('修改数量后刷新列表失败:', e)
		}
		uni.showToast({ title: result?.msg || result?.message || '提交成功', icon: 'success' })
	} catch (error) {
		console.error('修改派工数量失败:', error)
		uni.showToast({ title: '修改失败：' + (error.message || '未知错误'), icon: 'none' })
	}
}

// 获取当前日期（格式：YYYY-MM-DD）
const getCurrentDate = () => {
	const now = new Date()
	const year = now.getFullYear()
	const month = String(now.getMonth() + 1).padStart(2, '0')
	const day = String(now.getDate()).padStart(2, '0')
	return `${year}-${month}-${day}`
}

// 一次遍历全部车间拉取当日员工（每车间一个查询，记录带 workshop 车间标签），
// 弹窗内切换车间仅做前端过滤不再请求后端（见 displayEmployeeOptions）
const loadEmployees = async () => {
	// 车间列表来自页面配置，为空说明配置缺失，无法拉取
	if (!workshopOptions.value || workshopOptions.value.length === 0) {
		uni.showToast({
			title: '缺少车间信息',
			icon: 'none'
		})
		return
	}

	try {
		const currentDate = getCurrentDate()
		const allRows = []

		for (const ws of workshopOptions.value) {
			const filters = [{
				"controlId": "696075d19223cfe3a0c169dc",
				"dataType": 30,
				"spliceType": 1,
				"filterType": 2,
				"values": [ws]
			}]
			// 派工日期在接口层过滤（DateEnum(17)，构造器见 utils/dateFilter.js），只取当日员工记录
			const dateFilter = buildDateEnumFilter({
				controlId: '69524e7b7a59e0522d855df6',
				date: currentDate
			})
			if (dateFilter) filters.push(dateFilter)

			const res = await callWorkflowListAPIPaged({
				worksheetId: 'yggs',
				filters,
				pageSize: 100,
				pageNum: 1
			})
			if (res.data && res.data.length > 0) {
				allRows.push(...res.data.map(item => ({ item, workshop: ws })))
			}
		}

		if (allRows.length > 0) {
			const mappedEmployees = allRows.map(({ item, workshop }) => {
				const totalHoursStr = item['693bcaa5f15635c61ac3507a'] || '0'
				const unrecordedHoursStr = item['693bcaa5f15635c61ac3507c'] || '0'

				return {
					id: item['6943bd902161a0fc58bad5ab'] || '',
					name: item['6938db8bda0981f67b352af3'] || '',
					position: item['6943bf332161a0fc58bad7a4'] || '',
					workshop,
					totalHours: totalHoursStr === '' ? 0 : parseFloat(totalHoursStr) || 0,
					unrecordedHours: unrecordedHoursStr === '' ? 0 : parseFloat(unrecordedHoursStr) || 0,
					dispatchWorkDate: item['69524e7b7a59e0522d855df6'] || ''
				}
			})
			.filter(emp => emp.id)

			allEmployeesOptions.value = mappedEmployees.map(emp => ({
				label: emp.name,
				value: emp.id,
				position: emp.position || '',
				workshop: emp.workshop || '',
				totalHours: emp.totalHours || 0,
				unrecordedHours: emp.unrecordedHours || 0
			}))

			allEmployeesMap.value = {}
			mappedEmployees.forEach(emp => {
				allEmployeesMap.value[emp.id] = emp
			})
		} else {
			allEmployeesOptions.value = []
			allEmployeesMap.value = {}
		}
	} catch (error) {
		console.error('加载员工失败:', error)
		allEmployeesOptions.value = []
		allEmployeesMap.value = {}
	}
}

// 判断是否可以转派
const canTransfer = (item) => {
	// status 为 "部分报工" 或 "待报工"，并且 isRedeploy === "[]"，并且 isredeploy 为空
	const statusValid = item.status === '部分报工'
	const isRedeployValid = item.isRedeploy === '[]'
	const isredeployValid = !item.isredeploy || item.isredeploy === '' || item.isredeploy === '[]'
	return statusValid && isRedeployValid && isredeployValid
}

// 判断是否可以删除派工：状态为待报工时才能删除
const canDeleteDispatch = (item) => {
	const status = (item?.status ?? '').toString().trim()
	return status === '待报工'
}

// 删除成功后的界面状态：移除当前行并延迟刷新列表
const handleDispatchDeleteSuccess = (item, message) => {
	uni.showToast({ title: message || '删除成功', icon: 'success' })
	dispatchInquiryList.value = dispatchInquiryList.value.filter(itemInList => itemInList.rowid !== item.rowid)
	setTimeout(() => {
		getDispatchInquiryList()
	}, 500)
}

// 执行派工查询删除接口；调用方负责删除前确认与原材料库存处理
const deleteDispatch = async (item) => {
	const result = await http.post(DISPATCH_INQUIRY_DELETE_URL, {
		rowid: item.rowid
	})

	if (result && result.status === 1) {
		uni.showToast({ title: result.msg || '删除失败', icon: 'none' })
		return
	}

	handleDispatchDeleteSuccess(item, result?.msg)
}

// 删除派工单据：无原材料关联直接删，有关联则先弹出库存去向处理
const handleDeleteDispatch = async (item) => {
	if (!canDeleteDispatch(item)) {
		uni.showToast({ title: '仅“待报工”状态可以删除', icon: 'none' })
		return
	}

	if (!item.rowid) {
		uni.showToast({ title: '缺少单据标识，无法删除', icon: 'none' })
		return
	}

	const materialContext = buildMaterialDeleteContext(item)
	if (!materialContext.applicationRowid) {
		if (materialContext.applicationDisplay) {
			uni.showToast({ title: '关联的原材料物料申请缺少记录标识', icon: 'none' })
			return
		}

		uni.showModal({
			title: '提示',
			content: '确定要删除该派工单据吗？',
			confirmText: '删除',
			cancelText: '取消',
			success: async (res) => {
				if (!res.confirm) return
				try {
					await deleteDispatch(item)
				} catch (error) {
					console.error('删除派工失败:', error)
					uni.showToast({ title: '删除失败：' + (error.message || '未知错误'), icon: 'none' })
				}
			}
		})
		return
	}

	currentMaterialDeleteItem.value = item
	materialDeleteForm.value = {
		application: materialContext.applicationDisplay || materialContext.applicationRowid,
		status: materialContext.status,
	}
	showMaterialDeleteModal.value = true
}

// 关闭删除前原材料处理弹窗
const closeMaterialDeleteModal = () => {
	if (materialDeleteSubmitting.value) return
	showMaterialDeleteModal.value = false
	currentMaterialDeleteItem.value = null
	materialDeleteForm.value = { application: '', status: '' }
}

// 提交库存去向 Hook，成功后继续调用独立的派工删除接口
const confirmMaterialDelete = async (go) => {
	if (materialDeleteSubmitting.value) return

	const item = currentMaterialDeleteItem.value
	if (!item?.rowid) {
		uni.showToast({ title: '缺少派工单据', icon: 'none' })
		return
	}

	if (!validateMaterialInventoryDestination(materialDeleteForm.value.status, go)) {
		uni.showToast({ title: '请选择符合领料单状态的已领库存去向', icon: 'none' })
		return
	}

	materialDeleteSubmitting.value = true
	try {
		const hookResult = await submitMaterialDeleteHook({
			rowid: item.rowid,
			status: materialDeleteForm.value.status,
			go,
			type: '单',
		})

		if (hookResult && hookResult.status === 1) {
			uni.showToast({ title: hookResult.msg || '原材料库存处理失败', icon: 'none' })
			return
		}

		showMaterialDeleteModal.value = false
		currentMaterialDeleteItem.value = null
		materialDeleteForm.value = { application: '', status: '' }

		try {
			await deleteDispatch(item)
		} catch (error) {
			console.error('删除派工失败:', error)
			uni.showToast({ title: '删除失败：' + (error.message || '未知错误'), icon: 'none' })
		}
	} catch (error) {
		console.error('删除前处理原材料库存失败:', error)
		uni.showToast({ title: '原材料库存处理失败：' + (error.message || '未知错误'), icon: 'none' })
	} finally {
		materialDeleteSubmitting.value = false
	}
}
// 关闭转派模态框
const closeTransferModal = () => {
	showTransferModal.value = false
	currentTransferItem.value = null
	transferData.value = {
		machineNumber: '',
		mouldNumber: '',
		employee: '',
		employeeId: '',
		remainCount: '',
		transferDate: '',
		processName: '',
		remark: '',
		rowid: '',
		loginCode: ''
	}
	selectedTransferEmployees.value = []
}

// 打开选择转派员工模态框
const openSelectEmployeeModal = async () => {
	await loadEmployees()
	selectedTransferEmployees.value = []
	showSelectEmployeeModal.value = true
}

// 关闭选择员工模态框
const handleSelectEmployeeModalClose = (value) => {
	showSelectEmployeeModal.value = value
}

// 确认选择员工
const handleSelectEmployeeConfirm = (selectedIds) => {
	if (selectedIds && selectedIds.length > 0) {
		// 只取第一个选中的员工
		const selectedId = selectedIds[0]
		const emp = allEmployeesMap.value[selectedId]
		
		if (emp) {
			transferData.value.employee = emp.name
			transferData.value.employeeId = selectedId
		} else {
			// 映射不到员工信息时仅提示，保持原值不清空，避免误删用户已选数据
			uni.showToast({
				title: '未找到该员工信息',
				icon: 'none'
			})
		}
	} else {
		transferData.value.employee = ''
		transferData.value.employeeId = ''
	}
	showSelectEmployeeModal.value = false
}

// 确定转派
const confirmTransfer = async () => {
	if (!transferData.value.employee || !transferData.value.employeeId) {
		uni.showToast({
			title: '请选择转派员工',
			icon: 'none'
		})
		return
	}
	
	try {
		const res = await http.post(DISPATCH_TRANSFER_URL, transferData.value)
		
		// 判断转派是否成功
		const isSuccess = (typeof res === 'string' && res.includes('转派成功')) || 
		                  (res && res.status === 1) || 
		                  (res && res.message === '转派成功')
		
		if (isSuccess) {
			uni.showToast({ title: '转派成功', icon: 'success' })
			closeTransferModal()
			// 延迟刷新，确保后端数据已更新
			setTimeout(() => {
				getDispatchInquiryList()
			}, 500)
		} else {
			const errorMsg = res?.message || res?.data || res || '转派失败'
			uni.showToast({ title: errorMsg, icon: 'none' })
		}
	} catch (error) {
		uni.showToast({ title: '转派失败：' + (error.message || '未知错误'), icon: 'none' })
	}
}

// 退出
const quit = () => {
	uni.navigateBack()
}
</script>

<style scoped lang="scss">
.dispatchInquiry-container {
	min-height: 100vh;
	width: 100vw;
	background-color: #f0f0f0;
	box-sizing: border-box;

	/* 导航栏 */
	.header {
		height: px2vw(100px);
		width: 100%;
		display: flex;
		justify-content: space-between;
		align-items: center;
		background-color: #5884f1;
		position: relative;

		image {
			margin: px2vw(20px);
			height: px2vw(60px);
			width: px2vw(60px);
		}

		.title {
			position: absolute;
			left: 50%;
			transform: translateX(-50%);
			margin-left: 0;
			font-size: px2vw(35px);
			color: white;
			font-weight: bold;
		}
	}

	.workshop-tabs {
		display: flex;
		flex-wrap: nowrap;
		gap: px2vw(12px);
		padding: px2vw(16px) px2vw(20px);
		background-color: #fff;
		box-sizing: border-box;
		width: 100%;
	}

	.workshop-tab {
		flex: 1;
		min-width: 0;
		height: px2vw(72px);
		border: px2vw(2px) solid #5884f1;
		border-radius: px2vw(12px);
		background-color: #fff;
		display: flex;
		align-items: center;
		justify-content: center;
		box-sizing: border-box;
	}

	.workshop-tab--active {
		background-color: #5884f1;
		border-color: #5884f1;
	}

	.workshop-tab-text {
		font-size: px2vw(26px);
		color: #333;
		text-align: center;
		line-height: 1.2;
	}

	.workshop-tab--active .workshop-tab-text {
		color: #fff;
	}

	/* 搜索区域 */
	.search-box {
		background-color: white;
		display: flex;
		height: px2vw(100px);
		flex-wrap: wrap;
		width: 100%;

		.startdate {
			display: flex;
			margin: 0 px2vw(10px) px2vw(3px) px2vw(10px);
			align-items: center;

			.startdate-text {
				font-size: px2vw(30px);
			}

			.input-box {
				width: px2vw(250px);
				height: px2vw(80px);
				border: px2vw(3px) solid #5884f1;
				border-radius: px2vw(18px);
				display: flex;
				align-items: center;
				padding: 0 px2vw(35px);
				margin-left: px2vw(15px);

				input {
					font-size: px2vw(30px);
				}
			}
		}

		.enddate {
			display: flex;
			margin: 0 px2vw(10px) px2vw(3px) px2vw(10px);
			align-items: center;

			.enddate-text {
				font-size: px2vw(30px);
			}

			.input-box {
				width: px2vw(250px);
				height: px2vw(80px);
				border: px2vw(3px) solid #5884f1;
				border-radius: px2vw(18px);
				display: flex;
				align-items: center;
				padding: 0 px2vw(35px);
				margin-left: px2vw(15px);

				input {
					font-size: px2vw(30px);
				}
			}
		}

		.worker {
			display: flex;
			margin: 0 px2vw(10px) px2vw(3px) px2vw(10px);
			align-items: center;

			.worker-text {
				font-size: px2vw(30px);
			}

			.input-box {
				width: px2vw(250px);
				height: px2vw(80px);
				border: px2vw(3px) solid #5884f1;
				border-radius: px2vw(18px);
				display: flex;
				align-items: center;
				padding: 0 px2vw(35px);
				margin-left: px2vw(15px);

				input {
					font-size: px2vw(30px);
				}
			}
		}

		.report {
			margin: 0 px2vw(10px) px2vw(3px) px2vw(10px);
			display: flex;
			align-items: center;

			.label {
				margin-right: px2vw(15px);
				font-size: px2vw(30px);
			}

			.picker-box {
				width: px2vw(250px);
				height: px2vw(80px);
				border: px2vw(3px) solid #5884f1;
				border-radius: px2vw(18px);
				display: flex;
				align-items: center;
				justify-content: center;
				padding: 0 px2vw(35px);
				font-size: px2vw(30px);		
				box-sizing: border-box;
				position: relative;
				cursor: pointer;
			}

			.picker-selected {
				flex: 1;
				text-align: center;
				color: #333;
			}
		}

		.isStop {
			margin: 0 px2vw(10px) px2vw(3px) px2vw(10px);
			display: flex;
			align-items: center;

			.label {
				margin-right: px2vw(15px);
				font-size: px2vw(30px);
			}

			.picker-box {
				width: px2vw(250px);
				height: px2vw(80px);
				border: px2vw(3px) solid #5884f1;
				border-radius: px2vw(18px);
				display: flex;
				align-items: center;
				justify-content: center;
				padding: 0 px2vw(35px);
				font-size: px2vw(30px);
				box-sizing: border-box;
				position: relative;
				cursor: pointer;
			}

			.picker-selected {
				flex: 1;
				text-align: center;
				color: #333;
			}
		}

	}

	/* 派工单据列表 */
	.dispatchInquiry-list {
		.dispatchInquiry-item {
			width: 99%;
			margin: px2vw(10px);
			background-color: #fff;
			border-radius: px2vw(18px);
			padding: px2vw(15px);
			display: flex;
			flex-direction: column;
			position: relative;
			
			.action-buttons {
				position: absolute;
				top: px2vw(15px);
				right: px2vw(15px);
				display: flex;
				gap: px2vw(10px);
				z-index: 10;
			}
			
			.btn-transfer {
				width: px2vw(120px);
				height: px2vw(50px);
				font-size: px2vw(25px);
				display: flex;
				align-items: center;
				justify-content: center;
				background-color: #fff;
				color: #5884f1;
				border: px2vw(2px) solid #5884f1;
				border-radius: px2vw(10px);
				cursor: pointer;
				
				&:active {
					opacity: 0.8;
				}
			}
			
			.btn-delete-dispatch {
				border-color: #5884f1;
				color: #5884f1;
			}

			.btn-edit-qty {
				width: auto;
				min-width: unset;
				padding: 0 px2vw(12px);
				white-space: nowrap;
				flex-shrink: 0;
				border-color: #2e7d32;
				color: #2e7d32;
			}

			.dispatchInquiry-item-info {
				width: 100%;
				display: flex;
				flex-direction: column;

				.dispatchInquiry-item-info-top {
					width: 100%;
					display: flex;
					justify-content: flex-start;
					gap: px2vw(50px);
					font-size: px2vw(25px);
					font-weight: bold;
					align-items: center;
					padding-right: px2vw(200px);

					.orderCode {
						font-size: px2vw(25px);
					}
					.productionOrder {
						font-size: px2vw(25px);
					}
					.date {
						font-size: px2vw(25px);
					}
				}
				.dispatchInquiry-item-info-bottom {
					width: 100%;
					display: flex;
					flex-wrap: wrap;
					margin-top: px2vw(10px);

					.goodsName,
					.goodsCode,
					.processName,
					.worker,
					.dispatchCount,
					.finishCount,
					.worktime,
					.reworkCount,
					.wasteCount {
						font-size: px2vw(25px);
						display: flex;
						justify-content: flex-start;
						align-items: center;
						width: px2vw(600px);
					}
				}
			}
			
			.status-badge {
				position: absolute;
				bottom: px2vw(10px);
				right: px2vw(10px);
				color: white;
				padding: px2vw(8px) px2vw(16px);
				border-radius: px2vw(8px);
				font-size: px2vw(22px);
				font-weight: bold;
				white-space: nowrap;
				z-index: 100;
				box-shadow: 0 px2vw(2px) px2vw(8px) rgba(0, 0, 0, 0.2);
				background-color: #5884f1;
				pointer-events: none;
			}
		}

		.load-more-wrap {
			padding: px2vw(24px) px2vw(10px) px2vw(40px);
			text-align: center;

			.load-more-text {
				font-size: px2vw(26px);
				color: #888;
			}
		}
	}
	
	/* 转派模态框样式 */
	.transfer-modal {
		position: fixed;
		top: 0;
		left: 0;
		width: 100%;
		height: 100%;
		background-color: rgba(0, 0, 0, 0.5);
		display: flex;
		justify-content: center;
		align-items: center;
		z-index: 100;
		
		.transfer-content {
			background: white;
			border-radius: px2vw(18px);
			width: 90%;
			max-width: px2vw(1400px);
			max-height: 80vh;
			display: flex;
			flex-direction: column;
			overflow: hidden;

			&.edit-qty-modal {
				width: 82%;
				max-width: px2vw(640px);
				max-height: 62vh;

				.modal-header {
					padding: px2vw(18px) px2vw(22px);

					.modal-title {
						font-size: px2vw(32px);
					}

					.modal-close {
						font-size: px2vw(44px);
					}
				}

				.modal-body {
					padding: px2vw(12px) px2vw(16px) px2vw(8px);
					gap: px2vw(8px);
				}

				.row-group {
					flex-direction: column;
					gap: 0;
				}

				.form-group {
					flex-direction: column;
					align-items: stretch;
					justify-content: flex-start;
					flex: none;
					width: 100%;
					gap: px2vw(6px);

					&.full {
						width: 100%;
					}

					.label {
						width: auto;
						white-space: normal;
					}

					.value-readonly,
					.qty-input-inline,
					.remark-textarea {
						width: 100%;
					}

					.remark-textarea {
						min-height: px2vw(100px);
					}
				}

				.modal-footer {
					padding: px2vw(16px) px2vw(22px);

					.btn-cancel,
					.btn-confirm {
						width: px2vw(160px);
						height: px2vw(62px);
						font-size: px2vw(28px);
					}
				}
			}
			
			.modal-header {
				display: flex;
				justify-content: space-between;
				align-items: center;
				padding: px2vw(30px) px2vw(40px);
				border-bottom: px2vw(2px) solid #eee;
				flex-shrink: 0;
				
				.modal-title {
					font-size: px2vw(35px);
					font-weight: bold;
					color: #333;
				}
				
				.modal-close {
					width: px2vw(50px);
					height: px2vw(50px);
					display: flex;
					align-items: center;
					justify-content: center;
					font-size: px2vw(50px);
					color: #999;
					cursor: pointer;
					
					&:active {
						opacity: 0.7;
					}
				}
			}
			
			.modal-scroll-content {
				flex: 1;
				overflow-y: auto;
				-webkit-overflow-scrolling: touch;
			}
			
			.modal-body {
				padding: px2vw(20px) px2vw(20px) px2vw(10px) px2vw(20px);
				display: flex;
				flex-direction: column;
				gap: px2vw(10px);
			}
			
			.row-group {
				display: flex;
				gap: px2vw(10px);
				width: 100%;
				
				&.single .form-group.full {
					width: 100%;
				}
			}
			
			.form-group {
				display: flex;
				flex-direction: row;
				justify-content: space-between;
				gap: px2vw(10px);
				flex: 1;
				
				&.full {
					width: 100%;
				}
				
				.label {
					font-size: px2vw(30px);
					color: #666;
					font-weight: bold;
					width: px2vw(120px);
					white-space: nowrap;
					flex-shrink: 0;
					text-align: left;
				}
				
				.value {
					width: px2vw(400px);
					font-size: px2vw(30px);
					color: #333;
					padding: px2vw(8px) px2vw(12px);
					background: #f9f9f9;
					border-radius: px2vw(5px);
					border: px2vw(1px) solid #eee;
					min-height: px2vw(50px);
					display: flex;
					align-items: center;
					box-sizing: border-box;
					cursor: pointer;
				}
				
				.value-readonly {
					width: px2vw(400px);
					font-size: px2vw(30px);
					color: #333;
					padding: px2vw(8px) px2vw(12px);
					background: #f9f9f9;
					border-radius: px2vw(5px);
					border: px2vw(1px) solid #eee;
					min-height: px2vw(50px);
					display: flex;
					align-items: center;
					box-sizing: border-box;
					cursor: default;
				}
				
				.remark-textarea {
					flex: none;
					width: px2vw(400px);
					min-height: px2vw(120px);
					padding: px2vw(8px) px2vw(12px);
					border: px2vw(1px) solid #eee;
					border-radius: px2vw(5px);
					background: #f9f9f9;
					font-size: px2vw(30px);
					color: #333;
					box-sizing: border-box;
					resize: none;
				}

				.qty-input-inline {
					width: px2vw(400px);
					font-size: px2vw(30px);
					color: #333;
					padding: px2vw(8px) px2vw(12px);
					border: px2vw(1px) solid #eee;
					border-radius: px2vw(5px);
					background: #fff;
					min-height: px2vw(50px);
					box-sizing: border-box;
				}
			}
			
			.modal-footer {
				display: flex;
				justify-content: flex-end;
				gap: px2vw(10px);
				padding: px2vw(30px) px2vw(40px);
				border-top: px2vw(2px) solid #eee;
				flex-shrink: 0;
				
				.btn-cancel,
				.btn-confirm {
					width: px2vw(200px);
					height: px2vw(70px);
					border-radius: px2vw(18px);
					font-size: px2vw(30px);
					border: none;
					cursor: pointer;
				}
				
				.btn-cancel {
					background: #f5f5f5;
					color: #666;
				}
				
				.btn-confirm {
					background: #5884f1;
					color: white;
					
					&:disabled {
						background: #ccc;
						color: #999;
						cursor: not-allowed;
						opacity: 0.6;
					}
				}
			}
		}
	}
}
</style>
