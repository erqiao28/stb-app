<template>
	<view class="material-delete-modal" v-if="visible" @click.self="emit('close')">
		<view class="material-delete-content" @click.stop>
			<view class="material-delete-header">
				<view class="material-delete-title-wrap">
					<text class="material-delete-title">删除前处理原材料</text>
					<text class="material-delete-subtitle">确认库存处理后删除派工单</text>
				</view>
				<view class="material-delete-close" @click="emit('close')">×</view>
			</view>
			<scroll-view scroll-y class="material-delete-scroll">
				<view class="material-delete-body">
					<view class="material-delete-info">
						<view class="material-info-item material-info-item--full">
							<text class="material-info-label">原材料物料申请</text>
							<text class="material-info-value">{{ application || '-' }}</text>
						</view>
						<view class="material-info-item">
							<text class="material-info-label">领料单状态</text>
							<text class="material-info-value material-status" :class="statusClass">{{ status || '-' }}</text>
						</view>
					</view>
					<view class="material-delete-section">
						<text class="material-section-title">已领库存去向</text>
						<view class="material-delete-options">
							<view
								v-for="option in MATERIAL_DISPATCH_INVENTORY_DESTINATIONS"
								:key="option"
								class="material-delete-option"
								:class="{
									active: selectedGo === option,
									'material-delete-option--disabled': !availableDestinations.includes(option)
								}"
								@click="selectDestination(option)"
							>
								<text class="material-option-radio"></text>
								<text class="material-option-text">{{ option }}</text>
							</view>
						</view>
						<text class="material-destination-hint">{{ destinationHint }}</text>
					</view>
				</view>
			</scroll-view>
			<view class="material-delete-footer">
				<button class="material-cancel-button" :disabled="submitting" @click="emit('close')">取消</button>
				<button
					class="material-confirm-button"
					:disabled="submitting"
					:loading="submitting"
					@click="confirm"
				>提交并删除</button>
			</view>
		</view>
	</view>
</template>

<script setup>
import { computed, ref, watch } from 'vue'
import {
	MATERIAL_DISPATCH_INVENTORY_DESTINATIONS,
	getMaterialInventoryDestinations,
} from '../../utils/materialDispatchDelete.js'

const props = defineProps({
	/** 是否显示弹窗 */
	visible: { type: Boolean, default: false },
	/** 原材料物料申请的展示文本，保留关联控件自身内容 */
	application: { type: String, default: '' },
	/** 领料单状态 */
	status: { type: String, default: '' },
	/** 父页面是否正在提交 Hook 和删除接口 */
	submitting: { type: Boolean, default: false },
})

const emit = defineEmits(['close', 'confirm'])

/** 当前选中的库存去向；每次打开弹窗都重置，避免残留上一单选择 */
const selectedGo = ref('')

watch(() => props.visible, (visible) => {
	if (visible) selectedGo.value = ''
})

/** 当前状态允许选择的库存去向；未知状态为空，避免提交错误选项 */
const availableDestinations = computed(() => getMaterialInventoryDestinations(props.status))

/** 状态标签颜色：已领料与未领料阶段区分展示 */
const statusClass = computed(() => {
	if (props.status === '已领料') return 'material-status--received'
	if (availableDestinations.value.length) return 'material-status--pending'
	return 'material-status--unknown'
})

/** 用业务规则直接提示当前状态必须选择的去向 */
const destinationHint = computed(() => {
	if (props.status === '已领料') return '当前已领料，请选择留存车间或退库仓库。'
	if (availableDestinations.value.length) return '当前尚未领料，请选择未领用。'
	return '领料单状态无效，请刷新列表后重试。'
})

/** 只允许选择当前领料单状态对应的库存去向 */
const selectDestination = (option) => {
	if (props.submitting || !availableDestinations.value.includes(option)) return
	selectedGo.value = option
}

/** 提交前再次校验，非法状态或未选择时不向父页面发事件 */
const confirm = () => {
	if (props.submitting || !availableDestinations.value.includes(selectedGo.value)) return
	emit('confirm', selectedGo.value)
}
</script>

<style lang="scss">
.material-delete-modal {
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
}

.material-delete-content {
	background: white;
	border-radius: px2vw(18px);
	width: 86%;
	max-width: px2vw(640px);
	height: 68vh;
	max-height: 68vh;
	display: flex;
	flex-direction: column;
	overflow: hidden;
}

.material-delete-header {
	display: flex;
	align-items: center;
	justify-content: space-between;
	padding: px2vw(20px) px2vw(24px);
	border-bottom: px2vw(2px) solid #eef1f7;
}

.material-delete-title-wrap {
	display: flex;
	flex-direction: column;
	gap: px2vw(4px);
}

.material-delete-title {
	font-size: px2vw(34px);
	color: #26303f;
	font-weight: 600;
}

.material-delete-subtitle {
	font-size: px2vw(24px);
	color: #7b8494;
}

.material-delete-close {
	font-size: px2vw(44px);
	color: #7b8494;
	line-height: 1;
}

.material-delete-scroll {
	flex: 1;
	height: 0;
	min-height: 0;
}

.material-delete-body {
	padding: px2vw(20px) px2vw(24px);
}

.material-delete-info {
	display: grid;
	grid-template-columns: 1fr 1fr;
	gap: px2vw(14px);
	padding: px2vw(16px);
	background: #f7f9fc;
	border-radius: px2vw(12px);
}

.material-info-item {
	display: flex;
	flex-direction: column;
	gap: px2vw(6px);
	min-width: 0;
}

.material-info-item--full {
	grid-column: 1 / -1;
}

.material-info-label {
	font-size: px2vw(24px);
	color: #7b8494;
}

.material-info-value {
	font-size: px2vw(28px);
	color: #26303f;
	font-weight: 500;
	word-break: break-all;
}

.material-status {
	align-self: flex-start;
	padding: px2vw(4px) px2vw(12px);
	border-radius: px2vw(8px);
	font-size: px2vw(24px);
	font-weight: 600;
}

.material-status--pending {
	background: rgba(245, 154, 35, 0.12);
	color: #b26a00;
}

.material-status--received {
	background: rgba(72, 176, 112, 0.12);
	color: #218838;
}

.material-status--unknown {
	background: rgba(148, 156, 170, 0.16);
	color: #687182;
}

.material-delete-section {
	display: flex;
	flex-direction: column;
	gap: px2vw(12px);
	margin-top: px2vw(18px);
}

.material-section-title {
	font-size: px2vw(26px);
	color: #47505f;
	font-weight: 600;
}

.material-delete-options {
	display: flex;
	flex-wrap: wrap;
	gap: px2vw(10px);
}

.material-delete-option {
	display: flex;
	align-items: center;
	justify-content: center;
	gap: px2vw(8px);
	flex: 1 0 30%;
	padding: px2vw(14px) px2vw(10px);
	border: px2vw(2px) solid #dde3ec;
	border-radius: px2vw(12px);
	background: #fff;
	color: #47505f;
	font-size: px2vw(26px);

	&.active {
		border-color: #5884f1;
		background: rgba(88, 132, 241, 0.1);
		color: #3565d8;
		font-weight: 600;

		.material-option-radio {
			border-color: #5884f1;
			background: #5884f1;
			box-shadow: inset 0 0 0 px2vw(4px) #fff;
		}
	}

	&.material-delete-option--disabled {
		border-color: #edf0f4;
		background: #f7f8fa;
		color: #a4adbb;

		.material-option-radio {
			border-color: #e3e7ee;
		}
	}
}

.material-option-radio {
	width: px2vw(20px);
	height: px2vw(20px);
	border: px2vw(4px) solid #c6ced9;
	border-radius: 50%;
}

.material-option-text {
	color: inherit;
}

.material-destination-hint {
	padding-left: px2vw(10px);
	border-left: px2vw(4px) solid #5884f1;
	font-size: px2vw(24px);
	color: #687182;
	line-height: 1.5;
}

.material-delete-footer {
	display: flex;
	gap: px2vw(12px);
	padding: px2vw(18px) px2vw(24px);
	border-top: px2vw(2px) solid #eef1f7;
}

.material-cancel-button,
.material-confirm-button {
	flex: 1;
	height: px2vw(64px);
	font-size: px2vw(28px);
	border-radius: px2vw(12px);
}

.material-cancel-button {
	background: #f2f4f8;
	color: #596273;
}

.material-confirm-button {
	background: #5884f1;
	color: #fff;
}
</style>
