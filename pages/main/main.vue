<template>
	<view class="main-container" :style="{ paddingTop: statusBarHeight + 'px' }">
		<view class="header">
			<image src="/static/left-arrow.svg" @click="goBackToIndex"></image>
			<view class="title">主页面</view>
			<view></view>
		</view>
		<view class="btn-box">
			<button v-if="showDispatchEntryButtons" class="btn-order" @click="goSelectBills">订单派工</button>
			<button v-if="showDispatchEntryButtons" class="btn-product" @click="goSelectProductDispatch">产品派工</button>
			<button v-if="showDispatchEntryButtons" class="btn-rework" @click="goReworkDispatch">
				返工派工
				<text v-if="reworkPlanCount > 0" class="rework-count-badge">{{ reworkPlanCountText }}</text>
			</button>
			<button class="btn-time" @click="goTimeWork">记时派工</button>
			<button class="btn-query" @click="goDispatchInquiry">派工查询</button>
			<button
				v-if="showDispatchInquiryMore"
				class="btn-inquiry-more"
				@click="goDispatchInquiryMore"
			>多对多派工查询</button>
			<button v-if="isGongyiLimits" class="btn-craft" @click="goCraftOrder">工艺订单</button>
			<button class="btn-workload" @click="goWorkload">员工工作量查询</button>
			<button v-if="showPreDispatched" class="btn-pre-dispatched" @click="goPreDispatched">预派工</button>
		</view>

		<!-- 原材料留存处理：组装车间自动查询“待选择”申请，先选单再提交 -->
		<view v-if="showMaterialRetentionModal" class="material-retention-mask">
			<view class="material-retention-modal">
				<view class="material-retention-header">
					<view class="material-retention-heading">
						<text class="material-retention-title">原材料留存处理</text>
						<text class="material-retention-mode" :class="selectedMaterialApplication ? 'material-mode-detail' : 'material-mode-list'">{{ selectedMaterialApplication ? '明细处理' : '选择申请' }}</text>
					</view>
					<text class="material-retention-close" @click="closeMaterialRetentionModal">×</text>
				</view>
				<scroll-view scroll-y class="material-retention-body">
					<view v-if="selectedMaterialApplication" class="material-application-detail">
						<view class="material-summary-row">
							<view class="material-summary-cell">
								<text class="material-summary-label">订单</text>
								<text class="material-summary-value">{{ selectedMaterialApplication.order }}</text>
							</view>
							<view class="material-summary-cell">
								<text class="material-summary-label">产品</text>
								<text class="material-summary-value">{{ selectedMaterialApplication.product }}</text>
							</view>
							<view class="material-summary-cell">
								<text class="material-summary-label">派工数量</text>
								<text class="material-summary-value">{{ selectedMaterialApplication.dispatchQty }}</text>
							</view>
							<view class="material-summary-cell">
								<text class="material-summary-label">使用单数</text>
								<text class="material-summary-value">{{ selectedMaterialApplication.useQty }}</text>
							</view>
						</view>

						<view class="material-detail-table">
							<view class="material-table-grid">
							<view class="material-table-header">
							<text class="material-table-cell">物料</text>
								<text class="material-table-cell">分类</text>
								<text class="material-table-cell">领料单数</text>
								<text class="material-table-cell">领料总数</text>
								<text class="material-table-cell">使用总数</text>
								<text class="material-table-cell">留存数量</text>
							</view>
							<view
								v-for="detail in selectedMaterialApplication.details"
								:key="detail.rowid"
								class="material-table-row"
							>
							<text class="material-table-cell">{{ detail.material }}</text>
								<text class="material-table-cell">{{ detail.category }}</text>
								<text class="material-table-cell">{{ detail.receivingNoteCount }}</text>
								<text class="material-table-cell">{{ detail.receivingQty }}</text>
								<text class="material-table-cell">{{ detail.useQty }}</text>
								<text class="material-table-cell">{{ detail.retentionQty }}</text>
							</view>
						</view>
						</view>
						<view class="material-back" @click="backToMaterialApplicationList">返回列表</view>
					</view>
					<view v-else class="material-application-list">
						<view v-for="item in materialRetentionApplications" :key="item.rowid" class="material-application-item" @click="selectMaterialApplication(item)">
							<view class="material-summary-row material-list-summary">
								<view class="material-summary-cell">
									<text class="material-summary-label">订单</text>
									<text class="material-summary-value">{{ item.order }}</text>
								</view>
								<view class="material-summary-cell">
									<text class="material-summary-label">产品</text>
									<text class="material-summary-value">{{ item.product }}</text>
								</view>
								<view class="material-summary-cell">
									<text class="material-summary-label">派工数量</text>
									<text class="material-summary-value">{{ item.dispatchQty }}</text>
								</view>
								<view class="material-summary-cell">
									<text class="material-summary-label">使用单数</text>
									<text class="material-summary-value">{{ item.useQty }}</text>
								</view>
							</view>
							<text class="material-list-arrow">›</text>
						</view>
					</view>
				</scroll-view>
				<view v-if="selectedMaterialApplication" class="material-retention-footer">
					<button class="material-action-btn material-action-retention" :disabled="!selectedMaterialApplication || isMaterialRetentionSubmitting" @click="submitMaterialRetention(MATERIAL_RETENTION_ACTIONS.retention)">留存车间</button>
					<button class="material-action-btn material-action-return" :disabled="!selectedMaterialApplication || isMaterialRetentionSubmitting" @click="submitMaterialRetention(MATERIAL_RETENTION_ACTIONS.return)">退料仓库</button>
				</view>
			</view>
		</view>
	</view>
</template>


<script setup>
import { onShow } from '@dcloudio/uni-app'
import { computed, ref } from 'vue'
import { useStatusBar } from '../../composables/useStatusBar'
import { useUserStore } from '../../store/user.store'
import { defaultWorkshopFromLoginLimits } from '../../utils/workshop'
import {
	countAvailableReworkPlans,
	fetchAvailableReworkPlans,
	formatReworkPlanCountText
} from '../../utils/reworkPlan'
import {
	fetchPendingMaterialRetentionApplications,
	MATERIAL_RETENTION_ACTIONS,
	submitMaterialRetentionSelection
} from '../../utils/materialRetention.js'
const { statusBarHeight } = useStatusBar()
const userStore = useUserStore()

const loginLimitsTrim = computed(() => (userStore.loginLimits || '').trim())

/** 工艺权限：仅多对多派工查询等，不展示订单/产品/返工派工入口 */
const isGongyiLimits = computed(() => loginLimitsTrim.value === '工艺')

const showDispatchEntryButtons = computed(() => !isGongyiLimits.value)

/** 全账号显示「多对多派工查询」（已放开车间限制） */
const showDispatchInquiryMore = computed(() => true)

/** 当前登录权限对应车间；非车间权限由入口显隐逻辑阻止统计 */
const currentWorkshop = computed(() => defaultWorkshopFromLoginLimits(loginLimitsTrim.value))

// 返工派工按钮角标：当前车间仍可进入返工派工的计划数量
const reworkPlanCount = ref(0)
const reworkPlanCountText = computed(() => formatReworkPlanCountText(reworkPlanCount.value))
let reworkPlanCountQuerySequence = 0

/**
 * 每次主页面可见时刷新返工数量。
 * 角标是附加提醒，查询失败不打断首页，只清空数量并保留原入口可用。
 */
const loadReworkPlanCount = async () => {
  const sequence = ++reworkPlanCountQuerySequence
  reworkPlanCount.value = 0
  const workshop = currentWorkshop.value
  if (!showDispatchEntryButtons.value || !workshop) return

  try {
    const planMap = await fetchAvailableReworkPlans({ workshop })
    if (sequence !== reworkPlanCountQuerySequence || !showDispatchEntryButtons.value || currentWorkshop.value !== workshop) return
    reworkPlanCount.value = countAvailableReworkPlans(planMap)
  } catch (error) {
    console.error('加载返工派工数量失败:', error)
    if (sequence === reworkPlanCountQuerySequence) reworkPlanCount.value = 0
  }
}

/**
 * 原材料留存处理弹窗状态：
 * - 列表阶段选择一条待处理申请；
 * - 详情阶段只允许“留存车间 / 退料仓库”两个操作。
 */
const showMaterialRetentionModal = ref(false)
const materialRetentionApplications = ref([])
const selectedMaterialApplication = ref(null)
const isMaterialRetentionSubmitting = ref(false)
let materialRetentionQuerySequence = 0

/** 组装车间才自动处理原材料留存选择 */
const isAssemblyWorkshop = computed(() => loginLimitsTrim.value === '组装车间')

/**
 * 每次主页面可见时刷新待选择申请。
 * 查询失败不打断主页面，只记录错误；无待选择数据时不弹窗。
 */
const loadMaterialRetentionApplications = async () => {
	const sequence = ++materialRetentionQuerySequence
	if (!isAssemblyWorkshop.value) {
		showMaterialRetentionModal.value = false
		materialRetentionApplications.value = []
		selectedMaterialApplication.value = null
		return
	}

	try {
		const applications = await fetchPendingMaterialRetentionApplications()
		if (sequence !== materialRetentionQuerySequence || !isAssemblyWorkshop.value) return
		materialRetentionApplications.value = applications
		selectedMaterialApplication.value = null
		showMaterialRetentionModal.value = applications.length > 0
	} catch (error) {
		console.error('加载原材料留存申请失败:', error)
		if (sequence === materialRetentionQuerySequence) {
			showMaterialRetentionModal.value = false
			materialRetentionApplications.value = []
			selectedMaterialApplication.value = null
		}
	}
}

/** 关闭弹窗不改变后端状态；下次进入主页面仍会按最新数据提醒 */
const closeMaterialRetentionModal = () => {
	showMaterialRetentionModal.value = false
	selectedMaterialApplication.value = null
}

const selectMaterialApplication = (item) => {
	selectedMaterialApplication.value = item
}

const backToMaterialApplicationList = () => {
	selectedMaterialApplication.value = null
}

/** 提交后刷新列表；若没有剩余待选择申请，自动关闭弹窗 */
const submitMaterialRetention = async (type) => {
	const application = selectedMaterialApplication.value
	if (!application || isMaterialRetentionSubmitting.value) return

	isMaterialRetentionSubmitting.value = true
	uni.showLoading({ title: '提交中...', mask: true })
	try {
		await submitMaterialRetentionSelection({ rowid: application.rowid, type })
		uni.hideLoading()
		uni.showToast({ title: `${type}成功`, icon: 'success' })
		await loadMaterialRetentionApplications()
	} catch (error) {
		uni.hideLoading()
		console.error('提交原材料留存处理失败:', error)
		uni.showToast({ title: `${type}失败`, icon: 'none' })
	} finally {
		isMaterialRetentionSubmitting.value = false
	}
}

onShow(() => {
	loadReworkPlanCount()
	loadMaterialRetentionApplications()
})


/** 车间权限显示「预派工」（工艺等非车间账号隐藏） */
const showPreDispatched = computed(() => {
	const w = loginLimitsTrim.value
	return w === '组装车间' || w === '喷涂车间' || w === '抛光车间' || w === '拉伸车间'
})

const goBackToIndex = () => {
	uni.redirectTo({
		url: '/pages/index/index'
	})
}

const goSelectBills = () => {
	uni.navigateTo({
		url: `/pages/selectBills/selectBills?billTypeIndex=0&billType=${encodeURIComponent('正常排产')}&billTypeReadonly=1`
	})
}

const goSelectProductDispatch = () => {
	const raw = (userStore.loginLimits && userStore.loginLimits.trim()) || ''
	const workshop = defaultWorkshopFromLoginLimits(raw) || raw || '拉伸车间'
	uni.navigateTo({
		url: `/pages/selectProduct/selectProduct?workshop=${encodeURIComponent(workshop)}&billTypeIndex=0&billType=${encodeURIComponent('正常排产')}&billTypeReadonly=1&dispatchMode=product`
	})
}

const goReworkDispatch = () => {
	uni.navigateTo({
		url: `/pages/selectBills/selectBills?billTypeIndex=1&billType=${encodeURIComponent('返工排产')}&billTypeReadonly=1`
	})
}

const goTimeWork = () => {
	uni.navigateTo({
		url: '/pages/timeWork/timeWork'
	})
}

const goDispatchInquiry = () => {
	uni.navigateTo({
		url: '/pages/dispatchInquiry/dispatchInquiry'
	})
}

const goDispatchInquiryMore = () => {
	uni.navigateTo({
		url: '/pages/dispatchInquiryMore/dispatchInquiryMore'
	})
}

const goCraftOrder = () => {
	uni.navigateTo({
		url: '/pages/carftOrder/carftOrder'
	})
}

const goWorkload = () => {
	uni.navigateTo({
		url: '/pages/workload/workload'
	})
}

const goPreDispatched = () => {
	uni.navigateTo({
		url: '/pages/preDispatched/preDispatched'
	})
}
</script>

<style scoped lang="scss">
.main-container {
	height: 100vh;
	width: 100vw;
	background-color: #3556e3;
	display: flex;
	flex-direction: column;
	position: relative;

	.header {
		height: px2vw(90px);
		width: 100%;
		display: flex;
		justify-content: space-between;
		align-items: center;
		background-color: #5884f1;
		flex-shrink: 0;

		image {
			margin-left: px2vw(20px);
			height: px2vw(50px);
			width: px2vw(50px);
		}

		.title {
			margin-right: px2vw(80px);
			font-size: px2vw(32px);
			color: white;
			font-weight: bold;
		}
	}

	.btn-box {
		width: 100%;
		flex: 1;
		display: flex;
		flex-wrap: wrap;
		justify-content: flex-start;
		align-content: flex-end;
		padding: 0 px2vw(40px) px2vw(80px);
		gap: px2vw(20px);

		button {
			width: calc((100% - #{px2vw(60px)}) / 4);
			height: px2vw(100px);
			border-radius: px2vw(20px);
			font-size: px2vw(32px);
			display: flex;
			justify-content: center;
			align-items: center;
			box-shadow: 0 px2vw(6px) px2vw(16px) rgba(0, 0, 0, 0.2);
			transition: all 0.25s ease;
			color: white;
			font-weight: 600;
			line-height: 1.3;
			padding: 0 px2vw(10px);
			text-align: center;

			&:active {
				transform: translateY(px2vw(4px)) scale(0.97);
				box-shadow: 0 px2vw(2px) px2vw(8px) rgba(0, 0, 0, 0.15);
			}

			&.btn-order {
				background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
			}

			&.btn-product {
				background: linear-gradient(135deg, #f093fb 0%, #f5576c 100%);
			}

			&.btn-rework {
				position: relative;
				background: linear-gradient(135deg, #4facfe 0%, #00f2fe 100%);

				.rework-count-badge {
					position: absolute;
					top: px2vw(10px);
					right: px2vw(12px);
					min-width: px2vw(36px);
					height: px2vw(36px);
					padding: 0 px2vw(8px);
					border-radius: px2vw(18px);
					background-color: #f56c6c;
					color: #fff;
					font-size: px2vw(20px);
					font-weight: bold;
					line-height: 1;
					display: flex;
					align-items: center;
					justify-content: center;
					box-sizing: border-box;
				}
			}

			&.btn-time {
				background: linear-gradient(135deg, #43e97b 0%, #38f9d7 100%);
			}

			&.btn-query {
				background: linear-gradient(135deg, #fa709a 0%, #fee140 100%);
			}

			&.btn-inquiry-more {
				background: linear-gradient(135deg, #ff9a9e 0%, #fecfef 100%);
				color: #8e44ad;
			}

			&.btn-craft {
				background: linear-gradient(135deg, #a18cd1 0%, #fbc2eb 100%);
				color: #5a4fcf;
			}

			&.btn-workload {
				background: linear-gradient(135deg, #a8edea 0%, #fed6e3 100%);
				color: #5a4fcf;
			}

			&.btn-pre-dispatched {
				background: linear-gradient(135deg, #ffecd2 0%, #fcb69f 100%);
				color: #c0392b;
			}
		}
	}

	/* 原材料留存处理弹窗：列表选择 + 详情操作，底部固定两个动作按钮 */
	.material-retention-mask {
		position: fixed;
		inset: 0;
		background-color: rgba(0, 0, 0, 0.55);
		z-index: 9999;
		display: flex;
		align-items: center;
		justify-content: center;
		padding: px2vw(20px);
		box-sizing: border-box;
	}
	.material-retention-modal {
		width: 100%;
		max-width: px2vw(960px);
		max-height: 82vh;
		background-color: #fff;
		border-radius: px2vw(24px);
		display: flex;
		flex-direction: column;
		overflow: hidden;
		box-shadow: 0 px2vw(20px) px2vw(60px) rgba(0, 0, 0, 0.3);
	}
	.material-retention-header {
		display: flex;
		align-items: center;
		justify-content: space-between;
		padding: px2vw(28px) px2vw(30px);
		border-bottom: 1px solid #eef0f4;
		flex-shrink: 0;
	}
	.material-retention-heading {
		display: flex;
		align-items: center;
		gap: px2vw(16px);
		min-width: 0;
	}
	.material-retention-title {
		font-size: px2vw(34px);
		font-weight: bold;
		color: #1f2d3d;
	}
	.material-retention-mode {
		flex-shrink: 0;
		padding: px2vw(6px) px2vw(14px);
		border-radius: px2vw(999px);
		font-size: px2vw(22px);
		font-weight: bold;
		white-space: nowrap;
	}
	.material-mode-list {
		background-color: #f2f4f7;
		color: #606266;
	}
	.material-mode-detail {
		background-color: #eef4ff;
		color: #3556e3;
	}
	.material-retention-close {
		width: px2vw(56px);
		height: px2vw(56px);
		border-radius: 50%;
		background-color: #f2f4f7;
		color: #606266;
		font-size: px2vw(36px);
		line-height: px2vw(56px);
		text-align: center;
	}
	.material-retention-body {
		flex: 1;
		min-height: 0;
		max-height: 58vh;
		padding: px2vw(24px);
		box-sizing: border-box;
	}
	.material-application-list {
		display: flex;
		flex-direction: column;
		gap: px2vw(18px);
	}
	/* 列表态：浅灰选择行 + 右侧动作箭头；详情态：白色表单卡片 */
	.material-application-item,
	.material-application-detail {
		border: 1px solid #e4e7ed;
		border-radius: px2vw(16px);
		padding: px2vw(20px);
		background-color: #fff;
	}
	.material-application-item {
		display: flex;
		align-items: center;
		gap: px2vw(16px);
		background-color: #f8f9fb;
		border-color: #e2e6eb;
	}
	.material-application-item:active {
		background-color: #eef4ff;
		border-color: #3556e3;
	}
	.material-application-detail {
		background-color: #fff;
		border-color: #e4e7ed;
	}
	/* 详情卡片撑满弹窗内容区；字段行内容短时均分，长时横向滚动 */
	.material-application-detail {
		display: block;
		width: 100%;
	}
	.material-application-detail .material-summary-row {
		width: 100%;
	}
	.material-list-summary {
		flex: 1;
		min-width: 0;
	}
	.material-list-summary .material-summary-cell {
		background-color: transparent;
		border: none;
		border-radius: 0;
		padding: 0;
		justify-content: flex-start;
	}
	.material-list-arrow {
		flex-shrink: 0;
		width: px2vw(44px);
		height: px2vw(44px);
		border-radius: 50%;
		background-color: #eef4ff;
		color: #3556e3;
		font-size: px2vw(30px);
		line-height: px2vw(44px);
		text-align: center;
	}
	/* 申请字段：内容自适应宽度，长值不换行，超出时在当前区域内横向滚动 */
	.material-summary-row {
		display: flex;
		gap: px2vw(12px);
		width: 100%;
		overflow-x: auto;
	}
	.material-summary-cell {
		display: flex;
		align-items: center;
		gap: px2vw(10px);
		background-color: #fafbfc;
		border: 1px solid #edf0f4;
		border-radius: px2vw(10px);
		padding: px2vw(14px) px2vw(14px);
		flex: 1 1 0;
		min-width: max-content;
		box-sizing: border-box;
	}
	.material-summary-label {
		font-size: px2vw(22px);
		color: #909399;
		flex-shrink: 0;
	}
	.material-summary-value {
		font-size: px2vw(26px);
		font-weight: bold;
		color: #303133;
		text-align: right;
		white-space: nowrap;
	}
	/* 明细表撑满父容器；内容超宽时横向滚动，列布局仍自动对齐 */
	.material-detail-table {
		margin-top: px2vw(20px);
		display: block;
		width: 100%;
		border: 1px solid #e4e7ed;
		border-radius: px2vw(12px);
		overflow-x: auto;
		overflow-y: hidden;
		background-color: #fff;
		-webkit-overflow-scrolling: touch;
	}
	.material-table-grid {
		display: table;
		width: 100%;
		table-layout: auto;
		border-collapse: collapse;
	}
	.material-table-header,
	.material-table-row {
		display: table-row;
	}
	.material-table-header .material-table-cell {
		background-color: #f5f7fa;
		border-bottom: 1px solid #e4e7ed;
	}
	.material-table-row:nth-child(even) .material-table-cell {
		background-color: #fafbfc;
	}
	.material-table-row:last-child .material-table-cell {
		border-bottom: none;
	}
	.material-table-cell {
		display: table-cell;
		vertical-align: middle;
		padding: px2vw(12px) px2vw(10px);
		font-size: px2vw(24px);
		color: #303133;
		text-align: center;
		white-space: nowrap;
		border-bottom: 1px solid #edf0f4;
		box-sizing: border-box;
	}
	.material-table-header .material-table-cell {
		font-size: px2vw(22px);
		color: #606266;
		font-weight: bold;
	}
	.material-back {
		margin-top: px2vw(18px);
		text-align: center;
		font-size: px2vw(26px);
		color: #3556e3;
		padding: px2vw(12px) 0;
	}
	.material-retention-footer {
		display: flex;
		gap: px2vw(20px);
		padding: px2vw(24px) px2vw(30px) px2vw(30px);
		border-top: 1px solid #eef0f4;
		flex-shrink: 0;
		background-color: #fff;
	}
	.material-action-btn {
		flex: 1;
		height: px2vw(84px);
		border-radius: px2vw(16px);
		font-size: px2vw(28px);
		font-weight: bold;
		color: #fff;
		line-height: px2vw(84px);
		padding: 0;
		margin: 0;
		border: none;
	}
	.material-action-retention {
		background: linear-gradient(135deg, #43e97b 0%, #38f9d7 100%);
	}
	.material-action-return {
		background: linear-gradient(135deg, #fa709a 0%, #fee140 100%);
	}
	.material-action-btn[disabled] {
		opacity: 0.55;
		color: #fff;
	}
}
</style>
