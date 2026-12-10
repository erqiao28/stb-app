<template>
	<view class="pre-dispatched-container" :style="{ paddingTop: statusBarHeight + 'px' }">
		<view class="header">
			<image src="/static/left-arrow.svg" @click="goBack"></image>
			<!-- 派工类型筛选（正常/返工）：作用于预派工、工序排产明细、添加产品（排产计划）三个数据源的接口筛选 -->
			<picker class="header-type-picker" mode="selector" :range="DISPATCH_TYPE_OPTIONS" :value="dispatchTypeIndex" @change="onDispatchTypeChange">
				<view class="header-type-display">
					<text class="header-type-text">{{ dispatchTypeFilter }}</text>
					<text class="header-type-icon">▼</text>
					<text v-if="reworkPlanCount > 0" class="header-type-badge">{{ reworkPlanCountText }}</text>
				</view>
			</picker>
			<picker class="header-date-picker" mode="date" :value="filterDate" :end="tomorrowDate" @change="onDateChange">
				<view class="header-date-display">
					<text class="header-date-text">{{ filterDate }}</text>
					<text class="header-date-icon">▼</text>
				</view>
			</picker>
			<view class="header-btn-bar">
			<view class="header-btn" :class="{ active: showProcessPanel }" @click="toggleProcessPanel">岗位工序</view>
			<view class="header-btn" :class="{ active: showAttendancePanel }" @click="toggleAttendancePanel">员工出勤</view>
			<view class="header-btn" v-if="loginWorkshop === '喷涂车间'" :class="{ active: showSprayPanel }" @click="toggleSprayPanel">喷涂工序</view>
		</view>
			<view class="header-refresh-btn" @click="handleHeaderRefresh">刷新</view>
		<view class="header-config-btn" @click="goToProcessConfig">工艺配置</view>
	</view>

	<view class="dropdown-panel-overlay" v-if="showAttendancePanel || showProcessPanel || showSprayPanel" @click="closeAllPanels"></view>
	<view class="dropdown-panel-wrapper attendance-panel" :class="{ open: showAttendancePanel }">
		<view class="dropdown-panel">
			<view class="dropdown-panel-content">
				<view class="employee-chart-scroll">
					<view class="employee-chart">
						<view class="employee-chart-column" v-for="(emp, index) in employeeList" :key="emp.id">
						<view class="employee-chart-bar attendance-bar" :style="{ height: '100%', backgroundColor: emp.barColor }">
							<view class="attendance-btn attendance-btn-up" @click.stop="handleChartEmployeeSwipeUp(emp)">到</view>
							<text class="employee-chart-name">{{ emp.name }}</text>
							<view class="attendance-btn attendance-btn-down" @click.stop="handleChartEmployeeSwipeDown(emp)">缺</view>
						</view>
					</view>
						<view class="employee-chart-empty" v-if="!employeeList.length">
							<text>暂无员工数据</text>
						</view>
					</view>
				</view>
			</view>
		</view>
	</view>

	<view class="dropdown-panel-wrapper process-panel" :class="{ open: showProcessPanel }">
		<view class="dropdown-panel">
			<view class="dropdown-panel-content">
				<view class="employee-chart-scroll">
					<view class="employee-chart">
						<template v-for="(emp, index) in positionProcessEmployeeList" :key="emp.id">
							<view class="employee-chart-column">
								<view class="employee-chart-bar process-bar" :style="{ height: '100%', backgroundColor: emp.barColor }" @click="toggleEmployeeExpand(emp)">
									<view class="attendance-btn attendance-btn-up" @click.stop="handlePositionEmployeeNew(emp)">新</view>
									<text class="employee-chart-name">{{ emp.name }}</text>
								<view class="attendance-btn attendance-btn-down" @click.stop="handlePositionEmployeeOld(emp)">老</view>
								</view>
							</view>
							<view class="employee-expand-panel" v-if="expandedEmployeeId === emp.id">
							<view
								class="expand-process-item"
								:class="{ selected: selectedProcessSeq === idx + 1 }"
								v-for="(processName, idx) in emp.processNames"
								:key="idx"
								@click.stop="handleProcessItemClick(emp, idx + 1)"
							>
								<text class="expand-process-seq">{{ idx + 1 }}</text>
								<text class="expand-process-name">{{ processName }}</text>
								<text class="expand-process-delete" @click.stop="handleProcessDelete(emp, idx + 1)">×</text>
							</view>
						</view>
					</template>
						<view class="employee-chart-empty" v-if="!positionProcessEmployeeList.length">
							<text>暂无员工数据</text>
						</view>
					</view>
				</view>
			</view>
		</view>
	</view>

<view class="process-dropdown-wrapper" :class="{ open: showProcessDropdownPanel && showProcessPanel }">
		<view class="dropdown-panel">
			<view class="dropdown-panel-content">
				<!-- 第二层抽屉控制条：工序/岗位切换 + 车间筛选（默认当前车间、工序） -->
				<view class="process-dropdown-controls">
					<view class="type-switch">
						<view
							class="type-switch-btn"
							:class="{ active: processDropdownType === '工序', disabled: !canPickProcessType }"
							@click.stop="switchProcessDropdownType('工序')"
						>工序</view>
						<view
							class="type-switch-btn"
							:class="{ active: processDropdownType === '岗位' }"
							@click.stop="switchProcessDropdownType('岗位')"
						>岗位</view>
					</view>
					<view class="ws-picker-wrap">
						<view class="ws-picker" @click.stop="toggleProcessWorkshopDropdown">
							<text>{{ processDropdownWorkshop || '请选择车间' }}</text>
							<text class="picker-arrow">{{ showProcessWorkshopDropdown ? '▲' : '▼' }}</text>
						</view>
						<view class="ws-dropdown" v-if="showProcessWorkshopDropdown" @click.stop>
							<view
								v-for="ws in workshopOptions"
								:key="ws"
								class="ws-dropdown-item"
								:class="{ active: ws === processDropdownWorkshop }"
								@click="selectProcessWorkshop(ws)"
							>{{ ws }}</view>
						</view>
					</view>
				</view>
				<view class="employee-chart-scroll">
					<view class="process-candidate-grid">
						<view
							class="process-candidate-item"
							v-for="proc in processDropdownList"
							:key="proc.rowid"
							@click="handleProcessDropdownItemClick(proc)"
						>{{ proc.processName }}</view>
						<view class="process-candidate-empty" v-if="!processDropdownList.length">
							<text>暂无数据</text>
						</view>
					</view>
				</view>
			</view>
		</view>
	</view>

	<view class="dropdown-panel-wrapper spray-panel" :class="{ open: showSprayPanel }">
		<view class="dropdown-panel">
			<view class="dropdown-panel-content">
				<view class="spray-grid">
					<view
						class="spray-item"
						:class="{ expanded: sprayExpandedId === item.id }"
						v-for="item in sprayProcessList"
						:key="item.id"
						@click="toggleSprayItemExpand(item)"
					>
						<view class="spray-half spray-left">{{ item.processName }}</view>
						<view class="spray-half spray-right">{{ item.employeeName }}</view>
					</view>
					<view class="employee-chart-empty" v-if="!sprayProcessList.length">
						<text>暂无喷涂工序数据</text>
					</view>
				</view>
			</view>
		</view>
	</view>

	<view class="spray-process-dropdown-wrapper" :class="{ open: showSprayPanel && sprayExpandedId }">
		<view class="dropdown-panel">
			<view class="dropdown-panel-content">
				<view class="employee-chart-scroll">
					<view class="employee-chart">
						<view class="employee-chart-column" v-for="(emp, index) in sprayEmployeeList" :key="emp.id">
							<view class="employee-chart-bar process-bar" :style="{ height: '100%', backgroundColor: '#f5c842' }" @click="handleSprayEmployeeClick(emp)">
								<text class="employee-chart-name">{{ emp.name }}</text>
							</view>
						</view>
						<view class="employee-chart-empty" v-if="!sprayEmployeeList.length">
							<text>暂无员工数据</text>
						</view>
					</view>
				</view>
			</view>
		</view>
	</view>

		<view class="main-content">
			<view class="left-panel">
				<view class="panel-title">
					<view class="panel-refresh-btn" @click="handleRefresh">刷新</view>
					<text>产品列表({{ productListStats.selected }}/{{ productListStats.total }})</text>
					<view class="sync-select-switch" @click.stop="syncSelectEnabled = !syncSelectEnabled">
						<view class="switch-btn" :class="{ 'switch-on': syncSelectEnabled }">
							{{ syncSelectEnabled ? '打开' : '关闭' }}
						</view>
					</view>
				</view>
				<scroll-view class="product-list" scroll-y>
					<view class="order-group" v-for="(group, gIdx) in groupedProductList" :key="group.orderNo">
						<view class="order-header" @click="toggleOrderCollapse(group.orderNo)">
						<text class="order-index">{{ chineseNumberMap[gIdx + 1] || (gIdx + 1) }}</text>
						<view class="order-header-main">
							<text class="order-no">{{ group.orderNo || '-' }}</text>
							<!-- 右侧信息列：上客户名称、下交货日期，中间横线隔断 -->
							<view class="order-header-side" v-if="group.customerName || group.productDeliveryDate">
								<text class="order-customer" v-if="group.customerName">{{ group.customerName }}</text>
								<view class="order-side-divider" v-if="group.customerName && group.productDeliveryDate"></view>
								<text class="order-delivery-date" v-if="group.productDeliveryDate">{{ group.productDeliveryDate }}</text>
							</view>
						</view>
						<text class="order-count">({{ group.products.length }})</text>
					</view>
						<view class="order-products" v-show="!isOrderCollapsed(group.orderNo)">
							<view
								v-for="(product, idx) in group.products"
								:key="product.uniqueKey || ('product-' + idx)"
								class="product-item"
								:class="{ 'product-active': selectedProductIds.includes(product.uniqueKey) }"
								@click="handleProductClick(product)"
							>
								<text class="product-index">{{ idx + 1 }}</text>
								<view class="product-content">
									<view class="product-info">
										<text class="product-name">{{ product.productNameNew || '-' }}</text>
										<text class="product-delivery-date" v-if="product.productDeliveryDate">{{ product.productDeliveryDate }}</text>
									</view>
									<text class="product-suite-name" v-if="product.suiteProductName">{{ product.suiteProductName }}</text>
								</view>
								<view class="product-btns">
									<text class="expand-btn" @click.stop="toggleExpand(product.uniqueKey)">{{ expandedIds.includes(product.uniqueKey) ? '▼' : '▲' }}</text>
								</view>
								<view class="product-spec" v-if="expandedIds.includes(product.uniqueKey)">
								<view
									class="spec-row"
									v-for="(specItem, sIdx) in (product.specification || '-').split(/[;；]/).filter(Boolean)"
									:key="sIdx"
								>
									<text class="spec-value">{{ specItem.trim() }}</text>
								</view>
							</view>
						</view>
					</view>
			</view>
			<view class="empty-wrap" v-if="!productList.length && !loadingProducts">
				<text class="empty-text">暂无产品</text>
				<text class="empty-tip">点击左下角添加产品</text>
			</view>
		</scroll-view>
		<view class="left-bottom-btns">
					<view class="left-btn left-btn-add" @click="handleAddProduct">添加产品</view>
					<view class="left-btn left-btn-delay" @click="handleDelayDispatch">延后</view>
					<view class="left-btn left-btn-remove" @click="handleRemoveDispatch">移除</view>
					<view class="left-btn left-btn-confirm" @click="handleConfirmDispatch">确认派工</view>
				</view>
			</view>

			<view class="right-panel" :class="{ 'employee-expanded': isEmployeeExpanded }">
			<view class="right-panel-top">
				<scroll-view class="process-list" scroll-y scroll-x>
						<view
							v-for="group in groupedProcessList"
							:key="group.productRowid"
							class="process-table-wrap"
						>
							<!-- 顶部订单编号 + 产品名称 + 问题描述：独立于下方网格，宽度随内容自适应，不撑开列轨道 -->
							<view class="grid-order-bar">
								<view class="grid-order-bar-info">
									<text class="grid-order-bar-no">{{ group.orderNo }}</text>
									<text class="grid-order-bar-product">{{ group.productName }}</text>
									<!-- 问题描述：仅返工排产的产品有值，无值时不占位 -->
									<text
										v-if="group.problemDescription"
										class="grid-order-bar-problem"
									>问题描述：{{ group.problemDescription }}</text>
									<!-- 合并工序放在问题描述与正常工序之间，保持返工操作顺序与业务叙述一致 -->
									<view
										v-if="dispatchTypeFilter === '返工' && isReworkProgressOperable(group.reworkProgress)"
										class="grid-order-bar-merge-btn"
										@click.stop="openMergeProcessModal(group)"
									>合并工序</view>
								</view>
								<!-- 正常产品存在可用返工排产时提供快捷入口，避免用户先手动切换模式再添加产品 -->
								<view
									v-if="hasNormalReworkPlans(group.productionCode)"
									class="grid-order-bar-rework-btn"
									:class="{ loading: reworkShortcutLoading && reworkShortcutLoadingCode === group.productionCode }"
									@click.stop="openReworkShortcutFromGroup(group)"
									>{{ reworkShortcutLoading && reworkShortcutLoadingCode === group.productionCode ? '处理中' : '返工' }}</view>
								<!-- 返工产品可恢复为正常工序；接口需要排产计划 rowid，点击后先由排产编号反查 -->
								<view
									v-if="dispatchTypeFilter === '返工'"
									class="grid-order-bar-normal-btn"
									:class="{ disabled: isUsingNormalProcess }"
									@click.stop="useNormalProcess(group)"
								>正常工序</view>
							</view>
							<view
								class="process-table-grid"
								:style="{ gridTemplateColumns: 'calc(70 / 1920 * 100vw) calc(90 / 1920 * 100vw) repeat(' + group.processes.length + ', minmax(calc(80 / 1920 * 100vw), max-content))' }"
							>
								<!-- 按钮栏：第 1 列，跨全部 10 行 -->
								<view class="grid-product-name" style="grid-row: 1 / span 10; grid-column: 1">
								<view class="grid-product-refresh" @click.stop="refreshProcessList(group.productRowid)">刷新</view>
								<view
									class="grid-product-action"
									:style="{ backgroundColor: isProcessActionEnabled(group.productRowid) ? '#5884f1' : '#999' }"
									@click.stop="openProcessActionModalByRowid(group.productRowid)"
								>工艺调整</view>
								<view
									class="grid-product-dispatch"
									:style="{ backgroundColor: isDispatchEnabled(group.productRowid) ? '#5884f1' : '#999' }"
									@click.stop="openDispatchModalFromRowid(group.productRowid)"
								>派工设置</view>
								<view
									class="grid-product-confirm"
									:style="{ backgroundColor: isDispatchConfirmEnabled(group.productRowid) ? '#27ae60' : '#999' }"
									@click.stop="handleProcessListConfirm(group.productRowid)"
								>确定</view>
							</view>
							<view class="grid-label-cell" style="grid-row: 1; grid-column: 2 / 3">选中</view>
							<view class="grid-label-cell" style="grid-row: 2; grid-column: 2 / 3">顺序</view>
							<view class="grid-label-cell" style="grid-row: 3; grid-column: 2 / 3">工序</view>
							<view class="grid-label-cell" style="grid-row: 4; grid-column: 2 / 3">日产量</view>
							<view class="grid-label-cell" style="grid-row: 5; grid-column: 2 / 3">订单数</view>
							<view class="grid-label-cell" style="grid-row: 6; grid-column: 2 / 3">生产数</view>
							<view class="grid-label-cell" style="grid-row: 7; grid-column: 2 / 3">待派数</view>
							<view class="grid-label-cell" style="grid-row: 8; grid-column: 2 / 3">已完成</view>
							<view class="grid-label-cell" style="grid-row: 9; grid-column: 2 / 3">派工数量</view>
							<view class="grid-label-cell" style="grid-row: 10; grid-column: 2 / 3">员工</view>
							<template v-for="(p, idx) in group.processes" :key="p.rowid">
							<view class="grid-cell" :class="{ 'selected-column': selectedProcessIds.includes(p.rowid), 'associated-column': p.isAssociated && !selectedProcessIds.includes(p.rowid), 'disabled-column': !selectedProcessIds.includes(p.rowid) && !p.isAssociated }" :style="{ gridRow: 1, gridColumn: 3 + idx }">
								<!-- 自定义勾选框：完全受 selectedProcessIds 控制，避免 checkbox 组件内部状态不同步问题 -->
								<view class="grid-checkbox" :class="{ checked: selectedProcessIds.includes(p.rowid) }" @click.stop="toggleProcessSelection(p)">
									<text v-if="selectedProcessIds.includes(p.rowid)" class="grid-checkbox-icon">✓</text>
								</view>
							</view>
							<view class="grid-cell" :class="{ 'selected-column': selectedProcessIds.includes(p.rowid), 'associated-column': p.isAssociated && !selectedProcessIds.includes(p.rowid), 'disabled-column': !selectedProcessIds.includes(p.rowid) && !p.isAssociated }" :style="{ gridRow: 2, gridColumn: 3 + idx }">{{ p.sequence || '-' }}</view>
							<view class="grid-cell" :class="{ 'selected-column': selectedProcessIds.includes(p.rowid), 'associated-column': p.isAssociated && !selectedProcessIds.includes(p.rowid), 'disabled-column': !selectedProcessIds.includes(p.rowid) && !p.isAssociated }" :style="{ gridRow: 3, gridColumn: 3 + idx }">{{ p.processName || '-' }}</view>
							<view class="grid-cell" :class="{ 'selected-column': selectedProcessIds.includes(p.rowid), 'associated-column': p.isAssociated && !selectedProcessIds.includes(p.rowid), 'disabled-column': !selectedProcessIds.includes(p.rowid) && !p.isAssociated }" :style="{ gridRow: 4, gridColumn: 3 + idx }">{{ p.dailyOutput || 0 }}</view>
							<view class="grid-cell" :class="{ 'selected-column': selectedProcessIds.includes(p.rowid), 'associated-column': p.isAssociated && !selectedProcessIds.includes(p.rowid), 'disabled-column': !selectedProcessIds.includes(p.rowid) && !p.isAssociated }" :style="{ gridRow: 5, gridColumn: 3 + idx }">{{ p.orderCount || 0 }}</view>
							<view class="grid-cell" :class="{ 'selected-column': selectedProcessIds.includes(p.rowid), 'associated-column': p.isAssociated && !selectedProcessIds.includes(p.rowid), 'disabled-column': !selectedProcessIds.includes(p.rowid) && !p.isAssociated }" :style="{ gridRow: 6, gridColumn: 3 + idx }">{{ p.allcount || 0 }}</view>
							<view class="grid-cell" :class="{ 'selected-column': selectedProcessIds.includes(p.rowid), 'associated-column': p.isAssociated && !selectedProcessIds.includes(p.rowid), 'disabled-column': !selectedProcessIds.includes(p.rowid) && !p.isAssociated }" :style="{ gridRow: 7, gridColumn: 3 + idx }">{{ p.needCount || 0 }}</view>
							<view class="grid-cell" :class="{ 'selected-column': selectedProcessIds.includes(p.rowid), 'associated-column': p.isAssociated && !selectedProcessIds.includes(p.rowid), 'disabled-column': !selectedProcessIds.includes(p.rowid) && !p.isAssociated }" :style="{ gridRow: 8, gridColumn: 3 + idx }">{{ p.finishCount || 0 }}</view>
							<view class="grid-cell" :class="{ 'selected-column': selectedProcessIds.includes(p.rowid), 'associated-column': p.isAssociated && !selectedProcessIds.includes(p.rowid), 'disabled-column': !selectedProcessIds.includes(p.rowid) && !p.isAssociated }" :style="{ gridRow: 9, gridColumn: 3 + idx }">{{ p.dispatchCount || 0 }}</view>
							<view
							v-if="isEmployeeGroupStart(group.processes, idx)"
							class="grid-cell employee-cell"
							:class="{ 'selected-column': selectedProcessIds.includes(p.rowid), 'associated-column': p.isAssociated && !selectedProcessIds.includes(p.rowid), 'disabled-column': !selectedProcessIds.includes(p.rowid) && !p.isAssociated }"
							:style="getEmployeeCellStyle(group.processes, idx)"
							@click="openEmployeeSelectorFromProcess(group.processes, idx)"
						>{{ getEmployeeCellText(group.processes, idx) }}</view>
						</template>
</view>
						</view>
						<view class="empty-wrap" v-if="!processList.length && !loadingProducts">
							<text class="empty-text">暂无工序</text>
						</view>
					</scroll-view>
				</view>
				<view class="right-panel-bottom">
				<view class="employee-expand-bar" @click="toggleEmployeeSection">
					<text class="employee-expand-icon">{{ isEmployeeExpanded ? '⛶' : '⛶' }}</text>
				</view>
				<view class="employee-summary">
					<view class="summary-item">
						<text class="summary-label">员工数量</text>
						<text class="summary-value">{{ employeeSummary.total }}</text>
					</view>
					<view class="summary-item">
						<text class="summary-label">未派人员</text>
						<text class="summary-value">{{ employeeSummary.unassigned }}</text>
					</view>
					<view class="summary-item">
						<text class="summary-label">已满人员</text>
						<text class="summary-value">{{ employeeSummary.full }}</text>
					</view>
					<view class="summary-item">
						<text class="summary-label">未满人员</text>
						<text class="summary-value">{{ employeeSummary.incomplete }}</text>
					</view>
					<view class="summary-item">
						<text class="summary-label">请假数量</text>
						<text class="summary-value">{{ employeeSummary.leave }}</text>
					</view>
				</view>
				<scroll-view class="employee-chart-scroll" scroll-x scroll-y>
					<view
						class="employee-dispatch-table"
						:style="{ gridTemplateColumns: 'min-content min-content min-content' + (maxEmployeeRecordCount > 0 ? ' repeat(' + (maxEmployeeRecordCount + 1) + ', min-content min-content min-content min-content min-content)' : '') + ' min-content' }"
						v-if="isEmployeeExpanded && employeeDispatchSummary.length > 0"
					>
						<view class="table-header" style="grid-row: 1; grid-column: 1">员工姓名</view>
						<view class="table-header" style="grid-row: 1; grid-column: 2">总工资</view>
						<view class="table-header" style="grid-row: 1; grid-column: 3">总工时</view>
						<view
							class="table-header"
							v-for="i in maxEmployeeRecordCount + 1"
							:key="'order-' + i"
							:style="{ gridRow: 1, gridColumn: 4 + (i - 1) * 5 }"
						>订单编号</view>
						<view
							class="table-header"
							v-for="i in maxEmployeeRecordCount + 1"
							:key="'product-' + i"
							:style="{ gridRow: 1, gridColumn: 5 + (i - 1) * 5 }"
						>产品名称</view>
						<view
							class="table-header"
							v-for="i in maxEmployeeRecordCount + 1"
							:key="'count-' + i"
							:style="{ gridRow: 1, gridColumn: 6 + (i - 1) * 5 }"
						>数量</view>
						<view
							class="table-header"
							v-for="i in maxEmployeeRecordCount + 1"
							:key="'time-' + i"
							:style="{ gridRow: 1, gridColumn: 7 + (i - 1) * 5 }"
						>工时</view>
						<view
							class="table-header"
							v-for="i in maxEmployeeRecordCount + 1"
							:key="'wage-' + i"
							:style="{ gridRow: 1, gridColumn: 8 + (i - 1) * 5 }"
						>工资</view>
						<template v-for="(emp, empIdx) in employeeDispatchSummary" :key="emp.employeeName">
							<view class="table-cell" :class="emp.rowClass" :style="{ gridRow: 2 + empIdx, gridColumn: 1 }">{{ emp.employeeName }}</view>
							<view class="table-cell" :class="emp.rowClass" :style="{ gridRow: 2 + empIdx, gridColumn: 2 }">{{ emp.totalWage.toFixed(2) }}</view>
							<view class="table-cell" :class="emp.rowClass" :style="{ gridRow: 2 + empIdx, gridColumn: 3 }">{{ emp.totalWorktime.toFixed(2) }}</view>
							<template v-for="(rec, recIdx) in emp.records" :key="recIdx">
								<view
									class="table-cell"
									:class="[('record-group-' + (recIdx % RECORD_BG_COLORS.length)), emp.rowClass]"
									:style="{ gridRow: 2 + empIdx, gridColumn: 4 + recIdx * 5 }"
								>{{ rec.orderNo }}</view>
								<view
									class="table-cell"
									:class="[('record-group-' + (recIdx % RECORD_BG_COLORS.length)), emp.rowClass]"
									:style="{ gridRow: 2 + empIdx, gridColumn: 5 + recIdx * 5 }"
								>{{ rec.productName }}</view>
								<view
									class="table-cell"
									:class="[('record-group-' + (recIdx % RECORD_BG_COLORS.length)), emp.rowClass]"
									:style="{ gridRow: 2 + empIdx, gridColumn: 6 + recIdx * 5 }"
								>{{ rec.dispatchCount }}</view>
								<view
									class="table-cell"
									:class="[('record-group-' + (recIdx % RECORD_BG_COLORS.length)), emp.rowClass]"
									:style="{ gridRow: 2 + empIdx, gridColumn: 7 + recIdx * 5 }"
								>{{ rec.worktime }}</view>
								<view
									class="table-cell"
									:class="[('record-group-' + (recIdx % RECORD_BG_COLORS.length)), emp.rowClass]"
									:style="{ gridRow: 2 + empIdx, gridColumn: 8 + recIdx * 5 }"
								>{{ rec.wage }}</view>
							</template>
							<template v-for="padIdx in maxEmployeeRecordCount - emp.records.length" :key="'pad-' + padIdx">
								<view class="table-cell" :class="emp.rowClass" :style="{ gridRow: 2 + empIdx, gridColumn: 4 + emp.records.length * 5 + (padIdx - 1) * 5 }">-</view>
								<view class="table-cell" :class="emp.rowClass" :style="{ gridRow: 2 + empIdx, gridColumn: 5 + emp.records.length * 5 + (padIdx - 1) * 5 }">-</view>
								<view class="table-cell" :class="emp.rowClass" :style="{ gridRow: 2 + empIdx, gridColumn: 6 + emp.records.length * 5 + (padIdx - 1) * 5 }">-</view>
								<view class="table-cell" :class="emp.rowClass" :style="{ gridRow: 2 + empIdx, gridColumn: 7 + emp.records.length * 5 + (padIdx - 1) * 5 }">-</view>
								<view class="table-cell" :class="emp.rowClass" :style="{ gridRow: 2 + empIdx, gridColumn: 8 + emp.records.length * 5 + (padIdx - 1) * 5 }">-</view>
							</template>
							<view class="table-cell" :class="emp.rowClass" :style="{ gridRow: 2 + empIdx, gridColumn: 2 + maxEmployeeRecordCount * 5 }"></view>
							<view class="table-cell" :class="emp.rowClass" :style="{ gridRow: 2 + empIdx, gridColumn: 3 + maxEmployeeRecordCount * 5 }"></view>
							<view class="table-cell" :class="emp.rowClass" :style="{ gridRow: 2 + empIdx, gridColumn: 4 + maxEmployeeRecordCount * 5 }"></view>
						</template>
					</view>
					<view class="empty-wrap" v-if="isEmployeeExpanded && employeeDispatchSummary.length === 0">
						<text class="empty-text">暂无数据</text>
					</view>
					<view class="employee-chart" v-if="!isEmployeeExpanded">
						<view
							v-for="(emp, index) in employeeList"
							:key="emp.id"
							class="employee-column"
							:id="'emp-column-' + index"
							@click="openEmployeeTaskPopover(emp, index)"
						>
							<text class="emp-wage">{{ Number(emp.wage || 0).toFixed(2) }}</text>
							<view class="emp-bar-container">
								<text v-if="emp.attendance === '请假'" class="emp-status emp-status-leave">请假</text>
								<text v-else-if="emp.isNewEmployee && !emp.hasPreDispatch" class="emp-status emp-status-new">新人</text>
								<view
									v-else
									class="emp-bar"
									:style="{ height: emp.barHeight, backgroundColor: emp.barColor }"
								>
									<text v-if="emp.totalHours >= 3" class="emp-hours">{{ emp.totalHours }}</text>
								</view>
							</view>
							<text class="emp-name">{{ emp.name }}</text>
						</view>
					</view>
				</scroll-view>
			</view>
		</view>
	</view>

	<view class="confirm-dispatch-modal" v-if="showConfirmDispatchModal" @click.self="closeConfirmDispatchModal">
		<view class="confirm-dispatch-content">
			<view class="confirm-dispatch-title">确认派工</view>
			<view class="confirm-dispatch-body">
				<text class="confirm-dispatch-tip">确定要将 {{ confirmDispatchCount }} 条预派工转为正式派工吗？</text>
			</view>
			<view class="confirm-dispatch-buttons">
				<view class="confirm-dispatch-btn-cancel" @click="closeConfirmDispatchModal">取消</view>
				<view class="confirm-dispatch-btn-confirm" @click="doConfirmDispatch">确认</view>
			</view>
		</view>
	</view>

	<!-- 添加产品模态框 - 订单层级选择 -->
	<view class="add-product-modal" v-if="showAddProductModal" @click.self="closeAddProductModal">
		<view class="add-product-container">
			<!-- 左侧：产品选择列表 -->
			<view class="add-product-content">
				<view class="add-product-header">
					<text class="add-product-title">添加产品</text>
					<view class="add-product-close" @click="closeAddProductModal">×</view>
				</view>
				<view class="add-product-search">
					<input
						v-model="addProductOrderSearch"
						type="text"
						placeholder="订单编号"
						class="add-product-input"
						@input="filterAddProductList"
					/>
					<input
						v-model="addProductNameSearch"
						type="text"
						placeholder="产品名称"
						class="add-product-input"
						@input="filterAddProductList"
					/>
				</view>
				<scroll-view
					class="add-product-list"
					scroll-y
					:refresher-enabled="true"
					:refresher-triggered="addProductRefresherTriggered"
					@refresherrefresh="onAddProductRefresh"
					@scrolltolower="onAddProductLoadMore"
					lower-threshold="100"
				>
					<!-- 订单分组列表 -->
					<view
						v-for="orderGroup in filteredAddProductList"
						:key="orderGroup.orderCode"
						class="order-group"
					>
						<!-- 订单行（可点击展开） -->
						<view
							class="order-group-header"
							:class="{ 'expanded': expandedOrderKeys.includes(orderGroup.orderCode) }"
							@click="toggleOrderExpand(orderGroup.orderCode)"
						>
							<view class="order-header-left">
								<text class="order-expand-icon">{{ expandedOrderKeys.includes(orderGroup.orderCode) ? '▼' : '▶' }}</text>
								<text class="order-code">{{ orderGroup.orderCode }}</text>
							</view>
							<view class="order-header-right">
								<text class="order-product-count">{{ orderGroup.products.length }}个产品</text>
							</view>
						</view>
						<!-- 产品列表（展开时显示） -->
						<view class="order-products" v-if="expandedOrderKeys.includes(orderGroup.orderCode)">
							<view
								v-for="product in orderGroup.products"
								:key="product.productionCode"
								class="product-select-item"
								:class="{ 'selected': multiSelectProductKeys.includes(product.productionCode) }"
							>
								<view class="product-main" @click="toggleMultiProductSelection(product)">
									<view class="product-checkbox">
										<text class="checkbox-icon">{{ multiSelectProductKeys.includes(product.productionCode) ? '✓' : '' }}</text>
									</view>
									<view class="product-content">
										<view class="product-info">
											<text class="product-name">{{ product.name || '-' }}</text>
										<text class="product-order-count" v-if="product.orderCount">订单数: {{ product.orderCount }}</text>
										<!-- 返工模式：返工数量直接取排产计划的生产数量，供选择产品时确认 -->
										<text
											class="product-rework-count"
											v-if="dispatchTypeFilter === '返工'"
										>返工数量: {{ product.reworkQty }}</text>
										<text class="product-delivery">交货: {{ product.deliveryDate || '-' }}</text>
										<view class="product-spec-btn" @click.stop="toggleProductSpecExpand(product)">
											<text>{{ expandedProductSpecs.includes(product.productionCode) ? '收起' : '规格' }}</text>
										</view>
										<view
											v-if="hasNormalReworkPlans(product.productionCode)"
											class="product-rework-entry-btn"
											:class="{ loading: reworkShortcutLoading && reworkShortcutLoadingCode === product.productionCode }"
											@click.stop="openReworkShortcutFromProduct(product)"
										>{{ reworkShortcutLoading && reworkShortcutLoadingCode === product.productionCode ? '处理中' : '返工' }}</view>
									</view>
									<text class="product-suite-name" v-if="product.suiteProductName">{{ product.suiteProductName }}</text>
									</view>
								</view>
								<view class="product-spec-container" v-if="expandedProductSpecs.includes(product.productionCode)">
									<view
										class="spec-row"
										v-for="(specItem, sIdx) in (product.models || '-').split(/[;；]/).filter(Boolean)"
										:key="sIdx"
									>
										<text class="spec-value">{{ specItem.trim() }}</text>
									</view>
								</view>
							</view>
						</view>
					</view>
					<view v-if="addProductLoading" class="add-product-loading">加载中...</view>
					<view v-else-if="!filteredAddProductList.length" class="add-product-empty">暂无数据</view>
				</scroll-view>
				<view class="add-product-footer">
					<text class="selected-count">已选 {{ multiSelectProductKeys.length }} 个产品</text>
					<view class="add-product-btn-cancel" @click="closeAddProductModal">取消</view>
					<view
						class="add-product-btn-confirm"
						:class="{ 'btn-active': multiSelectProductKeys.length > 0 }"
						@click="confirmMultiSelectedProducts"
					>确定</view>
				</view>
			</view>
			<!-- 右侧：选中产品清单 -->
			<view class="selected-product-list">
				<view class="selected-list-header">
					<text class="selected-list-title">已选清单</text>
					<text class="selected-list-count">{{ selectedProductList.length }}个</text>
				</view>
				<scroll-view class="selected-list-content" scroll-y>
					<view
						v-for="item in selectedProductList"
						:key="item.productionCode"
						class="selected-list-item"
					>
						<text class="selected-order-code">{{ item.orderCode }}</text>
						<view class="selected-product-text">
							<text class="selected-product-name">{{ item.productName }}</text>
							<text class="selected-product-suite-name" v-if="item.suiteProductName">{{ item.suiteProductName }}</text>
						</view>
					</view>
					<view v-if="!selectedProductList.length" class="selected-list-empty">暂无选中产品</view>
				</scroll-view>
			</view>
		</view>
	</view>

	<!-- 多条返工排产计划选择：必须人工选择一条，禁止自动全部添加 -->
	<view class="rework-plan-modal" v-if="showReworkPlanSelector" @click.self="closeReworkPlanSelector">
		<view class="rework-plan-content">
			<view class="rework-plan-header">
				<text class="rework-plan-title">选择返工排产计划</text>
				<view class="rework-plan-close" @click="closeReworkPlanSelector">×</view>
			</view>
			<scroll-view class="rework-plan-list" scroll-x>
				<view class="rework-plan-table">
					<view class="rework-plan-row rework-plan-head">
						<text class="rework-plan-cell order">订单编号</text>
						<text class="rework-plan-cell product">产品名称</text>
						<text class="rework-plan-cell qty">返工数量</text>
						<text class="rework-plan-cell problem">问题描述</text>
						<text class="rework-plan-cell progress">返工进度</text>
						<text class="rework-plan-cell merge">是否合并</text>
					</view>
					<view
						v-for="plan in reworkPlanSelectorList"
						:key="plan.rowid"
						class="rework-plan-row"
						@click="confirmReworkPlanSelection(plan)"
					>
						<text class="rework-plan-cell order">{{ plan.orderCode }}</text>
						<text class="rework-plan-cell product">{{ plan.productName }}</text>
						<text class="rework-plan-cell qty">{{ plan.reworkQty }}</text>
						<text class="rework-plan-cell problem">{{ plan.problemDescription }}</text>
						<text class="rework-plan-cell progress">{{ plan.reworkProgress }}</text>
						<text class="rework-plan-cell merge">{{ plan.reworkMergeFlag }}</text>
					</view>
				</view>
			</scroll-view>
			<view class="rework-plan-footer">
				<text class="rework-plan-tip">点击一条计划进入返工派工</text>
				<view class="rework-plan-cancel" @click="closeReworkPlanSelector">取消</view>
			</view>
		</view>
	</view>

	<!-- 员工选择弹窗 -->
	<view class="employee-modal" :class="{ show: showEmployeeSelector }" @click.self="closeEmployeeSelector">
		<view class="employee-modal-content" @click.stop :style="{ paddingTop: statusBarHeight + 'px' }">
			<view class="employee-modal-header" @click="showWorkshopDropdown = false">
				<view class="header-controls">
					<view class="employee-type-switch">
						<view
							class="switch-btn"
							:class="{ active: employeeTypeFilter === 'normal' }"
							@click.stop="switchEmployeeType('normal')"
						>正</view>
						<view
							class="switch-btn"
							:class="{ active: employeeTypeFilter === 'temp' }"
							@click.stop="switchEmployeeType('temp')"
						>临</view>
					</view>
					<view class="workshop-picker-wrap">
						<view class="workshop-picker" @click.stop="toggleWorkshopDropdown">
							<text>{{ selectedSelectorWorkshop || '请选择车间' }}</text>
							<text class="picker-arrow">{{ showWorkshopDropdown ? '▲' : '▼' }}</text>
						</view>
						<view class="workshop-dropdown" v-if="showWorkshopDropdown" @click.stop>
							<view
								v-for="ws in workshopOptions"
								:key="ws"
								class="workshop-dropdown-item"
								:class="{ active: ws === selectedSelectorWorkshop }"
								@click="selectWorkshop(ws)"
							>
								{{ ws }}
							</view>
						</view>
					</view>
				</view>
				<view class="employee-modal-close" @click="closeEmployeeSelector">×</view>
			</view>
			<!-- 员工姓名搜索：跨车间检索，命中其它车间员工时自动切换车间 -->
			<view class="employee-modal-search" @click="showWorkshopDropdown = false">
				<input
					class="employee-search-input"
					type="text"
					v-model="employeeSearchKeyword"
					placeholder="搜索员工姓名"
					placeholder-class="employee-search-placeholder"
					confirm-type="search"
				/>
				<text v-if="employeeSearchKeyword" class="employee-search-clear" @click="clearEmployeeSearch">×</text>
			</view>
			<scroll-view scroll-y class="employee-modal-list">
				<view
					v-for="emp in filteredEmployees"
					:key="emp.id"
					class="employee-modal-item"
					:class="{ active: editData.selectedEmployeeIds.includes(emp.id) }"
					@click="toggleEmployee(emp)"
				>
					<view class="employee-modal-check">
						<text v-if="editData.selectedEmployeeIds.includes(emp.id)" class="check-icon">✓</text>
					</view>
					<view class="employee-modal-info">
						<view class="employee-modal-info-main">
							<text class="employee-modal-name">{{ emp.name }}</text>
							<text class="employee-type-tag" :class="emp.isNewEmployee ? 'is-new' : 'is-old'">{{ emp.isNewEmployee ? '新' : '老' }}</text>
						</view>
						<view class="employee-modal-info-extra">
							<text class="employee-modal-hours">{{ emp.totalHours || 0 }}</text>
							<text class="employee-modal-wage">{{ emp.wage || 0 }}</text>
						</view>
					</view>
				</view>
			<!-- 空态提示：放在滚动列表内部，居中显示 -->
			<view class="employee-modal-empty" v-if="allEmployeeOptions.length === 0">
				<view v-if="employeeListLoading" class="empty-loading-text">
					<view class="empty-spinner"></view>
					<text>获取员工数据中...</text>
				</view>
				<text v-else>暂无员工</text>
			</view>
		</scroll-view>
			<view v-if="employeeSelectorMode === 'process'" class="employee-modal-footer">
				<view class="employee-modal-btn-cancel" @click="closeEmployeeSelector">取消</view>
				<view class="employee-modal-btn-confirm" @click="confirmEmployeeEdit">确定</view>
			</view>
		</view>
	</view>

	<view class="dispatch-modal" v-if="showDispatchModal" @click.self="closeDispatchModal">
		<view class="dispatch-modal-content" @click.stop>
			<view class="dispatch-modal-title">派工设置</view>
			<view class="dispatch-modal-product-info">
				<text class="product-info-order">{{ dispatchModalProduct?.orderNo || '-' }}</text>
				<text class="product-info-name">{{ dispatchModalProduct?.productName || '-' }}</text>
			</view>
			<view class="dispatch-modal-body">
				<view class="dispatch-date-row">
					<text class="dispatch-date-label">派工日期</text>
					<picker class="dispatch-date-picker" mode="date" :value="dispatchModalDate" :end="tomorrowDate" @change="onDispatchModalDateChange">
						<view class="dispatch-date-display">
							<text class="dispatch-date-text">{{ dispatchModalDate }}</text>
							<text class="dispatch-date-icon">▼</text>
						</view>
					</picker>
				</view>
				<view class="dispatch-grid">
					<!-- 第一行：订单数量 / 生产数量 / 前道流转 / 完成数量 -->
					<view class="dispatch-grid-cell">
						<text class="grid-cell-label">订单数量</text>
						<text class="grid-cell-value">{{ dispatchModalProduct?.orderCount || '-' }}</text>
					</view>
					<view class="dispatch-grid-cell">
						<text class="grid-cell-label">生产数量</text>
						<text class="grid-cell-value">{{ dispatchModalProductionCount }}</text>
					</view>
					<view class="dispatch-grid-cell">
						<text class="grid-cell-label">前道流转</text>
						<text class="grid-cell-value">{{ dispatchModalPreFlowCount }}</text>
					</view>
					<view class="dispatch-grid-cell">
						<text class="grid-cell-label">完成数量</text>
						<text class="grid-cell-value">{{ dispatchModalFinishCount }}</text>
					</view>
					<!-- 第二行：流转剩余 / 待派数 / 派工数量 / 工时 -->
					<view class="dispatch-grid-cell">
						<text class="grid-cell-label">流转剩余</text>
						<text class="grid-cell-value">{{ dispatchModalFlowRemainCount }}</text>
					</view>
					<view class="dispatch-grid-cell">
						<text class="grid-cell-label">待派数</text>
						<text class="grid-cell-value">{{ dispatchModalNeedCount }}</text>
					</view>
					<view class="dispatch-grid-cell">
						<text class="grid-cell-label">派工数量</text>
						<!-- 受控输入：不用 v-model，统一由 onDispatchModalInputChange 同步与纠正，避免 v-model 自带事件覆盖纠正后的值 -->
						<input
							:value="dispatchModalInput"
							type="number"
							class="dispatch-input"
							@input="onDispatchModalInputChange"
						/>
					</view>
					<view class="dispatch-grid-cell">
						<text class="grid-cell-label">工时</text>
						<text class="grid-cell-value">{{ dispatchModalWorkHours.toFixed(2) }}</text>
					</view>
				</view>
			</view>
			<view class="dispatch-modal-buttons">
				<view class="dispatch-btn-cancel" @click="closeDispatchModal">取消</view>
				<!-- 派工数量超过待派数时置灰，点击由 saveDispatchModal 兜底提示 -->
				<view
					class="dispatch-btn-confirm"
					:style="{ opacity: dispatchModalQtyInvalid ? 0.4 : 1 }"
					@click="saveDispatchModal"
				>确认</view>
			</view>
		</view>
	</view>

	<view class="employee-task-popover" v-if="showEmployeeTaskPopover" @click="closeEmployeeTaskPopover">
		<view class="employee-task-content" :style="employeeTaskPopoverStyle" @click.stop>
			<view class="employee-task-arrow" :style="employeeTaskArrowStyle"></view>
			<view class="employee-task-list">
				<view class="employee-task-header">
					<text class="task-header-cell">订单编号</text>
					<text class="task-header-cell">产品名称</text>
					<text class="task-header-cell">工序</text>
					<text class="task-header-cell">派工数量</text>
					<text class="task-header-cell task-header-cell-op">操作</text>
				</view>
				<view
					class="employee-task-item"
					v-for="(task, idx) in selectedEmployeeForPopover?.tasks || []"
					:key="idx"
				>
					<text class="task-cell">{{ task.orderNo }}</text>
					<text class="task-cell">{{ task.productName }}</text>
					<text class="task-cell">{{ task.processName }}</text>
					<text class="task-cell">{{ task.dispatchCount }}</text>
					<view class="task-cell task-cell-op">
						<text class="task-delete-btn" @click.stop="handleDeleteTask(task, idx)">删除</text>
					</view>
				</view>
				<view class="employee-task-empty" v-if="!(selectedEmployeeForPopover?.tasks || []).length">
					<text>暂无任务</text>
				</view>
			</view>
		</view>
	</view>

	<view class="process-action-modal" v-if="showProcessActionModal" @click.self="closeProcessActionModal">
		<view class="process-action-content" @click.stop>
			<view class="process-action-header">
				<text class="process-action-title">工艺调整</text>
				<!-- 正常工序来源仅返工模式可用：用于把返工工艺调整为正常工序 -->
				<view v-if="dispatchTypeFilter === '返工'" class="process-action-source-switch" @click.stop>
					<text>从正常工序中挑选</text>
					<switch :checked="processActionSourceNormal" color="#5884f1" @change="onProcessActionSourceChange" />
				</view>
				<view class="process-action-close" @click="closeProcessActionModal">&times;</view>
			</view>
			<view class="process-action-body">
				<view class="process-action-filter">
					<view class="process-action-search">
						<input type="text" placeholder="请输入工序名称" v-model="processActionSearch" @input="handleProcessActionSearch" />
					</view>
				</view>
				<view class="process-action-main">
					<view class="process-action-list-section">
						<scroll-view scroll-y class="process-action-list">
							<view class="process-action-list-header">工序名称</view>
							<view
								v-for="item in processActionList"
								:key="item.rowid"
								class="process-action-list-item"
								:class="{ selected: processActionSelected?.rowid === item.rowid }"
								@click="selectProcessActionItem(item)"
							>
								{{ item.processName }}
							</view>
							<view class="process-action-empty" v-if="!processActionList.length && !processActionLoading">
								<text>暂无数据</text>
							</view>
						</scroll-view>
					</view>
					<view class="process-action-form">
						<view class="process-action-form-group">
							<text class="process-action-form-label">操作方式</text>
							<view class="process-action-mode-buttons">
								<view
									v-for="mode in processActionModeOptions"
									:key="mode"
									class="process-action-mode-btn"
									:class="{ active: processActionModeOptions[processActionModeIndex] === mode }"
									@click="onProcessActionModeChange(mode)"
								>
									{{ mode }}
								</view>
							</view>
						</view>
						<view class="process-action-form-group" v-if="processActionModeOptions[processActionModeIndex] === '添加'">
							<text class="process-action-form-label">生产顺序</text>
							<input type="digit" class="process-action-input" placeholder="留空自动：最大勾选顺序 + 0.01" v-model="processActionSequence" @blur="normalizeProcessActionSequence" />
						</view>
					</view>
				</view>
			</view>
			<view class="process-action-footer">
				<view class="process-action-btn-cancel" @click="closeProcessActionModal">取消</view>
				<view class="process-action-btn-confirm" @click="confirmProcessAction">确定</view>
			</view>
		</view>
	</view>

	<!-- 合并工序：共用正式派工页弹窗，提交时由本页反查返工排产计划 rowid -->
	<MergeProcessModal
		v-model:visible="showMergeProcessModal"
		:production-code="mergeProcessTarget?.productionCode || ''"
		:workshop="loginWorkshop"
		@confirm="confirmMergeProcess"
	/>
</view>
</template>

<script setup>
import { ref, onMounted, computed, getCurrentInstance, watch } from 'vue'
import { onShow } from '@dcloudio/uni-app'
import { callWorkflowListAPIPaged, callWorkflowListAll } from '../../utils/workflow'
import { buildDateEnumFilter } from '../../utils/dateFilter'
import { fetchNormalProcessDetails } from '../../utils/normalProcess'
import {
	SCHEDULE_PLAN_WORKSHEET_ID,
	SCHEDULE_PLAN_FIELD_MAP,
	BLOCKED_REWORK_PROGRESS,
	isReworkProgressOperable,
	countAvailableReworkPlans,
	fetchAvailableReworkPlans,
	formatReworkPlanCountText,
	formatSchedulePlanProductName,
	buildSchedulePlanNotFullyOutboundFilter,
	getSchedulePlanProductNameParts
} from '../../utils/reworkPlan'
import { useStatusBar } from '../../composables/useStatusBar'
import { useUserStore } from '../../store/user.store'
import http from '../../utils/request'
import MergeProcessModal from '../../component/mergeProcessModal/mergeProcessModal.vue'
import { PRE_DISPATCH_VOID_URL, PRE_DISPATCH_UPDATE_URL, PRE_DISPATCH_CONFIRM_URL, PRE_DISPATCH_PROCESS_CONFIRM_URL, PRE_DISPATCH_PRODUCT_ADD_URL, ATTENDANCE_SUBMIT_URL, USE_NORMAL_PROCESS_URL, REWORK_START_URL, DELETE_PROCESS_URL, OPERATE_PROCESS_URL, OPERATE_PROCESS_SYNC_URL, POSITION_PROCESS_SELECT_URL, POSITION_PROCESS_DELETE_URL, SPRAY_PROCESS_EMPLOYEE_URL, getApiRequestBase } from '../../utils/api'

const { statusBarHeight } = useStatusBar()
const userStore = useUserStore()

const workshopOptions = ['拉伸车间', '喷涂车间', '抛光车间', '组装车间']

const loginWorkshop = computed(() => {
	const lim = (userStore.loginLimits || '').trim()
	return workshopOptions.includes(lim) ? lim : ''
})

// 员工相关数据查询车间：权限车间是什么就查什么
const employeeWorkshopFilter = computed(() => {
	return loginWorkshop.value
})

// 员工选择框查询车间：默认为权限车间，支持手动切换
const selectedSelectorWorkshop = ref(loginWorkshop.value || '')
const showWorkshopDropdown = ref(false)
// 监听权限车间变化，同步更新选择器车间
watch(loginWorkshop, (newVal) => {
	if (newVal && !selectedSelectorWorkshop.value) {
		selectedSelectorWorkshop.value = newVal
	}
})

const PRE_DISPATCH_WORKSHEET_ID = '6a1e468d27514927ff33cbae'

const PRE_DISPATCH_FIELD_MAP = {
	orderNo: '6a1e47d727514927ff33cc45',
	pureOrderNo: '6a1fff8738176d619e00e008',
	customerName: '6aacce643c1a1cdddc5732f4',
	productName: '6a1e47d727514927ff33cc47',
	productNameNew: '6a3a4b306d70ffabc66ec686',
	suiteProductName: '6b1a4cfb812c34dbc60f3dc5',
	workshop: '6a1e4c1427514927ff33cda4',
	dispatchDate: '6a1e488327514927ff33cca9',
	dispatchCount: '6a1e47d727514927ff33cc4b',
	worktime: '6a7d8cff533d90c2eadfbbb3',
	wage: '6a7d8e24533d90c2eadfbbd3',
	specification: '6a1e4a2327514927ff33cd1a',
	processName: '6a1e48b627514927ff33ccc0',
	employeeName: '6a1e48b627514927ff33ccc1',
	processDetail: '6a1e47d727514927ff33cc4c',
	craftPosition: '6a3a1e6b6d70ffabc66e6757',
	positionProcess: '6a6d5f904239d5290f2b5bd2',
	dailyWage: '6a1e47d727514927ff33cc4e',
	productionCode: '6a1fee4638176d619e00db16',
	thickness: '6a3deb356d70ffabc6702cfd',
	guokouSpec: '6a3deb356d70ffabc6702cfe',
	guokouSizeSpec: '6a3deb356d70ffabc6702cff',
	craftSpec: '6a3deb356d70ffabc6702d00',
	paintSpec: '6a3deb356d70ffabc6702d01',
	polishSpec: '6a3deb356d70ffabc6702d02',
	materialSizeSpec: '6a3debe76d70ffabc6702dbb',
	productDeliveryDate: '6a1e7d2c27514927ff33e56b',
	status: '6a1e49c427514927ff33ccf5',
	// 派工类型：正常派工/返工派工（仅随数据获取，不参与渲染）
	dispatchType: '6aacce023c1a1cdddc57324d',
	// 排产编号：HAP 侧新增的他表字段（源为排产计划），合并工序/使用正常工序直接依赖，无需反查
	scheduleCode: '6adf273e812c34dbc6d0692b'
}

const DAILY_WAGE_WORKSHEET_ID = '692112b021066a9f124f5c9f'
const DAILY_WAGE_EMPLOYEE_NAME_FIELD = '6938db8bda0981f67b352af3'

const DAILY_WAGE_FIELD_MAP = {
	employeeName: '6938db8bda0981f67b352af3',
	dispatchDate: '69524e7b7a59e0522d855df6',
	workshop: '696075d19223cfe3a0c169dc',
	totalHours: '6a4f304c6d70ffabc67913b8',
	totalWage: '6a4f304c6d70ffabc67913b9',
	preDispatch: '6a1e47d727514927ff33cc4f',
	wageThreshold: '6a7f1a7f533d90c2eae04627',
	// 正式派工数据：当日工资情况分别关联「派工与报工」（单对单）与「多对多报工数据」（多对多）
	dispatchReport: '6938dcf1da0981f67b352b57',
	multiReport: '697b12b13b5e707f84cd9407',
}

// 正式派工数据表一：派工与报工（单对单，即派工查询页 paigongrenyuan 对应的表）
const DISPATCH_REPORT_WORKSHEET_ID = '68f6f149c729de3f57a0a360'
const DISPATCH_REPORT_FIELD_MAP = {
	orderNo: '6593b04a666735003d33ba61',
	productName: '6944facfdc7b13304885b3ad',
	dispatchCount: '655d9cd8cc4f25a27fb3e858',
	processName: '66cdde49fc37500ec374e1d7',
	worktime: '693a7d580f64427fac25d070',
	wage: '69a7e3bc3b5e707f84d2f528'
}

// 正式派工数据表二：多对多报工数据（员工级明细，含本人工时/工资）
const MULTI_REPORT_WORKSHEET_ID = '697b121d3b5e707f84cd93cc'
const MULTI_REPORT_FIELD_MAP = {
	orderNo: '6a800fb1533d90c2eae074cc',
	productName: '6a800f93533d90c2eae074bf',
	dispatchCount: '6aa4f67a3c1a1cdddc53870f',
	processName: '6aa50e283c1a1cdddc539142',
	worktime: '69846c2d3b5e707f84cf7386',
	wage: '6aa4f69e3c1a1cdddc5387ca',
	// 关联的「多对多派工与报工」单据（697747cc3b5e707f84cca1d5）：多对一，多条报工数据对应一张派工单据。
	// 删除接口 type='多' 查的是派工单据表的 rowid，故删除时取本字段，展示仍用报工数据自身 rowid。
	dispatchBill: '697b12b13b5e707f84cd940b'
}

const CRAFT_POSITION_WORKSHEET_ID = '6a276f516d70ffabc66285e7'
const CRAFT_POSITION_FIELD_ID = '6a276ffc6d70ffabc66285f8'
const CRAFT_POSITION_RELATED_PROCESS_FIELD = '6a276ffc6d70ffabc66285f9'  // 关联工序字段

// 工艺岗位字典（用于 craftPosition ID 转名称）
const CRAFT_POSITION_DICT_WORKSHEET_ID = '6a6d5f904239d5290f2b5bd2'
const CRAFT_POSITION_DICT_NAME_FIELD = 'Name'
const craftPositionDictMap = ref(new Map())  // 工艺岗位ID -> 工艺岗位名称

// 岗位工序字典（用于 positionProcess ID 转名称）
const POSITION_PROCESS_DICT_WORKSHEET_ID = ASSEMBLY_POSITION_WORKSHEET_ID
const POSITION_PROCESS_DICT_NAME_FIELD = ASSEMBLY_POSITION_FIELD_ID
const positionProcessDictMap = ref(new Map())  // 岗位工序ID -> 岗位工序名称

// 工序字典（数据字典 worksheetId 与类型字段，用于把工序 rowid 解析成名称）
const PROCESS_DICT_WORKSHEET_ID = 'shujuzidian'
const PROCESS_DICT_TYPE_FIELD = '6614d7ed1f7f1264f3a332c3'
const processDictMap = ref(new Map())  // 工序字典 rowid -> 工序名称

// 工序归类表数据
const craftPositionMap = ref(new Map())  // 工序归类名称 -> 关联工序名称列表

const filterOrderCode = ref('')
const filterProductName = ref('')
const filterCraft = ref('')
const filterInnerPaint = ref('')
const filterPolish = ref('')
const filterGuokou = ref('')
const filterDate = ref(getTomorrowDate())
// 派工类型筛选（正常/返工）：作用于预派工、工序排产明细、添加产品（排产计划）三个数据源的接口筛选
const DISPATCH_TYPE_OPTIONS = ['正常', '返工']
const dispatchTypeFilter = ref('正常')
// 预派工/工序排产明细的选项值
const dispatchTypeFilterValue = computed(() => (dispatchTypeFilter.value === '返工' ? '返工派工' : '正常派工'))
// 排产计划的选项值
const scheduleTypeFilterValue = computed(() => (dispatchTypeFilter.value === '返工' ? '返工排产' : '正常排产'))
const dispatchTypeIndex = computed(() => DISPATCH_TYPE_OPTIONS.indexOf(dispatchTypeFilter.value))
// 顶部派工日期与派工设置日期选择器：最大可选明天、过去日期不限（即只能选过去日期、今天或明天；
// picker 的 start/end 在部分端仅提示不真正拦截，因此变更回调里再做硬性校验）
const tomorrowDate = ref(getTomorrowDate())
const isAllowedDispatchDate = (dateStr) => {
	// 允许任意过去日期、今天与明天；仅拦截晚于明天的日期（yyyy-MM-dd 字符串可直接按字典序比较）
	return dateStr && dateStr <= tomorrowDate.value
}

const productList = ref([])
const loadingProducts = ref(false)

// 操作后轮询刷新统一配置：
// - 以「墙钟总时长」为硬上限（默认 5 秒），到点立即结束并走兜底刷新（页面有手动刷新按钮）；
// - 轮询间隔 500ms；单次查询在剩余时间预算内执行，避免“次数 × 单次上限”叠加导致总等待失控。
const POLL_INTERVAL = 500
const POLL_MAX_WAIT_MS = 5000
// 轮询内单次查询硬超时（毫秒）：网络差时避免单次请求挂起时间过长（实际以剩余预算为准，取两者较小值）
const POLL_QUERY_TIMEOUT = 3000

/**
 * Promise 硬超时护栏：race 目标 promise 与定时 reject，保证最多占用 ms 毫秒。
 * 网络差/请求挂起时及时掐断等待（请求在后台失败不影响界面），避免单轮查询被拖长。
 */
const withTimeout = (promise, ms) => {
	return Promise.race([
		promise,
		new Promise((_, reject) => setTimeout(() => reject(new Error('查询超时')), ms))
	])
}

/**
 * 统一轮询执行器：整体最多等待 maxWaitMs（墙钟），期间反复执行 query 直到 isDone 命中。
 * - 单次查询超时按「剩余预算」收缩，保证总时长不会因查询慢而被拉长；
 * - 上一轮查询超时后不并发发起新请求，而是复用并等待其在途 Promise 收尾，
 *   配合 loadProducts 的版本号守卫，杜绝“旧请求晚到覆盖新数据”的竞态。
 * @param {Function} query 每轮执行的数据查询，返回 Promise
 * @param {Function} isDone 查询完成后判断是否命中（入参为最近一轮查询结果），返回 true 立即结束
 * @param {number} [maxWaitMs] 可选，覆盖默认的 5 秒墙钟上限
 * @returns {Promise<boolean>} 是否在时限内命中
 */
const pollUntil = async ({ query, isDone, maxWaitMs = POLL_MAX_WAIT_MS }) => {
	const deadline = Date.now() + maxWaitMs
	let inFlight = null
	// 在途查询自身是否失败（区别于“单轮超时未归”）：失败则丢弃在途、下一轮重新发起，
	// 避免对已失败的 Promise 反复 await、空转到超时也不再发起新查询
	let inFlightFailed = false
	let round = 0
	while (Date.now() < deadline) {
		round++
		const budget = Math.max(0, deadline - Date.now())
		try {
			if (!inFlight) {
				inFlight = Promise.resolve(query())
				inFlightFailed = false
				// 永久挂接失败标记：兼防期间无人 await 时产生 unhandled rejection
				inFlight.catch(() => { inFlightFailed = true })
			}
			const result = await withTimeout(inFlight, Math.min(POLL_QUERY_TIMEOUT, budget))
			inFlight = null
			if (isDone(result)) {
				return true
			}
		} catch (e) {
			if (inFlight && inFlightFailed) {
				// 查询自身失败：丢弃该在途 Promise，下一轮重新发起查询
				inFlight = null
				console.warn(`轮询查询失败（第${round}轮），下一轮重新发起:`, e)
			} else if (inFlight) {
				// 单轮查询未在时限内返回：保留在途 Promise 供下一轮复用等待，避免并发请求竞态
				console.warn(`轮询查询未在时限内返回（第${round}轮），等待在途请求收尾:`, e)
			}
		}
		const remain = deadline - Date.now()
		if (remain > 0) {
			await new Promise((resolve) => setTimeout(resolve, Math.min(POLL_INTERVAL, remain)))
		}
	}
	return false
}

const selectedProductIds = ref([])
const syncSelectEnabled = ref(false) // 同组产品同步勾选开关
const SYNC_SELECT_ENABLED_STORAGE_KEY = 'preDispatched_syncSelectEnabled'

// 持久化同步勾选开关状态
watch(syncSelectEnabled, (val) => {
	try {
		uni.setStorageSync(SYNC_SELECT_ENABLED_STORAGE_KEY, val)
	} catch (e) {
		console.error('保存同步勾选开关状态失败:', e)
	}
})

const loadSyncSelectEnabled = () => {
	try {
		const stored = uni.getStorageSync(SYNC_SELECT_ENABLED_STORAGE_KEY)
		if (typeof stored === 'boolean') {
			syncSelectEnabled.value = stored
		}
	} catch (e) {
		console.error('读取同步勾选开关状态失败:', e)
	}
}

const expandedIds = ref([])
const collapsedOrderIds = ref([])
// 中文数字映射：1-99 程序化生成（二十一、三十……九十九），避免手写映射遗漏导致 20 之后回退成阿拉伯数字
const chineseNumberMap = (() => {
	const digits = ['', '一', '二', '三', '四', '五', '六', '七', '八', '九']
	const map = {}
	for (let n = 1; n <= 99; n++) {
		if (n <= 10) {
			map[n] = n === 10 ? '十' : digits[n]
		} else if (n < 20) {
			map[n] = '十' + digits[n % 10]
		} else {
			map[n] = digits[Math.floor(n / 10)] + '十' + (n % 10 ? digits[n % 10] : '')
		}
	}
	return map
})()
const processList = ref([])
// 使用正常工序请求锁：查询排产计划与提交接口期间禁止重复点击
const isUsingNormalProcess = ref(false)
const loadedProductIds = ref([])
const selectedProcessIds = ref([])
// 记录产品列表的排列顺序（首次加载产品列表时记录），用于工序列表按此顺序排列
const productOrderMap = ref(new Map())
// 记录用户主动勾选过的工序ID，刷新时只对这些工序进行关联预派工自动勾选
const userCheckedProcessIds = ref(new Set())
// 记录用户手动取消勾选的工序ID，用于刷新时保留用户的操作
const manuallyDeselectedProcessIds = ref(new Set())
const employeeList = ref([])
const positionProcessEmployeeList = ref([])
const employeeDispatchSummary = ref([])

// 派工数量设置以「产品 uniqueKey | 派工日期」为维度存储：同一产品在不同派工日期下分别记忆，
// 避免把某一天（尤其跨日期设置）的旧数量带到另一天，出现"明明改了数量，提交时仍沿用旧数量"的问题
const productDispatchCounts = ref({})
// 产品最近一次在派工设置弹窗中选择的派工日期（工序列表"确定"时按此日期派工；未设置时回退顶部筛选日期）
const productDispatchDates = ref({})
// 生成派工数量设置的复合键：不同派工日期互不串用
const getDispatchCountKey = (productKey, dispatchDate) => `${productKey}||${dispatchDate || ''}`
const showDispatchModal = ref(false)
const dispatchModalProduct = ref(null)
const dispatchModalInput = ref('')
// 派工设置弹窗展示字段：勾选工序的平均值（生产数量取 allcount、前道流转/流转剩余/完成数量各取对应字段）
const dispatchModalProductionCount = ref(0)
const dispatchModalFinishCount = ref(0)
const dispatchModalPreFlowCount = ref(0)
const dispatchModalFlowRemainCount = ref(0)
// 待派数：勾选工序的待派数（needCount）平均值，弹窗内代替原"小时产量"展示
const dispatchModalNeedCount = ref(0)
const dispatchModalDate = ref(getTomorrowDate())

// 派工设置弹窗切换派工日期时，派工数量输入框同步为该日期已保存的数量（无保存则留空，表示提交时按流转剩余平均计算）
watch(dispatchModalDate, (date) => {
	const productKey = dispatchModalProduct.value?.uniqueKey
	if (!productKey) return
	dispatchModalInput.value = productDispatchCounts.value[getDispatchCountKey(productKey, date)] || ''
})

// 派工设置弹窗：勾选工序的平均小时产量（不再在弹窗展示，仅用于下方工时计算）
const dispatchModalAverageHourlyOutput = computed(() => {
	const product = dispatchModalProduct.value
	if (!product) return 0
	const checkedProcesses = processList.value.filter(
		(p) => p.productRowid === product.uniqueKey && selectedProcessIds.value.includes(p.rowid)
	)
	if (checkedProcesses.length === 0) return 0
	const total = checkedProcesses.reduce((sum, p) => sum + (parseFloat(p.hourlyoutput) || 0), 0)
	return total / checkedProcesses.length
})

// 派工设置弹窗：工时 = 派工数量 / 平均小时产量，保留两位小数
const dispatchModalWorkHours = computed(() => {
	const avg = dispatchModalAverageHourlyOutput.value
	const input = parseFloat(dispatchModalInput.value)
	if (!avg || !Number.isFinite(input) || input <= 0) return 0
	return parseFloat((input / avg).toFixed(2))
})

// 派工数量非法判定：正数不能超过待派数（needCount 平均值）；
// 为空/0 视为"不自定义派工数量"，不属于非法。非法时弹窗"确认"按钮禁用、禁止保存
const dispatchModalQtyInvalid = computed(() => {
	const val = dispatchModalInput.value
	if (val === '' || val === null || val === undefined) return false
	const num = Number(val)
	if (isNaN(num) || num <= 0) return false
	return num > dispatchModalNeedCount.value
})

const isEmployeeExpanded = ref(false)

const showEmployeeTaskPopover = ref(false)
const selectedEmployeeForPopover = ref(null)
const employeeTaskPopoverStyle = ref({})
const employeeTaskArrowStyle = ref({})

const instance = getCurrentInstance()

const employeeSummary = computed(() => {
	const total = employeeList.value.length
	// 四类互斥统计：请假 > 未派 > 已满/未满
	// 请假人员：出勤为请假（不再参与其他分类）
	const leave = employeeList.value.filter((e) => String(e.attendance).trim() === '请假').length
	// 未派人员：非请假，且没有预派工数据关联
	const unassigned = employeeList.value.filter((e) => String(e.attendance).trim() !== '请假' && !e.hasPreDispatch).length
	// 已满人员：非请假，有预派工，有工资阀值，且总工资达到阀值
	const full = employeeList.value.filter((e) => String(e.attendance).trim() !== '请假' && e.hasPreDispatch && e.wageThreshold > 0 && e.isFull).length
	// 未满人员：非请假，有预派工，无工资阀值或总工资未达到阀值（无阀值时保守算未满）
	const incomplete = employeeList.value.filter((e) => String(e.attendance).trim() !== '请假' && e.hasPreDispatch && (e.wageThreshold <= 0 || !e.isFull)).length
	return { total, unassigned, full, incomplete, leave }
})

const maxEmployeeRecordCount = computed(() => {
	return Math.max(0, ...employeeDispatchSummary.value.map((e) => e.records.length))
})

const PROCESS_DETAIL_WORKSHEET_ID = 'paigongdan'
const PROCESS_DETAIL_FIELD_MAP = {
	sequence: '693a62040f64427fac25ae80',
	processName: '656ffd1bba5ef3863bf3ec1e',
	finishCount: '697c8b023b5e707f84ce02cc',
	allcount: '68099ac75d6fc47331574e82',
	orderCount: '6a015a2ac03685667d63787f',
	dailyOutput: '69a96d623b5e707f84d380b6',
	hourlyoutput: '693a879a0f64427fac25da92',
	// 待派数字段：工序列表"待派数"列与派工设置弹窗展示均取该字段（区别于流转剩余）
	needCount: '690dc19f8d797ee211e7fc60',
	// 前道流转/流转剩余字段：派工设置弹窗展示与派工默认值以流转剩余为准
	preFlow: '6a961d33a7343a33805f4ae3',
	flowRemain: '6a9bc8de3c1a1cdddc4ae539',
	// 派工类型：正常派工/返工派工（仅随数据获取，不参与渲染）
	dispatchType: '6954ad997a59e0522d85df35',
	// 问题描述：HAP 侧在「工序排产明细」上建的「他表字段」，
	// 源为已有的一对多关联 688c366082289045da815f96（→ 排产计划），取其「问题描述」字段。
	// 仅返工排产的关联行有值（全表约 574 行有值）；同一产品的各工序行取值一致，标题行只取一条。
	problemDescription: '6aaf4ebf3c1a1cdddc5894fb',
	// 排产编号：用于反查排产计划 rowid（使用正常工序接口需要 billRowid）
	scheduleCode: '69cb73ee3b5e707f84de06f6',
}

const EMPLOYEE_WORKSHEET_ID = 'yggs'
const EMPLOYEE_FIELD_MAP = {
	workshop: '696075d19223cfe3a0c169dc',
	dispatchDate: '69524e7b7a59e0522d855df6',
	totalHours: '6a4f304c6d70ffabc67913b8',
	wage: '6a4f304c6d70ffabc67913b9',
	employeeName: '6938db8bda0981f67b352af3',
	attendance: '6959e1077a59e0522d877f8b',
	position: '6943bf332161a0fc58bad7a4',
	isNewEmployee: '6a7155014239d5290f2ca6db',
	isTempEmployee: '6a744cdb4239d5290f2f6e4a'
}

const MAX_EMPLOYEE_HOURS = 11

// 岗位工序匹配表中员工所属工序字段映射
const POSITION_PROCESS_FIELD_MAP = {
	stretchAndPolish: ['6a55c3db6d70ffabc67ae835', '6a55c3db6d70ffabc67ae837', '6a55c3db6d70ffabc67ae839', '6a6975376d70ffabc6822704', '6a6975376d70ffabc6822706'],
	assembly: ['6a55d98e6d70ffabc67afbe1', '6a55d98e6d70ffabc67afbe3', '6a55d98e6d70ffabc67afbe5', '6a6975596d70ffabc6822737', '6a6975596d70ffabc6822739']
}
const ASSEMBLY_POSITION_WORKSHEET_ID = '6a55c4956d70ffabc67ae898'
const ASSEMBLY_POSITION_FIELD_ID = '6a276ffc6d70ffabc66285f8'

const SPRAY_PROCESS_WORKSHEET_ID = '6a3cd2a06d70ffabc66fd87f'
const SPRAY_PROCESS_FIELD_MAP = {
	processName: '6a5599736d70ffabc67ad331',
	employeeName: '6a3cd2e76d70ffabc66fd8ac'
}

const RECORD_BG_COLORS = ['#e8f4f8', '#f2f0e6', '#f9f0f4', '#eaf6ea', '#fff6e6']

const showConfirmDispatchModal = ref(false)
const confirmDispatchCount = ref(0)
const confirmDispatchRowids = ref([])
const isConfirmDispatching = ref(false)
// 确认派工前的初始预派工总条数（用于轮询判断，产品行可能对应多条预派工，按预派工条数计算）
const initialPreDispatchCountForConfirm = ref(0)
// 本次确认派工提交的 rowid 中"命中当前页面列表"的数量：列表条数轮询以
// （初始条数 - 命中条数）为期望值。服务端兜底查到的行可能尚未装配进页面列表，不计入列表条数变化
const confirmListAffectedCount = ref(0)
// 确认派工收集过程（含静默重拉/服务端兜底查询）进行中标记，防止重复点击触发多次收集
const collectingConfirm = ref(false)

const editData = ref({
	rowid: '',
	processDisplay: '',
	employeeName: '',
	employeeId: '',
	employeeNames: [],
	selectedEmployeeIds: [],
	selectedEmployeeNames: []
})

// 添加产品弹窗（合并订单+产品选择）
const showAddProductModal = ref(false)
const addProductOrderSearch = ref('') // 订单编号搜索
const addProductNameSearch = ref('') // 产品名称搜索
const addProductList = ref([]) // 订单分组列表
const filteredAddProductList = ref([])
const expandedOrderKeys = ref([]) // 展开的订单
const multiSelectProductKeys = ref([]) // 多选的产品
const expandedProductSpecs = ref([]) // 展开规格的产品
const addProductLoading = ref(false)
const addProductRefresherTriggered = ref(false)
// 正常模式返工提醒缓存：productionCode -> 可用返工排产计划数组
const normalReworkPlanMap = ref({})
const showReworkPlanSelector = ref(false)
const reworkPlanSelectorList = ref([])
const reworkShortcutLoading = ref(false)
const reworkShortcutLoadingCode = ref('')
// 顶部模式切换旁的可用返工数量：与首页/派工页查询口径保持一致
const reworkPlanCount = ref(0)
const reworkPlanCountText = computed(() => formatReworkPlanCountText(reworkPlanCount.value))
let reworkPlanCountQuerySequence = 0
let reworkPlanCountRefreshTimer = null

const loadReworkPlanCount = async () => {
	const sequence = ++reworkPlanCountQuerySequence
	reworkPlanCount.value = 0
	const workshop = loginWorkshop.value
	if (!workshop) return

	try {
		const planMap = await fetchAvailableReworkPlans({ workshop })
		if (sequence === reworkPlanCountQuerySequence && loginWorkshop.value === workshop) {
			reworkPlanCount.value = countAvailableReworkPlans(planMap)
		}
	} catch (e) {
		console.error('加载预派工返工数量失败:', e)
		if (sequence === reworkPlanCountQuerySequence) reworkPlanCount.value = 0
	}
}

/**
 * 产品列表轮询会高频触发刷新；延迟合并后只查最后一次，
 * 保证操作完成、数量及时更新，同时不放大接口请求量。
 */
const scheduleReworkPlanCountRefresh = () => {
	if (reworkPlanCountRefreshTimer) clearTimeout(reworkPlanCountRefreshTimer)
	reworkPlanCountRefreshTimer = setTimeout(() => {
		reworkPlanCountRefreshTimer = null
		loadReworkPlanCount()
	}, 800)
}
// 一键进入后仅聚焦选中的返工排产编号，避免同生产编号多条计划混入同一工序列表
const focusedReworkProductKey = ref('')
const focusedReworkScheduleCode = ref('')

const showEmployeeSelector = ref(false)
// 员工选择框打开模式：edit-依附预派工调整弹窗；process-从工序员工栏独立打开
const employeeSelectorMode = ref('edit')
const allEmployeeOptions = ref([])
// 员工选择框数据加载中标记：列表为空时用于显示"获取员工数据中"提示
const employeeListLoading = ref(false)

// 记录上次加载员工列表时的筛选条件，用于判断是否需要重新加载
// （改为当天全量后仅按日期缓存，车间切换走前端过滤不触发重拉）
const lastEmployeeOptionsParams = ref({
	date: ''
})

// 员工类型切换：normal-正常员工，temp-临时工
const employeeTypeFilter = ref('normal')

// 员工姓名搜索关键字（员工选择框顶部搜索栏）
const employeeSearchKeyword = ref('')

/** 按姓名关键字匹配员工（忽略大小写与车间），供搜索过滤与自动跳转复用 */
const matchEmployeesByName = (keyword) => {
	const kw = String(keyword || '').trim().toLowerCase()
	if (!kw) return []
	return allEmployeeOptions.value.filter(emp => String(emp.name || '').toLowerCase().includes(kw))
}

// 员工列表展示过滤（车间 + 员工类型 + 姓名搜索）：
// 全量数据按 selectedSelectorWorkshop 前端过滤出当前车间员工展示；
// 员工类型 normal/temp 过滤 isTempEmployee；勾选状态保存在 editData.selectedEmployeeIds 与列表无关；
// 搜索先取跨车间命中集合再叠加车间/类型过滤，命中其它车间时由 watch 自动切过去
const filteredEmployees = computed(() => {
	const keyword = employeeSearchKeyword.value.trim()
	let list = keyword ? matchEmployeesByName(keyword) : allEmployeeOptions.value
	const ws = selectedSelectorWorkshop.value
	if (ws) list = list.filter(emp => emp.workshop === ws)
	if (employeeTypeFilter.value === 'normal') {
		return list.filter(emp => !emp.isTempEmployee)
	} else if (employeeTypeFilter.value === 'temp') {
		return list.filter(emp => emp.isTempEmployee)
	}
	return list
})

/**
 * 搜索命中其它车间/其它员工类型时自动跳转：
 * 否则命中结果会被当前车间或「正/临」筛选挡住，看起来像搜不到人。取首个命中员工的车间与类型。
 * 同时监听员工数据：数据是异步加载的，若用户在加载完成前就输入了关键字，数据到位后需再跳一次。
 */
watch([employeeSearchKeyword, allEmployeeOptions], ([val]) => {
	const first = matchEmployeesByName(val)[0]
	if (!first) return
	if (first.workshop && first.workshop !== selectedSelectorWorkshop.value) {
		selectedSelectorWorkshop.value = first.workshop
	}
	const targetType = first.isTempEmployee ? 'temp' : 'normal'
	if (employeeTypeFilter.value !== targetType) {
		employeeTypeFilter.value = targetType
	}
})

// 清空员工姓名搜索：恢复按当前车间 + 员工类型展示
const clearEmployeeSearch = () => {
	employeeSearchKeyword.value = ''
}

const showProcessActionModal = ref(false)
const processActionProduct = ref(null)
const processActionSearch = ref('')
const processActionList = ref([])
const processActionSelected = ref(null)
const processActionModeIndex = ref(0)
const processActionModeOptions = ['添加', '替换', '删除']
const processActionLoading = ref(false)
const processActionSequence = ref('')
// 返工模式下可切换工艺调整的数据来源：false=工序字典，true=当前产品的正常工序排产明细
const processActionSourceNormal = ref(false)
const processActionNormalAllList = ref([])
// 防止快速切换来源后，前一个慢请求回写新列表
const processActionLoadToken = ref(0)

const showAttendancePanel = ref(false)
const showProcessPanel = ref(false)
const expandedEmployeeId = ref('')

// 面板开关延迟定时器（快速切换时取消旧定时器，避免已关闭的面板重新打开）
let attendancePanelTimer = null
let processPanelTimer = null

const showProcessDropdownPanel = ref(false)
const processDropdownList = ref([])
const selectedProcessDropdownEmployee = ref(null)
const selectedProcessSeq = ref(0)
// 第二层抽屉筛选状态：候选类型（工序/岗位）与车间（打开时默认当前车间、工序）
const processDropdownType = ref('工序')
const processDropdownWorkshop = ref('')
const showProcessWorkshopDropdown = ref(false)
// 只有拉伸车间能获取工序，其它车间只能获取岗位
const canPickProcessType = computed(() => processDropdownWorkshop.value === '拉伸车间')

const showSprayPanel = ref(false)
const sprayProcessList = ref([])
const sprayExpandedId = ref('')
const sprayEmployeeList = ref([])

const submitAttendance = async (status, emp) => {
	if (!emp.id) {
		uni.showToast({ title: '缺少员工ID', icon: 'none' })
		return
	}
	try {
		uni.showLoading({ title: '提交中...', mask: true })
		// 明道云 hook 成功失败均返回 status:1，无法据此区分，HTTP 请求成功即视为业务成功
		await http.post(ATTENDANCE_SUBMIT_URL, {
			rowid: emp.id,
			status
		})
		uni.hideLoading()
		uni.showToast({ title: `${status}打卡成功`, icon: 'success' })
		loadWorkshopEmployees()
	} catch (e) {
		uni.hideLoading()
		console.error('出勤提交失败:', e)
		uni.showToast({ title: '提交失败', icon: 'none' })
	}
}

const handleChartEmployeeSwipeUp = (emp) => {
	submitAttendance('到', emp)
}

const handleChartEmployeeSwipeDown = (emp) => {
	submitAttendance('缺', emp)
}

// 岗位工序员工柱-新按钮点击
const handlePositionEmployeeNew = async (emp) => {
	uni.showLoading({ title: '提交中...' })
	try {
		await http.post('/api/workflow/hooks/NmE3MTczNTI0MzJhMDUzZDgyMGU1ODRj', {
			employeeRowid: emp.rowid,
			type: '新'
		})
		uni.hideLoading()
		uni.showToast({ title: '提交成功', icon: 'success' })
		loadPositionProcessEmployees()
	} catch (e) {
		uni.hideLoading()
		uni.showToast({ title: e.message || '提交失败', icon: 'none' })
	}
}

// 岗位工序员工柱-老按钮点击
const handlePositionEmployeeOld = async (emp) => {
	uni.showLoading({ title: '提交中...' })
	try {
		await http.post('/api/workflow/hooks/NmE3MTczNTI0MzJhMDUzZDgyMGU1ODRj', {
			employeeRowid: emp.rowid,
			type: '老'
		})
		uni.hideLoading()
		uni.showToast({ title: '提交成功', icon: 'success' })
		loadPositionProcessEmployees()
	} catch (e) {
		uni.hideLoading()
		uni.showToast({ title: e.message || '提交失败', icon: 'none' })
	}
}

const toggleAttendancePanel = () => {
	if (attendancePanelTimer) clearTimeout(attendancePanelTimer)
	if (showAttendancePanel.value) {
		showAttendancePanel.value = false
		closeProcessDropdownPanel()
		return
	}
	showProcessPanel.value = false
	showSprayPanel.value = false
	sprayExpandedId.value = ''
	closeProcessDropdownPanel()
	attendancePanelTimer = setTimeout(() => {
		showAttendancePanel.value = true
		loadWorkshopEmployees()
	}, 300)
}

const toggleProcessPanel = () => {
	if (processPanelTimer) clearTimeout(processPanelTimer)
	if (showProcessPanel.value) {
		showProcessPanel.value = false
		closeProcessDropdownPanel()
		return
	}
	showAttendancePanel.value = false
	showSprayPanel.value = false
	sprayExpandedId.value = ''
	closeProcessDropdownPanel()
	processPanelTimer = setTimeout(() => {
		showProcessPanel.value = true
		loadPositionProcessEmployees()
	}, 300)
}

const toggleSprayPanel = () => {
	if (showSprayPanel.value) {
		showSprayPanel.value = false
		sprayExpandedId.value = ''
	} else {
		showAttendancePanel.value = false
		showProcessPanel.value = false
		closeProcessDropdownPanel()
		showSprayPanel.value = true
		loadSprayProcessList()
		loadSprayEmployees()
	}
}

const toggleSprayItemExpand = (item) => {
	if (sprayExpandedId.value === item.id) {
		sprayExpandedId.value = ''
	} else {
		sprayExpandedId.value = item.id
	}
}

const closeAllPanels = () => {
	if (attendancePanelTimer) clearTimeout(attendancePanelTimer)
	if (processPanelTimer) clearTimeout(processPanelTimer)
	showAttendancePanel.value = false
	showProcessPanel.value = false
	showSprayPanel.value = false
	sprayExpandedId.value = ''
	closeProcessDropdownPanel()
}

const handleProcessItemClick = (emp, seq) => {
	if (showProcessDropdownPanel.value && selectedProcessSeq.value === seq && selectedProcessDropdownEmployee.value?.id === emp.id) {
		closeProcessDropdownPanel()
		return
	}
	openProcessDropdownPanel(emp, seq)
}

const openProcessDropdownPanel = async (emp, seq) => {
	selectedProcessDropdownEmployee.value = emp
	selectedProcessSeq.value = seq || 0
	showProcessDropdownPanel.value = true
	// 每次打开重置筛选：默认当前车间；拉伸车间默认工序，其它车间只能岗位
	processDropdownWorkshop.value = loginWorkshop.value || ''
	processDropdownType.value = canPickProcessType.value ? '工序' : '岗位'
	showProcessWorkshopDropdown.value = false
	await loadProcessDropdownList()
}

// 切换候选类型（工序/岗位）后重新拉取列表
const switchProcessDropdownType = (type) => {
	// 仅拉伸车间支持切到工序
	if (type === '工序' && !canPickProcessType.value) return
	if (processDropdownType.value === type) return
	processDropdownType.value = type
	loadProcessDropdownList()
}

const toggleProcessWorkshopDropdown = () => {
	showProcessWorkshopDropdown.value = !showProcessWorkshopDropdown.value
}

// 切换车间筛选后重新拉取列表
const selectProcessWorkshop = (ws) => {
	showProcessWorkshopDropdown.value = false
	if (processDropdownWorkshop.value === ws) return
	processDropdownWorkshop.value = ws
	// 切到非拉伸车间时工序不可选，自动回落到岗位
	if (!canPickProcessType.value) {
		processDropdownType.value = '岗位'
	}
	loadProcessDropdownList()
}

const closeProcessDropdownPanel = () => {
	showProcessDropdownPanel.value = false
	selectedProcessDropdownEmployee.value = null
	processDropdownList.value = []
	selectedProcessSeq.value = 0
	showProcessWorkshopDropdown.value = false
}

const handleProcessDropdownItemClick = async (proc) => {
	const emp = selectedProcessDropdownEmployee.value
	if (!emp || !emp.id) {
		uni.showToast({ title: '缺少员工信息', icon: 'none' })
		return
	}
	if (!proc.rowid) {
		uni.showToast({ title: '缺少工序信息', icon: 'none' })
		return
	}
	try {
		uni.showLoading({ title: '提交中...', mask: true })
		const params = {
			employeeRowid: emp.id,
			processSeq: selectedProcessSeq.value,
			processRowid: proc.rowid,
			workshop: loginWorkshop.value || '',
			// 所选数据类型与第二层抽屉当前的「工序/岗位」开关一致
			processType: processDropdownType.value
		}
		await http.post(POSITION_PROCESS_SELECT_URL, params)
		uni.hideLoading()
		uni.showToast({ title: '提交成功', icon: 'success' })
		closeProcessDropdownPanel()
		loadPositionProcessEmployees()
	} catch (e) {
		uni.hideLoading()
		console.error('岗位工序选择提交失败:', e)
		uni.showToast({ title: '提交失败', icon: 'none' })
	}
}

const handleProcessDelete = async (emp, seq) => {
	if (!emp || !emp.id) {
		uni.showToast({ title: '缺少员工信息', icon: 'none' })
		return
	}
	try {
		uni.showLoading({ title: '删除中...', mask: true })
		const params = {
			employeeId: emp.id,
			processSeq: seq,
			workshop: loginWorkshop.value || '',
			// 所选数据类型：与该员工的类型一致（工序员工删工序，岗位员工删岗位）
			processType: emp.employeeType === '岗位' ? '岗位' : '工序'
		}
		await http.post(POSITION_PROCESS_DELETE_URL, params)
		uni.hideLoading()
		uni.showToast({ title: '删除成功', icon: 'success' })
		loadPositionProcessEmployees()
	} catch (e) {
		uni.hideLoading()
		console.error('岗位工序删除失败:', e)
		uni.showToast({ title: '删除失败', icon: 'none' })
	}
}

const handleSprayEmployeeClick = async (emp) => {
	try {
		uni.showLoading({ title: '提交中...', mask: true })
		const params = {
			sprayProcessId: sprayExpandedId.value,
			employeeId: emp.id
		}
		await http.post(SPRAY_PROCESS_EMPLOYEE_URL, params)
		uni.hideLoading()
		uni.showToast({ title: '提交成功', icon: 'success' })
		loadSprayProcessList()
	} catch (e) {
		uni.hideLoading()
		console.error('喷涂工序员工提交失败:', e)
		uni.showToast({ title: '提交失败', icon: 'none' })
	}
}

// 加载第二层抽屉候选：按当前「工序/岗位」类型 + 车间筛选拉取
const loadProcessDropdownList = async () => {
	try {
		const ws = processDropdownWorkshop.value

		// 岗位：从岗位工序表按车间取
		if (processDropdownType.value === '岗位') {
			const filters = ws
				? [{ controlId: '6a3124a86d70ffabc66c8515', dataType: 30, spliceType: 1, filterType: 2, values: [ws] }]
				: []
			const res = await callWorkflowListAll({
				worksheetId: ASSEMBLY_POSITION_WORKSHEET_ID,
				filters,
				silent: true
			}, 100)
			const rows = Array.isArray(res?.data) ? res.data : []
			processDropdownList.value = rows.map((item) => ({
				rowid: item.rowid || '',
				processName: item['Name'] || item[ASSEMBLY_POSITION_FIELD_ID] || '-'
			}))
			return
		}

		// 工序：从工序字典按车间取全部三级工序
		const filters = [
			{ controlId: '6614d7ed1f7f1264f3a332c3', dataType: 30, spliceType: 1, filterType: 2, values: ['工序'] },
			{ controlId: '66b07c4a965ba588586ec783', dataType: 30, spliceType: 1, filterType: 2, values: ['三级'] },
			{ controlId: '6a324e7d6d70ffabc66cbe5f', dataType: 30, spliceType: 1, filterType: 2, values: ['1'] }
		]
		if (ws) {
			filters.push({ controlId: '691e8522d50c894e2e798d03', dataType: 30, spliceType: 1, filterType: 2, values: [ws] })
		}
		const res = await callWorkflowListAll({
			worksheetId: 'shujuzidian',
			filters,
			silent: true
		}, 100)
		const rows = Array.isArray(res?.data) ? res.data : []
		processDropdownList.value = rows.map((item) => ({
			rowid: item.rowid || '',
			processName: item['Name'] || '-'
		}))
	} catch (e) {
		console.error('加载工序抽屉数据失败:', e)
		processDropdownList.value = []
	}
}

const toggleEmployeeExpand = (emp) => {
	expandedEmployeeId.value = expandedEmployeeId.value === emp.id ? '' : emp.id
	if (!expandedEmployeeId.value) {
		closeProcessDropdownPanel()
	}
}

const goBack = () => {
	uni.redirectTo({
		url: '/pages/main/main'
	})
}

// 刷新产品列表并为选中的产品重新加载工序（工艺配置等操作会修改工序数据，需清空缓存）
const refreshProductsAndProcesses = async (showToast = false) => {
	closeAllPanels()
	// 清空已加载的工序缓存，确保能重新拉取最新工序数据
	processList.value = []
	loadedProductIds.value = []
	await handleSearch()
	// 为刷新后仍选中的产品重新加载工序，避免点不开工序列表
	for (const id of selectedProductIds.value) {
		const product = productList.value.find((p) => p.uniqueKey === id)
		if (product) {
			await loadProductProcesses(product)
		}
	}
	if (showToast) {
		uni.showToast({ title: '刷新成功', icon: 'success' })
	}
}

const goToProcessConfig = () => {
	uni.navigateTo({
		url: '/pages/processConfig/processConfig'
	})
}

const handleHeaderRefresh = async () => {
	await refreshProductsAndProcesses(true)
}

const formatFieldValue = (v) => {
	if (v == null || v === '') return ''
	if (typeof v === 'string') {
		const t = v.trim()
		if ((t.startsWith('{') && t.endsWith('}')) || (t.startsWith('[') && t.endsWith(']'))) {
			try {
				const p = JSON.parse(t)
				return formatFieldValue(p)
			} catch {
				return t
			}
		}
		return t
	}
	if (Array.isArray(v)) {
		const first = v[0]
		if (first && typeof first === 'object') {
			return String(first.name || first.text || first.value || first.fullname || '').trim()
		}
		return v.filter(Boolean).map((x) => (typeof x === 'string' ? x : '')).join('、').trim()
	}
	if (typeof v === 'object') {
		return String(v.name || v.text || v.value || v.label || v.title || '').trim()
	}
	return String(v).trim()
}

const extractRelationSids = (v) => {
	if (v == null || v === '') return []
	if (typeof v === 'string') {
		const t = v.trim()
		if (t.startsWith('[') && t.endsWith(']')) {
			try {
				const p = JSON.parse(t)
				return extractRelationSids(p)
			} catch {
				return []
			}
		}
		// 处理逗号分隔的 rowid 字符串（关联记录字段可能返回 "id1,id2"）
		if (t.includes(',')) {
			return t.split(',').map(s => s.trim()).filter(Boolean)
		}
		return [t]
	}
	if (Array.isArray(v)) {
		return v
			.filter(item => item != null)
			.map(item => {
				if (typeof item === 'string') return item.trim()
				if (typeof item === 'object' && item !== null) return item.sid || item.value || item.id || ''
				return ''
			})
			.filter(Boolean)
	}
	if (typeof v === 'object') {
		const sid = v.sid || v.value || v.id || ''
		return sid ? [String(sid).trim()] : []
	}
	return []
}

const parseSpecification = (spec) => {
	if (!spec) return { craft: '', innerPaint: '', polish: '', guokou: '' }
	const result = { craft: '', innerPaint: '', polish: '', guokou: '' }
	const pairs = spec.split(';')
	for (const pair of pairs) {
		const idx = pair.indexOf(':')
		if (idx > 0) {
			const key = pair.substring(0, idx).trim().toLowerCase()
			const value = pair.substring(idx + 1).trim()
			if (key === '工艺') result.craft = value
			else if (key === '内涂料') result.innerPaint = value
			else if (key === '抛光') result.polish = value
			else if (key === '锅口') result.guokou = value
		}
	}
	return result
}

const formatSpecification = (v) => {
	const raw = formatFieldValue(v)
	if (!raw) return ''
	if (loginWorkshop.value && loginWorkshop.value !== '组装车间') {
		const idx = raw.indexOf('盖子')
		if (idx !== -1) {
			return raw.substring(0, idx).trim()
		}
	}
	return raw
}

const mapPreDispatchRow = (item) => ({
	rowid: item.rowid,
	orderNo: formatFieldValue(item[PRE_DISPATCH_FIELD_MAP.pureOrderNo]) || formatFieldValue(item[PRE_DISPATCH_FIELD_MAP.orderNo]),
	customerName: formatFieldValue(item[PRE_DISPATCH_FIELD_MAP.customerName]) || '',
	productName: formatFieldValue(item[PRE_DISPATCH_FIELD_MAP.productName]),
	productNameNew: formatFieldValue(item[PRE_DISPATCH_FIELD_MAP.productNameNew]),
	suiteProductName: formatFieldValue(item[PRE_DISPATCH_FIELD_MAP.suiteProductName]) || '',
	workshop: formatFieldValue(item[PRE_DISPATCH_FIELD_MAP.workshop]),
	dispatchDate: formatFieldValue(item[PRE_DISPATCH_FIELD_MAP.dispatchDate]),
	dispatchCount: formatFieldValue(item[PRE_DISPATCH_FIELD_MAP.dispatchCount]),
	worktime: formatFieldValue(item[PRE_DISPATCH_FIELD_MAP.worktime]),
	wage: formatFieldValue(item[PRE_DISPATCH_FIELD_MAP.wage]),
	specification: formatSpecification(item[PRE_DISPATCH_FIELD_MAP.specification]),
	processName: formatFieldValue(item[PRE_DISPATCH_FIELD_MAP.processName]),
	employeeName: formatFieldValue(item[PRE_DISPATCH_FIELD_MAP.employeeName]),
	processDetail: extractRelationSids(item[PRE_DISPATCH_FIELD_MAP.processDetail]),
	craftPosition: formatFieldValue(item[PRE_DISPATCH_FIELD_MAP.craftPosition]),
	dailyWage: extractRelationSids(item[PRE_DISPATCH_FIELD_MAP.dailyWage]),
	productionCode: formatFieldValue(item[PRE_DISPATCH_FIELD_MAP.productionCode]),
	orderCount: formatFieldValue(item['6a5f19556d70ffabc67f0ce9']),
	...parseSpecification(item[PRE_DISPATCH_FIELD_MAP.specification]),
	thickness: formatFieldValue(item[PRE_DISPATCH_FIELD_MAP.thickness]),
	guokouSpec: formatFieldValue(item[PRE_DISPATCH_FIELD_MAP.guokouSpec]),
	guokouSizeSpec: formatFieldValue(item[PRE_DISPATCH_FIELD_MAP.guokouSizeSpec]),
	craftSpec: formatFieldValue(item[PRE_DISPATCH_FIELD_MAP.craftSpec]),
	paintSpec: formatFieldValue(item[PRE_DISPATCH_FIELD_MAP.paintSpec]),
	polishSpec: formatFieldValue(item[PRE_DISPATCH_FIELD_MAP.polishSpec]),
	materialSizeSpec: formatFieldValue(item[PRE_DISPATCH_FIELD_MAP.materialSizeSpec]),
	productDeliveryDate: formatFieldValue(item[PRE_DISPATCH_FIELD_MAP.productDeliveryDate]) || '',
	status: formatFieldValue(item[PRE_DISPATCH_FIELD_MAP.status]) || '',
	dispatchType: formatFieldValue(item[PRE_DISPATCH_FIELD_MAP.dispatchType]) || '',
	scheduleCode: formatFieldValue(item[PRE_DISPATCH_FIELD_MAP.scheduleCode]) || '',
	// 预派工记录上的排产编号（他表字段）优先，反查结果兜底
	planScheduleCode: formatFieldValue(item[PRE_DISPATCH_FIELD_MAP.scheduleCode]) || ''
})

/** 加载工艺岗位字典（用于 craftPosition ID 转名称） */
const loadCraftPositionList = async () => {
	try {
		let allRows = []
		let pageNum = 1
		const pageSize = 100
		const MAX_PAGES = 5
		while (pageNum <= MAX_PAGES) {
			const res = await callWorkflowListAPIPaged({
				worksheetId: CRAFT_POSITION_DICT_WORKSHEET_ID,
				filters: [],
				silent: true
			}, pageSize, pageNum)
			const rows = Array.isArray(res?.data) ? res.data : []
			allRows.push(...rows)
			if (rows.length < pageSize) break
			pageNum++
		}
		const newMap = new Map()
		allRows.forEach(item => {
			if (item.rowid) {
				newMap.set(item.rowid, item[CRAFT_POSITION_DICT_NAME_FIELD] || '')
			}
		})
		craftPositionDictMap.value = newMap
	} catch (e) {
		console.error('获取工艺岗位字典失败:', e)
	}
}

const loadPositionProcessDict = async () => {
	try {
		let allRows = []
		let pageNum = 1
		const pageSize = 100
		const MAX_PAGES = 5
		while (pageNum <= MAX_PAGES) {
			const res = await callWorkflowListAPIPaged({
				worksheetId: POSITION_PROCESS_DICT_WORKSHEET_ID,
				filters: [],
				silent: true
			}, pageSize, pageNum)
			const rows = Array.isArray(res?.data) ? res.data : []
			allRows.push(...rows)
			if (rows.length < pageSize) break
			pageNum++
		}
		const newMap = new Map()
		allRows.forEach(item => {
			if (item.rowid) {
				newMap.set(item.rowid, item[POSITION_PROCESS_DICT_NAME_FIELD] || item['Name'] || '')
			}
		})
		positionProcessDictMap.value = newMap
	} catch (e) {
		console.error('获取岗位工序字典失败:', e)
	}
}

// 加载工序字典（用于把归类表中的工序 rowid 解析为名称），最多拉取 5 页（500 条）
const loadProcessDictMap = async () => {
	try {
		let allRows = []
		let pageNum = 1
		const pageSize = 100
		const MAX_PAGES = 50  // 增加页数上限
		while (pageNum <= MAX_PAGES) {
			const res = await callWorkflowListAPIPaged({
				worksheetId: PROCESS_DICT_WORKSHEET_ID,
				filters: [{
					controlId: PROCESS_DICT_TYPE_FIELD,
					dataType: 30,
					spliceType: 1,
					filterType: 2,
					values: ['工序']
				}],
				silent: true
			}, pageSize, pageNum)
			const rows = Array.isArray(res?.data) ? res.data : []
			allRows.push(...rows)
			if (rows.length < pageSize) break
			pageNum++
		}
		const newMap = new Map()
		allRows.forEach(item => {
			if (item.rowid) {
				newMap.set(item.rowid, item['Name'] || '')
			}
		})
		processDictMap.value = newMap
	} catch (e) {
		console.error('获取工序字典失败:', e)
	}
}

// 加载工序归类表（用于同类别工序同步勾选），最多拉取 5 页
const loadCraftPositionMap = async () => {
	try {
		let allRows = []
		let pageNum = 1
		const pageSize = 100
		const MAX_PAGES = 50  // 增加页数上限
		while (pageNum <= MAX_PAGES) {
			const res = await callWorkflowListAPIPaged({
				worksheetId: CRAFT_POSITION_WORKSHEET_ID,
				filters: [],
				silent: true
			}, pageSize, pageNum)
			const rows = Array.isArray(res?.data) ? res.data : []
			allRows.push(...rows)
			if (rows.length < pageSize) break
			pageNum++
		}
		const rows = allRows
		const newMap = new Map()
		rows.forEach(item => {
			const categoryName = formatFieldValue(item[CRAFT_POSITION_FIELD_ID]) || item['Name'] || ''
			const rawRelated = item[CRAFT_POSITION_RELATED_PROCESS_FIELD]
			if (!categoryName) return
			let processRowids = []
			if (Array.isArray(rawRelated)) {
				processRowids = rawRelated
					.map(p => (typeof p === 'string' ? p.trim() : String(p.sid || p.value || p.id || '').trim()))
					.filter(Boolean)
			} else if (typeof rawRelated === 'string' && rawRelated.trim()) {
				const t = rawRelated.trim()
				if (t.startsWith('[') && t.endsWith(']')) {
					try {
						const parsed = JSON.parse(t)
						if (Array.isArray(parsed)) {
							processRowids = parsed
								.map(p => (typeof p === 'string' ? p.trim() : String(p.sid || p.value || p.id || '').trim()))
								.filter(Boolean)
						}
					} catch {
						processRowids = []
					}
				} else {
					processRowids = t.split(/[,，]/).map(s => s.trim()).filter(Boolean)
				}
			}
			// 把工序字典 rowid 解析成名称，便于按工序名称匹配
			const processNames = processRowids
				.map(rowid => processDictMap.value.get(rowid))
				.filter(Boolean)
			newMap.set(categoryName, processNames)
		})
		craftPositionMap.value = newMap
	} catch (e) {
		console.error('获取工序归类表失败:', e)
	}
}

const handleSearch = async () => {
	await loadProducts(true)
	loadEmployeeDispatchSummary()
	loadWorkshopEmployees()
}

// 切换正常/返工：三个数据源（预派工、工序排产明细、添加产品）的接口筛选联动，整页刷新
const onDispatchTypeChange = (e) => {
	const newType = DISPATCH_TYPE_OPTIONS[e.detail.value]
	if (!newType || newType === dispatchTypeFilter.value) return
	dispatchTypeFilter.value = newType
	// 顶部类型决定“从正常工序中挑选”的显隐；类型变化时关闭弹窗，避免旧来源继续提交
	if (showProcessActionModal.value) closeProcessActionModal()
	normalReworkPlanMap.value = {}
	showReworkPlanSelector.value = false
	focusedReworkProductKey.value = ''
	focusedReworkScheduleCode.value = ''
	// 切换类型视同整页刷新：清空工序缓存并重拉产品列表，选中产品的工序由 refreshProductsAndProcesses 重载
	refreshProductsAndProcesses(false)
}

const onDateChange = async (e) => {
	const newDate = e.detail.value
	// 硬性限制：顶部派工日期不允许晚于明天（过去日期/今天/明天可选），拦截超限选择并保持原日期不变
	if (!isAllowedDispatchDate(newDate)) {
		uni.showToast({ title: '派工日期不能晚于明天', icon: 'none' })
		return
	}
	filterDate.value = newDate
	try {
		// 切换顶部日期时，先调用 hook 通知后端，再刷新页面数据
		await http.post('/api/workflow/hooks/NmE1OWU1OGMzN2MwOTg0NTBhOTJiMGE2', {
			dispatchDate: filterDate.value
		})
	} catch (err) {
		console.error('切换日期 hook 调用失败:', err)
		uni.showToast({ title: '日期切换失败', icon: 'none' })
		return
	}
	handleSearch()
}

// 添加产品：打开选择产品弹窗（合并订单+产品选择）
const handleAddProduct = () => {
	addProductOrderSearch.value = ''
	addProductNameSearch.value = ''
	addProductList.value = []
	filteredAddProductList.value = []
	expandedOrderKeys.value = []
	multiSelectProductKeys.value = []
	loadAddProductList()
}

/**
 * 按筛选条件循环分页拉取「排产计划」全量数据。
 * 抽成独立函数：未完成工序数量的口径需要拆成两支各查一次（原因见 loadAddProductList）。
 * @param {Array} filters 扁平筛选条件数组（组内逻辑由首项 spliceType 决定）
 * @returns {Promise<Array>} 全部命中的原始行
 */
const fetchProductionPlanRows = async (filters, options = {}) => {
	const pageSize = 100
	const MAX_PAGES = 500
	const rows = []
	for (let pageNum = 1; pageNum <= MAX_PAGES; pageNum++) {
		const queryParams = {
			worksheetId: SCHEDULE_PLAN_WORKSHEET_ID,
			filters,
			pageSize,
			pageNum
		}
		if (!options.skipProductionType) {
			queryParams.productionType = dispatchTypeFilterValue.value
		}
		const res = await callWorkflowListAPIPaged(queryParams)
		const pageRows = Array.isArray(res?.data) ? res.data : []
		if (pageRows.length === 0) break
		rows.push(...pageRows)
		if (pageRows.length < pageSize) break
	}
	return rows
}

/**
 * 正常模式返工提醒缓存：共享工具保证与正式派工页快捷入口完全同口径。
 */
const loadNormalReworkPlanMap = async (productionCodes = []) => {
	if (dispatchTypeFilter.value !== '正常') {
		normalReworkPlanMap.value = {}
		return normalReworkPlanMap.value
	}

	try {
		normalReworkPlanMap.value = await fetchAvailableReworkPlans({
			productionCodes,
			workshop: loginWorkshop.value
		})
	} catch (e) {
		console.error('加载正常产品返工提醒失败:', e)
		normalReworkPlanMap.value = {}
		uni.showToast({ title: '返工提醒加载失败', icon: 'none' })
	}
	return normalReworkPlanMap.value
}

const hasNormalReworkPlans = (productionCode) => {
	if (dispatchTypeFilter.value !== '正常') return false
	return (normalReworkPlanMap.value[String(productionCode || '').trim()] || []).length > 0
}

// 加载订单产品列表（使用原产品接口，按订单分组）
const loadAddProductList = async () => {
	addProductLoading.value = true
	try {
		uni.showLoading({ title: '加载中...' })
		// 未完成工序数量：他表字段，由「工序排产明细」汇总而来
		const FIELD_INCOMPLETE_PROCESS_QTY = SCHEDULE_PLAN_FIELD_MAP.incompleteProcessQty
		// 工序排产明细：关联字段
		const FIELD_PROCESS_DETAIL = SCHEDULE_PLAN_FIELD_MAP.processDetail
		// 两支分支共用的基础筛选
		const baseFilters = [
			{
				controlId: '67de26c9c5377d50a523c735',
				dataType: 30,
				spliceType: 1,
				filterType: 2,
				values: [loginWorkshop.value || '拉伸车间']
			},
			{
				controlId: '694a3954687045435008a7c3',
				dataType: 30,
				spliceType: 1,
				filterType: 2,
				// 排产类型与顶部正常/返工下拉联动
				values: [scheduleTypeFilterValue.value]
			},
			{
				controlId: '655b875ffc44a9469a3aa225',
				dataType: 30,
				spliceType: 1,
				filterType: 2,
				values: ['已排产', '部分排产']
			},
			{
				controlId: '69db0017665ab27f3913c455',
				dataType: 30,
				spliceType: 1,
				filterType: 6,
				values: ['准时交货']
			},
			{
				controlId: '66974cda2503723eec1af600',
				dataType: 30,
				spliceType: 1,
				filterType: 8
			},
			// 产品生产状态：排除已全部出库，与选择订单、选择产品保持同一口径
			buildSchedulePlanNotFullyOutboundFilter(),
			// 返工排产：排除返工进度=已完成/不可返工（与选择订单/选择产品、正式派工页同一口径）
			...(scheduleTypeFilterValue.value === '返工排产'
				? [{
					controlId: '69ccb3e7665ab27f39105da2',
					dataType: 30,
					spliceType: 1,
					filterType: 6,
					values: BLOCKED_REWORK_PROGRESS
				}]
				: [])
		]
		// 未完成工序数量的判断口径：
		//   工序排产明细不为空 → 要求 未完成工序数量 > 0（只取还有未完成工序的产品）
		//   工序排产明细为空   → 不做数量判断（这类明细为空的行数量恒为 0）
		// 本接口的扁平 filters 只支持「整组 AND」或「整组 OR」（由首项 spliceType 决定），
		// 无法表达 base AND (A OR B)，因此拆成两支各自 AND 的查询并行执行，再按 rowid 合并去重。
		const [rowsWithQty, rowsWithEmptyDetail] = await Promise.all([
			fetchProductionPlanRows(baseFilters.concat({
				// 数值比较：filterType 13 = Gt（大于），比较值必须写在 minValue 上（写 values 会被忽略）
				controlId: FIELD_INCOMPLETE_PROCESS_QTY,
				dataType: 30,
				spliceType: 1,
				filterType: 13,
				minValue: '0',
				values: []
			})),
			fetchProductionPlanRows(baseFilters.concat({
				// filterType 7 = IsNull（为空）
				controlId: FIELD_PROCESS_DETAIL,
				dataType: 30,
				spliceType: 1,
				filterType: 7,
				values: []
			}))
		])
		// 两支结果按 rowid 去重合并
		const rowMap = new Map()
		rowsWithQty.concat(rowsWithEmptyDetail).forEach(item => {
			rowMap.set(item.rowid, item)
		})
		const rows = [...rowMap.values()]

		// 映射产品数据
		const products = rows.map(item => {
			// 添加产品弹窗空间较小，产品名称与套装产品名称分行展示
			const { productName, suiteProductName } = getSchedulePlanProductNameParts(item)
			return {
			rowid: item.rowid || '',
			orderCode: item['655e1cbbbd2094b316347f92'] || '',
			customerName: item['69a8ed3c3b5e707f84d33f8b'] || '',
			// 排产类型随数据获取，不参与渲染
			scheduleType: formatFieldValue(item['694a3954687045435008a7c3']) || '',
			name: productName || '',
			suiteProductName: suiteProductName || '',
			models: item['6937d255ff2b019b3cb34be4'] || '',
			orderCount: item['69e33354665ab27f3916f758'] || '',
			// 返工数量：排产计划的生产数量
			reworkQty: formatFieldValue(item['67de8eb5c5377d50a523ef9b']) || 0,
			productionCode: item['698438933b5e707f84cf51fd'] || '',
			productCode: item['691d6336535b29cbd5c6c0ca'] || '',
			deliveryDate: formatFieldValue(item['69ad33ee3b5e707f84d43b09']) || ''
			}
		})

		// 按订单分组
		const orderGroupMap = {}
		products.forEach(product => {
			const orderCode = product.orderCode
			if (!orderGroupMap[orderCode]) {
				orderGroupMap[orderCode] = {
					orderCode,
					customerName: product.customerName,
					products: []
				}
			}
			orderGroupMap[orderCode].products.push(product)
		})

		const orderGroups = Object.values(orderGroupMap)
		addProductList.value = orderGroups
		filteredAddProductList.value = [...orderGroups]
		// 打开添加产品弹窗时同步加载返工提醒；查询失败只影响按钮显示，不阻断正常产品选择
		if (dispatchTypeFilter.value === '正常') {
			await loadNormalReworkPlanMap(products.map(product => product.productionCode))
		} else {
			normalReworkPlanMap.value = {}
		}

		// 不自动展开订单，让用户手动点击展开
		expandedOrderKeys.value = []

		showAddProductModal.value = true
	} catch (e) {
		console.error('加载订单产品失败:', e)
		uni.showToast({ title: '加载失败', icon: 'none' })
	} finally {
		// 统一在 finally 中收口 loading 与 loading 标志位，避免成功路径中途 hide 后又触发重复 hide。
		addProductLoading.value = false
		uni.hideLoading()
	}
}

// 切换订单展开/折叠
const toggleOrderExpand = (orderCode) => {
	const idx = expandedOrderKeys.value.indexOf(orderCode)
	if (idx >= 0) {
		expandedOrderKeys.value.splice(idx, 1)
	} else {
		expandedOrderKeys.value.push(orderCode)
	}
}

// 切换产品多选
const toggleMultiProductSelection = (product) => {
	const idx = multiSelectProductKeys.value.indexOf(product.productionCode)
	if (idx >= 0) {
		multiSelectProductKeys.value.splice(idx, 1)
	} else {
		multiSelectProductKeys.value.push(product.productionCode)
	}
}

// 选中产品清单（计算属性）
const selectedProductList = computed(() => {
	const list = []
	addProductList.value.forEach(group => {
		group.products.forEach(product => {
			if (multiSelectProductKeys.value.includes(product.productionCode)) {
				list.push({
					productionCode: product.productionCode,
					orderCode: group.orderCode,
					productName: product.name || '-',
					suiteProductName: product.suiteProductName || ''
				})
			}
		})
	})
	return list
})

// 切换规格展开
const toggleProductSpecExpand = (product) => {
	const idx = expandedProductSpecs.value.indexOf(product.productionCode)
	if (idx >= 0) {
		expandedProductSpecs.value.splice(idx, 1)
	} else {
		expandedProductSpecs.value.push(product.productionCode)
	}
}

// 搜索过滤添加产品列表
const filterAddProductList = () => {
	const orderKeyword = addProductOrderSearch.value.trim().toLowerCase()
	const nameKeyword = addProductNameSearch.value.trim().toLowerCase()
	
	// 无筛选条件时显示全部
	if (!orderKeyword && !nameKeyword) {
		filteredAddProductList.value = addProductList.value.map(group => ({
			...group,
			products: [...group.products]
		}))
		return
	}
	
	filteredAddProductList.value = addProductList.value
		.map(group => {
			// 订单编号匹配
			const orderMatch = !orderKeyword || group.orderCode.toLowerCase().includes(orderKeyword)
			// 产品名称筛选（只显示匹配的产品）
			let filteredProducts = group.products
			if (nameKeyword) {
				filteredProducts = group.products.filter(p =>
					[p.name, p.suiteProductName]
						.filter(Boolean)
						.join(' ')
						.toLowerCase()
						.includes(nameKeyword)
					)
			}
			return {
				...group,
				products: filteredProducts
			}
		})
		.filter(group => {
			// 订单编号匹配 或 有匹配的产品
			const orderMatch = !orderKeyword || group.orderCode.toLowerCase().includes(orderKeyword)
			const hasProducts = group.products.length > 0
			return orderMatch && hasProducts
		})
}

// 下拉刷新
const onAddProductRefresh = async () => {
	addProductRefresherTriggered.value = true
	await loadAddProductList()
	addProductRefresherTriggered.value = false
}

// 加载更多
const onAddProductLoadMore = () => {
	// 暂时不支持分页加载
}

// 确认多选产品
const confirmMultiSelectedProducts = async () => {
	if (multiSelectProductKeys.value.length === 0) {
		uni.showToast({ title: '请先选择产品', icon: 'none' })
		return
	}
	// 收集选中的产品 rowid 与生产编号（一个产品可能对应多条预派工记录，轮询判断需以生产编号为准）
	const selectedRowids = []
	const selectedCodes = []
	addProductList.value.forEach(group => {
		group.products.forEach(product => {
			if (multiSelectProductKeys.value.includes(product.productionCode)) {
				selectedRowids.push(product.rowid)
				selectedCodes.push(product.productionCode)
			}
		})
	})
	showAddProductModal.value = false
	// 调用添加产品逻辑
	await addProductsByRowids(selectedRowids, selectedCodes)
}

// 关闭添加产品弹窗
const closeAddProductModal = () => {
	showAddProductModal.value = false
}

// 根据 rowid 数组添加产品到预派工
// rowids：选中的预派工记录 rowid；productionCodes：选中的生产编号（用于轮询判断产品是否已写入）
const addProductsByRowids = async (rowids, productionCodes = [], options = {}) => {
	if (rowids.length === 0) return

	uni.showLoading({ title: '添加中...', mask: true })

	try {
		// 以生产编号为准判断产品是否已出现在列表（一个产品可能对应多条预派工记录，不能用记录数估算产品数）
		const expectedCodes = [...new Set(productionCodes.filter(Boolean))]

		// 调用添加接口，传递 rowid 数组
		await http.post(PRE_DISPATCH_PRODUCT_ADD_URL, {
			dispatchDate: filterDate.value,
			rowid: rowids,  // rowid 数组
			// 生产类型（正常派工/返工派工）：随顶部单选传递
			productionType: dispatchTypeFilterValue.value
		})

		// 添加成功后轮询等待新产品数据写入完成再刷新渲染（墙钟最多 5 秒，命中即停）
		// 复用上方"添加中..."的 loading，不再重复 showLoading（App 端 show/hide 计数式配对，多 show 一次会导致转圈无法关闭）
		// 记录添加前的产品条数，供“无生产编号”场景退化为条数增加判断
		const initialProductCount = productList.value.length
		const found = await pollUntil({
			query: () => loadProducts(true, true),
			isDone: () => {
				// 所有选中的生产编号都已出现在产品列表中，判定添加完成
				if (expectedCodes.length > 0) {
					return expectedCodes.every(code => productList.value.some(p => p.productionCode === code))
				}
				return productList.value.length > initialProductCount
			}
		})

		uni.hideLoading()

		if (found) {
			uni.showToast({ title: '添加成功', icon: 'success' })
		} else {
			// 轮询未达到期望数量，但接口已成功调用，直接刷新一次
			await withTimeout(loadProducts(true, true), POLL_QUERY_TIMEOUT).catch(() => {})
			uni.showToast({ title: '添加成功', icon: 'success' })
		}

		// 快捷入口需要在添加完成后立即选中并加载该返工计划的工序列表
		if (options.plan) {
			await selectReworkProductAfterAdded(options.plan)
		}

		// 同步刷新员工相关数据
		loadEmployeeDispatchSummary()
		loadWorkshopEmployees()
	} catch (e) {
		uni.hideLoading()
		console.error('添加预派工失败:', e)
		uni.showToast({ title: '添加失败', icon: 'none' })
	}
}

// 按订单编号 + 生产编号定位快捷入口生成的返工预派工；无法精确匹配时回退生产编号
const selectReworkProductAfterAdded = async (plan) => {
	if (!plan?.productionCode) return
	let target = productList.value.find(product =>
		product.productionCode === plan.productionCode && product.orderNo === plan.orderCode
	)
	if (!target) {
		target = productList.value.find(product => product.productionCode === plan.productionCode)
	}
	if (!target) return

	// 快捷入口必须绕过已加载缓存重取工序，否则刷新阶段可能已按“全部返工计划”加载过同编号产品
	loadedProductIds.value = loadedProductIds.value.filter(id => id !== target.uniqueKey)
	processList.value = processList.value.filter(process => process.productRowid !== target.uniqueKey)

	// 只聚焦本次选中的排产编号，同生产编号的其他返工计划不混入工序列表
	focusedReworkProductKey.value = target.uniqueKey
	focusedReworkScheduleCode.value = plan.scheduleCode
	selectedProductIds.value = [target.uniqueKey]
	await loadProductProcesses(target)
}

const closeReworkPlanSelector = () => {
	showReworkPlanSelector.value = false
	reworkPlanSelectorList.value = []
}

const openReworkShortcut = (plans) => {
	if (!Array.isArray(plans) || plans.length === 0) return
	// 只有一条可用计划时直接进入；多条计划必须人工选择，避免误把所有返工单都加入预派工
	if (plans.length === 1) {
		startReworkShortcut(plans[0])
		return
	}
	reworkPlanSelectorList.value = plans
	showReworkPlanSelector.value = true
}

const openReworkShortcutFromProduct = (product) => {
	if (reworkShortcutLoading.value) return
	openReworkShortcut(normalReworkPlanMap.value[product.productionCode] || [])
}

const openReworkShortcutFromGroup = (group) => {
	if (reworkShortcutLoading.value) return
	openReworkShortcut(normalReworkPlanMap.value[group.productionCode] || [])
}

const confirmReworkPlanSelection = (plan) => {
	if (reworkShortcutLoading.value || !plan?.rowid) return
	startReworkShortcut(plan)
}

const startReworkShortcut = async (plan) => {
	if (reworkShortcutLoading.value || !plan?.rowid) return
	reworkShortcutLoading.value = true
	reworkShortcutLoadingCode.value = plan.productionCode
	showAddProductModal.value = false
	showReworkPlanSelector.value = false
	try {
		// 先切换并等待返工模式数据刷新完成，再调用添加接口，避免类型刷新与添加轮询互相竞争
		dispatchTypeFilter.value = '返工'
		normalReworkPlanMap.value = {}
		await refreshProductsAndProcesses(false)
		await addProductsByRowids([plan.rowid], [plan.productionCode], { plan })
	} finally {
		reworkShortcutLoading.value = false
		reworkShortcutLoadingCode.value = ''
	}
}

// 延后预派工
const handleDelayDispatch = async () => {
	// 只获取选中产品的预派工 rowid
	const allRowids = productList.value
		.filter(item => selectedProductIds.value.includes(item.uniqueKey))
		.flatMap(item => item.preDispatchRowids || [])
		.filter(Boolean)
	if (allRowids.length === 0) {
		uni.showToast({ title: '没有可延后的预派工', icon: 'none' })
		return
	}
	// 获取选中产品的信息用于确认框
	const selectedProductsInfo = productList.value
		.filter(item => selectedProductIds.value.includes(item.uniqueKey))
		.map(item => ({
			orderCode: item.orderNo,
			productName: item.productNameNew || item.productName
		}))
	showOperateConfirmModal('delay', allRowids.length, selectedProductsInfo)
}

// 移除预派工
const handleRemoveDispatch = async () => {
	// 只获取选中产品的预派工 rowid
	const allRowids = productList.value
		.filter(item => selectedProductIds.value.includes(item.uniqueKey))
		.flatMap(item => item.preDispatchRowids || [])
		.filter(Boolean)
	if (allRowids.length === 0) {
		uni.showToast({ title: '没有可移除的预派工', icon: 'none' })
		return
	}
	// 获取选中产品的信息用于确认框
	const selectedProductsInfo = productList.value
		.filter(item => selectedProductIds.value.includes(item.uniqueKey))
		.map(item => ({
			orderCode: item.orderNo,
			productName: item.productNameNew || item.productName
		}))
	showOperateConfirmModal('remove', allRowids.length, selectedProductsInfo)
}

// 操作确认弹窗
const showOperateConfirmModal = (mode, count, productsInfo) => {
	const actionText = mode === 'delay' ? '延后' : '移除'
	// 拼接产品信息
	let infoText = productsInfo.map(p => `${p.orderCode} - ${p.productName}`).join('\n')
	uni.showModal({
		title: `确认${actionText}`,
		content: `共 ${count} 条预派工\n\n${infoText}`,
		confirmText: '确定',
		cancelText: '取消',
		success: async (res) => {
			if (res.confirm) {
				await operatePreDispatch(mode)
			}
		}
	})
}

// 操作预派工（延后/移除）
const operatePreDispatch = async (mode) => {
	// 收集所选产品的生产编号数组：接口按“生产编号 + 派工日期”批量定位该日期下的全部预派工，
	// 不再逐个收集预派工 rowid（左栏装配受筛选/岗位/分页裁剪，逐条收集会漏操作）
	const selectedProducts = productList.value.filter(item => selectedProductIds.value.includes(item.uniqueKey))
	const productionCodes = [...new Set(
		selectedProducts.map(item => item.productionCode).filter(Boolean)
	)]

	if (selectedProducts.length === 0) return
	if (productionCodes.length === 0) {
		uni.showToast({ title: '所选产品缺少生产编号，无法操作', icon: 'none' })
		return
	}

	uni.showLoading({ title: '处理中...', mask: true })

	try {
		// 调用接口：按所选产品的生产编号数组 + 派工日期批量操作（派工日期取顶部日期选择）
		await http.post(PRE_DISPATCH_VOID_URL, {
			productionCodes,
			dispatchDate: filterDate.value,
			mode: mode
		})

		// 接口按生产编号 + 日期批量操作，前端无法预知具体删减条数（左栏装配受筛选/岗位/分页
		// 影响，与后端实际操作范围可能不一致），因此不再按“初始条数 - 期望条数”轮询判断，
		// 改为直接静默重拉列表一次，确保数据最新
		await loadProducts(true, true).catch((e) => {
			console.error('操作预派工后刷新列表失败:', e)
		})

		uni.hideLoading()
		uni.showToast({ title: '操作成功', icon: 'success' })

		// 操作后（延后/移除）选中产品的预派工已变化，立即重载这些产品的工序列表并清理失效勾选
		for (const id of selectedProductIds.value) {
			const product = productList.value.find((p) => p.uniqueKey === id)
			if (product) {
				loadedProductIds.value = loadedProductIds.value.filter(pid => pid !== id)
				processList.value = processList.value.filter(p => p.productRowid !== id)
				await loadProductProcesses(product)
			}
		}
		const validProcessRowids = new Set(processList.value.map(p => p.rowid))
		selectedProcessIds.value = selectedProcessIds.value.filter(rowid => validProcessRowids.has(rowid))

		// 刷新数据
		loadEmployeeDispatchSummary()
		loadWorkshopEmployees()
	} catch (e) {
		uni.hideLoading()
		console.error('操作预派工失败:', e)
		uni.showToast({ title: '操作失败', icon: 'none' })
	}
}

// 依据"右栏工序勾选 + 权威预派工绑定"反向收集可确认的预派工 rowid。
// 工序行加载时已由 loadAssociatedProcessDetails 按 productionCode 服务端直查并绑定：
//   preDispatchRowid = 该工序的权威预派工行（同工序重复行已择优去重），
//   employeeNames   = 该权威预派工关联的当日工资员工名。
// 因此确认派工只需取"被勾选 ∧ 已关联预派工 ∧ 已分配员工"的工序所绑定的预派工行，
// 不再从左栏 preDispatchRowids 正向过滤（左栏装配受筛选/岗位/分页裁剪，会造成漏收集）。
const collectConfirmableByCheckedProcesses = (products) => {
	const rowids = []
	products.forEach(item => {
		processList.value
			.filter(p => p.productRowid === item.uniqueKey && selectedProcessIds.value.includes(p.rowid))
			.forEach(p => {
				// 只有已关联权威预派工行、且该行已分配到员工（工序行员工非空）的勾选工序才能确认派工
				if (p.isAssociated && p.preDispatchRowid &&
					Array.isArray(p.employeeNames) && p.employeeNames.length > 0) {
					rowids.push(p.preDispatchRowid)
				}
			})
	})
	// 同一预派工行可能被多道工序共享关联，去重后再提交
	return [...new Set(rowids.filter(Boolean))]
}

// 强制刷新选中产品的工序与权威预派工绑定：清缓存后 loadProductProcesses 会重新按
// productionCode 服务端直查绑定（员工刚分配/预派工刚生成时工序行绑定可能滞后）。
// 勾选状态在重载后保留：loadProductProcesses 内部只清理该产品已不存在的工序勾选，
// 仍存在的工序勾选不会被清除；用户主动勾选过的关联工序还会被自动补勾
const reloadProductProcessBindings = async (products) => {
	for (const item of products) {
		const key = item.uniqueKey
		if (!key) continue
		loadedProductIds.value = loadedProductIds.value.filter(id => id !== key)
		processList.value = processList.value.filter(p => p.productRowid !== key)
		await loadProductProcesses(item).catch(() => {})
	}
}

const handleConfirmDispatch = async () => {
	if (isConfirmDispatching.value) return
	// 收集过程涉及静默重拉/服务端兜底等多步接口，先加锁避免重复点击重复收集
	if (collectingConfirm.value) return
	collectingConfirm.value = true
	try {
		const selectedProducts = () => productList.value.filter(item => selectedProductIds.value.includes(item.uniqueKey))

		// 可确认条件依赖右栏工序绑定：选中产品若工序尚未加载（例如跨日期派工后缓存被清空），先补加载
		let products = selectedProducts()
		const loadTasks = products
			.filter(item => !processList.value.some(p => p.productRowid === item.uniqueKey))
			.map(item => loadProductProcesses(item).catch(() => {}))
		await Promise.all(loadTasks)

		// 第一轮：按"勾选工序 → 权威预派工绑定"反向收集。
		// 工序行绑定（preDispatchRowid/employeeNames）由 loadAssociatedProcessDetails 按
		// productionCode 服务端直查而来，不受左栏筛选/岗位/分页影响，所见即所得
		let validRowids = collectConfirmableByCheckedProcesses(selectedProducts())

		// 第二轮：第一轮为空时，清缓存重载选中产品工序，刷新权威预派工绑定后再收集。
		// 员工分配/生成预派工后工序行绑定可能尚未刷新到位（工序行未挂上 preDispatchRowid/员工），
		// 重载会重新按 productionCode 服务端直查绑定，补回刚生成的可确认预派工；
		// 勾选状态在重载后保留（见 reloadProductProcessBindings 注释）
		if (validRowids.length === 0) {
			await reloadProductProcessBindings(selectedProducts())
			validRowids = collectConfirmableByCheckedProcesses(selectedProducts())
		}

		validRowids = [...new Set(validRowids)]
		if (validRowids.length === 0) {
			console.warn('[preDispatched] 确认派工未收集到可确认预派工', {
				productKeys: selectedProducts().map(p => p.uniqueKey),
				checkedProcesses: processList.value
					.filter(p => selectedProductIds.value.includes(p.productRowid) && selectedProcessIds.value.includes(p.rowid))
					.map(p => ({
						rowid: p.rowid,
						processName: p.processName,
						isAssociated: p.isAssociated,
						hasEmployees: (p.employeeNames || []).length > 0
					}))
			})
			uni.showToast({ title: '没有可确认的预派工（需在工序列表勾选工序且已分配员工）', icon: 'none' })
			return
		}
		// 记录初始预派工总条数，以及本次提交中"命中当前列表"的条数：
		// 轮询以（初始总条数 - 命中条数）为期望值；绑定已含但左栏列表尚未同步的行不计入（不引起列表条数变化）
		const allListRowids = new Set(productList.value.flatMap(p => p.preDispatchRowids || []))
		initialPreDispatchCountForConfirm.value = allListRowids.size
		confirmListAffectedCount.value = validRowids.filter(r => allListRowids.has(r)).length
		confirmDispatchCount.value = validRowids.length
		confirmDispatchRowids.value = validRowids
		showConfirmDispatchModal.value = true
	} finally {
		collectingConfirm.value = false
	}
}

// 刷新单个产品的工序列表
const refreshProcessList = async (productRowid) => {
	// 找到对应的产品
	const product = productList.value.find(p => p.uniqueKey === productRowid)
	if (!product) {
		uni.showToast({ title: '未找到产品', icon: 'none' })
		return
	}
	// 移除该产品的旧工序数据
	processList.value = processList.value.filter(p => p.productRowid !== productRowid)
	// 移除已加载标记，让 loadProductProcesses 重新加载
	loadedProductIds.value = loadedProductIds.value.filter(id => id !== productRowid)
	// 重新加载工序数据
	await loadProductProcesses(product)
	uni.showToast({ title: '刷新成功', icon: 'success' })
}

// 由工序明细上的排产编号精确反查返工排产计划，返回整条计划行（调用方各自取 rowid/返工进度等字段）
const getReworkSchedulePlanRow = async (product, scheduleCode) => {
	if (!product?.productionCode) throw new Error('缺少生产编号，无法确定排产计划')
	if (!loginWorkshop.value) throw new Error('登录车间不存在，无法确定排产计划')

	const filters = [
		{
			controlId: SCHEDULE_PLAN_FIELD_MAP.scheduleCode,
			dataType: 30,
			spliceType: 1,
			filterType: 2,
			values: [scheduleCode]
		},
		{
			controlId: SCHEDULE_PLAN_FIELD_MAP.scheduleType,
			dataType: 30,
			spliceType: 1,
			filterType: 2,
			values: ['返工排产']
		},
		{
			controlId: SCHEDULE_PLAN_FIELD_MAP.productionCode,
			dataType: 30,
			spliceType: 1,
			filterType: 2,
			values: [product.productionCode]
		},
		{
			controlId: SCHEDULE_PLAN_FIELD_MAP.workshop,
			dataType: 30,
			spliceType: 1,
			filterType: 2,
			values: [loginWorkshop.value]
		}
	]

	const res = await callWorkflowListAll({
		worksheetId: SCHEDULE_PLAN_WORKSHEET_ID,
		filters,
		silent: true
	}, 100)
	const rows = Array.isArray(res?.data) ? res.data : []

	if (rows.length === 0) throw new Error('未找到排产计划')
	if (rows.length > 1) throw new Error('排产计划不唯一，禁止使用正常工序')

	return rows[0]
}

// 使用正常工序 / 合并工序提交均需要排产计划 rowid，这里做一层薄封装保持调用方简洁
const getReworkSchedulePlanRowid = async (product, scheduleCode) => {
	const row = await getReworkSchedulePlanRow(product, scheduleCode)
	const billRowid = row?.rowid || ''
	if (!billRowid) throw new Error('排产计划缺少rowid')
	return billRowid
}

// ---------- 合并工序：正式派工页同一个 hook，预派工侧由排产编号反查 billRowid ----------
const showMergeProcessModal = ref(false)
const mergeProcessTarget = ref(null)

// 合并工序按钮显隐判断：返工模式下，已完成/不可返工的排产计划不允许再合并
const isMergeProcessVisible = (group) => {
	if (dispatchTypeFilter.value !== '返工') return false
	return isReworkProgressOperable(group?.reworkProgress)
}

// 返工模式下按排产编号批量反查排产计划的返工进度，回填到产品分组上（合并工序按钮显隐用）
const fillProductsReworkProgress = async (scheduleCodes) => {
	const codes = [...new Set((scheduleCodes || []).map(c => String(c || '').trim()).filter(Boolean))]
	if (codes.length === 0 || !loginWorkshop.value) return
	// 与上方预派工产品查询同口径：按登录车间 + 排产类型 + 排产编号过滤排产计划
	const filters = [
		{
			controlId: SCHEDULE_PLAN_FIELD_MAP.workshop,
			dataType: 30,
			spliceType: 1,
			filterType: 2,
			values: [loginWorkshop.value]
		},
		{
			controlId: SCHEDULE_PLAN_FIELD_MAP.scheduleType,
			dataType: 30,
			spliceType: 1,
			filterType: 2,
			values: ['返工排产']
		},
		{
			controlId: SCHEDULE_PLAN_FIELD_MAP.scheduleCode,
			dataType: 30,
			spliceType: 1,
			filterType: 2,
			values: codes
		}
	]
	try {
		const res = await callWorkflowListAll({
			worksheetId: SCHEDULE_PLAN_WORKSHEET_ID,
			filters,
			silent: true
		}, 100)
		const rows = Array.isArray(res?.data) ? res.data : []
		// 排产编号 → 排产计划行（取返工进度/编号本身），供产品分组回填
		const planRowMap = new Map()
		rows.forEach(row => {
			const code = formatFieldValue(row[SCHEDULE_PLAN_FIELD_MAP.scheduleCode])
			if (code) planRowMap.set(code, row)
		})
		productList.value.forEach(product => {
			// 工序行上排产编号为空（返工工序尚未排产）时，按「登录车间 + 排产类型=返工排产 + 生产编号」
			// 反查排产计划兜底取编号；已带出的沿用原值
			let planCode = ''
			const ownProcesses = processList.value.filter(p => p.productRowid === product.uniqueKey)
			for (const p of ownProcesses) {
				const code = String(p.scheduleCode || '').trim()
				if (code && planRowMap.has(code)) { planCode = code; break }
			}
			if (!planCode) {
				// 即使查询结果只有一条，也必须校验生产编号；否则唯一结果会被误套到其他产品。
				const hit = [...planRowMap.values()].find(row =>
					formatFieldValue(row[SCHEDULE_PLAN_FIELD_MAP.productionCode]) === product.productionCode)
				planCode = hit ? formatFieldValue(hit[SCHEDULE_PLAN_FIELD_MAP.scheduleCode]) : ''
			}
			if (planCode) {
				product.planScheduleCode = planCode
				const row = planRowMap.get(planCode)
				product.reworkProgress = formatFieldValue(row?.[SCHEDULE_PLAN_FIELD_MAP.reworkProgress]) || ''
			}
		})
	} catch (e) {
		console.error('回填返工进度失败:', e)
	}
}

const openMergeProcessModal = (group) => {
	if (!isMergeProcessVisible(group)) return
	mergeProcessTarget.value = group
	showMergeProcessModal.value = true
}

const closeMergeProcessModal = () => {
	showMergeProcessModal.value = false
	mergeProcessTarget.value = null
}

const confirmMergeProcess = async (selectedProcess) => {
	const group = mergeProcessTarget.value
	if (!group) return

	const product = productList.value.find(item => item.uniqueKey === group.productRowid)
	if (!product) {
		uni.showToast({ title: '未找到产品', icon: 'none' })
		return
	}

	const scheduleCodes = [...new Set(
		processList.value
			.filter(item => item.productRowid === group.productRowid)
			.map(item => String(item.scheduleCode || '').trim())
			.filter(Boolean)
	)]
	// 返工工序可能一条都没排产（主管手动加明细），工序行没有排产编号，用分组上反查排产计划回填的编号兜底
	const mergedCodes = [...new Set([...scheduleCodes, String(group.planScheduleCode || '').trim()].filter(Boolean))]
	if (mergedCodes.length === 0) {
		uni.showToast({ title: '缺少排产编号，无法合并工序', icon: 'none' })
		return
	}
	if (mergedCodes.length > 1) {
		uni.showToast({ title: '当前产品存在多个排产编号，无法确定排产计划', icon: 'none' })
		return
	}

	let loadingVisible = true
	const closeLoading = () => {
		if (loadingVisible) {
			uni.hideLoading()
			loadingVisible = false
		}
	}

	try {
		uni.showLoading({ title: '提交中...', mask: true })
		const billRowid = await getReworkSchedulePlanRowid(product, mergedCodes[0])
		await http.post(REWORK_START_URL, {
			billRowid,
			orderCode: product.orderNo || '',
			productionCode: product.productionCode || '',
			workshop: loginWorkshop.value || '',
			billType: '返工排产',
			loginCode: userStore.loginCode || '',
			mergeProcessRowid: selectedProcess.rowid,
			mergeProcessName: selectedProcess.processName
		})
		closeLoading()

		uni.showToast({ title: '提交成功' })
		closeMergeProcessModal()
		// 等待后端把返工与正常工序关系写入后，再刷新当前筛选下的产品与工序缓存
		await new Promise(resolve => setTimeout(resolve, 1000))
		await refreshProductsAndProcesses(false)
	} catch (error) {
		closeLoading()
		console.error('合并工序提交失败:', error)
		uni.showToast({ title: error.message || '提交失败：未知错误', icon: 'none' })
	} finally {
		closeLoading()
	}
}

// 返工产品恢复正常工序：先锁定排产计划 rowid，再调用正式派工页同一个后端 hook
const useNormalProcess = async (group) => {
	if (dispatchTypeFilter.value !== '返工' || isUsingNormalProcess.value) return

	isUsingNormalProcess.value = true
	let loadingVisible = true
	const closeLoading = () => {
		if (loadingVisible) {
			uni.hideLoading()
			loadingVisible = false
		}
	}

	try {
		const product = productList.value.find(item => item.uniqueKey === group.productRowid)
		if (!product) throw new Error('未找到产品')

		const scheduleCodes = [...new Set(
			processList.value
				.filter(item => item.productRowid === group.productRowid)
				.map(item => String(item.scheduleCode || '').trim())
				.filter(Boolean)
		)]

		// 与合并工序同理：返工工序未排产时用分组上反查排产计划回填的编号兜底
		const mergedCodes = [...new Set([...scheduleCodes, String(group.planScheduleCode || '').trim()].filter(Boolean))]
		if (mergedCodes.length === 0) throw new Error('缺少排产编号，无法使用正常工序')
		if (mergedCodes.length > 1) throw new Error('当前产品存在多个排产编号，无法确定排产计划')

		uni.showLoading({ title: '处理中...', mask: true })
		const billRowid = await getReworkSchedulePlanRowid(product, mergedCodes[0])
		// 明道云 hook 成功失败均返回 status:1，不能据此判断；HTTP 非 2xx 会进入 catch
		await http.post(USE_NORMAL_PROCESS_URL, { billRowid })
		closeLoading()

		uni.showToast({ title: '操作成功', icon: 'success' })
		// 与正式派工页保持同样的缓冲时间，等待后端工序数据落定后刷新当前页
		await new Promise(resolve => setTimeout(resolve, 1000))
		await refreshProductsAndProcesses(false)
	} catch (error) {
		closeLoading()
		console.error('使用正常工序失败:', error)
		uni.showToast({ title: error.message || '操作失败：未知错误', icon: 'none' })
	} finally {
		closeLoading()
		isUsingNormalProcess.value = false
	}
}

const handleProcessListConfirm = async (productRowid) => {
	// 获取该产品下勾选的工序
	const checkedProcesses = processList.value.filter(p => p.productRowid === productRowid && selectedProcessIds.value.includes(p.rowid))
	if (checkedProcesses.length === 0) {
		uni.showToast({ title: '请先勾选工序', icon: 'none' })
		return
	}

	const noPreDispatchRowidSet = new Set()
	checkedProcesses.forEach(p => {
		if (!p.preDispatchRowid) {
			noPreDispatchRowidSet.add(p.rowid)
		}
	})
	const noPreDispatchRowids = [...noPreDispatchRowidSet]

	// 计算派工数量和完成数量
	const dispatchDate = productDispatchDates.value[productRowid] || filterDate.value
	let dispatchCount = 0
	let finishCount = 0

	// 有工序的预派工rowids
	let hasPreDispatchRowids = []
	// 无工序的预派工rowid（一个工序列表只会有一个）
	let noProcessPreDispatchRowid = ''

	// 获取该产品下所有预派工rowids（包括有工序和无工序的）
	const product = productList.value.find(item => item.uniqueKey === productRowid)
	const allProductPreDispatchRowids = Array.isArray(product?.preDispatchRowids) ? product.preDispatchRowids : []
	// 勾选工序上已关联的预派工rowid也要并入查询：首次派工后后端可能为工序新建预派工行，
	// 而产品级 preDispatchRowids 是页面加载时的旧快照，不合并会漏查新行导致该工序既不进
	// hasPreDispatchRowids 也不进 noPreDispatchRowids
	const fromCheckedProcesses = checkedProcesses.map(p => p.preDispatchRowid).filter(Boolean)
	const queryRowids = [...new Set([...allProductPreDispatchRowids, ...fromCheckedProcesses])]
	let pdRows = []
	if (queryRowids.length > 0) {
		const pdRes = await callWorkflowListAll({
			worksheetId: PRE_DISPATCH_WORKSHEET_ID,
			filters: [{
				controlId: 'rowid',
				dataType: 30,
				spliceType: 1,
				filterType: 2,
				values: queryRowids
			}],
			silent: true
		}, 100)
		pdRows = Array.isArray(pdRes?.data) ? pdRes.data : []
		// 同工序可能关联多条预派工（后端历史数据重复），按"取最早一条"过滤
		// 无工序关联的预派工（产品级兜底）由 filterFirstPreDispatchPerProcess 内部保留
		pdRows = filterFirstPreDispatchPerProcess(pdRows)

		// 按工序排产明细是否为空分类预派工；只有关联工序被勾选了才传给接口
		const checkedProcessRowidSet = new Set(checkedProcesses.map(p => p.rowid))
		pdRows.forEach(item => {
			const sids = extractRelationSids(item[PRE_DISPATCH_FIELD_MAP.processDetail])
			const hasRelatedProcess = sids && sids.length > 0
			const anyProcessChecked = hasRelatedProcess && sids.some(sid => checkedProcessRowidSet.has(sid))
			if (hasRelatedProcess && anyProcessChecked) {
				hasPreDispatchRowids.push(item.rowid)
			} else if (!hasRelatedProcess) {
				// 只有完全没有关联工序的才归到 noProcessPreDispatchRowid
				noProcessPreDispatchRowid = item.rowid
			}
			// 有工序但没勾选 → 跳过，不传
		})
	}

	// 用户在派工设置弹窗里为"该派工日期"自定义的派工数量（优先使用）
	// 只有已设置且大于 0 的有效数值才传递用户输入；未设置/已被清除时按默认值口径计算
	const rawUserInput = productDispatchCounts.value[getDispatchCountKey(productRowid, dispatchDate)]
	const hasUserInput = rawUserInput !== undefined && rawUserInput !== '' && !isNaN(parseFloat(rawUserInput)) && parseFloat(rawUserInput) > 0
	// 默认值口径：先取勾选工序的流转剩余平均，流转剩余为 0/空 时再取待派数平均
	const flowRemainAvg = calcProcessFieldAverage(checkedProcesses, 'flowRemainCount')
	const needCountAvg = calcProcessFieldAverage(checkedProcesses, 'needCount')
	if (hasUserInput) {
		// 用户自定义过派工数量：校验其不能超过待派数平均，超限拒绝提交并提示（不纠正数值，需回派工设置修改）
		dispatchCount = parseFloat(rawUserInput)
		if (dispatchCount > needCountAvg) {
			uni.showToast({ title: `派工数量不能超过待派数 ${needCountAvg}，请到派工设置修改`, icon: 'none' })
			return
		}
	} else {
		// 用户未自定义数量时：默认值先取流转剩余平均，流转剩余为 0/空 时再取待派数平均
		dispatchCount = flowRemainAvg > 0 ? flowRemainAvg : needCountAvg
		// 流转剩余与待派数均无有效值：没有可默认派工的数量，禁止提交（需先到派工设置自定义数量）
		if (dispatchCount <= 0) {
			uni.showToast({ title: '流转剩余和待派数均无有效数量，请到派工设置填写派工数量', icon: 'none' })
			return
		}
	}
	// 完成数量：取关联工序的 finishCount 平均值
	if (pdRows.length > 0) {
		const allRelatedProcessRowids = new Set()
		pdRows.forEach(item => {
			extractRelationSids(item[PRE_DISPATCH_FIELD_MAP.processDetail]).forEach(sid => allRelatedProcessRowids.add(sid))
		})
		if (allRelatedProcessRowids.size > 0) {
			const processFinishVals = processList.value
				.filter(p => allRelatedProcessRowids.has(p.rowid))
				.map(p => parseFloat(p.finishCount) || 0)
			if (processFinishVals.length > 0) {
				finishCount = Math.round(processFinishVals.reduce((a, b) => a + b, 0) / processFinishVals.length)
			}
		}
	} else if (checkedProcesses.length > 0) {
		const processFinishVals = checkedProcesses.map(p => parseFloat(p.finishCount) || 0)
		if (processFinishVals.length > 0) {
			finishCount = Math.round(processFinishVals.reduce((a, b) => a + b, 0) / processFinishVals.length)
		}
	}

	try {
		uni.showLoading({ title: '提交中...' })
		await http.post(PRE_DISPATCH_PROCESS_CONFIRM_URL, {
			hasPreDispatchRowids,
			noPreDispatchRowids,
			noProcessPreDispatchRowid,
			dispatchDate,
			dispatchCount,
			finishCount
		})
		uni.hideLoading()
		uni.showToast({ title: '提交成功', icon: 'success' })

		// 提交后先轮询等待后端工作流数据到位（最长约15秒），再刷新页面。
		// 仅当派工日期与顶部筛选日期一致时才等待：等待轮询内部按顶部日期过滤预派工，
		// 跨日期派工（派工日期 ≠ 顶部日期）查不到该批预派工，等待必然超时，直接走下方整页刷新
		const product = productList.value.find(item => item.uniqueKey === productRowid)
		const selectedDispatchDate = productDispatchDates.value[productRowid]
		// 派工日期与顶部筛选日期是否一致：一致才走"等待后局部刷新工序"，不一致直接整页刷新
		const isSameDate = !selectedDispatchDate || selectedDispatchDate === filterDate.value

		if (product && isSameDate) {
			const checkedRowids = checkedProcesses.map(p => p.rowid)
			const isStretchWorkshop = loginWorkshop.value === '拉伸车间'
			// 拉伸车间 + 老工序：工序需先生成预派工记录，等预派工关联完成后再刷新
			const hasOldProcess = checkedProcesses.some(p => !p.isNewProcess)
			const waited = isStretchWorkshop && hasOldProcess
				? await waitForPreDispatchAssociation(product, checkedRowids, dispatchCount)
				: await waitForPreDispatchDailyWage(product, checkedRowids, dispatchCount)
			if (!waited) {
				console.warn('等待派工数据到位超时，继续刷新', { productRowid, checkedRowids, dispatchCount })
			}
		}

		if (product) {
			if (isSameDate) {
				// 派工日期与顶部日期一致：等待数据到位后，清缓存重载该产品工序（保留勾选状态）
				// 保存当前勾选状态
				const savedCheckedRowids = checkedProcesses.map(p => p.rowid)
				loadedProductIds.value = loadedProductIds.value.filter(id => id !== productRowid)
				processList.value = processList.value.filter(p => p.productRowid !== productRowid)
				await loadProductProcesses(product)
				// 恢复勾选状态
				savedCheckedRowids.forEach(rowid => {
					if (!selectedProcessIds.value.includes(rowid)) {
						selectedProcessIds.value.push(rowid)
					}
				})
			} else {
				// 跨日期派工：顶部日期下查不到该批预派工，此刻重载只会把"空员工/空数量"写入工序缓存，
				// 导致切到派工日期后打开工序列表仍显示脏数据。直接清掉该产品工序缓存，
				// 切换到派工日期后由 handleProductClick 重新触发加载（按正确日期拉取）
				loadedProductIds.value = loadedProductIds.value.filter(id => id !== productRowid)
				processList.value = processList.value.filter(p => p.productRowid !== productRowid)
			}
		}
		// 本次派工设置已使用完毕：清除该产品在"该派工日期"下保存的数量及目标日期，
		// 避免同一产品后续再次点"确定"时（例如还有剩余行需派工）沿用本次旧数量/旧日期
		delete productDispatchCounts.value[getDispatchCountKey(productRowid, dispatchDate)]
		if (productDispatchDates.value[productRowid] === dispatchDate) {
			delete productDispatchDates.value[productRowid]
		}
		// 刷新员工数据
		loadWorkshopEmployees()
		loadEmployeeDispatchSummary()

		// 派工设置日期与顶部日期不一致时：后端异步把预派工迁移到派工日期，
		// 立即整页刷新会拉得太早（产品仍在当前日期列表）。轮询等待该产品从当前列表消失，
		// 期间每轮静默重拉列表；工序缓存已在上面清除，切到派工日期后由 handleProductClick 按正确日期重新加载
		if (!isSameDate) {
			// 产品将迁移到派工日期，等其从当前筛选日期列表消失：等待时长与确认派工策略一致，
			// 基础 3 秒，每勾选 1 条工序增加 0.5 秒，墙钟最多 5 秒（pollUntil 内部统一收口）
			const waitMs = Math.min(3000 + checkedProcesses.length * 500, 5000)
			const removed = await pollUntil({
				query: () => loadProducts(true, true),
				maxWaitMs: waitMs,
				isDone: () => !productList.value.some(p => p.uniqueKey === productRowid)
			})
			if (!removed) {
				console.warn('等待产品从当前日期列表移除超时，产品仍在列表中', { productRowid })
			}
		}
	} catch (e) {
		uni.hideLoading()
		console.error('工序列表确定提交失败:', e)
		uni.showToast({ title: '提交失败', icon: 'none' })
	}
}

const doConfirmDispatch = async () => {
	if (isConfirmDispatching.value) return
	isConfirmDispatching.value = true
	showConfirmDispatchModal.value = false
	// 期望的最终预派工条数 = 初始预派工总条数 - 本次提交中"命中当前列表"的条数。
	// 仅命中列表的行会从当前筛选列表移除；服务端兜底查到的行尚未装配进列表，不影响列表条数变化
	const expectedPreDispatchCount = initialPreDispatchCountForConfirm.value - confirmListAffectedCount.value
	// 根据确认数量动态调整等待时长：基础 3 秒，每多 1 条增加 0.5 秒，墙钟最多 5 秒
	const waitMs = Math.min(3000 + confirmDispatchCount.value * 500, 5000)

	try {
		uni.showLoading({ title: '确认中...' })
		await http.post(PRE_DISPATCH_CONFIRM_URL, {
			rowids: [...new Set(confirmDispatchRowids.value)],
			dispatchType: dispatchTypeFilterValue.value
		})
		uni.hideLoading()
		uni.showToast({ title: '确认派工成功', icon: 'success' })

		// 轮询等待预派工条数匹配后刷新（墙钟最多 waitMs，命中即停）
		uni.showLoading({ title: '刷新中...', mask: true })
		const found = await pollUntil({
			query: () => loadProducts(true, true),
			maxWaitMs: waitMs,
			isDone: () => {
				const currentCount = productList.value.reduce(
					(sum, item) => sum + (item.preDispatchRowids?.length || 0),
					0
				)
				return currentCount === expectedPreDispatchCount
			}
		})

		uni.hideLoading()
		// 无论是否轮询到，都用静默刷新确保数据最新（与轮询期间保持一致，避免结尾突然弹 loading 闪烁）
		await withTimeout(loadProducts(true, true), POLL_QUERY_TIMEOUT).catch(() => {})
		loadEmployeeDispatchSummary()
		loadWorkshopEmployees()
		// 清理已失效的工序勾选：产品列表刷新后，勾选状态里残留的工序 rowid 可能已不存在，避免影响后续操作判定
		const validProcessRowids = new Set(processList.value.map(p => p.rowid))
		selectedProcessIds.value = selectedProcessIds.value.filter(rowid => validProcessRowids.has(rowid))
		if (!found) {
			const currentCount = productList.value.reduce(
				(sum, item) => sum + (item.preDispatchRowids?.length || 0),
				0
			)
			console.warn('确认派工后轮询未匹配到预期数量，当前:', currentCount, '预期:', expectedPreDispatchCount)
		}
	} catch (e) {
		uni.hideLoading()
		console.error('确认派工失败:', e)
		uni.showToast({ title: '确认派工失败', icon: 'none' })
	} finally {
		isConfirmDispatching.value = false
	}
}

const handleRefresh = () => {
	refreshProductsAndProcesses(false)
}

// 产品列表加载版本号：后发起的加载拥有更高版本，先发起但晚返回的结果直接丢弃，
// 防止轮询/下拉刷新/onShow 等并发刷新时“旧请求晚到”覆盖新数据
let loadProductsSeq = 0
const loadProducts = async (reset = true, forceSilent = false) => {
	const seq = ++loadProductsSeq
	// 静默刷新（轮询/兜底）不切换 loadingProducts，避免左侧空态占位「暂无产品/暂无工序」在轮询期间反复闪烁；
	// 顶层 loading 由调用方的外层 uni.showLoading 提供。
	if (!forceSilent) {
		loadingProducts.value = true
	}
	try {
		const filters = []
		filters.push({
			controlId: '6a1e49c427514927ff33ccf5',
			dataType: 11,
			spliceType: 1,
			filterType: 2,
			values: ['未派工']
		})
		if (loginWorkshop.value) {
			filters.push({
				controlId: '6a1e4c1427514927ff33cda4',
				dataType: 11,
				spliceType: 1,
				filterType: 2,
				values: [loginWorkshop.value]
			})
		}
		// 派工类型筛选（正常派工/返工派工），与顶部正常/返工下拉联动
		filters.push({
			controlId: PRE_DISPATCH_FIELD_MAP.dispatchType,
			dataType: 30,
			spliceType: 1,
			filterType: 2,
			values: [dispatchTypeFilterValue.value]
		})
		if (filterOrderCode.value.trim()) {
			filters.push({
				controlId: PRE_DISPATCH_FIELD_MAP.pureOrderNo,
				dataType: 11,
				spliceType: 1,
				filterType: 1,
				values: [filterOrderCode.value.trim()]
			})
		}
		if (filterProductName.value.trim()) {
			filters.push({
				controlId: PRE_DISPATCH_FIELD_MAP.productName,
				dataType: 11,
				spliceType: 1,
				filterType: 1,
				values: [filterProductName.value.trim()]
			})
		}

		// 按派工日期在接口层过滤（不再拉全量后前端筛），构造器见 utils/dateFilter.js
		const dateFilter = buildDateEnumFilter({
			controlId: PRE_DISPATCH_FIELD_MAP.dispatchDate,
			date: filterDate.value
		})
		if (dateFilter) filters.push(dateFilter)

		// 分页循环拉取"未派工"记录，每页 100 条，最多 10 页（1000 条）兜底，防止后端 total 值偏大时死循环
		let raw = []
		let pageNum = 1
		const pageSize = 100
		const MAX_PAGES = 10
		let hasMore = true
		while (hasMore && pageNum <= MAX_PAGES) {
			const res = await callWorkflowListAPIPaged({
				worksheetId: PRE_DISPATCH_WORKSHEET_ID,
				filters,
				pageSize,
				pageNum,
				// 仅首页沿用原 loading 行为，后续页静默请求；forceSilent 为 true 时全部静默
				silent: forceSilent || (pageNum === 1 ? !reset : true)
			})
			const rows = Array.isArray(res?.data) ? res.data : []
			raw.push(...rows)
			hasMore = rows.length === pageSize && raw.length < (res?.total || 0)
			pageNum++
		}

		let mapped = raw.map(item => ({ ...mapPreDispatchRow(item), reworkProgress: '' }))

		if (filterCraft.value.trim()) {
			const keyword = filterCraft.value.trim().toLowerCase()
			mapped = mapped.filter(item => item.craft.toLowerCase().includes(keyword))
		}
		if (filterInnerPaint.value.trim()) {
			const keyword = filterInnerPaint.value.trim().toLowerCase()
			mapped = mapped.filter(item => item.innerPaint.toLowerCase().includes(keyword))
		}
		if (filterPolish.value.trim()) {
			const keyword = filterPolish.value.trim().toLowerCase()
			mapped = mapped.filter(item => item.polish.toLowerCase().includes(keyword))
		}
		if (filterGuokou.value.trim()) {
			const keyword = filterGuokou.value.trim().toLowerCase()
			mapped = mapped.filter(item => item.guokou.toLowerCase().includes(keyword))
		}

		const groupedMap = {}
		mapped.forEach((item) => {
			const orderNo = String(item.orderNo || '').trim()
			const productionCode = String(item.productionCode || '').trim()
			const displayName = String(item.productNameNew || item.productName || '').trim()

			// 以生产编号作为产品唯一键核心；无编号时回退到订单+产品名称
			const key = productionCode
				? `${orderNo}|${productionCode}`
				: `${orderNo}|${displayName || item.rowid || ''}`

			if (!groupedMap[key]) {
				groupedMap[key] = {
					...item,
					orderNo,
					productionCode,
					productNameNew: item.productNameNew || item.productName || '',
					suiteProductName: item.suiteProductName || '',
					uniqueKey: key,
					preDispatchRowids: []
				}
			}
			groupedMap[key].preDispatchRowids.push(item.rowid)

			// 先遇到的记录产品名/套装名为空时，用后续非空的记录补全显示
			if (!groupedMap[key].productNameNew && item.productNameNew) {
				groupedMap[key].productNameNew = item.productNameNew
			}
			if (!groupedMap[key].suiteProductName && item.suiteProductName) {
				groupedMap[key].suiteProductName = item.suiteProductName
			}
		})
		// 记录刷新前的订单集合与收起状态：本次刷新仅让新出现的订单默认收起，
		// 其余保留用户刷新前展开/收起状态，避免轮询静默刷新时左侧列表整体跳动闪烁
		const prevOrderNos = new Set(productList.value.map((p) => p.orderNo || '未分类'))
		const prevCollapsedOrders = new Set(collapsedOrderIds.value)

		// 版本号守卫：期间已有更新的加载发起，本次结果已过期，直接丢弃避免旧数据覆盖
		if (seq !== loadProductsSeq) {
			return
		}

		productList.value = Object.values(groupedMap).sort((a, b) => {
			// 优先按交货日期排序
			if (!a.productDeliveryDate) return 1
			if (!b.productDeliveryDate) return -1
			const dateCompare = a.productDeliveryDate.localeCompare(b.productDeliveryDate)
			if (dateCompare !== 0) return dateCompare
			// 交货日期相同时，按 rowid 字典序排序
			const aId = a.rowid || ''
			const bId = b.rowid || ''
			return aId.localeCompare(bId)
		})
		// 产品列表默认收起：新出现的订单默认收起，其余订单沿用用户当前的展开/收起状态
		const currentOrderNos = [...new Set(productList.value.map((p) => p.orderNo || '未分类'))]
		collapsedOrderIds.value = currentOrderNos.filter((orderNo) => {
			if (prevOrderNos.has(orderNo)) return prevCollapsedOrders.has(orderNo)
			return true
		})
		// 记录产品列表的排列顺序（使用 uniqueKey）
		productOrderMap.value = new Map()
		productList.value.forEach((product, index) => {
			productOrderMap.value.set(product.uniqueKey, index)
		})
		// 产品列表刷新后，清理列表中已不存在的选中项，避免标题计数异常（如列表为空仍显示 (2/0)）
		selectedProductIds.value = selectedProductIds.value.filter(id => productList.value.some(p => p.uniqueKey === id))

		// 返工模式：工序排产明细上没有返工进度字段，按钮显隐需要排产计划值，
		// 这里按排产编号批量反查后回填到产品分组上，回填完成由响应式更新按钮显隐，不阻塞首屏
		if (dispatchTypeFilter.value === '返工') {
			// 工序可能尚未加载或尚未带出排产编号，因此同时收集预派工记录上的编号，
			// 确保产品分组能尽快回填返工进度并控制合并工序按钮显隐。
			const processScheduleCodes = processList.value
				.map(p => String(p.scheduleCode || '').trim())
				.filter(Boolean)
			const productScheduleCodes = productList.value
				.map(p => String(p.planScheduleCode || '').trim())
				.filter(Boolean)
			const codes = [...new Set([...processScheduleCodes, ...productScheduleCodes])]
			if (codes.length > 0) {
				void fillProductsReworkProgress(codes)
			}
		}
	} catch (e) {
		if (seq !== loadProductsSeq) return
		console.error('加载产品失败:', e)
		uni.showToast({ title: '加载失败', icon: 'none' })
	} finally {
		// 只有最新一次加载才负责复位 loading，避免旧请求晚返回提前关掉新请求的 loading。
		// 静默刷新不接管 loading 状态，防止轮询期间外层 loading 被人为关掉。
		if (seq === loadProductsSeq) {
			scheduleReworkPlanCountRefresh()
			if (!forceSilent) {
				loadingProducts.value = false
			}
		}
	}
}

const handleProductClick = (product) => {
	if (!product || !product.uniqueKey) return
	const idx = selectedProductIds.value.indexOf(product.uniqueKey)
	if (idx >= 0) {
		selectedProductIds.value.splice(idx, 1)
	} else {
		selectedProductIds.value.push(product.uniqueKey)
		// 正常模式点击产品打开工序列表时同步刷新返工提醒
		if (dispatchTypeFilter.value === '正常') {
			loadNormalReworkPlanMap([product.productionCode])
		}
		// 手动点击非快捷入口产品时恢复默认返工工序口径
		if (focusedReworkProductKey.value && focusedReworkProductKey.value !== product.uniqueKey) {
			focusedReworkProductKey.value = ''
			focusedReworkScheduleCode.value = ''
		}
		loadProductProcesses(product)
	}
}

// 取工序集合中某数量字段大于 0 的平均值；无有效值时返回 0（字段为空或全为 0 视为无该数据）
// 用于派工设置弹窗展示字段（生产数量/前道流转/流转剩余/待派数/完成数量），并作为派工数量默认值口径（流转剩余优先，待派数次之）
const calcProcessFieldAverage = (processes, field) => {
	const vals = processes.map(p => parseFloat(p[field]) || 0).filter(v => v > 0)
	if (vals.length === 0) return 0
	return Math.round(vals.reduce((a, b) => a + b, 0) / vals.length)
}

// 根据 productRowid 打开派工设置弹窗
const openDispatchModalFromRowid = async (productRowid) => {
	const product = productList.value.find(p => p.uniqueKey === productRowid)
	if (!product) return
	if (!isDispatchEnabled(productRowid)) {
		uni.showToast({ title: '请先勾选工序', icon: 'none' })
		return
	}
	await openDispatchModal(product)
}

const openDispatchModal = async (product) => {
	if (!product || !product.uniqueKey) return

	// 如果该产品的工序还没加载，先加载工序数据
	const existingProcesses = processList.value.filter(p => p.productRowid === product.uniqueKey)
	if (existingProcesses.length === 0 && !loadedProductIds.value.includes(product.uniqueKey)) {
		await loadProductProcesses(product)
	}

	dispatchModalProduct.value = product
	dispatchModalDate.value = productDispatchDates.value[product.uniqueKey] || filterDate.value
	dispatchModalInput.value = productDispatchCounts.value[getDispatchCountKey(product.uniqueKey, dispatchModalDate.value)] || ''

	// 获取该产品下的所有工序
	const productProcesses = processList.value.filter(p => p.productRowid === product.uniqueKey)
	// 有预派工关联的工序
	const associatedProcesses = productProcesses.filter(p => p.preDispatchRowid)
	// 有预派工rowids
	const pdRowids = [...new Set(associatedProcesses.map(p => p.preDispatchRowid).filter(Boolean))]
	// 勾选工序：新增字段（前道流转/流转剩余）与默认派工数量的均值口径均基于勾选工序
	const checkedProcesses = productProcesses.filter(p => selectedProcessIds.value.includes(p.rowid))

	// 计算完成数量（与可派数量逻辑独立），跳过为0的数据
	let finishCount = 0
	if (pdRowids.length > 0 && associatedProcesses.length > 0) {
		const finishVals = associatedProcesses.map(p => parseFloat(p.finishCount) || 0).filter(v => v > 0)
		if (finishVals.length > 0) finishCount = Math.round(finishVals.reduce((a, b) => a + b, 0) / finishVals.length)
	} else {
		if (checkedProcesses.length > 0) {
			const finishVals = checkedProcesses.map(p => parseFloat(p.finishCount) || 0).filter(v => v > 0)
			if (finishVals.length > 0) finishCount = Math.round(finishVals.reduce((a, b) => a + b, 0) / finishVals.length)
		}
	}

	// 新增展示字段：前道流转 / 流转剩余 / 待派数 / 生产数量 = 勾选工序的平均值（跳过0）
	const preFlowAvg = calcProcessFieldAverage(checkedProcesses, 'preFlowCount')
	const flowRemainAvg = calcProcessFieldAverage(checkedProcesses, 'flowRemainCount')
	const needCountAvg = calcProcessFieldAverage(checkedProcesses, 'needCount')
	const productionAvg = calcProcessFieldAverage(checkedProcesses, 'allcount')

	dispatchModalProductionCount.value = productionAvg
	dispatchModalFinishCount.value = finishCount
	dispatchModalPreFlowCount.value = preFlowAvg
	dispatchModalFlowRemainCount.value = flowRemainAvg
	dispatchModalNeedCount.value = needCountAvg

	showDispatchModal.value = true
}

const closeDispatchModal = () => {
	showDispatchModal.value = false
	dispatchModalProduct.value = null
	dispatchModalInput.value = ''
}

const onDispatchModalDateChange = (e) => {
	const newDate = e.detail.value
	// 硬性限制：派工设置日期不允许晚于明天（过去日期/今天/明天可选），拦截超限选择并保持原日期不变
	if (!isAllowedDispatchDate(newDate)) {
		uni.showToast({ title: '派工日期不能晚于明天', icon: 'none' })
		return
	}
	dispatchModalDate.value = newDate
}

// 派工数量输入处理（不做数值纠正，保留用户原样输入）：
// 受控输入（:value + @input）的唯一同步入口，先原样同步进模型（工时/保存口径一致）；
// 输入正数超过待派数时立即提示，此时弹窗"确认"按钮置灰禁用（dispatchModalQtyInvalid），禁止保存
const onDispatchModalInputChange = (e) => {
	const raw = e.detail.value
	dispatchModalInput.value = raw

	const needCount = dispatchModalNeedCount.value
	const num = parseFloat(raw)
	if (isNaN(num) || num <= 0) return
	if (num > needCount) {
		uni.showToast({ title: `派工数量不能超过待派数 ${needCount}`, icon: 'none' })
	}
}

const saveDispatchModal = () => {
	if (!dispatchModalProduct.value) return

	const productKey = dispatchModalProduct.value.uniqueKey
	const date = dispatchModalDate.value
	const val = dispatchModalInput.value.trim()
	const num = parseFloat(val)

	// 输入为空或为 0 表示"不自定义派工数量"：清除该日期已保存的数量，
	// 提交时按默认口径计算（先取流转剩余平均，流转剩余为 0/空 时再取待派数平均，与工序列表"确定"一致），日期仍按所选日期派工
	if (val === '' || num === 0) {
		productDispatchDates.value[productKey] = date
		delete productDispatchCounts.value[getDispatchCountKey(productKey, date)]
		closeDispatchModal()
		return
	}

	if (isNaN(num) || num < 0) {
		uni.showToast({ title: '请输入有效的非负派工数量', icon: 'none' })
		return
	}

	// 数量超过待派数：不允许保存（弹窗"确认"按钮已置灰，此处兜底提示，不纠正用户输入的数值）
	if (dispatchModalQtyInvalid.value) {
		uni.showToast({ title: `派工数量不能超过待派数 ${dispatchModalNeedCount.value}`, icon: 'none' })
		return
	}

	// 数量按「产品 + 派工日期」维度保存，避免跨日期串用旧数量
	productDispatchDates.value[productKey] = date
	productDispatchCounts.value[getDispatchCountKey(productKey, date)] = String(num)
	closeDispatchModal()
}

const loadAssociatedProcessDetails = async (product, statusFilter = '未派工') => {
	try {
		// 按生产单号查询预派工记录，避免 product.preDispatchRowids 过期导致员工信息不刷新；
		// 派工日期直接作为接口筛选条件（DateEnum(17)，构造器见 utils/dateFilter.js）下推，不再拉全量后本地过滤
		const filters = [{
			controlId: PRE_DISPATCH_FIELD_MAP.productionCode,
			dataType: 30,
			spliceType: 1,
			filterType: 2,
			values: [product.productionCode]
		}]
		const dateFilter = buildDateEnumFilter({
			controlId: PRE_DISPATCH_FIELD_MAP.dispatchDate,
			date: filterDate.value
		})
		if (dateFilter) filters.push(dateFilter)
		// 派工类型与顶部正常/返工下拉联动：关联的员工信息只取当前类型下的预派工行，
		// 避免正常/返工的预派工互相串员工
		filters.push({
			controlId: PRE_DISPATCH_FIELD_MAP.dispatchType,
			dataType: 30,
			spliceType: 1,
			filterType: 2,
			values: [dispatchTypeFilterValue.value]
		})

		const res = await callWorkflowListAll({
			worksheetId: PRE_DISPATCH_WORKSHEET_ID,
			filters,
			silent: true
		}, 100)
		let preDispatchRows = Array.isArray(res?.data) ? res.data : []
		// 工序列表只关联状态为未派工的预派工
		if (statusFilter) {
			preDispatchRows = preDispatchRows.filter(item => {
				const status = formatFieldValue(item[PRE_DISPATCH_FIELD_MAP.status])
				return status === statusFilter
			})
		}
		// 收集所有预派工关联的当日工资 rowid，一次性查询建立 工资rowid -> 员工名 映射
		const dailyWageRowids = new Set()
		preDispatchRows.forEach((item) => {
			const sids = extractRelationSids(item[PRE_DISPATCH_FIELD_MAP.dailyWage])
			sids.forEach((sid) => dailyWageRowids.add(sid))
		})
		const dailyWageMap = new Map()
		if (dailyWageRowids.size > 0) {
			const dwRes = await callWorkflowListAll({
				worksheetId: DAILY_WAGE_WORKSHEET_ID,
				filters: [{
					controlId: 'rowid',
					dataType: 30,
					spliceType: 1,
					filterType: 2,
					values: [...dailyWageRowids]
				}],
				silent: true
			}, 100)
			const dwRows = Array.isArray(dwRes?.data) ? dwRes.data : []
			dwRows.forEach((item) => {
				if (item.rowid) {
					dailyWageMap.set(item.rowid, formatFieldValue(item[DAILY_WAGE_EMPLOYEE_NAME_FIELD]) || '-')
				}
			})
		}
		// 业务规则：同一生产单号 + 工序 + 派工日期 只应存在一条预派工。
		// 后端历史数据可能产生重复（根因待排查），同工序多条记录时保留"信息最完整"的一条作为权威记录
		// （有员工 > 有派工数量 > rowid 最早，与 filterFirstPreDispatchPerProcess 口径保持一致），
		// 展示、修改派工数量、修改员工均针对此条，避免数据"看起来没生效"。
		const authoritativeRows = filterFirstPreDispatchPerProcess(preDispatchRows)
		const authoritativeRowids = new Set(authoritativeRows.map((item) => item.rowid))
		// 调试用：检测到同工序关联多条预派工时输出被忽略的 rowid，便于后端定位重复来源
		const firstPdRowidByProcess = new Map()
		authoritativeRows.forEach((item) => {
			extractRelationSids(item[PRE_DISPATCH_FIELD_MAP.processDetail]).forEach((sid) => {
				if (!firstPdRowidByProcess.has(sid)) firstPdRowidByProcess.set(sid, item.rowid)
			})
		})
		preDispatchRows.forEach((item) => {
			if (authoritativeRowids.has(item.rowid)) return
			extractRelationSids(item[PRE_DISPATCH_FIELD_MAP.processDetail]).forEach((sid) => {
				const kept = firstPdRowidByProcess.get(sid)
				if (kept && kept !== item.rowid) {
					console.warn(`[preDispatched] 工序 ${sid} 关联了多条预派工，已忽略 rowid=${item.rowid}（保留 rowid=${kept}）`)
				}
			})
		})

		// 每道工序只关联一条权威预派工；员工名直接取该权威预派工自身的当日工资，不再跨预派工合并
		const preDispatchRowidMap = new Map()  // 工序 rowid -> 权威预派工 rowid
		const processNamesMap = new Map()      // 工序 rowid -> 权威预派工的员工名数组
		authoritativeRows.forEach((item) => {
			const pdRowid = item.rowid
			const processSids = extractRelationSids(item[PRE_DISPATCH_FIELD_MAP.processDetail])
			const dailyWageSids = extractRelationSids(item[PRE_DISPATCH_FIELD_MAP.dailyWage])
			const names = dailyWageSids
				.map((sid) => dailyWageMap.get(sid))
				.filter((name) => name && name !== '-')
			processSids.forEach((sid) => {
				if (!preDispatchRowidMap.has(sid)) {
					preDispatchRowidMap.set(sid, pdRowid)
					processNamesMap.set(sid, names)
				}
			})
		})

		// 工艺岗位 / 岗位工序 / 派工数量 按权威预派工 rowid 索引
		const craftPositionMap = new Map()
		const positionProcessMap = new Map()
		const dispatchCountMap = new Map()
		authoritativeRows.forEach((item) => {
			const pdRowid = item.rowid
			const craftPositionId = formatFieldValue(item[PRE_DISPATCH_FIELD_MAP.craftPosition]) || ''
			// 尝试用工艺岗位字典转换 ID 为名称，找不到则留空
			const craftPositionName = craftPositionId ? (craftPositionDictMap.value.get(craftPositionId) || '') : ''
			craftPositionMap.set(pdRowid, craftPositionName)

			const positionProcessSids = extractRelationSids(item[PRE_DISPATCH_FIELD_MAP.positionProcess]) || []
			const positionProcessName = positionProcessSids
				.map((sid) => positionProcessDictMap.value.get(sid))
				.filter(Boolean)
				.join('、')
			positionProcessMap.set(pdRowid, positionProcessName)

			// 提取预派工的派工数量
			const dispatchCount = formatFieldValue(item[PRE_DISPATCH_FIELD_MAP.dispatchCount]) || 0
			dispatchCountMap.set(pdRowid, dispatchCount)
		})

		const resultMap = new Map()
		preDispatchRowidMap.forEach((pdRowid, sid) => {
			resultMap.set(sid, {
				employeeNames: processNamesMap.get(sid) || [],
				preDispatchRowid: pdRowid,
				craftPosition: craftPositionMap.get(pdRowid) || '',
				positionProcess: positionProcessMap.get(pdRowid) || '',
				dispatchCount: dispatchCountMap.get(pdRowid) || 0
			})
		})
		return resultMap
	} catch (e) {
		console.error('加载关联工序失败:', e)
		return new Map()
	}
}

/**
 * 预派工记录质量评分：已分配员工 +2 分、已有派工数量 +1 分。
 * 同工序关联多条预派工时（后端历史重复数据），优先保留"信息更完整"的那条作为权威记录。
 * @param {Object} row 预派工原始记录
 * @returns {Number} 质量分（0-3）
 */
const getPreDispatchRowScore = (row) => {
	let score = 0
	const dailyWageSids = extractRelationSids(row[PRE_DISPATCH_FIELD_MAP.dailyWage])
	if (dailyWageSids && dailyWageSids.length > 0) score += 2
	const count = parseFloat(formatFieldValue(row[PRE_DISPATCH_FIELD_MAP.dispatchCount]))
	if (!isNaN(count) && count > 0) score += 1
	return score
}

/**
 * 业务规则：同一生产单号 + 工序 + 派工日期 只应存在一条预派工。
 * 后端历史数据可能产生重复（根因待排查），同工序多条记录时按
 * "有员工 > 有派工数量 > rowid 最早" 选择权威记录：仅按 rowid 取最早一条时，
 * 若最早那条还没分配员工而重复行其实已具备员工/数量，会导致"明明有可派工数据却提示没有"。
 * 没有工序关联的预派工（如产品级兜底预派工）始终保留，不参与按工序去重。
 * @param {Array} preDispatchRows 预派工记录数组
 * @returns {Array} 过滤后的预派工记录数组（每道工序最多保留一条）
 */
const filterFirstPreDispatchPerProcess = (preDispatchRows) => {
	if (!Array.isArray(preDispatchRows) || preDispatchRows.length === 0) return []
	// 按 rowid 升序处理，质量分相同时保留最早创建的一条
	const sorted = [...preDispatchRows].sort((a, b) =>
		String(a.rowid || '').localeCompare(String(b.rowid || ''))
	)
	const bestByProcess = new Map() // 工序 rowid -> 当前最优预派工 { rowid, score }
	sorted.forEach((item) => {
		const score = getPreDispatchRowScore(item)
		extractRelationSids(item[PRE_DISPATCH_FIELD_MAP.processDetail]).forEach((sid) => {
			const best = bestByProcess.get(sid)
			if (!best || best.score < score) {
				bestByProcess.set(sid, { rowid: item.rowid, score })
			}
		})
	})
	const bestRowids = new Set()
	bestByProcess.forEach((best) => bestRowids.add(best.rowid))
	return sorted.filter((item) => {
		const sids = extractRelationSids(item[PRE_DISPATCH_FIELD_MAP.processDetail])
		if (sids.length === 0) {
			// 无工序关联的预派工（产品级兜底）始终保留
			return true
		}
		return bestRowids.has(item.rowid)
	})
}

/**
 * 轮询等待已勾选的工序都关联上预派工及当日工资记录。
 * 当所有 checkedProcessRowids 都能查到 employeeNames 时返回 true，否则超时后返回 false。
 * 统一走 pollUntil：墙钟最多 5 秒、单轮查询按剩余预算收缩、查询失败自动重试、命中即停。
 */
const waitForPreDispatchDailyWage = async (product, checkedProcessRowids, targetDispatchCount) => {
	if (!checkedProcessRowids || checkedProcessRowids.length === 0) return true
	return pollUntil({
		query: () => loadAssociatedProcessDetails(product),
		isDone: (associatedMap = new Map()) => {
			return checkedProcessRowids.every(rowid => {
				const info = associatedMap.get(rowid)
				if (!info) return false
				// 员工为空时按原逻辑等待员工匹配完成
				if (!info.employeeNames || info.employeeNames.length === 0) return false
				// 员工已存在时，还要等待派工数量更新到提交值
				if (targetDispatchCount !== undefined) {
					return parseFloat(info.dispatchCount) === parseFloat(targetDispatchCount)
				}
				return true
			})
		}
	})
}

/**
 * 轮询等待单个预派工记录的员工信息更新完成。
 * 通过比对 dailyWage 中的员工 ID 与目标员工 ID 是否一致来判断是否更新完成。
 * 统一走 pollUntil：墙钟最多 5 秒、单轮查询按剩余预算收缩、查询失败自动重试、命中即停。
 */
const waitForPreDispatchEmployeeUpdate = async (preDispatchRowid, targetEmployeeIds) => {
	return pollUntil({
		query: () => callWorkflowListAll({
			worksheetId: PRE_DISPATCH_WORKSHEET_ID,
			filters: [{
				controlId: 'rowid',
				dataType: 30,
				spliceType: 1,
				filterType: 1,
				values: [preDispatchRowid]
			}],
			silent: true
		}, 10),
		isDone: (res) => {
			const rows = Array.isArray(res?.data) ? res.data : []
			const row = rows.find(item => item.rowid === preDispatchRowid)
			if (!row) return false
			// 获取 dailyWage 关联的员工 ID
			const sids = extractRelationSids(row[PRE_DISPATCH_FIELD_MAP.dailyWage])
			// 比对员工 ID 是否一致
			const targetSet = new Set(targetEmployeeIds)
			const sidSet = new Set(sids)
			return targetSet.size === sidSet.size && [...targetSet].every(id => sidSet.has(id))
		}
	})
}

/**
 * 轮询等待工序关联预派工记录完成。
 * 检查勾选的工序是否都关联了预派工（preDispatchRowid 不为空）。
 * 统一走 pollUntil：墙钟最多 5 秒、单轮查询按剩余预算收缩、查询失败自动重试、命中即停。
 */
const waitForPreDispatchAssociation = async (product, checkedProcessRowids, targetDispatchCount) => {
	return pollUntil({
		query: () => loadAssociatedProcessDetails(product),
		isDone: (associatedMap = new Map()) => {
			return checkedProcessRowids.every(rowid => {
				const info = associatedMap.get(rowid)
				// 还没绑定预派工时，先等预派工关联完成
				if (!info || !info.preDispatchRowid || info.preDispatchRowid.length === 0) return false
				// 已经绑定预派工后，等待派工数量更新到提交值
				if (targetDispatchCount !== undefined) {
					return parseFloat(info.dispatchCount) === parseFloat(targetDispatchCount)
				}
				return true
			})
		}
	})
}

const loadProductProcesses = async (product) => {
	if (!product || !product.uniqueKey) return
	// 已在加载中或已加载完成的产品不再触发，防止连点/网络抖动导致重复请求
	if (loadedProductIds.value.includes(product.uniqueKey)) return
	const productionCode = product.productionCode
	if (!productionCode) return

	// 先标记为已加载，阻止并发请求；加载失败时会移除标记
	loadedProductIds.value.push(product.uniqueKey)

	// 返工模式不能直接筛「派工类型=返工派工」：新建返工计划后尚未派工的工序，
	// 派工类型仍为空会被漏掉。这里优先使用预派工记录上的排产编号，
	// 再按「登录车间 + 排产类型=返工排产 + 生产编号」反查，覆盖同一生产编号的多个返工计划。
	let reworkScheduleCodes = [
		...new Set([String(product.planScheduleCode || '').trim()].filter(Boolean))
	]
	if (dispatchTypeFilter.value === '返工' && focusedReworkProductKey.value === product.uniqueKey && focusedReworkScheduleCode.value) {
		reworkScheduleCodes = [focusedReworkScheduleCode.value]
	} else if (dispatchTypeFilter.value === '返工') {
		try {
			const planRes = await callWorkflowListAll({
				worksheetId: SCHEDULE_PLAN_WORKSHEET_ID,
				filters: [
					{
						controlId: SCHEDULE_PLAN_FIELD_MAP.workshop,
						dataType: 30,
						spliceType: 1,
						filterType: 2,
						values: [loginWorkshop.value]
					},
					{
						controlId: SCHEDULE_PLAN_FIELD_MAP.scheduleType,
						dataType: 30,
						spliceType: 1,
						filterType: 2,
						values: ['返工排产']
					},
					{
						controlId: SCHEDULE_PLAN_FIELD_MAP.productionCode,
						dataType: 30,
						spliceType: 1,
						filterType: 2,
						values: [productionCode]
					}
				],
				silent: true
			}, 100)
			const planCodes = (Array.isArray(planRes?.data) ? planRes.data : [])
				.map(row => formatFieldValue(row[SCHEDULE_PLAN_FIELD_MAP.scheduleCode]))
				.filter(Boolean)
			reworkScheduleCodes = [...new Set([...reworkScheduleCodes, ...planCodes])]
		} catch (e) {
			console.error('查询返工排产计划编号失败:', e)
		}
	}

	// 记录当前产品的旧工序 rowid，刷新后只清理该产品的选中状态，不影响其他产品
	const oldProductProcessRowids = new Set(
		processList.value.filter(p => p.productRowid === product.uniqueKey).map(p => p.rowid)
	)

	try {
		const associatedMap = await loadAssociatedProcessDetails(product)
		const associatedRowids = new Set(associatedMap.keys())
		const filters = [{
			controlId: '691d6160535b29cbd5c6c0a9',
			dataType: 30,
			spliceType: 1,
			// 生产编号必须精确匹配：模糊匹配会把编号存在包含关系的其他产品工序也查出来，
			// 导致工艺调整添加时把其他产品工序排产明细的 rowid 作为锚点传给后端
			filterType: 2,
			values: [productionCode]
		}]
		if (loginWorkshop.value) {
			filters.push({
				controlId: '669a6cae2503723eec1b49bb',
				dataType: 30,
				spliceType: 1,
				filterType: 2,
				values: [loginWorkshop.value]
			})
		}
		if (dispatchTypeFilter.value === '返工') {
			// 返工模式：按上面反查出的返工排产计划编号过滤工序。
			// 不用「派工类型=返工派工」筛选——返工工序在首次派工前派工类型仍为空会被漏掉
			filters.push({
				controlId: PROCESS_DETAIL_FIELD_MAP.scheduleCode,
				dataType: 30,
				spliceType: 1,
				filterType: 2,
				values: reworkScheduleCodes
			})
		} else {
			// 正常模式：与顶部正常/返工下拉联动，只取正常派工工序
			filters.push({
				controlId: PROCESS_DETAIL_FIELD_MAP.dispatchType,
				dataType: 30,
				spliceType: 1,
				filterType: 2,
				values: [dispatchTypeFilterValue.value]
			})
		}
		const res = await callWorkflowListAll({
			worksheetId: PROCESS_DETAIL_WORKSHEET_ID,
			filters,
			silent: true
		}, 100)
		const rows = Array.isArray(res?.data) ? res.data : []
		const sequenceList = rows
			.filter((item) => associatedRowids.has(item.rowid))
			.map((item) => parseFloat(formatFieldValue(item[PROCESS_DETAIL_FIELD_MAP.sequence])) || 0)
		const maxAssociatedSequence = sequenceList.length > 0 ? Math.max(...sequenceList) : -1
		const newProcesses = rows.map((item) => {
			const seq = parseFloat(formatFieldValue(item[PROCESS_DETAIL_FIELD_MAP.sequence])) || 0
			const isAssociated = associatedRowids.has(item.rowid)
			const associatedInfo = associatedMap.get(item.rowid) || { employeeNames: [], preDispatchRowid: '', craftPosition: '', positionProcess: '' }
			// 工序名称字段可能是关联到数据字典，提取字典 rowid 用于归类联动匹配
			const processDictRowids = extractRelationSids(item[PROCESS_DETAIL_FIELD_MAP.processName])
			// 新工序字段：值为 1 是新工序，0 是老工序
			const isNewProcess = formatFieldValue(item['6a758fd34239d5290f312518']) == '1'
			return {
				rowid: item.rowid || '',
				productRowid: product.uniqueKey,
				productionCode: product.productionCode || '',
				productName: product.productNameNew || product.productName || '-',
				sequence: formatFieldValue(item[PROCESS_DETAIL_FIELD_MAP.sequence]),
				processName: formatFieldValue(item[PROCESS_DETAIL_FIELD_MAP.processName]),
				processDictRowid: processDictRowids[0] || '',
				orderCount: formatFieldValue(item[PROCESS_DETAIL_FIELD_MAP.orderCount]) || 0,
				dailyOutput: formatFieldValue(item[PROCESS_DETAIL_FIELD_MAP.dailyOutput]) || 0,
				hourlyoutput: formatFieldValue(item[PROCESS_DETAIL_FIELD_MAP.hourlyoutput]) || 0,
				allcount: formatFieldValue(item[PROCESS_DETAIL_FIELD_MAP.allcount]) || 0,
				finishCount: formatFieldValue(item[PROCESS_DETAIL_FIELD_MAP.finishCount]) || 0,
				// 前道流转 / 流转剩余：派工设置弹窗展示与派工默认值均以流转剩余为准
				preFlowCount: formatFieldValue(item[PROCESS_DETAIL_FIELD_MAP.preFlow]) || 0,
				flowRemainCount: formatFieldValue(item[PROCESS_DETAIL_FIELD_MAP.flowRemain]) || 0,
				// 待派数：工序列表"待派数"列与派工设置弹窗展示取该字段
				needCount: formatFieldValue(item[PROCESS_DETAIL_FIELD_MAP.needCount]) || 0,
				isAssociated,
				isBeforeAssociated: !isAssociated && seq <= maxAssociatedSequence,
				isAfterAssociated: !isAssociated && seq > maxAssociatedSequence,
				employeeNames: associatedInfo.employeeNames,
				preDispatchRowid: associatedInfo.preDispatchRowid,
				craftPosition: associatedInfo.craftPosition,
				positionProcess: associatedInfo.positionProcess,
				isNewProcess,
				dispatchCount: associatedInfo.dispatchCount,
				dispatchType: formatFieldValue(item[PROCESS_DETAIL_FIELD_MAP.dispatchType]) || '',
				// 排产编号优先取工序行字段（主管已排产时带出）；
				// 为空时回退到当前预派工记录上的编号，保证未排产返工工序仍可发起合并/使用正常工序
				scheduleCode: formatFieldValue(item[PROCESS_DETAIL_FIELD_MAP.scheduleCode]) || product.planScheduleCode || '',
				// 问题描述：他表字段由排产计划带出，仅返工排产的行有值
				problemDescription: formatFieldValue(item[PROCESS_DETAIL_FIELD_MAP.problemDescription]) || ''
			}
		}).sort((a, b) => (parseFloat(a.sequence) || 0) - (parseFloat(b.sequence) || 0))
		// 先清除该产品已有的工序数据，避免重复点击或网络抖动导致同一工序重复渲染
		processList.value = processList.value.filter(p => p.productRowid !== product.uniqueKey)
		processList.value.push(...newProcesses)
		// 清理本产品工序的选中状态：仅移除“已不在当前工序列表中的旧工序”勾选，
		// 不影响其他产品的勾选
		const currentProcessRowids = new Set(newProcesses.map(p => p.rowid))
		const keptRowids = selectedProcessIds.value.filter(rowid => {
			return !oldProductProcessRowids.has(rowid) || currentProcessRowids.has(rowid)
		})
		// 工序 rowid 全局唯一，同一工序重复勾选永远无意义。历史 bug 会在选中集合
		// 残留同一工序的多份重复项（每次加载重复 push 累积），导致取消勾选时一次只删一条、
		// 要点很多次才能取消，这里统一去重只保留一份（对已残留的多份也一次性修正）
		selectedProcessIds.value = [...new Set(keptRowids)]
		// 对用户主动勾选过的关联工序做自动恢复：保留步骤已恢复了“仍存在的勾选”，
		// 这里补勾时需判重，避免每次加载都给同一工序重复 push 一份导致重复项累积
		newProcesses.forEach(p => {
			if (p.isAssociated && userCheckedProcessIds.value.has(p.rowid) &&
				!manuallyDeselectedProcessIds.value.has(p.rowid) &&
				!selectedProcessIds.value.includes(p.rowid)) {
				selectedProcessIds.value.push(p.rowid)
			}
		})
	} catch (e) {
		console.error('加载工序失败:', e)
		// 加载失败时移除已加载标记，否则失败后无法再次加载
		loadedProductIds.value = loadedProductIds.value.filter(id => id !== product.uniqueKey)
	}
}

const toggleProcessSelection = (process) => {
	if (!process.rowid) return
	const index = selectedProcessIds.value.indexOf(process.rowid)
	if (index > -1) {
		// 取消勾选：同一工序可能在历史 bug 下残留多份重复项，一次移除全部副本，
		// 否则（indexOf+splice 只删第一条）会出现“点一下没反应、要点很多下才能取消”的问题
		selectedProcessIds.value = selectedProcessIds.value.filter(rowid => rowid !== process.rowid)
		if (process.isAssociated) {
			manuallyDeselectedProcessIds.value.add(process.rowid)
		}
		// 归类联动：开关开启时才联动
		if (syncSelectEnabled.value) {
			autoDeselectRelatedProcesses(process)
		}
	} else {
		// 勾选前判重，避免并发/联动路径下同一工序被 push 多次
		if (!selectedProcessIds.value.includes(process.rowid)) {
			selectedProcessIds.value.push(process.rowid)
		}
		// 记录用户主动勾选，刷新时保留勾选状态
		userCheckedProcessIds.value.add(process.rowid)
		// 归类联动：开关开启时才联动
		if (syncSelectEnabled.value) {
			autoSelectRelatedProcesses(process)
		}
	}
}

// 根据工序归类自动取消勾选同类别工序
const autoDeselectRelatedProcesses = (process) => {
	if (!process.processName || !craftPositionMap.value || craftPositionMap.value.size === 0) return

	// 查找该工序所属的归类名称（使用前缀匹配）
	let craftPositionName = ''
	craftPositionMap.value.forEach((processNames, name) => {
		// 检查工序名称是否在归类的工序列表中，或者工序名称是否是某个归类工序的前缀
		if (processNames.includes(process.processName)) {
			craftPositionName = name
		} else {
			// 检查工序名称是否是归类工序的前缀
			for (const classifiedProcess of processNames) {
				if (classifiedProcess.startsWith(process.processName) || process.processName.startsWith(classifiedProcess)) {
					craftPositionName = name
					break
				}
			}
		}
	})

	if (!craftPositionName) return

	// 获取该归类下的所有工序名称
	const relatedProcessNames = craftPositionMap.value.get(craftPositionName) || []

	// 在当前已加载的产品工序中，找出同归类的工序并取消勾选
	processList.value.forEach(p => {
		if (p.rowid && p.productRowid === process.productRowid) {
			// 检查工序名称是否匹配
			const isMatch = relatedProcessNames.includes(p.processName) ||
				relatedProcessNames.some(cp => p.processName.startsWith(cp) || cp.startsWith(p.processName))
			if (isMatch) {
				// 一次移除全部重复项（与 toggleProcessSelection 取消逻辑一致）
				selectedProcessIds.value = selectedProcessIds.value.filter(rowid => rowid !== p.rowid)
			}
		}
	})
}

// 根据工序归类自动勾选同类别工序
const autoSelectRelatedProcesses = (process) => {
	if (!process.processName || !craftPositionMap.value || craftPositionMap.value.size === 0) {
		return
	}
	
	// 查找该工序所属的归类名称（使用前缀匹配）
	let craftPositionName = ''
	craftPositionMap.value.forEach((processNames, name) => {
		// 检查工序名称是否在归类的工序列表中，或者工序名称是否是某个归类工序的前缀
		if (processNames.includes(process.processName)) {
			craftPositionName = name
		} else {
			// 检查工序名称是否是归类工序的前缀
			for (const classifiedProcess of processNames) {
				if (classifiedProcess.startsWith(process.processName) || process.processName.startsWith(classifiedProcess)) {
					craftPositionName = name
					break
				}
			}
		}
	})
	
	if (!craftPositionName) return
	
	// 获取该归类下的所有工序名称
	const relatedProcessNames = craftPositionMap.value.get(craftPositionName) || []
	
	// 在当前已加载的产品工序中，找出同归类的工序并勾选
	processList.value.forEach(p => {
		if (p.rowid && p.productRowid === process.productRowid) {
			// 检查工序名称是否匹配
			const isMatch = relatedProcessNames.includes(p.processName) ||
				relatedProcessNames.some(cp => p.processName.startsWith(cp) || cp.startsWith(p.processName))
			if (isMatch && !selectedProcessIds.value.includes(p.rowid)) {
				selectedProcessIds.value.push(p.rowid)
				userCheckedProcessIds.value.add(p.rowid)  // 记录用户主动勾选
			}
		}
	})
}

const toggleExpand = (rowid) => {
	const index = expandedIds.value.indexOf(rowid)
	if (index > -1) {
		expandedIds.value.splice(index, 1)
	} else {
		expandedIds.value.push(rowid)
	}
}

const isOrderCollapsed = (orderNo) => {
	return collapsedOrderIds.value.includes(orderNo)
}

const toggleOrderCollapse = (orderNo) => {
	const idx = collapsedOrderIds.value.indexOf(orderNo)
	if (idx >= 0) {
		collapsedOrderIds.value.splice(idx, 1)
	} else {
		collapsedOrderIds.value.push(orderNo)
		// 收起订单 = 取消选择该订单下的所有产品：该产品从选中集合移除后，
		// 右侧工序列表（groupedProcessList）与顶部选中数/底部批量按钮作用范围都会随之更新
		const group = groupedProductList.value.find(g => g.orderNo === orderNo)
		if (group) {
			const keys = new Set(group.products.map(p => p.uniqueKey).filter(Boolean))
			if (keys.size > 0) {
				selectedProductIds.value = selectedProductIds.value.filter(k => !keys.has(k))
			}
		}
	}
}

// 加载员工信息映射（员工姓名 -> { 出勤状态, 是否新手 }），供员工任务汇总标记请假/新手员工
const loadEmployeeInfoMap = async () => {
	const infoMap = new Map()
	try {
		const wsFilter = employeeWorkshopFilter.value
		const filters = []
		if (wsFilter) {
			filters.push({
				controlId: EMPLOYEE_FIELD_MAP.workshop,
				dataType: 30,
				spliceType: 1,
				filterType: 2,
				values: [wsFilter]
			})
		}
		// 日期下推到接口层过滤（构造器见 utils/dateFilter.js），逐页取回当日记录即可
		const dateFilter = buildDateEnumFilter({
			controlId: EMPLOYEE_FIELD_MAP.dispatchDate,
			date: filterDate.value
		})
		if (dateFilter) filters.push(dateFilter)

		// 日期已在接口层过滤（DateEnum(17)），逐页取回当日记录即可，无需再前端筛日期
		const pageSize = 100
		let pageNum = 1
		let hasMore = true
		const MAX_PAGES = 500
		while (hasMore && pageNum <= MAX_PAGES) {
			const res = await callWorkflowListAPIPaged({
				worksheetId: EMPLOYEE_WORKSHEET_ID,
				filters,
				silent: true
			}, pageSize, pageNum)
			const rows = Array.isArray(res?.data) ? res.data : []
			if (rows.length === 0) break
			rows.forEach((item) => {
				const name = formatFieldValue(item[EMPLOYEE_FIELD_MAP.employeeName])
				if (!name || infoMap.has(name)) return
				const isNewEmployeeRaw = formatFieldValue(item[EMPLOYEE_FIELD_MAP.isNewEmployee])
				// 临时工判断：员工表临时工字段（6a744cdb4239d5290f2f6e4a），1=临时工，0=正式工
				// 宽松比较兼容数字 1 与字符串 '1'（与 dispatchWork.vue 一致）
				const isTempEmployeeRaw = item[EMPLOYEE_FIELD_MAP.isTempEmployee]
				infoMap.set(name, {
					attendance: formatFieldValue(item[EMPLOYEE_FIELD_MAP.attendance]) || '',
					isNewEmployee: String(isNewEmployeeRaw).trim() === '1',
					isTempEmployee: isTempEmployeeRaw == 1
				})
			})
			hasMore = rows.length === pageSize
			pageNum++
		}
	} catch (e) {
		console.error('加载员工信息失败:', e)
	}
	return infoMap
}

/**
 * 分页取回当前「派工日期 + 车间」下的「当日工资情况」原始行。
 * 当日记录可能超过单页上限，循环取全，避免只读第一页导致遗漏。
 * 员工任务汇总、员工柱状图、派满判断均以本函数取回的同一批行为数据源。
 * @returns {Promise<Array>} 当日工资情况原始行
 */
const loadDailyWageRows = async () => {
	const filters = []
	const wsFilter = employeeWorkshopFilter.value
	if (wsFilter) {
		filters.push({
			controlId: DAILY_WAGE_FIELD_MAP.workshop,
			dataType: 30,
			spliceType: 1,
			filterType: 2,
			values: [wsFilter]
		})
	}
	// 派工日期在接口层过滤（DateEnum(17)，构造器见 utils/dateFilter.js），只取当日记录
	const dateFilter = buildDateEnumFilter({
		controlId: DAILY_WAGE_FIELD_MAP.dispatchDate,
		date: filterDate.value
	})
	if (dateFilter) filters.push(dateFilter)

	const rows = []
	const pageSize = 100
	let pageNum = 1
	let hasMore = true
	const MAX_PAGES = 500
	while (hasMore && pageNum <= MAX_PAGES) {
		const res = await callWorkflowListAPIPaged({
			worksheetId: DAILY_WAGE_WORKSHEET_ID,
			filters,
			silent: true
		}, pageSize, pageNum)
		const pageRows = Array.isArray(res?.data) ? res.data : []
		if (pageRows.length === 0) break
		rows.push(...pageRows)
		hasMore = pageRows.length === pageSize
		pageNum++
	}
	return rows
}

// 加载当日工资表扩展信息（员工姓名 -> { 是否有预派工, 工资阀值 }）
// 依据当日工资表的 preDispatch 关联字段（6a1e47d727514927ff33cc4f）非空判断是否有预派工；
// 工资阀值字段（6a7f1a7f533d90c2eae04627）用于判断员工是否派满
// @param {Array} [dailyWageRows] 已取回的当日工资情况原始行；传入时复用，避免重复请求
const loadEmployeeDailyWageExtraMap = async (dailyWageRows) => {
	const preDispatchMap = new Map()
	const wageThresholdMap = new Map()
	try {
		const rows = dailyWageRows || await loadDailyWageRows()
		rows.forEach((item) => {
			const name = formatFieldValue(item[DAILY_WAGE_FIELD_MAP.employeeName])
			if (!name) return
			const has = extractRelationSids(item[DAILY_WAGE_FIELD_MAP.preDispatch]).length > 0
			preDispatchMap.set(name, preDispatchMap.get(name) || has)
			// 工资阀值：取第一个有效值即可（理论上同一员工当日只有一条记录）
			if (!wageThresholdMap.has(name)) {
				const threshold = Number(formatFieldValue(item[DAILY_WAGE_FIELD_MAP.wageThreshold]) || 0)
				if (threshold > 0) {
					wageThresholdMap.set(name, threshold)
				}
			}
		})
	} catch (e) {
		console.error('加载员工当日工资扩展信息失败:', e)
	}
	return { preDispatchMap, wageThresholdMap }
}

/**
 * 按 rowid 批量拉取正式派工记录并映射为统一任务字段。
 * @param {string} worksheetId 正式派工表 id
 * @param {Object} fieldMap 需提取的字段映射
 * @param {string[]} rowids 当日工资情况关联到的正式派工记录 rowid
 * @param {'single'|'multi'} sourceType 来源类型（单对单/多对多），供删除时选择接口
 * @param {string} [deleteRowidField] 记录上指向「派工单据」的关联字段 id；多对多分支传入后，
 *        删除用 rowid 取该字段（派工单据），展示与刷新仍用记录自身 rowid
 * @returns {Promise<Map<string, Object>>} rowid -> 任务记录
 */
const loadFormalDispatchRecords = async (worksheetId, fieldMap, rowids, sourceType, deleteRowidField) => {
	const result = new Map()
	if (!rowids || rowids.length === 0) return result
	try {
		// 记录数可能超过单页上限，循环取全，避免超出的任务被静默丢弃
		const res = await callWorkflowListAll({
			worksheetId,
			filters: [{
				controlId: 'rowid',
				dataType: 30,
				spliceType: 1,
				filterType: 2,
				values: [...new Set(rowids.map((id) => String(id)))]
			}],
			silent: true
		}, 100)
		const rows = Array.isArray(res?.data) ? res.data : []
		rows.forEach((item) => {
			const rowid = String(item.rowid || '')
			if (!rowid) return
			const deleteRowid = deleteRowidField
				? String(extractRelationSids(item[deleteRowidField])[0] || rowid)
				: rowid
			result.set(rowid, {
				sourceType,
				rowid,
				deleteRowid,
				orderNo: formatFieldValue(item[fieldMap.orderNo]) || '-',
				productName: formatFieldValue(item[fieldMap.productName]) || '-',
				processName: formatFieldValue(item[fieldMap.processName]) || '-',
				dispatchCount: formatFieldValue(item[fieldMap.dispatchCount]) || 0,
				worktime: Number(formatFieldValue(item[fieldMap.worktime]) || 0),
				wage: Number(formatFieldValue(item[fieldMap.wage]) || 0)
			})
		})
	} catch (e) {
		console.error('加载正式派工记录失败:', e)
	}
	return result
}

/**
 * 由「当日工资情况」行构建员工「正式派工」汇总。
 * 每行经「派工与报工」（单对单）与「多对多报工数据」（多对多）两个关联字段取正式派工明细，
 * 工时/工资按明细求和。多对多明细的删除目标为其关联的「多对多派工与报工」单据。
 * 是否临时工/出勤/新手由调用方结合员工表信息判断，本函数只做聚合。
 * @param {Array} rows 当日工资情况原始行
 * @returns {Promise<Map<string, {employeeName, totalWage, totalWorktime, records}>>} 员工姓名 -> 汇总
 */
const buildEmployeeFormalDispatchMap = async (rows) => {
	const map = new Map()
	const parsed = (rows || []).map((item) => ({
		employeeName: formatFieldValue(item[DAILY_WAGE_FIELD_MAP.employeeName]) || '-',
		singleSids: extractRelationSids(item[DAILY_WAGE_FIELD_MAP.dispatchReport]),
		multiSids: extractRelationSids(item[DAILY_WAGE_FIELD_MAP.multiReport])
	}))

	// 汇总两类关联 rowid 后并发拉取正式派工记录
	const singleRowids = []
	const multiRowids = []
	parsed.forEach((p) => {
		p.singleSids.forEach((sid) => singleRowids.push(sid))
		p.multiSids.forEach((sid) => multiRowids.push(sid))
	})
	const [singleMap, multiMap] = await Promise.all([
		loadFormalDispatchRecords(DISPATCH_REPORT_WORKSHEET_ID, DISPATCH_REPORT_FIELD_MAP, singleRowids, 'single'),
		loadFormalDispatchRecords(MULTI_REPORT_WORKSHEET_ID, MULTI_REPORT_FIELD_MAP, multiRowids, 'multi', MULTI_REPORT_FIELD_MAP.dispatchBill)
	])

	parsed.forEach((p) => {
		if (!map.has(p.employeeName)) {
			map.set(p.employeeName, {
				employeeName: p.employeeName,
				totalWage: 0,
				totalWorktime: 0,
				records: []
			})
		}
		const group = map.get(p.employeeName)
		// 单对单在前、多对多在后，保持明细顺序稳定
		const records = [
			...p.singleSids.map((sid) => singleMap.get(String(sid))).filter(Boolean),
			...p.multiSids.map((sid) => multiMap.get(String(sid))).filter(Boolean)
		]
		records.forEach((rec) => {
			group.records.push(rec)
			group.totalWage = Number((group.totalWage + rec.wage).toFixed(2))
			group.totalWorktime = Number((group.totalWorktime + rec.worktime).toFixed(2))
		})
	})
	return map
}

/**
 * 加载员工任务汇总（员工任务表 + 员工任务弹窗）。
 * 工时/工资/任务明细全部取「正式派工」数据：当日工资情况经「派工与报工」（单对单）
 * 与「多对多报工数据」（多对多）两个关联字段取正式派工记录并按明细求和；临时工不展示。
 */
const loadEmployeeDispatchSummary = async () => {
	try {
		const rows = await loadDailyWageRows()
		// 正式派工汇总：员工姓名 -> { totalWage, totalWorktime, records }
		const formalMap = await buildEmployeeFormalDispatchMap(rows)
		// 员工信息映射（员工姓名 -> { 出勤状态, 是否新手, 是否临时工 }），用于行样式与临时工过滤
		const employeeInfoMap = await loadEmployeeInfoMap()

		const map = new Map()
		rows.forEach((item) => {
			const employeeName = formatFieldValue(item[DAILY_WAGE_FIELD_MAP.employeeName]) || '-'
			const info = employeeInfoMap.get(employeeName) || {}
			// 临时工不显示在员工任务汇总表中
			if (info.isTempEmployee) return
			if (!map.has(employeeName)) {
				map.set(employeeName, {
					employeeName,
					totalWage: 0,
					totalWorktime: 0,
					attendance: info.attendance || '',
					isNewEmployee: info.isNewEmployee || false,
					records: []
				})
			}
			// 同一员工当日多条工资行在 formalMap 中已合并，这里重复赋值结果一致
			const formal = formalMap.get(employeeName)
			if (formal) {
				const group = map.get(employeeName)
				group.totalWage = formal.totalWage
				group.totalWorktime = formal.totalWorktime
				group.records = formal.records
			}
		})
		employeeDispatchSummary.value = [...map.values()]
			.map((emp) => ({
				// 行背景样式：请假红色优先，其次新手黄色
				...emp,
				rowClass: emp.attendance === '请假' ? 'cell-attendance-leave' : (emp.isNewEmployee ? 'cell-is-new' : '')
			}))
			.sort((a, b) => {
				// 排序：普通员工在前，新手员工集中置底（请假员工之上），请假员工最后，同组按记录数降序
				const aLeave = a.attendance === '请假' ? 1 : 0
				const bLeave = b.attendance === '请假' ? 1 : 0
				if (aLeave !== bLeave) return aLeave - bLeave
				const aNew = a.isNewEmployee ? 1 : 0
				const bNew = b.isNewEmployee ? 1 : 0
				if (aNew !== bNew) return aNew - bNew
				return b.records.length - a.records.length
			})
	} catch (e) {
		console.error('加载员工当日工资汇总失败:', e)
		employeeDispatchSummary.value = []
	}
}

const toggleEmployeeSection = () => {
	isEmployeeExpanded.value = !isEmployeeExpanded.value
	if (isEmployeeExpanded.value) {
		loadEmployeeDispatchSummary()
		loadWorkshopEmployees()
	}
}

const preDispatchRowidEqual = (a, b) => {
	if (!a || !b) return false
	return String(a) === String(b)
}

const getEmployeeGroupStart = (processes, idx) => {
	let start = idx
	while (start > 0 && preDispatchRowidEqual(processes[start - 1].preDispatchRowid, processes[start].preDispatchRowid)) {
		start--
	}
	return start
}

const isEmployeeGroupStart = (processes, idx) => {
	return getEmployeeGroupStart(processes, idx) === idx
}

const getEmployeeGroupSpan = (processes, idx) => {
	if (!isEmployeeGroupStart(processes, idx)) return 0
	let span = 1
	while (idx + span < processes.length && preDispatchRowidEqual(processes[idx].preDispatchRowid, processes[idx + span].preDispatchRowid)) {
		span++
	}
	return span
}

const getEmployeeCellStyle = (processes, idx) => {
	const span = getEmployeeGroupSpan(processes, idx)
	if (span <= 1) return { gridRow: 10, gridColumn: 3 + idx }
	return { gridRow: 10, gridColumn: (3 + idx) + ' / span ' + span }
}

const getEmployeeCellText = (processes, idx) => {
	const span = getEmployeeGroupSpan(processes, idx)
	const names = processes[idx].employeeNames || []
	if (names.length === 0) return '-'
	// 单个工序、两个员工、且一老一新时，显示为「老员工（带 新员工）」
	if (span === 1 && names.length === 2) {
		const emp0 = employeeList.value.find(e => e.name === names[0])
		const emp1 = employeeList.value.find(e => e.name === names[1])
		if (emp0 && emp1 && emp0.isNewEmployee !== emp1.isNewEmployee) {
			const oldEmp = emp0.isNewEmployee ? emp1 : emp0
			const newEmp = emp0.isNewEmployee ? emp0 : emp1
			return `${oldEmp.name}（带 ${newEmp.name}）`
		}
	}
	// 超过 3 个员工显示「多人」，否则显示具体姓名
	if (span === 1 && names.length > 3) return '多人'
	return names.join('、')
}

// 按订单编号分组，并按订单交货日期升序排列
const groupedProductList = computed(() => {
	const groups = {}
	productList.value.forEach((product) => {
		const key = product.orderNo || '未分类'
		if (!groups[key]) {
			groups[key] = { orderNo: key, customerName: product.customerName || '', productDeliveryDate: product.productDeliveryDate || '', products: [] }
		}
		groups[key].products.push(product)
	})
	return Object.values(groups).sort((a, b) => {
		// 优先按交货日期排序
		if (!a.productDeliveryDate) return 1
		if (!b.productDeliveryDate) return -1
		const dateCompare = a.productDeliveryDate.localeCompare(b.productDeliveryDate)
		if (dateCompare !== 0) return dateCompare
		// 交货日期相同时，按第一个产品的 rowid 字典序排序
		const aId = a.products[0]?.rowid || ''
		const bId = b.products[0]?.rowid || ''
		return aId.localeCompare(bId)
	})
})

// 产品列表统计
const productListStats = computed(() => ({
	selected: selectedProductIds.value.length,
	total: productList.value.length
}))

const groupedProcessList = computed(() => {
	const groups = []
	// 按 productOrderMap 记录的顺序遍历，保证工序列表顺序与产品列表一致（不受点击顺序影响）
	// 使用 uniqueKey 作为产品唯一标识
	const sortedProducts = [...productList.value].sort((a, b) => {
		const orderA = productOrderMap.value.get(a.uniqueKey) ?? Infinity
		const orderB = productOrderMap.value.get(b.uniqueKey) ?? Infinity
		return orderA - orderB
	})
	sortedProducts.forEach((product) => {
		// 使用 uniqueKey 判断是否选中
		if (!selectedProductIds.value.includes(product.uniqueKey)) return
		const processes = processList.value.filter(p => p.productRowid === product.uniqueKey)
		// 无工序的产品也保留分组（processes 为空），让订单产品栏/按钮栏/字段标题栏照常渲染，
		// 只是右侧没有工序列，避免用户误以为该产品没选上
		// 问题描述取自工序行（他表字段）：各工序行取值一致，取第一条有值的即可
		const problemDescProcess = processes.find(p => p.problemDescription)
		groups.push({
			productRowid: product.uniqueKey,
			productionCode: product.productionCode || '',
			productName: product.productNameNew || product.productName || '-',
			orderNo: product.orderNo || '-',
			problemDescription: problemDescProcess?.problemDescription || '',
			// 返工进度跟随产品分组透传：工序明细无此字段，由下方按排产编号补齐排产计划值
			reworkProgress: product.reworkProgress || '',
			planScheduleCode: product.planScheduleCode || '',
			processes
		})
	})
	return groups
})

const openEmployeeTaskPopover = async (emp, index) => {
	if (employeeDispatchSummary.value.length === 0) {
		await loadEmployeeDispatchSummary()
	}
	const group = employeeDispatchSummary.value.find((g) => g.employeeName === emp.name)
	const tasks = group
		? group.records.map((r) => ({
				// 任务明细来自正式派工记录：rowid 为记录自身（展示/刷新用），
				// deleteRowid 为删除接口要传的 rowid（多对多时为关联的派工单据）
				rowid: r.rowid || '',
				deleteRowid: r.deleteRowid || r.rowid || '',
				sourceType: r.sourceType || '',
				orderNo: r.orderNo,
				productName: r.productName,
				processName: r.processName,
				dispatchCount: r.dispatchCount
		  }))
		: []
	selectedEmployeeForPopover.value = { ...emp, tasks }
	const query = uni.createSelectorQuery().in(instance)
	query.select('#emp-column-' + index).boundingClientRect((rect) => {
		if (rect) {
			const systemInfo = uni.getSystemInfoSync()
			const windowWidth = systemInfo.windowWidth
			const windowHeight = systemInfo.windowHeight
			const popoverWidth = 320
			const arrowSize = 16
			const arrowGap = 20
			let left = rect.left + rect.width / 2 - popoverWidth / 2
			if (left < 10) left = 10
			if (left + popoverWidth > windowWidth - 10) left = windowWidth - popoverWidth - 10
			const bottom = windowHeight - rect.top + arrowGap
			const tipGap = arrowGap - arrowSize
			employeeTaskPopoverStyle.value = { left: left + 'px', bottom: bottom + 'px' }
			// 箭头使用 fixed 定位，直接以视口为基准，避免受 content padding 影响
			employeeTaskArrowStyle.value = {
				position: 'fixed',
				left: (rect.left + rect.width / 2 - arrowSize) + 'px',
				bottom: (windowHeight - rect.top + tipGap) + 'px'
			}
		}
		showEmployeeTaskPopover.value = true
	}).exec()
}

const closeEmployeeTaskPopover = () => {
	showEmployeeTaskPopover.value = false
	selectedEmployeeForPopover.value = null
	employeeTaskPopoverStyle.value = {}
	employeeTaskArrowStyle.value = {}
}

// 员工任务弹窗「删除」删除的是任务明细对应的「派工数据」：
// 接口为预派工删除的同一个 webhook，用 type 区分数据来源（单=派工与报工，取记录自身 rowid；
// 多=多对多派工与报工，取报工数据关联的派工单据 rowid，即 task.deleteRowid）。
const TASK_DELETE_URL = getApiRequestBase() + '/api/workflow/hooks/NmE4MmE1NGFjYjg1NjNiMzlkMTViZDZh'
const TASK_DELETE_TYPE_MAP = {
	single: '单',
	multi: '多'
}

const handleDeleteTask = (task, index) => {
	const deleteType = TASK_DELETE_TYPE_MAP[task.sourceType]
	if (!deleteType) {
		uni.showToast({ title: '缺少派工来源标识', icon: 'none' })
		return
	}
	const deleteRowid = String(task.deleteRowid || task.rowid || '')
	if (!deleteRowid) {
		uni.showToast({ title: '缺少派工记录标识', icon: 'none' })
		return
	}
	// 先关闭任务框，确保确认框层级高于任务框
	closeEmployeeTaskPopover()
	uni.showModal({
		title: '确认删除',
		content: '确定删除该任务吗？',
		success: async (res) => {
			if (!res.confirm) return
			try {
				uni.showLoading({ title: '删除中...', mask: true })
				const result = await http.post(TASK_DELETE_URL, {
					rowid: deleteRowid,
					type: deleteType
				})
				uni.hideLoading()
				console.log('删除任务接口返回:', result)

				// 后端 webhook 异步处理，轮询等待该任务记录（记录自身 rowid）从员工任务汇总中消失（墙钟最多 5 秒，命中即停）
				const targetRowid = String(task.rowid)
				const removed = await pollUntil({
					query: () => loadEmployeeDispatchSummary(),
					isDone: () => !employeeDispatchSummary.value.some(g => (g.records || []).some(r => String(r.rowid) === targetRowid))
				})
				if (!removed) {
					console.warn('删除任务后轮询未检测到任务移除，仍执行一次刷新兜底')
				}
				await loadWorkshopEmployees()
				if (result && result.status === 1) {
					uni.showToast({ title: result.msg || '删除成功', icon: 'success' })
				} else {
					const msg = result?.message || result?.msg || '删除失败'
					uni.showToast({ title: msg, icon: 'none' })
				}
			} catch (e) {
				uni.hideLoading()
				console.error('删除任务失败:', e)
				uni.showToast({ title: e.message || '删除失败', icon: 'none' })
			}
		}
	})
}

const openProcessActionModal = (product) => {
	closeAllPanels()
	processActionProduct.value = product
	processActionSearch.value = ''
	processActionSelected.value = null
	processActionModeIndex.value = 0
	processActionList.value = []
	processActionSourceNormal.value = false
	processActionNormalAllList.value = []
	showProcessActionModal.value = true
	loadProcessActionList()
}

// 判断当前产品是否可使用工艺调整：
// 工序列表为空时无需勾选（用于给无工序产品新增首道工序）；工序列表不为空时必须至少勾选一道工序
const isProcessActionEnabled = (productRowid) => {
	const productProcesses = processList.value.filter(p => p.productRowid === productRowid)
	if (productProcesses.length === 0) return true
	return productProcesses.some(p => selectedProcessIds.value.includes(p.rowid))
}

// 判断当前产品下是否至少选中了一道工序
const isDispatchEnabled = (productRowid) => {
	const currentProcessIds = processList.value
		.filter(p => p.productRowid === productRowid)
		.map(p => p.rowid)
	return selectedProcessIds.value.some(rowid => currentProcessIds.includes(rowid))
}

// 判断"确定"是否可点击：已勾选工序即可（不再校验待派数/流转剩余，允许任意数量派工）
const isDispatchConfirmEnabled = (productRowid) => {
	const checkedProcesses = processList.value
		.filter(p => p.productRowid === productRowid && selectedProcessIds.value.includes(p.rowid))
	return checkedProcesses.length > 0
}

const openProcessActionModalByRowid = (productRowid) => {
	const productProcesses = processList.value.filter(p => p.productRowid === productRowid)
	// 当前产品下勾选的工序（可多选）
	const checkedProcesses = productProcesses.filter(p => selectedProcessIds.value.includes(p.rowid))
	if (productProcesses.length === 0) {
		// 工序列表为空：无需勾选工序，生产顺序固定为 1
		processActionSequence.value = '1.00'
	} else {
		if (checkedProcesses.length === 0) {
			uni.showToast({ title: '请先勾选工序', icon: 'none' })
			return
		}
		// 生产顺序默认取勾选工序中最大顺序 + 0.01
		const maxSeq = Math.max(...checkedProcesses.map(p => parseFloat(p.sequence) || 0))
		processActionSequence.value = (maxSeq + 0.01).toFixed(2)
	}
	const product = productList.value.find((p) => p.uniqueKey === productRowid)
	openProcessActionModal(product || { uniqueKey: productRowid, productName: '' })
}

const closeProcessActionModal = () => {
	showProcessActionModal.value = false
	processActionProduct.value = null
	processActionSearch.value = ''
	processActionSelected.value = null
	processActionModeIndex.value = 0
	processActionList.value = []
	processActionSequence.value = ''
	processActionSourceNormal.value = false
	processActionNormalAllList.value = []
}

// 失焦规整生产顺序：空值或非法值（非数字、小于 0.01）清空，由确定时的非空校验拦截；合法值统一为两位小数
const normalizeProcessActionSequence = () => {
	const value = String(processActionSequence.value || '').trim()
	const num = parseFloat(value)
	if (!value || Number.isNaN(num) || num < 0.01) {
		processActionSequence.value = ''
		return
	}
	processActionSequence.value = num.toFixed(2)
}

/**
 * 轮询等待工序数据更新
 * @param {Object} product - 产品对象
 * @param {Object} options - 轮询配置
 * @param {number} options.expectedCount - 期望的工序数量变化（添加+1，删除-1，替换不变）
 * @param {Function} options.checkFunc - 自定义检查函数，返回 true 表示检测到变化
 */
const waitForProcessUpdate = async (product, options = {}) => {
	const { expectedCount, checkFunc } = options
	const productRowid = product?.uniqueKey || ''

	// 获取当前工序快照（仅在轮询开始时记录一次，作为变化比对基准）
	const getSnapshot = () => {
		return processList.value
			.filter(p => p.productRowid === productRowid)
			.map(p => ({ rowid: p.rowid, processName: p.processName }))
	}

	const initialSnapshot = getSnapshot()
	const initialCount = initialSnapshot.length

	// 轮询重载该产品工序数据（墙钟最多 5 秒，命中即停）。
	// 注意：每轮不能预先清空 processList —— loadProductProcesses 拿到最新数据后才一次性替换渲染数组，
	// 轮询期间表格始终有旧数据兜底渲染，避免工序列表出现"清空→重填"的闪烁
	return pollUntil({
		query: async () => {
			loadedProductIds.value = loadedProductIds.value.filter(id => id !== productRowid)
			await loadProductProcesses(product)
		},
		isDone: () => {
			const currentSnapshot = getSnapshot()
			const currentCount = currentSnapshot.length

			// 检查数量变化
			const countChanged = expectedCount !== undefined && (currentCount - initialCount) === expectedCount

			// 自定义检查函数
			const customChanged = checkFunc ? checkFunc(currentSnapshot, initialSnapshot) : false

			return countChanged || customChanged
		}
	})
}

const handleProcessActionSearch = () => {
	loadProcessActionList()
}

const filterProcessActionNormalList = () => {
	const keyword = processActionSearch.value.trim()
	const rows = keyword
		? processActionNormalAllList.value.filter(item => item.processName.includes(keyword))
		: processActionNormalAllList.value
	processActionList.value = rows.map(item => ({ ...item }))
}

const onProcessActionSourceChange = (e) => {
	const checked = !!e?.detail?.value
	// 开关仅属于返工模式；异常触发时强制回到默认工序字典来源
	processActionSourceNormal.value = dispatchTypeFilter.value === '返工' && checked
	processActionSearch.value = ''
	processActionSelected.value = null
	processActionList.value = []
	processActionNormalAllList.value = []
	loadProcessActionList()
}

const loadProcessActionList = async () => {
	const loadToken = ++processActionLoadToken.value
	try {
		processActionLoading.value = true

		if (processActionSourceNormal.value) {
			// 正常工序全量数据只需拉一次，后续搜索与合并工序一样在本地按工序名称过滤
			if (processActionNormalAllList.value.length > 0) {
				filterProcessActionNormalList()
				return
			}
			const rows = await fetchNormalProcessDetails({
				productionCode: processActionProduct.value?.productionCode || '',
				workshop: loginWorkshop.value
			})
			if (loadToken !== processActionLoadToken.value) return
			processActionNormalAllList.value = rows
			filterProcessActionNormalList()
			return
		}

		const ws = loginWorkshop.value
		const filters = [
			{ controlId: '6614d7ed1f7f1264f3a332c3', dataType: 30, spliceType: 1, filterType: 2, values: ['工序'] },
			{ controlId: '66b07c4a965ba588586ec783', dataType: 30, spliceType: 1, filterType: 2, values: ['三级'] },
			{ controlId: '6a324e7d6d70ffabc66cbe5f', dataType: 30, spliceType: 1, filterType: 2, values: ['1'] },
			{ controlId: '691e8522d50c894e2e798d03', dataType: 30, spliceType: 1, filterType: 2, values: [ws] }
		]
		const nameSearch = processActionSearch.value.trim()
		if (nameSearch) {
			filters.push({
				controlId: '6614b6721103c1d5d3a08122',
				dataType: 30,
				spliceType: 1,
				filterType: 1,
				values: [nameSearch]
			})
		}
		let allRows = []
		let pageNum = 1
		const pageSize = 100
		const MAX_PAGES = 5
		while (pageNum <= MAX_PAGES) {
			const res = await callWorkflowListAPIPaged({
				worksheetId: 'shujuzidian',
				filters,
				silent: true
			}, pageSize, pageNum)
			if (loadToken !== processActionLoadToken.value) return
			const rows = Array.isArray(res?.data) ? res.data : []
			allRows.push(...rows)
			if (rows.length < pageSize) break
			pageNum++
		}
		processActionList.value = allRows.reverse().map((item) => ({
			rowid: item.rowid || '',
			processName: item['Name'] || '-'
		}))
	} catch (e) {
		if (loadToken !== processActionLoadToken.value) return
		console.error('加载工序列表失败:', e)
		processActionList.value = []
		if (processActionSourceNormal.value) {
			uni.showToast({ title: e?.message || '加载正常工序失败', icon: 'none' })
		}
	} finally {
		if (loadToken === processActionLoadToken.value) processActionLoading.value = false
	}
}

const selectProcessActionItem = (item) => {
	processActionSelected.value = item
}

const onProcessActionModeChange = (mode) => {
	const index = processActionModeOptions.indexOf(mode)
	if (index > -1) {
		processActionModeIndex.value = index
	}
}

// 获取工序排产明细不为空的预派工 rowids
const getPreDispatchRowidsWithProcessDetail = async (productRowid) => {
	const rawRowids = [...new Set(
		processList.value
			.filter(p => p.productRowid === productRowid && p.preDispatchRowid)
			.map(p => p.preDispatchRowid)
	)]
	if (rawRowids.length === 0) return []

	// 查询预派工数据，过滤工序排产明细不为空的
	const pdRes = await callWorkflowListAPIPaged({
		worksheetId: PRE_DISPATCH_WORKSHEET_ID,
		filters: [{
			controlId: 'rowid',
			dataType: 30,
			spliceType: 1,
			filterType: 2,
			values: rawRowids
		}],
		silent: true
	}, 100)
	const pdRows = Array.isArray(pdRes?.data) ? pdRes.data : []
	// 工序排产明细字段
	const processDetailField = PRE_DISPATCH_FIELD_MAP.processDetail
	return pdRows
		.filter(item => {
			const sids = extractRelationSids(item[processDetailField])
			return sids && sids.length > 0
		})
		.map(item => item.rowid)
}

const confirmProcessAction = async () => {
	const mode = processActionModeOptions[processActionModeIndex.value]
	const selected = processActionSelected.value
	const product = processActionProduct.value

	// 添加和替换模式需要选择工序
	if (mode !== '删除' && !selected) {
		uni.showToast({ title: '请选择工序', icon: 'none' })
		return
	}

	if (mode === '删除') {
		// 调用删除工序接口：传当前产品下所有勾选工序的 rowid 数组
		const productRowid = product?.uniqueKey || ''
		const processRowids = processList.value
			.filter(p => p.productRowid === productRowid && selectedProcessIds.value.includes(p.rowid))
			.map(p => p.rowid)
		if (processRowids.length === 0) {
			uni.showToast({ title: '工序ID不存在', icon: 'none' })
			return
		}
		try {
			uni.showLoading({ title: '删除中...' })
			await http.post(DELETE_PROCESS_URL, { rowids: processRowids })
			uni.hideLoading()
			closeProcessActionModal()
			uni.showToast({ title: '删除成功', icon: 'success' })
			// 轮询等待工序数量减少（删除几道期望就减少几道）
			const updated = await waitForProcessUpdate(product, { expectedCount: -processRowids.length })
			if (!updated) {
				// 超时后强制刷新一次
				loadedProductIds.value = loadedProductIds.value.filter(id => id !== productRowid)
				processList.value = processList.value.filter(p => p.productRowid !== productRowid)
				await loadProductProcesses(product)
			}
			// 同步预派工关联工序
			const preDispatchRowids = await getPreDispatchRowidsWithProcessDetail(productRowid)
			if (preDispatchRowids.length > 0) {
				try {
					await http.post(OPERATE_PROCESS_SYNC_URL, { rowids: preDispatchRowids })
				} catch (e) {
					console.error('同步预派工失败:', e)
				}
			}
		} catch (e) {
			uni.hideLoading()
			console.error('删除工序失败:', e)
			uni.showToast({ title: '删除失败', icon: 'none' })
		}
	} else {
		// 添加或替换模式：调用 OPERATE_PROCESS_URL
		const productionCode = product?.productionCode || ''
		if (!productionCode) {
			uni.showToast({ title: '缺少产品编号', icon: 'none' })
			return
		}
		const productRowid = product?.uniqueKey || ''
		const productProcesses = processList.value.filter(p => p.productRowid === productRowid)
		const checkedProcesses = productProcesses.filter(p => selectedProcessIds.value.includes(p.rowid))
		// 删除、替换必须有勾选工序；添加模式下产品本身没有工序时无需勾选（此时为新增首道工序）
		const allowWithoutChecked = mode === '添加' && productProcesses.length === 0
		if (checkedProcesses.length === 0 && !allowWithoutChecked) {
			uni.showToast({ title: '请先勾选工序', icon: 'none' })
			return
		}
		// 多选时以勾选工序中生产顺序最大的那道作为操作目标（与生产顺序默认值口径一致）；无勾选工序时无操作目标
		const targetProcess = checkedProcesses.length > 0
			? checkedProcesses.reduce((max, p) =>
				(parseFloat(p.sequence) || 0) > (parseFloat(max.sequence) || 0) ? p : max
			)
			: null
		// 生产顺序非空校验
		if (!String(processActionSequence.value).trim()) {
			uni.showToast({ title: '请输入生产顺序', icon: 'none' })
			return
		}
		// 从正常工序挑选时，selected.rowid 是工序排产明细 ID；接口需要名称关联字段里的工序字典 ID
		const selectedProcessRowid = processActionSourceNormal.value
			? (selected.processDictRowid || '')
			: (selected.rowid || '')
		if (!selectedProcessRowid) {
			uni.showToast({ title: '正常工序缺少工序字典ID，无法提交', icon: 'none' })
			return
		}
		const params = {
			processName: selected.processName || '',
			processRowid: selectedProcessRowid,
			sequence: parseFloat(processActionSequence.value),
			modifyMode: mode,
			// 无工序产品新增首道工序时没有目标工序，此时传空字符串（后端要求该字段必须存在）
			selectedProcessId: targetProcess ? targetProcess.rowid : '',
			// 生产类型：随顶部单选传递（正常 / 返工）
			productionType: dispatchTypeFilter.value,
			productionCode: productionCode,
			workshop: loginWorkshop.value || ''
		}
		try {
			uni.showLoading({ title: '提交中...', mask: true })
			await http.post(OPERATE_PROCESS_URL, params)
			uni.hideLoading()
			closeProcessActionModal()
			uni.showToast({ title: '操作成功', icon: 'success' })

			// 轮询等待工序数据更新
			const replaceMode = mode === '替换'
			// 替换模式：数量不变；添加模式：数量+1
			const expectedCount = replaceMode ? 0 : 1

			const updated = await waitForProcessUpdate(product, {
				expectedCount,
				checkFunc: replaceMode ? (current) => {
					// 替换时检查：被替换工序（勾选工序中顺序最大者）的 processName 是否已经在列表中
					const selectedProcess = processList.value.find(p => p.rowid === targetProcess.rowid) || targetProcess
					return current.some(p => p.processName === selectedProcess.processName)
				} : undefined
			})

			if (!updated) {
				// 超时后强制刷新一次
				loadedProductIds.value = loadedProductIds.value.filter(id => id !== productRowid)
				processList.value = processList.value.filter(p => p.productRowid !== productRowid)
				await loadProductProcesses(product)
			}

			// 替换时同步预派工关联工序
			if (mode === '替换') {
				const preDispatchRowids = await getPreDispatchRowidsWithProcessDetail(productRowid)
				if (preDispatchRowids.length > 0) {
					try {
						await http.post(OPERATE_PROCESS_SYNC_URL, { rowids: preDispatchRowids })
					} catch (e) {
						console.error('同步预派工失败:', e)
					}
				}
			}
		} catch (e) {
			uni.hideLoading()
			console.error('操作工序失败:', e)
			uni.showToast({ title: '操作失败', icon: 'none' })
		}
	}
}

const loadWorkshopEmployees = async () => {
	try {
		const wsFilter = employeeWorkshopFilter.value
		const filters = []
		if (wsFilter) {
			filters.push({
				controlId: EMPLOYEE_FIELD_MAP.workshop,
				dataType: 30,
				spliceType: 1,
				filterType: 2,
				values: [wsFilter]
			})
		}
		// 日期已下推到接口层（构造器见 utils/dateFilter.js），无需前端逐页筛日期；分页循环只负责取回当日记录
		const dateFilter = buildDateEnumFilter({
			controlId: EMPLOYEE_FIELD_MAP.dispatchDate,
			date: filterDate.value
		})
		if (dateFilter) filters.push(dateFilter)

		// 日期已下推到接口层（DateEnum(17)），无需前端逐页筛日期；分页循环只负责取回当日记录
		const pageSize = 100
		let pageNum = 1
		let allRows = []
		let hasMore = true
		const MAX_PAGES = 500

		while (hasMore && pageNum <= MAX_PAGES) {
			const res = await callWorkflowListAPIPaged({
				worksheetId: EMPLOYEE_WORKSHEET_ID,
				filters,
				silent: true
			}, pageSize, pageNum)
			const rows = Array.isArray(res?.data) ? res.data : []
			if (rows.length === 0) break

			// 临时工不在员工图表展示，这里直接过滤掉
			rows.forEach((item) => {
				const isTemp = String(formatFieldValue(item[EMPLOYEE_FIELD_MAP.isTempEmployee]) || '').trim() === '1'
				if (!isTemp) allRows.push(item)
			})

			hasMore = rows.length === pageSize
			pageNum++
		}

		// 取当日工资情况行：一次请求同时供「预派工关联/工资阀值」与「正式派工汇总」使用
		const dailyWageRows = await loadDailyWageRows()
		// 扩展信息（预派工关联 + 工资阀值），用于未派判断与派满判断
		const { preDispatchMap, wageThresholdMap } = await loadEmployeeDailyWageExtraMap(dailyWageRows)
		// 正式派工汇总：柱子的工资/总工时改取正式派工记录求和（员工姓名 -> { totalWage, totalWorktime }）
		const formalMap = await buildEmployeeFormalDispatchMap(dailyWageRows)
		const mapped = allRows.map((item) => {
			const attendance = formatFieldValue(item[EMPLOYEE_FIELD_MAP.attendance]) || ''
			const position = formatFieldValue(item[EMPLOYEE_FIELD_MAP.position]) || ''
			const isNewEmployeeRaw = formatFieldValue(item[EMPLOYEE_FIELD_MAP.isNewEmployee])
			const isNewEmployee = String(isNewEmployeeRaw).trim() === '1'
			const isTempEmployeeRaw = formatFieldValue(item[EMPLOYEE_FIELD_MAP.isTempEmployee])
			const isTempEmployee = String(isTempEmployeeRaw).trim() === '1'
			const name = formatFieldValue(item[EMPLOYEE_FIELD_MAP.employeeName]) || '-'
			// 工资/工时一律取正式派工明细求和（无正式派工则为 0），与工序列表口径一致
			const formal = formalMap.get(name)
			const wage = formal ? formal.totalWage : 0
			const totalHours = formal ? formal.totalWorktime : 0
			const wageThreshold = wageThresholdMap.get(name) || 0
			const isFull = wageThreshold > 0 && wage >= wageThreshold
			return {
				id: item.rowid || '',
				name,
				totalHours,
				wage,
				attendance,
				position,
				isNewEmployee,
				isTempEmployee,
				hasPreDispatch: preDispatchMap.get(name) || false,
				wageThreshold,
				isFull
			}
		})
		employeeList.value = mapped.map((e) => {
			const barHeight = Math.min(100, (e.totalHours / MAX_EMPLOYEE_HOURS) * 100) + '%'
			const attendance = String(e.attendance).trim()
			const barColor = attendance === '上班' ? '#27ae60' : '#e74c3c'
			return { ...e, barHeight, barColor }
		})
	} catch (e) {
		console.error('加载员工数据失败:', e)
		employeeList.value = []
	}
}

// 员工选择框专用：按「所选日期」遍历全部车间拉取当天员工（仅日期在接口层过滤），
// 每条记录带上所属车间标签 workshop；弹窗内切换车间/类型不再请求后端，只做前端过滤，
// 已勾选的其它车间员工始终保留，切换回对应车间即恢复勾选，确认时全量匹配不会丢人
const loadWorkshopEmployeesForSelector = async () => {
	try {
		const t0 = Date.now()
		const allRows = []

		for (const ws of workshopOptions) {
			const filters = [
				{ controlId: EMPLOYEE_FIELD_MAP.workshop, dataType: 30, spliceType: 1, filterType: 2, values: [ws] }
			]
			// 日期下推到接口层过滤（构造器见 utils/dateFilter.js），只取当日记录
			const dateFilter = buildDateEnumFilter({
				controlId: EMPLOYEE_FIELD_MAP.dispatchDate,
				date: filterDate.value
			})
			if (dateFilter) filters.push(dateFilter)

			const pageSize = 100
			let pageNum = 1
			let hasMore = true
			const MAX_PAGES = 500
			let totalPages = 0

			while (hasMore && pageNum <= MAX_PAGES) {
				totalPages++
				const res = await callWorkflowListAPIPaged({
					worksheetId: EMPLOYEE_WORKSHEET_ID,
					filters,
					silent: true
				}, pageSize, pageNum)
				const rows = Array.isArray(res?.data) ? res.data : []
				if (rows.length === 0) break
				allRows.push(...rows.map(item => ({ item, workshop: ws })))

				hasMore = rows.length === pageSize
				pageNum++
			}
			console.log(`loadWorkshopEmployeesForSelector [${ws}] pages=${totalPages} filtered=${allRows.length} cost=${Date.now() - t0}ms`)
		}

		const mapped = allRows.map(({ item, workshop }) => {
			const totalHours = parseFloat(formatFieldValue(item[EMPLOYEE_FIELD_MAP.totalHours]) || '0') || 0
			const wage = parseFloat(formatFieldValue(item[EMPLOYEE_FIELD_MAP.wage]) || '0') || 0
			const attendance = formatFieldValue(item[EMPLOYEE_FIELD_MAP.attendance]) || ''
			const position = formatFieldValue(item[EMPLOYEE_FIELD_MAP.position]) || ''
			const isNewEmployeeRaw = formatFieldValue(item[EMPLOYEE_FIELD_MAP.isNewEmployee])
			const isNewEmployee = String(isNewEmployeeRaw).trim() === '1'
			const isTempEmployeeRaw = formatFieldValue(item[EMPLOYEE_FIELD_MAP.isTempEmployee])
			const isTempEmployee = String(isTempEmployeeRaw).trim() === '1'
			return {
				id: item.rowid || '',
				name: formatFieldValue(item[EMPLOYEE_FIELD_MAP.employeeName]) || '-',
				workshop,
				totalHours,
				wage,
				attendance,
				position,
				isNewEmployee,
				isTempEmployee
			}
		})
		return mapped.map((e) => {
			const barHeight = Math.min(100, (e.totalHours / MAX_EMPLOYEE_HOURS) * 100) + '%'
			const attendance = String(e.attendance).trim()
			const barColor = attendance === '上班' ? '#27ae60' : '#e74c3c'
			return { ...e, barHeight, barColor }
		})
	} catch (e) {
		console.error('加载员工数据失败:', e)
		return []
	}
}

const loadPositionProcessEmployees = async () => {
	try {
		const wsFilter = employeeWorkshopFilter.value
		const filters = [
			{ controlId: '66bc55673f78a8b841f28f1b', dataType: 2, spliceType: 1, filterType: 2, values: ['在职'] },
			{ controlId: '66bc55b83f78a8b841f28f3c', dataType: 2, spliceType: 1, filterType: 2, values: ['是'] }
		]
		if (wsFilter) {
			filters.push({
				controlId: '6960707f9223cfe3a0c16678',
				dataType: 2,
				spliceType: 1,
				filterType: 2,
				values: [wsFilter]
			})
		}

		const res = await callWorkflowListAll({
			worksheetId: '68f6f149c729de3f57a0a358',
			filters,
			silent: true
		}, 100)
		const rows = Array.isArray(res?.data) ? res.data : []
		const mapped = rows.filter((item) => {
			// 过滤掉临时工：临时工字段（6a744a494239d5290f2f6be3）为 1 是临时工，为 0 是正式工
			return item['6a744a494239d5290f2f6be3'] != 1
		}).map((item) => {
			const isNewEmployee = item['6a7154c54239d5290f2ca6d4'] == '1'
			// 先取员工五个工序字段，全部为空再回退到五个岗位字段，并标记员工类型：
			// 有工序数据的是"工序员工"，无工序有岗位的是"岗位员工"；两者都为空默认按工序员工处理但不显示类型标记
			const processVals = POSITION_PROCESS_FIELD_MAP.stretchAndPolish.map((fieldId) => formatFieldValue(item[fieldId]))
			const isProcessEmployee = processVals.some((v) => Boolean(v))
			const positionVals = POSITION_PROCESS_FIELD_MAP.assembly.map((fieldId) => formatFieldValue(item[fieldId]))
			const isPositionEmployee = !isProcessEmployee && positionVals.some((v) => Boolean(v))
			const vals = isProcessEmployee ? processVals : positionVals
			const type = isProcessEmployee || !isPositionEmployee ? '工序' : '岗位'
			console.log('[抽屉调试] 员工映射:', formatFieldValue(item['6695dc2a2503723eec1aa766']), '工序值:', JSON.stringify(processVals), '岗位值:', JSON.stringify(positionVals), '=>', type)
			return {
				id: item.rowid || '',
				rowid: item.rowid || '',
				name: formatFieldValue(item['6695dc2a2503723eec1aa766']) || '-',
				totalHours: 0,
				wage: 0,
				barHeight: '0%',
				barColor: isNewEmployee ? '#4caf50' : '#5884f1',
				employeeType: type,
				processNames: vals.map((v) => v || '-')
			}
		})
		positionProcessEmployeeList.value = mapped
	} catch (e) {
		console.error('加载岗位工序员工数据失败:', e)
		positionProcessEmployeeList.value = []
	}
}

const loadSprayProcessList = async () => {
	try {
		const res = await callWorkflowListAll({
			worksheetId: SPRAY_PROCESS_WORKSHEET_ID,
			filters: [],
			silent: true
		}, 100)
		const rows = Array.isArray(res?.data) ? res.data : []
		sprayProcessList.value = rows.map((item) => ({
			id: item.rowid || '',
			processName: formatFieldValue(item[SPRAY_PROCESS_FIELD_MAP.processName]) || '-',
			employeeName: formatFieldValue(item[SPRAY_PROCESS_FIELD_MAP.employeeName]) || '-'
		}))
	} catch (e) {
		console.error('加载喷涂员工工序表失败:', e)
		sprayProcessList.value = []
	}
}

const loadSprayEmployees = async () => {
	try {
		const wsFilter = employeeWorkshopFilter.value
		const filters = [
			{ controlId: '66bc55673f78a8b841f28f1b', dataType: 2, spliceType: 1, filterType: 2, values: ['在职'] },
			{ controlId: '66bc55b83f78a8b841f28f3c', dataType: 2, spliceType: 1, filterType: 2, values: ['是'] }
		]
		if (wsFilter) {
			filters.push({
				controlId: '6960707f9223cfe3a0c16678',
				dataType: 2,
				spliceType: 1,
				filterType: 2,
				values: [wsFilter]
			})
		}

		const res = await callWorkflowListAll({
			worksheetId: '68f6f149c729de3f57a0a358',
			filters,
			silent: true
		}, 100)
		const rows = Array.isArray(res?.data) ? res.data : []
		sprayEmployeeList.value = rows.map((item) => ({
			id: item.rowid || '',
			name: formatFieldValue(item['6695dc2a2503723eec1aa766']) || '-',
			totalHours: 0,
			wage: 0,
			barHeight: '0%',
			barColor: '#5884f1'
		}))
	} catch (e) {
		console.error('加载喷涂人事档案数据失败:', e)
		sprayEmployeeList.value = []
	}
}

const closeConfirmDispatchModal = () => {
	showConfirmDispatchModal.value = false
	confirmDispatchCount.value = 0
	confirmDispatchRowids.value = []
}

// 从工序员工栏直接打开员工选择框
const openEmployeeSelectorFromProcess = async (processes, idx) => {
	const process = processes[idx]
	if (!process) return

	// 限制：工序未勾选时无法打开
	if (!selectedProcessIds.value.includes(process.rowid)) {
		uni.showToast({ title: '请先勾选该工序', icon: 'none' })
		return
	}

	// 限制：勾选工序未绑定预派工时无法打开
	if (!process.preDispatchRowid) {
		uni.showToast({ title: '请先点击确定绑定', icon: 'none' })
		return
	}

	// 获取该员工组起始位置的工序信息
	const groupStartIdx = getEmployeeGroupStart(processes, idx)
	const groupStartProcess = processes[groupStartIdx]

	// 判断显示工序名称还是岗位工序：岗位工序不为空时优先显示岗位工序
	const positionProcessName = process.positionProcess || groupStartProcess.positionProcess || ''
	const craftPositionName = process.craftPosition || groupStartProcess.craftPosition || ''
	const processDisplay = (positionProcessName || craftPositionName || groupStartProcess.processName || '')

	// 设置选择框为独立打开模式
	employeeSelectorMode.value = 'process'

	// 初始化 editData 用于选择框状态
	editData.value = {
		rowid: process.preDispatchRowid || '',
		processDisplay: processDisplay,
		employeeName: '',
		employeeId: '',
		employeeNames: [],
		selectedEmployeeIds: [],
		selectedEmployeeNames: []
	}

	// 立即显示选择框
	showEmployeeSelector.value = true

	// 异步加载员工数据并匹配当前已选员工
	loadSelectorEmployeeData(groupStartProcess)
}

// 加载员工选择框数据：优先使用缓存，只在缓存无效时请求接口
const loadSelectorEmployeeData = async (groupStartProcess) => {
	// 顶部派工日期已切换时先丢弃上一日期的员工数据：
	// 否则新数据加载完成前，列表仍展示且可点选旧日期的员工，
	// 保存时会绑定到错误日期的员工记录（员工表一天一条，rowid 不同）
	if (lastEmployeeOptionsParams.value.date && lastEmployeeOptionsParams.value.date !== filterDate.value) {
		allEmployeeOptions.value = []
	}
	if (allEmployeeOptions.value.length === 0) {
		employeeListLoading.value = true
	}
	try {
		await loadEmployeeOptions()
		sortEmployeeOptionsByPosition()

		// 匹配当前员工：工序关联预派工的员工名，在缓存的员工列表中按姓名匹配
		const currentNames = groupStartProcess.employeeNames || []
		if (currentNames.length > 0 && allEmployeeOptions.value.length > 0) {
			const matchedIds = []
			const matchedNames = []
			allEmployeeOptions.value.forEach(emp => {
				if (currentNames.includes(emp.name)) {
					matchedIds.push(emp.id)
					matchedNames.push(emp.name)
				}
			})
			editData.value.selectedEmployeeIds = matchedIds
			editData.value.selectedEmployeeNames = matchedNames
		}
	} catch (e) {
		console.error('加载员工数据失败:', e)
	} finally {
		employeeListLoading.value = false
	}
}

// 切换车间下拉框显示
const toggleWorkshopDropdown = () => {
	showWorkshopDropdown.value = !showWorkshopDropdown.value
}

// 选择车间：仅切换展示车间（前端过滤）；员工已按当天全量缓存，此处不再请求后端，
// 已勾选的其它车间员工保留，切换回对应车间即恢复勾选
const selectWorkshop = async (ws) => {
	selectedSelectorWorkshop.value = ws
	showWorkshopDropdown.value = false
}

// 切换员工类型（普/临）：数据已合并，只需要切换筛选条件
const switchEmployeeType = async (type) => {
	if (employeeTypeFilter.value === type) return
	employeeTypeFilter.value = type
}

// 确认员工编辑：从员工选择框独立打开时保存员工变更
const confirmEmployeeEdit = async () => {
	const preDispatchRowid = editData.value.rowid
	const selectedEmployeeIds = editData.value.selectedEmployeeIds || []
	if (!preDispatchRowid) {
		uni.showToast({ title: '缺少预派工记录', icon: 'none' })
		return
	}

	// 构建请求数据：员工始终传递，没选择员工时传空数组
	const requestData = {
		rowid: preDispatchRowid,
		employees: selectedEmployeeIds
	}

	try {
		uni.showLoading({ title: '保存中...' })
		await http.post(PRE_DISPATCH_UPDATE_URL, requestData)
		uni.hideLoading()
		uni.showToast({ title: '保存成功', icon: 'success' })

		// 关闭选择框
		closeEmployeeSelector()

		// 轮询等待预派工记录的员工信息更新完成后再刷新
		const updateSuccess = await waitForPreDispatchEmployeeUpdate(preDispatchRowid, selectedEmployeeIds)
		if (!updateSuccess) {
			console.warn('员工信息更新超时，但仍继续刷新')
		}

		// 刷新工序列表的员工数据：清除缓存并重新加载当前选中产品的工序
		const targetProduct = productList.value.find(p =>
			p.preDispatchRowids && p.preDispatchRowids.includes(preDispatchRowid)
		)
		if (targetProduct) {
			// 清除该产品的工序缓存
			const idx = loadedProductIds.value.indexOf(targetProduct.uniqueKey)
			if (idx > -1) loadedProductIds.value.splice(idx, 1)
			// 从 processList 中移除该产品的旧工序
			processList.value = processList.value.filter(p => p.productRowid !== targetProduct.uniqueKey)
			// 重新加载工序
			await loadProductProcesses(targetProduct)
		}

		// 刷新底部员工列表
		loadWorkshopEmployees()

		// 刷新汇总
		loadEmployeeDispatchSummary()
	} catch (e) {
		uni.hideLoading()
		console.error('保存员工编辑失败:', e)
		uni.showToast({ title: '保存失败', icon: 'none' })
	}
}

function getTomorrowDate() {
	const tomorrow = new Date()
	tomorrow.setDate(tomorrow.getDate() + 1)
	const year = tomorrow.getFullYear()
	const month = String(tomorrow.getMonth() + 1).padStart(2, '0')
	const day = String(tomorrow.getDate()).padStart(2, '0')
	return `${year}-${month}-${day}`
}

// 员工选择框数据请求序号：仅最新一次请求可写入结果（见 loadEmployeeOptions）
let employeeOptionsRequestSeq = 0

const loadEmployeeOptions = async () => {
	try {
		const currentDate = filterDate.value
		// 全量数据按日期缓存，缓存有效（当天 + 列表非空）时直接复用；切车间/类型走前端过滤不触发重拉
		if (
			allEmployeeOptions.value.length > 0 &&
			lastEmployeeOptionsParams.value.date === currentDate
		) {
			return
		}
		// 请求序号：只允许最新一次请求写入结果，
		// 避免切换日期后旧日期的请求晚返回、把新日期的员工数据覆盖成旧日期的
		const reqSeq = ++employeeOptionsRequestSeq
		// 按当前所选日期全量拉取（不再按车间过滤，车间在展示层过滤）
		const empList = await loadWorkshopEmployeesForSelector()
		// 请求期间日期又变了，或已发出更新的请求 → 丢弃本次结果
		if (reqSeq !== employeeOptionsRequestSeq || currentDate !== filterDate.value) {
			return
		}
		allEmployeeOptions.value = empList.map(item => ({
			id: item.id || '',
			name: item.name || '-',
			position: item.position || '',
			workshop: item.workshop || '',
			totalHours: item.totalHours || 0,
			wage: item.wage || 0,
			isNewEmployee: item.isNewEmployee || false,
			isTempEmployee: item.isTempEmployee || false,
			dispatchWorkDate: currentDate
		}))
		// 记录当前筛选条件
		lastEmployeeOptionsParams.value = {
			date: currentDate
		}
	} catch (error) {
		console.error('加载员工列表失败:', error)
		allEmployeeOptions.value = []
	}
}

const getPositionMatchIndex = (positionText, targetName) => {
	if (!positionText || !targetName) return Infinity
	const positions = positionText.split(/[,，]/).map(p => p.trim()).filter(Boolean)
	const index = positions.findIndex(p => p.includes(targetName))
	return index >= 0 ? index : Infinity
}

// 提取临时工姓名末尾的数字：临时工2 → 2；非"临时工N"格式返回 null
const getTempEmployeeNumber = (name) => {
	const match = /^临时工(\d+)$/.exec(String(name || '').trim())
	return match ? parseInt(match[1], 10) : null
}

const sortEmployeeOptionsByPosition = (target = '') => {
	// 优先使用调用方传入的目标工序名，未传时回退到当前编辑上下文
	const targetName = target || editData.value.processDisplay || ''

	const sorted = [...allEmployeeOptions.value].sort((a, b) => {
		// 两个都是临时工时，按姓名末尾数字升序（临时工1、临时工2、...）
		const aNum = getTempEmployeeNumber(a.name)
		const bNum = getTempEmployeeNumber(b.name)
		if (aNum !== null && bNum !== null) {
			return aNum - bNum
		}
		// 有目标工序名时，岗位匹配度优先
		if (targetName) {
			const aIndex = getPositionMatchIndex(a.position, targetName)
			const bIndex = getPositionMatchIndex(b.position, targetName)
			if (aIndex !== bIndex) {
				return aIndex - bIndex
			}
		}
		return String(a.name || '').localeCompare(String(b.name || ''))
	})
	allEmployeeOptions.value = sorted
}

const closeEmployeeSelector = () => {
	showEmployeeSelector.value = false
	// 关闭时清空搜索：下次打开按当前车间 + 员工类型完整展示
	clearEmployeeSearch()
}

const toggleEmployee = (emp) => {
	const ids = editData.value.selectedEmployeeIds
	const names = editData.value.selectedEmployeeNames
	const idx = ids.indexOf(emp.id)
	if (idx >= 0) {
		ids.splice(idx, 1)
		names.splice(idx, 1)
	} else {
		ids.push(emp.id)
		names.push(emp.name)
	}
	// sync single employee field (first selected)
	if (ids.length > 0) {
		editData.value.employeeId = ids[0]
		editData.value.employeeName = names[0]
	} else {
		editData.value.employeeId = ''
		editData.value.employeeName = ''
	}
}

// 页面首次挂载时加载全部数据（含字典）
const refreshPage = async () => {
	uni.showLoading({ title: '加载中...', mask: true })
	// 读取本地保存的同步勾选开关状态
	loadSyncSelectEnabled()
	// 字典与产品列表并行加载：左侧产品列表不依赖字典，优先让用户看到内容
	const dictLoad = loadProcessDictMap().then(() => Promise.all([
		loadCraftPositionList(),
		loadPositionProcessDict(),
		loadCraftPositionMap(),    // 获取工序归类表（用于同类别同步勾选）
	]))
	const productLoad = loadProducts(true)
	await Promise.all([dictLoad, productLoad])
	// 加载圈消失后再后台拉员工数据，减少进入页面等待时间
	uni.hideLoading()
	loadWorkshopEmployees()
	loadEmployeeDispatchSummary()
}

// 从其他页面返回时，若字典已加载则只刷新产品和员工，避免重复拉字典
const refreshPageOnShow = async () => {
	if (processDictMap.value.size > 0 && productList.value.length > 0) {
		// 工艺配置等操作可能修改工序数据，返回后需清空工序缓存并重新加载选中产品的工序
		await refreshProductsAndProcesses(false)
	} else {
		await refreshPage()
	}
}

onMounted(refreshPage)
onShow(refreshPageOnShow)
</script>

<style scoped lang="scss">
@keyframes panel-slide-in {
	0% { opacity: 0; transform: translateX(-10px); }
	100% { opacity: 1; transform: translateX(0); }
}

.pre-dispatched-container {
	height: 100vh;
	width: 100vw;
	background-color: #f5f7fa;
	display: flex;
	flex-direction: column;

	.header {
		height: px2vw(70px);
		width: 100%;
		display: flex;
		justify-content: space-between;
		align-items: center;
		background-color: #5884f1;
		flex-shrink: 0;
		position: relative;
		z-index: 200;
		padding: 0 px2vw(20px);
		box-sizing: border-box;

		image {
			margin-right: px2vw(16px);
			height: px2vw(40px);
			width: px2vw(40px);
			flex-shrink: 0;
		}

		.header-type-picker {
			margin-right: px2vw(16px);
			flex-shrink: 0;

			.header-type-display {
				display: flex;
				align-items: center;
				gap: px2vw(8px);
				min-width: px2vw(160px);
				box-sizing: border-box;
				padding: px2vw(8px) px2vw(20px);
				background-color: rgba(255, 255, 255, 0.2);
				border: 1px solid rgba(255, 255, 255, 0.3);
				border-radius: px2vw(8px);

				.header-type-badge {
					min-width: px2vw(36px);
					height: px2vw(32px);
					padding: 0 px2vw(8px);
					border-radius: px2vw(16px);
					background-color: #f56c6c;
					color: #fff;
					font-size: px2vw(20px);
					font-weight: bold;
					line-height: 1;
					display: flex;
					align-items: center;
					justify-content: center;
					box-sizing: border-box;
					white-space: nowrap;
				}
			}

			.header-type-text {
				font-size: px2vw(26px);
				color: #fff;
				font-weight: 500;
			}

			.header-type-icon {
				font-size: px2vw(20px);
				color: #fff;
			}
		}

		.header-date-picker {
			margin-right: px2vw(16px);
			flex-shrink: 0;

			.header-date-display {
				display: flex;
				align-items: center;
				gap: px2vw(8px);
				padding: px2vw(8px) px2vw(16px);
				background-color: rgba(255, 255, 255, 0.2);
				border: 1px solid rgba(255, 255, 255, 0.3);
				border-radius: px2vw(8px);
			}

			.header-date-text {
				font-size: px2vw(26px);
				color: #fff;
				font-weight: 500;
			}

			.header-date-icon {
				font-size: px2vw(20px);
				color: #fff;
			}
		}

		.header-btn-bar {
			flex: 1;
			display: flex;
			justify-content: center;
			align-items: center;
			gap: px2vw(16px);
			overflow: visible;
		}

		.header-btn {
			flex-shrink: 0;
			display: flex;
			align-items: center;
			justify-content: center;
			padding: 0 px2vw(32px);
			height: px2vw(48px);
			line-height: px2vw(48px);
			border-radius: px2vw(24px);
			font-size: px2vw(24px);
			color: #fff;
			background-color: rgba(255, 255, 255, 0.2);
			border: 1px solid rgba(255, 255, 255, 0.3);
			text-align: center;
			transition: all 0.2s ease;

			&.active {
				background-color: #fff;
				color: #5884f1;
				border-color: #fff;
				font-weight: bold;
			}
		}

		.header-config-btn {
			flex-shrink: 0;
			display: flex;
			align-items: center;
			justify-content: center;
			padding: 0 px2vw(24px);
			height: px2vw(48px);
			line-height: px2vw(48px);
			border-radius: px2vw(24px);
			font-size: px2vw(24px);
			color: #5884f1;
			background-color: #fff;
			border: 1px solid #fff;
			text-align: center;
			transition: all 0.2s ease;

			&:active {
				background-color: rgba(255, 255, 255, 0.8);
			}
		}

		.header-refresh-btn {
			flex-shrink: 0;
			display: flex;
			align-items: center;
			justify-content: center;
			padding: 0 px2vw(24px);
			height: px2vw(48px);
			line-height: px2vw(48px);
			border-radius: px2vw(24px);
			font-size: px2vw(24px);
			color: #fff;
			background-color: rgba(255, 255, 255, 0.2);
			border: 1px solid rgba(255, 255, 255, 0.3);
			text-align: center;
			transition: all 0.2s ease;
			margin-right: px2vw(16px);

			&:active {
				background-color: rgba(255, 255, 255, 0.35);
			}
		}
	}

	.search-box {
			background-color: #fff;
			padding: px2vw(8px) px2vw(10px);
			border-bottom: 1px solid #eee;
			flex-shrink: 0;

			.search-row {
				display: flex;
				gap: px2vw(10px);
				margin-bottom: px2vw(10px);

				&.search-row:first-of-type,
				&.search-row--spec {
					display: none;
				}

				&.search-row--date {
					margin-bottom: 0;
				}

				.search-input {
					flex: 1;
					height: px2vw(70px);
					background-color: #f5f7fa;
					border-radius: px2vw(8px);
					padding: 0 px2vw(16px);
					font-size: px2vw(24px);

					&.search-input--spec {
						height: px2vw(60px);
						font-size: px2vw(22px);
					}
				}

				.btn-reset,
				.btn-search {
					flex-shrink: 0;
					padding: 0 px2vw(24px);
					height: px2vw(70px);
					line-height: px2vw(70px);
					border-radius: px2vw(8px);
					font-size: px2vw(26px);
					text-align: center;
				}

				.btn-reset {
					background-color: #f5f7fa;
					color: #666;
				}

				.date-picker-wrapper {
					flex-shrink: 0;
				}

				.btn-group-right {
					flex: 1;
					display: flex;
					justify-content: flex-end;
					align-items: center;
					gap: px2vw(12px);
				}

				.date-picker {
					width: auto;
					min-width: px2vw(280px);
					height: px2vw(70px);
					background-color: #f5f7fa;
					border-radius: px2vw(8px);
					padding: 0 px2vw(16px);
					display: flex;
					align-items: center;
					font-size: px2vw(28px);

					.date-label {
						color: #666;
						font-size: px2vw(28px);
					}

					.date-value {
						color: #333;
						font-size: px2vw(28px);
					}
				}

				.btn-add-pre {
					flex-shrink: 0;
					height: px2vw(70px);
					padding: 0 px2vw(24px);
					background-color: #27ae60;
					color: #fff;
					border-radius: px2vw(8px);
					font-size: px2vw(26px);
					display: flex;
					align-items: center;
					justify-content: center;
				}

				.btn-confirm-dispatch {
					flex-shrink: 0;
					height: px2vw(70px);
					padding: 0 px2vw(24px);
					background-color: #3498db;
					color: #fff;
					border-radius: px2vw(8px);
					font-size: px2vw(26px);
					display: flex;
					align-items: center;
					justify-content: center;
				}

				.btn-refresh {
					flex-shrink: 0;
					height: px2vw(70px);
					padding: 0 px2vw(24px);
					background-color: #f39c12;
					color: #fff;
					border-radius: px2vw(8px);
					font-size: px2vw(26px);
					display: flex;
					align-items: center;
					justify-content: center;
				}
			}
		}

	.dropdown-panel-overlay {
		position: absolute;
		left: 0;
		right: 0;
		top: 0;
		bottom: 0;
		background-color: rgba(0, 0, 0, 0.2);
		z-index: 100;
	}

	.dropdown-panel-wrapper {
		position: absolute;
		left: 0;
		right: 0;
		top: px2vw(70px);
		height: 33vh;
		transform: translateY(calc(-33vh));
		transition: transform 0.3s ease;
		z-index: 103;
		pointer-events: none;

		&.open {
			transform: translateY(0);
			pointer-events: auto;
		}

		&.spray-panel {
			height: 25vh;
			transform: translateY(calc(-25vh));

			&.open {
				transform: translateY(0);
			}

			.dropdown-panel {
				height: 25vh;

				.dropdown-panel-content {
					display: flex;
					flex-direction: column;
				}
			}
		}

		.dropdown-panel {
			width: 100%;
			height: 33vh;
			flex: 0 0 auto;
			min-height: 0;
			background-color: #fff;
			border-bottom: 1px solid #eee;
			overflow: hidden;
			display: flex;
			flex-direction: column;
			pointer-events: auto;

			.dropdown-panel-content {
				width: 100%;
				flex: 1;
				padding: px2vw(20px);
				overflow: hidden;
				background-color: #fff;
			}

			.spray-grid {
				width: 100%;
				flex: 1;
				display: flex;
				flex-wrap: wrap;
				align-content: flex-start;
				gap: px2vw(16px);
				overflow-y: auto;
				padding: px2vw(60px) px2vw(10px) px2vw(10px);

				.spray-item {
					width: px2vw(140px);
					height: px2vw(140px);
					display: flex;
					flex-direction: row;
					border: 1px solid #ddd;
					border-radius: px2vw(8px);
					overflow: hidden;
					background-color: #fff;

					&.expanded {
						border-color: #5884f1;
						box-shadow: 0 0 px2vw(8px) rgba(88, 132, 241, 0.3);
					}

					.spray-half {
						flex: 1;
						display: flex;
						align-items: center;
						justify-content: center;
						padding: px2vw(8px);
						font-size: px2vw(20px);
						color: #333;
						writing-mode: vertical-rl;
						text-orientation: upright;
						letter-spacing: px2vw(4px);
						word-break: break-all;
					}

					.spray-left {
						background-color: #e8f4f8;
						border-right: 1px solid #ddd;
					}

					.spray-right {
						background-color: #fff;
					}
				}
			}

			.spray-expand-panel {
				width: 100%;
				height: px2vw(220px);
				margin-top: px2vw(16px);
				padding: px2vw(10px);
				background-color: #f9f9f9;
				border-radius: px2vw(8px);
				overflow: hidden;

				.spray-expand-title {
					font-size: px2vw(22px);
					color: #333;
					font-weight: bold;
					margin-bottom: px2vw(10px);
				}

				.employee-chart-scroll {
					height: calc(100% - #{px2vw(40px)});
				}
			}

			.employee-chart-scroll {
				width: 100%;
				height: 100%;
				overflow-x: auto;
				overflow-y: hidden;
				white-space: nowrap;
			}

			.employee-chart {
				height: 100%;
				display: inline-flex;
				align-items: flex-end;
				gap: px2vw(24px);
				padding: px2vw(10px);
				min-width: 100%;
				box-sizing: content-box;

				.employee-chart-column {
					flex: 0 0 auto;
					width: px2vw(52px);
					height: 87%;
					display: inline-flex;
					flex-direction: column;
					align-items: center;
					justify-content: flex-end;

					.employee-chart-bar {
						width: 100%;
						min-height: px2vw(40px);
						height: 100%;
						display: flex;
						align-items: center;
						justify-content: center;
						border-radius: px2vw(8px);
						writing-mode: vertical-rl;
						overflow: hidden;

						&.process-bar {
							background-color: #5884f1;
						}

						&.attendance-bar {
							writing-mode: horizontal-tb;
							flex-direction: column;
							justify-content: space-between;
							padding: px2vw(8px) 0;
						}

						.employee-chart-name {
							font-size: px2vw(20px);
							color: #fff;
							writing-mode: vertical-rl;
							white-space: nowrap;
							overflow: hidden;
							text-overflow: ellipsis;
							max-height: 100%;
							padding: px2vw(8px) 0;
							flex: 1;
							min-height: 0;
							display: flex;
							align-items: center;
							justify-content: center;
						}

						.attendance-btn {
							flex-shrink: 0;
							width: px2vw(36px);
							height: px2vw(36px);
							display: flex;
							align-items: center;
							justify-content: center;
							border-radius: 50%;
							font-size: px2vw(18px);
							font-weight: bold;
							color: #fff;
							margin: px2vw(8px) 0;

							&.attendance-btn-up {
								background-color: rgba(0, 0, 0, 0.3);
							}

							&.attendance-btn-down {
								background-color: rgba(0, 0, 0, 0.3);
							}
						}
					}
				}

				.employee-expand-panel {
					animation: panel-slide-in 0.25s ease;
					margin-left: px2vw(12px);
					margin-right: px2vw(12px);
					flex: 0 0 auto;
					width: px2vw(220px);
					height: 87%;
					display: flex;
					flex-direction: column;
					align-items: stretch;
					overflow-y: auto;
					gap: px2vw(8px);
					box-sizing: border-box;

					.expand-process-item {
						flex: 0 0 auto;
						width: 100%;
						min-height: px2vw(50px);
						display: flex;
						align-items: center;
						gap: px2vw(8px);
						padding: px2vw(8px) px2vw(12px);
						background-color: #f5f7fa;
						border-radius: px2vw(4px);
						font-size: px2vw(20px);
						color: #333;
						white-space: nowrap;

						&.selected {
							background-color: #5884f1;
							color: #fff;

							.expand-process-seq {
								color: #fff;
							}
						}

						.expand-process-seq {
							font-weight: bold;
							color: #5884f1;
							min-width: px2vw(28px);
							text-align: center;
							font-size: px2vw(22px);
						}

						.expand-process-name {
							flex: 1;
							white-space: nowrap;
							font-size: px2vw(20px);
						}

						.expand-process-delete {
							width: px2vw(36px);
							height: px2vw(36px);
							display: flex;
							align-items: center;
							justify-content: center;
							font-size: px2vw(24px);
							color: #e74c3c;
							margin-left: px2vw(8px);
						}
					}
				}

				.employee-chart-empty {
					padding: px2vw(40px) 0;
					text-align: center;
					width: 100%;

					text {
						font-size: px2vw(22px);
						color: #999;
					}
				}
			}
		}
	}

	.process-dropdown-overlay {
		position: absolute;
		top: 0;
		left: 0;
		right: 0;
		bottom: 0;
		background-color: transparent;
		z-index: 100;
		pointer-events: none;
	}

	.process-dropdown-wrapper {
		position: absolute;
		left: 0;
		right: 0;
		top: px2vw(70px);
		height: calc(33vh + #{px2vw(40px)});
		transform: translateY(calc(-33vh));
		transition: transform 0.3s ease;
		z-index: 102;
		display: flex;
		flex-direction: column;
		align-items: center;
		pointer-events: none;

		&.open {
			transform: translateY(33vh);
			pointer-events: auto;
		}

		.dropdown-panel {
			width: 100%;
			height: 33vh;
			flex: 0 0 auto;
			min-height: 0;
			background-color: #fff;
			border-bottom: 1px solid #eee;
			/* 允许车间下拉浮层溢出面板，避免被裁切 */
			overflow: visible;
			display: flex;
			flex-direction: column;
			pointer-events: auto;

			.dropdown-panel-content {
				width: 100%;
				flex: 1;
				padding: px2vw(20px);
				overflow: visible;
				background-color: #fff;
				display: flex;
				flex-direction: column;
				gap: px2vw(16px);
			}

			/* 第二层抽屉控制条：工序/岗位切换 + 车间筛选 */
			.process-dropdown-controls {
				display: flex;
				align-items: center;
				justify-content: space-between;
				flex-shrink: 0;

				.type-switch {
					display: flex;
					background-color: #f0f0f0;
					border-radius: px2vw(8px);
					overflow: hidden;
					gap: px2vw(4px);
					padding: px2vw(4px);

					.type-switch-btn {
						padding: px2vw(5px) px2vw(16px);
						font-size: px2vw(24px);
						color: #666;
						background-color: transparent;
						border-radius: px2vw(6px);

						/* 非拉伸车间不可选工序 */
						&.disabled {
							color: #ccc;
						}

						&.active {
							color: #fff;
							background-color: #1890ff;
						}
					}
				}

				.ws-picker-wrap {
					position: relative;
				}

				.ws-picker {
					display: flex;
					align-items: center;
					padding: px2vw(8px) px2vw(16px);
					background-color: #f5f5f5;
					border-radius: px2vw(8px);
					font-size: px2vw(24px);
					color: #666;

					.picker-arrow {
						margin-left: px2vw(8px);
						font-size: px2vw(20px);
						color: #999;
					}
				}

				.ws-dropdown {
					position: absolute;
					top: 100%;
					right: 0;
					margin-top: px2vw(8px);
					background-color: #fff;
					border: 1px solid #eee;
					border-radius: px2vw(8px);
					box-shadow: 0 px2vw(8px) px2vw(16px) rgba(0, 0, 0, 0.1);
					z-index: 1010;

					.ws-dropdown-item {
						padding: px2vw(16px) px2vw(24px);
						font-size: px2vw(24px);
						color: #666;
						white-space: nowrap;

						&.active {
							color: #007aff;
							background-color: #f0f8ff;
						}

						&:active {
							background-color: #f5f5f5;
						}
					}
				}
			}

			.employee-chart-scroll {
				width: 100%;
				flex: 1;
				min-height: 0;
				overflow-y: auto;
				overflow-x: hidden;
			}

			/* 工序/岗位候选：等宽单元格网格，长名称自动换行完整显示 */
			.process-candidate-grid {
				display: grid;
				grid-template-columns: repeat(auto-fill, minmax(px2vw(200px), 1fr));
				gap: px2vw(12px);
				align-content: flex-start;
			}

			.process-candidate-item {
				box-sizing: border-box;
				min-height: px2vw(56px);
				display: flex;
				align-items: center;
				justify-content: center;
				padding: px2vw(10px) px2vw(12px);
				font-size: px2vw(24px);
				line-height: px2vw(34px);
				color: #333;
				text-align: center;
				background-color: #f5f5f5;
				border: 1px solid #ddd;
				border-radius: px2vw(8px);
				word-break: break-all;

				&:active {
					background-color: #5884f1;
					color: #fff;
					border-color: #5884f1;
				}
			}

			.process-candidate-empty {
				width: 100%;
				padding: px2vw(40px) 0;
				text-align: center;

				text {
					font-size: px2vw(22px);
					color: #999;
				}
			}
		}
	}

	.spray-process-dropdown-wrapper {
		position: absolute;
		left: 0;
		right: 0;
		top: px2vw(70px);
		height: calc(25vh + #{px2vw(40px)});
		transform: translateY(calc(-25vh));
		transition: transform 0.3s ease;
		z-index: 102;
		display: flex;
		flex-direction: column;
		align-items: center;
		pointer-events: none;

		&.open {
			transform: translateY(25vh);
			pointer-events: auto;
		}

		.dropdown-panel {
			width: 100%;
			height: 25vh;
			flex: 0 0 auto;
			min-height: 0;
			background-color: #fff;
			border-bottom: 1px solid #eee;
			overflow: hidden;
			display: flex;
			flex-direction: column;
			pointer-events: auto;

			.dropdown-panel-content {
				width: 100%;
				flex: 1;
				padding: px2vw(20px);
				overflow: hidden;
				background-color: #fff;
			}

			.employee-chart-scroll {
				width: 100%;
				height: 100%;
				overflow-x: auto;
				overflow-y: hidden;
				white-space: nowrap;
			}

			.employee-chart {
				height: calc(100% - #{px2vw(30px)});
				display: inline-flex;
				align-items: flex-end;
				gap: px2vw(24px);
				padding: px2vw(30px) px2vw(10px) px2vw(10px);
				min-width: 100%;
				box-sizing: content-box;

				.employee-chart-column {
					flex: 0 0 auto;
					width: px2vw(52px);
					height: 100%;
					display: inline-flex;
					flex-direction: column;
					align-items: center;
					justify-content: flex-end;

					.employee-chart-bar {
						width: 100%;
						min-height: px2vw(40px);
						display: flex;
						align-items: center;
						justify-content: center;
						border-radius: px2vw(8px) px2vw(8px) 0 0;
						writing-mode: vertical-rl;
						overflow: hidden;

						&.process-bar {
							background-color: #5884f1;
						}

						.employee-chart-name {
							font-size: px2vw(20px);
							color: #fff;
							writing-mode: vertical-rl;
							white-space: nowrap;
							overflow: hidden;
							text-overflow: ellipsis;
							max-height: 100%;
							padding: px2vw(8px) 0;
						}
					}
				}

				.employee-chart-empty {
					padding: px2vw(40px) 0;
					text-align: center;
					width: 100%;

					text {
						font-size: px2vw(22px);
						color: #999;
					}
				}
			}
		}
	}

	.main-content {
		flex: 1;
		display: flex;
		overflow: hidden;
		height: 0;

		.left-panel {
			width: px2vw(540px);
			background-color: #fff;
			border-right: 1px solid #eee;
			display: flex;
			flex-direction: column;
			flex-shrink: 0;
			position: relative;

			.panel-title {
				height: px2vw(60px);
				line-height: px2vw(60px);
				text-align: center;
				font-size: px2vw(30px);
				font-weight: bold;
				color: #333;
				background-color: #f5f7fa;
				border-bottom: 1px solid #eee;
				flex-shrink: 0;
				display: flex;
				align-items: center;
				justify-content: space-between;
				padding: 0 px2vw(16px);

				.panel-refresh-btn {
					height: px2vw(40px);
					line-height: px2vw(40px);
					padding: 0 px2vw(18px);
					font-size: px2vw(24px);
					font-weight: normal;
					color: #333;
					background-color: #fff;
					border: px2vw(2px) solid #d9d9d9;
					border-radius: px2vw(10px);
					cursor: pointer;

					&:active {
						background-color: #5884f1;
						color: #fff;
						border-color: #5884f1;
					}
				}
			}

			.sync-select-switch {
				.switch-btn {
					height: px2vw(40px);
					line-height: px2vw(40px);
					padding: 0 px2vw(18px);
					font-size: px2vw(24px);
					font-weight: normal;
					color: #333;
					background-color: #fff;
					border: px2vw(2px) solid #d9d9d9;
					border-radius: px2vw(10px);
					transition: all 0.2s;
					white-space: nowrap;
				}

				.switch-on {
					background-color: #5884f1;
					color: #fff;
					border-color: #5884f1;
				}
			}

			.left-bottom-btns {
				height: px2vw(60px);
				flex-shrink: 0;
				display: flex;
				flex-direction: row;
				align-items: center;
				justify-content: space-around;
				padding: 0 px2vw(10px);
				border-top: 1px solid #eee;
				background-color: #f5f7fa;

				.left-btn {
					margin: 0 px2vw(8px);
					height: px2vw(44px);
					line-height: px2vw(44px);
					border-radius: px2vw(6px);
					text-align: center;
					font-size: px2vw(22px);
					color: #fff;

					// 两个字按钮收窄，四个字按钮加宽
					&.left-btn-add,
					&.left-btn-confirm {
						width: px2vw(150px);
					}

					&.left-btn-delay,
					&.left-btn-remove {
						width: px2vw(90px);
					}

					&.left-btn-add {
						background-color: #3498db;
					}

					&.left-btn-delay {
						background-color: #f39c12;
					}

					&.left-btn-remove {
						background-color: #e74c3c;
					}

					&.left-btn-confirm {
						background-color: #27ae60;
					}
				}
			}

			.product-list {
				flex: 1;
				overflow: hidden;
				background-color: #f8f9fa;

				.order-group {
					margin: px2vw(6px) px2vw(12px);
					background-color: #fff;
					border-radius: px2vw(12px);
					box-shadow: 0 2px 8px rgba(0, 0, 0, 0.06);
					overflow: hidden;

					.order-header {
						display: flex;
						flex-direction: row;
						align-items: center;
						// 上下内边距收紧：右侧客户/日期改为上下两行，贴紧排布保持原行高不变
						padding: px2vw(2px) px2vw(16px);
						background-color: #fff;
						cursor: pointer;

						&:active {
							background-color: #f8f9fa;
						}

						.order-index {
							padding: px2vw(4px) px2vw(10px);
							background-color: #e9ecef;
							border-radius: px2vw(6px);
							font-size: px2vw(18px);
							color: #333;
							font-weight: bold;
							margin-right: px2vw(12px);
							flex-shrink: 0;
						}

						.order-header-main {
							flex: 1;
							display: flex;
							flex-direction: row;
							align-items: center;
							min-width: 0;
							overflow: hidden;
						}

						.order-no {
							font-size: px2vw(24px);
							color: #333;
							font-weight: bold;
							min-width: 0;
							white-space: nowrap;
							overflow: hidden;
							text-overflow: ellipsis;
						}

						// 右侧信息列：客户名称与交货日期上下两行贴紧排布（无外边距，不增加行高）
					.order-header-side {
						display: flex;
						flex-direction: column;
						// 客户名称与交货日期头部（左侧）对齐
						align-items: flex-start;
						margin-left: px2vw(12px);
						flex-shrink: 0;
						min-width: 0;
					}

					// 客户名称：蓝色小字，超长省略
					.order-customer {
						font-size: px2vw(20px);
						color: #5884f1;
						max-width: px2vw(180px);
						white-space: nowrap;
						overflow: hidden;
						text-overflow: ellipsis;
					}

					// 客户名称与交货日期之间的横线隔断（贴紧无外边距）
					.order-side-divider {
						width: 100%;
						height: 1px;
						background-color: #e5e5e5;
					}

					.order-delivery-date {
						font-size: px2vw(20px);
						color: #888;
						white-space: nowrap;
						overflow: hidden;
						text-overflow: ellipsis;
					}

						.order-count {
							margin-left: px2vw(8px);
							font-size: px2vw(20px);
							color: #888;
							font-weight: normal;
							flex-shrink: 0;
						}
					}

					.order-products {
						border-top: 1px solid #f1f3f5;
						padding: px2vw(2px) 0;
					}
				}

				.product-item {
					padding: px2vw(8px) px2vw(16px);
					display: flex;
					flex-direction: row;
					align-items: center;
					flex-wrap: wrap;
					transition: background-color 0.15s ease;

					&:active {
						background-color: #f8f9fa;
					}

					&.product-active {
						background-color: #e7f5ff;
						border-left: px2vw(4px) solid #339af0;
					}

					.product-index {
						width: px2vw(32px);
						height: px2vw(32px);
						line-height: px2vw(32px);
						text-align: center;
						background-color: #e9ecef;
						color: #333;
						border-radius: 50%;
						font-size: px2vw(16px);
						font-weight: bold;
						flex-shrink: 0;
						margin: 0 px2vw(4px);
					}
					.product-content {
						flex: 1;
						min-width: 0;
						display: flex;
						flex-direction: column;
						gap: px2vw(2px);
					}

					.product-info {
						flex: none;
						width: 100%;
						display: flex;
						flex-direction: row;
						align-items: center;
						margin-left: px2vw(12px);
						min-width: 0;
					}

					.product-suite-name {
						font-size: px2vw(22px);
						color: #666;
						font-weight: normal;
						line-height: 1.35;
						margin-left: px2vw(12px);
						min-width: 0;
						// 套装产品名称完整换行展示，不截断；卡片高度随内容自动撑高
						word-break: break-all;
						white-space: normal;
					}


					.product-name {
						font-size: px2vw(24px);
						color: #333;
						white-space: nowrap;
						overflow: hidden;
						text-overflow: ellipsis;
						min-width: 0;
					}

					.product-delivery-date {
						font-size: px2vw(24px);
						color: #888;
						margin-left: px2vw(12px);
						white-space: nowrap;
						overflow: hidden;
						text-overflow: ellipsis;
						flex-shrink: 0;
					}

					.product-btns {
						display: flex;
						flex-direction: row;
						align-items: center;
						flex-shrink: 0;
						gap: px2vw(8px);
					}

					.expand-btn {
						width: px2vw(40px);
						height: px2vw(40px);
						line-height: px2vw(40px);
						text-align: center;
						border-radius: 50%;
						font-size: px2vw(22px);
						color: #666;
						background-color: #f1f3f5;
						flex-shrink: 0;
						transition: all 0.15s ease;

						&:active {
							background-color: #dee2e6;
						}
					}

					.dispatch-icon {
						width: px2vw(32px);
						height: px2vw(32px);
						border-radius: 50%;
						background-color: #5884f1;
						display: flex;
						flex-direction: column;
						justify-content: center;
						align-items: center;
						gap: px2vw(3px);
						flex-shrink: 0;
						transition: all 0.15s ease;

						&:active {
							background-color: #4a73d8;
						}

						.dispatch-icon-line {
							width: px2vw(14px);
							height: px2vw(3px);
							background-color: #fff;
							border-radius: px2vw(2px);
						}
					}

					.product-spec {
						width: 100%;
						background-color: #f1f3f5;
						border-radius: px2vw(8px);
						padding: px2vw(8px) px2vw(12px);
						font-size: px2vw(16px);
						color: #666;
						margin-top: px2vw(8px);
						margin-left: px2vw(50px);

						.spec-row {
							display: flex;
							flex-direction: row;
							padding: px2vw(3px) 0;
							border-bottom: 1px solid #e0e0e0;

							&:last-child {
								border-bottom: none;
							}

							.spec-value {
								flex: 1;
								min-width: 0;
								word-break: break-all;
								color: #333;
								font-size: px2vw(22px);
							}
						}
					}
				}
			}
			.empty-wrap {
				position: absolute;
				top: px2vw(60px);
				left: 0;
				right: 0;
				bottom: px2vw(60px);
				display: flex;
				flex-direction: column;
				align-items: center;
				justify-content: center;
				padding: px2vw(40px);
				background: linear-gradient(180deg, #f8f9fa 0%, #ffffff 100%);
				z-index: 1;

				.empty-text {
					font-size: px2vw(28px);
					color: #4a4a4a;
					font-weight: 600;
					margin-bottom: px2vw(12px);
					display: block;
				}

				.empty-tip {
					font-size: px2vw(20px);
					color: #8c8c8c;
					display: block;
				}
			}
		}

		.right-panel {
			flex: 1;
			display: flex;
			flex-direction: column;
			overflow: hidden;

			&.employee-expanded {
				.right-panel-top {
					flex: 0 0 0;
					border-bottom: none;
				}

				.right-panel-bottom {
					flex: 1;
					height: auto;
				}
			}

			.right-panel-top {
				flex: 1;
				overflow: hidden;
				border-bottom: 1px solid #eee;
			}

			.right-panel-bottom {
				height: px2vw(210px);
				overflow: hidden;
				display: flex;
				flex-direction: row;
				transition: height 0.3s ease;

				.employee-expand-bar {
					width: px2vw(40px);
					height: 100%;
					display: flex;
					align-items: center;
					justify-content: center;
					background-color: #f0f0f0;
					border-right: 1px solid #eee;
					flex-shrink: 0;

					.employee-expand-icon {
						font-size: px2vw(24px);
						color: #666;
					}
				}

				.employee-summary {
					width: px2vw(140px);
					height: 100%;
					display: flex;
					flex-direction: column;
					justify-content: center;
					padding: px2vw(10px);
					border-right: 1px solid #eee;
					background-color: #f9f9f9;
					position: relative;

					.summary-item {
						display: flex;
						flex-direction: row;
						align-items: center;
						justify-content: space-between;
						margin-bottom: px2vw(8px);

						.summary-label {
							font-size: px2vw(20px);
							color: #666;
							white-space: nowrap;
						}

						.summary-value {
							font-size: px2vw(22px);
							color: #333;
							font-weight: bold;
							white-space: nowrap;
						}
					}
				}

				.employee-chart-scroll {
				flex: 1;
				height: 100%;
				overflow-x: auto;
				overflow-y: hidden;
				white-space: nowrap;
			}
			}

			.process-list {
				height: 100%;

				// 单个产品的整块：顶栏（订单编号+产品名称）独立一行，下方才是网格
				.process-table-wrap {
					width: fit-content;
					margin: px2vw(10px);
					border: 1px solid #999;

					// 顶部订单编号 + 产品名称栏：独立块级元素，宽度随内容自适应，
					// 不再横跨网格、不撑开列轨道，无工序时按钮列与标签列依旧并列靠左
					.grid-order-bar {
						background-color: #e9e9e9;
						color: #333;
						font-size: px2vw(28px);
						font-weight: bold;
						padding: 0 px2vw(5px);
						height: px2vw(40px);
						border-bottom: 1px solid #999;
						display: flex;
						align-items: center;
						white-space: nowrap;

						.grid-order-bar-info {
							flex: 1;
							min-width: 0;
							display: flex;
							align-items: center;
							justify-content: flex-start;
							gap: px2vw(24px);
						}

						.grid-order-bar-product {
							font-weight: bold;
							color: #333;
						}

						// 问题描述：多选返工问题会拼接成较长文本，限宽截断避免把标题行撑得过宽
						.grid-order-bar-problem {
							display: inline-block;
							font-weight: normal;
							color: #d4380d;
							max-width: px2vw(700px);
							overflow: hidden;
							text-overflow: ellipsis;
							white-space: nowrap;
							vertical-align: bottom;
						}

						// 合并工序：放在标题信息流中、问题描述与正常工序之间，避免挤占下方按钮列
						.grid-order-bar-merge-btn {
							flex-shrink: 0;
							padding: 0 px2vw(12px);
							height: px2vw(30px);
							display: flex;
							align-items: center;
							justify-content: center;
							border-radius: px2vw(6px);
							background-color: #2e7d32;
							color: #fff;
							font-size: px2vw(22px);
							font-weight: normal;
						}

						// 正常模式返工提醒：与返工模式操作按钮同样固定在标题栏右侧
						.grid-order-bar-rework-btn {
							flex-shrink: 0;
							margin-left: px2vw(12px);
							padding: 0 px2vw(12px);
							height: px2vw(30px);
							display: flex;
							align-items: center;
							justify-content: center;
							border-radius: px2vw(6px);
							background-color: #e6a23c;
							color: #fff;
							font-size: px2vw(22px);
							font-weight: normal;

							&.loading {
								background-color: #c0c4cc;
							}
						}

						// 固定在标题栏右侧，避免挤占左侧竖排操作按钮区
						.grid-order-bar-normal-btn {
							flex-shrink: 0;
							margin-left: px2vw(12px);
							padding: 0 px2vw(12px);
							height: px2vw(30px);
							display: flex;
							align-items: center;
							justify-content: center;
							border-radius: px2vw(6px);
							background-color: #5884f1;
							color: #fff;
							font-size: px2vw(22px);
							font-weight: normal;

							&.disabled {
								background-color: #999;
							}
						}
					}
				}

				.process-table-grid {
					display: grid;
					// 宽度=各列内容之和，超出部分由 scroll-view 横向滚动，工序名长不会被压缩截断
					width: max-content;
					grid-template-rows: repeat(10, auto);

					// 按钮栏：第 1 列，跨全部 10 行
				.grid-product-name {
					grid-row: 1 / span 10;
					// 不撑开第一列轨道：列宽由列模板决定，内部竖排文字超宽时收缩
					min-width: 0;
					overflow: hidden;
					box-sizing: border-box;
						display: flex;
						flex-direction: column;
						justify-content: space-between;
						align-items: center;
						background-color: #f0f0f0;
						padding: px2vw(8px) px2vw(4px);
						border-right: 1px solid #999;
						position: sticky;
						left: 0;
						z-index: 10;

						.grid-product-action {
						padding: px2vw(8px) px2vw(4px);
						max-width: 100%;
						box-sizing: border-box;
						background-color: #999;
							color: #fff;
							border-radius: px2vw(6px);
							font-size: px2vw(24px);
							writing-mode: vertical-rl;
							text-orientation: upright;
							letter-spacing: px2vw(2px);
							display: flex;
							align-items: center;
							justify-content: center;
						}

						.grid-product-refresh {
						padding: px2vw(8px) px2vw(4px);
						max-width: 100%;
						box-sizing: border-box;
						background-color: #f39c12;
							color: #fff;
							border-radius: px2vw(6px);
							font-size: px2vw(24px);
							writing-mode: vertical-rl;
							text-orientation: upright;
							letter-spacing: px2vw(2px);
							display: flex;
							align-items: center;
							justify-content: center;
						}

						.grid-product-confirm {
						padding: px2vw(8px) px2vw(4px);
						max-width: 100%;
						box-sizing: border-box;
						background-color: #27ae60;
							color: #fff;
							border-radius: px2vw(6px);
							font-size: px2vw(24px);
							writing-mode: vertical-rl;
							text-orientation: upright;
							letter-spacing: px2vw(2px);
							display: flex;
							align-items: center;
							justify-content: center;
						}

						.grid-product-dispatch {
						padding: px2vw(8px) px2vw(4px);
						max-width: 100%;
						box-sizing: border-box;
						background-color: #5884f1;
							color: #fff;
							border-radius: px2vw(6px);
							font-size: px2vw(24px);
							writing-mode: vertical-rl;
							text-orientation: upright;
							letter-spacing: px2vw(2px);
							display: flex;
							align-items: center;
							justify-content: center;
						}
					}

				.grid-label-cell {
					grid-column: 2 / 3;
					background-color: #f0f0f0;
						box-sizing: border-box;
						overflow: hidden;
						padding: px2vw(9px) px2vw(5px);
						text-align: center;
						font-size: px2vw(22px);
						color: #333;
						border-bottom: 1px solid #999;
						border-right: 1px solid #999;
						white-space: nowrap;
						display: flex;
						align-items: center;
						justify-content: center;
						width: calc(90 / 1920 * 100vw);
						max-width: calc(90 / 1920 * 100vw);

						&:nth-last-child(-n+10) {
							border-right: none;
						}
					}

					.grid-cell {
						padding: px2vw(9px) px2vw(5px);
						text-align: center;
						font-size: px2vw(22px);
						color: #333;
						border-bottom: 1px solid #999;
						border-right: 1px solid #999;
						display: flex;
						align-items: center;
						justify-content: center;
						box-sizing: border-box;
						white-space: nowrap;

						&.selected-column {
							background-color: #d4edda;
						}

						&.associated-column {
							background-color: #fff;
						}

						&.disabled-column {
							background-color: #fafafa;
							color: #999;
						}

						&.employee-cell {
							white-space: normal;
							word-break: break-all;
							min-width: px2vw(80px);
						}

						// 工序勾选框：自定义实现，完全受 selectedProcessIds 控制
						.grid-checkbox {
							width: px2vw(26px);
							height: px2vw(26px);
							border: px2vw(2px) solid #ccc;
							border-radius: px2vw(4px);
							background-color: #fff;
							display: flex;
							align-items: center;
							justify-content: center;
							box-sizing: border-box;
							cursor: pointer;

							&.checked {
								background-color: #3498db;
								border-color: #3498db;
							}

							.grid-checkbox-icon {
								font-size: px2vw(16px);
								color: #fff;
								line-height: 1;
							}
						}

						&:nth-last-child(-n+10) {
							border-right: none;
						}
					}
				}

			}

			.employee-dispatch-table {
				display: grid;
				width: fit-content;
				margin: px2vw(10px);
				border: 1px solid #999;
				background-color: #fff;

				.table-header {
					padding: px2vw(10px) px2vw(12px);
					background-color: #f0f0f0;
					border-bottom: 1px solid #999;
					border-right: 1px solid #999;
					font-size: px2vw(22px);
					color: #333;
					text-align: center;
					display: flex;
					align-items: center;
					justify-content: center;
					white-space: nowrap;
				}

				.table-cell {
						padding: px2vw(10px) px2vw(12px);
						border-bottom: 1px solid #999;
						border-right: 1px solid #999;
						font-size: px2vw(20px);
						color: #333;
						text-align: center;
						display: flex;
						align-items: center;
						justify-content: center;
						white-space: nowrap;

						&.record-group-0 { background-color: #e8f4f8; }
						&.record-group-1 { background-color: #f2f0e6; }
						&.record-group-2 { background-color: #f9f0f4; }
						&.record-group-3 { background-color: #eaf6ea; }
						&.record-group-4 { background-color: #fff6e6; }

						// 请假员工整行红色背景
						&.cell-attendance-leave {
							background-color: #f44336 !important;
							color: #fff;
						}

						// 新手员工整行黄色背景（请假红色优先级更高，rowClass 计算时已优先输出请假类）
						&.cell-is-new {
							background-color: #fff9c4 !important;
						}
					}
			}

			.employee-chart {
				height: 100%;
				display: inline-flex;
				flex-direction: row;
				align-items: flex-end;
				justify-content: flex-start;
				padding: px2vw(10px) px2vw(20px);

				.employee-column {
					display: flex;
					flex-direction: column;
					align-items: center;
					justify-content: flex-end;
					height: 100%;
					flex: 1;
					min-width: px2vw(85px);

					.emp-wage {
						font-size: px2vw(24px);
						color: #333;
						margin-bottom: px2vw(8px);
					}

					.emp-bar-container {
						width: px2vw(45px);
						flex: 1;
						background-color: #e0e0e0;
						border-radius: px2vw(4px);
						position: relative;
						display: flex;
						flex-direction: column;
						align-items: center;
						justify-content: flex-end;
						overflow: hidden;

						.emp-bar {
							width: 100%;
							display: flex;
							align-items: center;
							justify-content: center;
							border-radius: px2vw(4px);

							.emp-hours {
								font-size: px2vw(20px);
								color: #333;
							}
						}

						.emp-status {
							writing-mode: vertical-rl;
							text-orientation: upright;
							letter-spacing: px2vw(6px);
							font-size: px2vw(32px);
							font-weight: bold;
						}

						.emp-status-leave {
							color: #e74c3c;
						}

						.emp-status-new {
							color: #27ae60;
						}
					}

					.emp-name {
						font-size: px2vw(22px);
						color: #333;
						margin-top: px2vw(8px);
						text-align: center;
						white-space: nowrap;
					}
				}
			}

			.empty-wrap {
				padding: px2vw(85px) 0;
				text-align: center;

				.empty-text {
					font-size: px2vw(24px);
					color: #aaa;
				}
			}
		}

	}
}

.employee-task-popover {
	position: fixed;
	top: 0;
	left: 0;
	right: 0;
	bottom: 0;
	z-index: 1000;

	.employee-task-content {
		position: absolute;
		width: 320px;
		min-height: 120px;
		max-height: 60vh;
		display: flex;
		flex-direction: column;
		background-color: #fff;
		border-radius: px2vw(12px);
		padding: px2vw(20px);
		box-shadow: 0 2px 12px rgba(0, 0, 0, 0.2);

		.employee-task-arrow {
			position: absolute;
			bottom: -16px;
			width: 0;
			height: 0;
			border-left: 16px solid transparent;
			border-right: 16px solid transparent;
			border-top: 16px solid #fff;
			filter: drop-shadow(0 2px 3px rgba(0, 0, 0, 0.2));
		}

		.employee-task-list {
			overflow-y: auto;
			-webkit-overflow-scrolling: touch;

			.employee-task-header {
				display: flex;
				flex-direction: row;
				padding: px2vw(10px) 0;
				border-bottom: 1px solid #eee;

				.task-header-cell {
					flex: 1;
					font-size: px2vw(20px);
					color: #666;
					text-align: center;

					&.task-header-cell-op {
						flex: 0.6;
					}
				}
			}

			.employee-task-item {
				display: flex;
				flex-direction: row;
				padding: px2vw(12px) 0;
				border-bottom: 1px solid #f0f0f0;

				.task-cell {
					flex: 1;
					font-size: px2vw(20px);
					color: #333;
					text-align: center;

					&.task-cell-op {
						flex: 0.6;
						display: flex;
						align-items: center;
						justify-content: center;
					}

					.task-delete-btn {
						font-size: px2vw(18px);
						color: #ff4d4f;
						padding: px2vw(4px) px2vw(12px);
						border: 1px solid #ff4d4f;
						border-radius: px2vw(6px);
					}
				}
			}

			.employee-task-empty {
				padding: px2vw(30px) 0;
				text-align: center;
				font-size: px2vw(22px);
				color: #999;
			}
		}
	}
}

.dispatch-modal {
	position: fixed;
	top: 0;
	left: 0;
	right: 0;
	bottom: 0;
	background-color: rgba(0, 0, 0, 0.5);
	display: flex;
	align-items: center;
	justify-content: center;
	z-index: 999;

	.dispatch-modal-content {
		width: px2vw(600px);
		background-color: #fff;
		border-radius: px2vw(16px);
		padding: px2vw(40px);
		transform: scale(1.15);
	}

	.dispatch-modal-title {
		font-size: px2vw(32px);
		font-weight: bold;
		text-align: center;
		margin-bottom: px2vw(30px);
		color: #333;
	}

	.dispatch-modal-product-info {
		display: flex;
		justify-content: center;
		align-items: center;
		gap: px2vw(16px);
		margin-bottom: px2vw(24px);
		padding: px2vw(16px);
		background-color: #f8f9ff;
		border-radius: px2vw(12px);

		.product-info-order {
			font-size: px2vw(24px);
			color: #5884f1;
			font-weight: bold;
		}

		.product-info-name {
			font-size: px2vw(24px);
			color: #333;
		}
	}

	.dispatch-modal-body {
		margin-bottom: px2vw(30px);

		.dispatch-date-row {
			display: flex;
			align-items: center;
			justify-content: space-between;
			padding: px2vw(16px) px2vw(20px);
			margin-bottom: px2vw(16px);
			background-color: #f5f7fb;
			border-radius: px2vw(8px);

			.dispatch-date-label {
				font-size: px2vw(26px);
				color: #666;
				font-weight: 500;
			}

			.dispatch-date-picker {
				.dispatch-date-display {
					display: flex;
					align-items: center;
					gap: px2vw(8px);
					padding: px2vw(6px) px2vw(16px);
					background-color: #fff;
					border: 1px solid #ddd;
					border-radius: px2vw(6px);
				}

				.dispatch-date-text {
					font-size: px2vw(26px);
					color: #333;
					font-weight: 500;
				}

				.dispatch-date-icon {
					font-size: px2vw(20px);
					color: #999;
				}
			}
		}

		.dispatch-grid {
			display: grid;
			grid-template-columns: 1fr 1fr 1fr 1fr;
			grid-template-rows: 1fr 1fr;
			border: 1px solid #ddd;
			border-radius: px2vw(8px);
			overflow: hidden;

			.dispatch-grid-cell {
				padding: px2vw(20px);
				display: flex;
				flex-direction: column;
				align-items: center;
				justify-content: center;
				border-right: 1px solid #eee;
				border-bottom: 1px solid #eee;

				&:nth-child(4n) {


					border-right: none;


				}

				&:nth-child(n + 5) {


					border-bottom: none;


				}

				.grid-cell-label {
					font-size: px2vw(22px);
					color: #666;
					margin-bottom: px2vw(8px);
				}

				.grid-cell-value {
					font-size: px2vw(28px);
					color: #333;
					font-weight: bold;
				}

				.dispatch-input {
					width: 100%;
					height: px2vw(50px);
					border: 1px solid #ddd;
					border-radius: px2vw(8px);
					padding: 0 px2vw(10px);
					font-size: px2vw(24px);
					box-sizing: border-box;
					text-align: center;
				}
			}
		}
	}

	.dispatch-modal-buttons {
		display: flex;
		gap: px2vw(20px);

		.dispatch-btn-cancel,
		.dispatch-btn-confirm {
			flex: 1;
			height: px2vw(80px);
			line-height: px2vw(80px);
			text-align: center;
			border-radius: px2vw(8px);
			font-size: px2vw(28px);
		}

		.dispatch-btn-cancel {
			background-color: #f5f7fa;
			color: #666;
		}

		.dispatch-btn-confirm {
			background-color: #3498db;
			color: #fff;
		}
	}
}

.confirm-dispatch-modal {
	position: fixed;
	top: 0;
	left: 0;
	right: 0;
	bottom: 0;
	background-color: rgba(0, 0, 0, 0.5);
	display: flex;
	align-items: center;
	justify-content: center;
	z-index: 999;

	.confirm-dispatch-content {
		width: px2vw(600px);
		background-color: #fff;
		border-radius: px2vw(16px);
		padding: px2vw(40px);
	}

	.confirm-dispatch-title {
		font-size: px2vw(32px);
		font-weight: bold;
		text-align: center;
		margin-bottom: px2vw(30px);
	}

	.confirm-dispatch-body {
		margin-bottom: px2vw(30px);

		.confirm-dispatch-tip {
			font-size: px2vw(28px);
			color: #333;
			line-height: px2vw(40px);
		}
	}

	.confirm-dispatch-buttons {
		display: flex;
		gap: px2vw(20px);

		.confirm-dispatch-btn-cancel,
		.confirm-dispatch-btn-confirm {
			flex: 1;
			height: px2vw(80px);
			line-height: px2vw(80px);
			text-align: center;
			border-radius: px2vw(8px);
			font-size: px2vw(28px);
		}

		.confirm-dispatch-btn-cancel {
			background-color: #f5f7fa;
			color: #666;
		}

		.confirm-dispatch-btn-confirm {
			background-color: #3498db;
			color: #fff;
		}
	}
}

// 选择订单模态框
// 添加产品模态框
.add-product-modal {
	position: fixed;
	top: 0;
	left: 0;
	right: 0;
	bottom: 0;
	background-color: rgba(0, 0, 0, 0.5);
	display: flex;
	align-items: center;
	justify-content: center;
	z-index: 1000;

	.add-product-container {
		display: flex;
		gap: px2vw(20px);
	}

	.add-product-content {
		width: px2vw(900px);
		height: px2vw(800px);
		background-color: #fff;
		border-radius: px2vw(16px);
		display: flex;
		flex-direction: column;
		overflow: hidden;
	}

	// 右侧选中清单
	.selected-product-list {
		width: px2vw(400px);
		height: px2vw(800px);
		background-color: #fff;
		border-radius: px2vw(16px);
		display: flex;
		flex-direction: column;
		overflow: hidden;

		.selected-list-header {
			height: px2vw(88px);
			display: flex;
			align-items: center;
			justify-content: space-between;
			padding: 0 px2vw(24px);
			background-color: #5884f1;
			flex-shrink: 0;

			.selected-list-title {
				font-size: px2vw(28px);
				color: #fff;
				font-weight: bold;
			}

			.selected-list-count {
				font-size: px2vw(22px);
				color: rgba(255, 255, 255, 0.8);
			}
		}

		.selected-list-content {
			flex: 1;
			min-height: 0;
			padding: px2vw(12px);

			.selected-list-item {
				display: flex;
				flex-direction: row;
				align-items: center;
				padding: px2vw(12px);
				background-color: #f5f7fa;
				border-radius: px2vw(8px);
				margin-bottom: px2vw(8px);

				&:last-child {
					margin-bottom: 0;
				}

				.selected-order-code {
					font-size: px2vw(26px);
					color: #666;
					margin-right: px2vw(8px);
					flex-shrink: 0;
				}

				.selected-product-text {
					flex: 1;
					min-width: 0;
					display: flex;
					flex-direction: column;
					gap: px2vw(2px);
				}

				.selected-product-name {
					font-size: px2vw(24px);
					color: #333;
					font-weight: bold;
					flex: 1;
					min-width: 0;
					overflow: hidden;
					text-overflow: ellipsis;
					white-space: nowrap;
				}
				.selected-product-suite-name {
					font-size: px2vw(20px);
					color: #666;
					font-weight: normal;
					line-height: 1.2;
					min-width: 0;
					overflow: hidden;
					text-overflow: ellipsis;
					white-space: nowrap;
				}
			}

			.selected-list-empty {
				text-align: center;
				color: #999;
				font-size: px2vw(22px);
				padding: px2vw(40px) 0;
			}
		}
	}

	.add-product-header {
		height: px2vw(88px);
		display: flex;
		align-items: center;
		justify-content: space-between;
		padding: 0 px2vw(24px);
		background-color: #5884f1;
		flex-shrink: 0;

		.add-product-title {
			font-size: px2vw(30px);
			color: #fff;
			font-weight: bold;
		}

		.add-product-close {
			font-size: px2vw(44px);
			color: #fff;
			line-height: 1;
		}
	}

	.add-product-search {
		padding: px2vw(12px) px2vw(16px);
		flex-shrink: 0;
		display: flex;
		gap: px2vw(12px);

		.add-product-input {
			flex: 1;
			height: px2vw(60px);
			background-color: #f5f7fa;
			border-radius: px2vw(8px);
			padding: 0 px2vw(16px);
			font-size: px2vw(24px);
		}
	}

	.add-product-list {
		flex: 1;
		min-height: 0;
		padding: 0 px2vw(16px);

		.add-product-loading,
		.add-product-empty {
			text-align: center;
			color: #999;
			font-size: px2vw(24px);
			padding: px2vw(40px) 0;
		}
	}

	// 订单分组
	.order-group {
		margin-bottom: px2vw(8px);
	}

	// 订单头部（可点击展开）
	.order-group-header {
		display: flex;
		align-items: center;
		justify-content: space-between;
		padding: px2vw(14px) px2vw(16px);
		background-color: #e8f4fc;
		border-radius: px2vw(10px);
		border-left: px2vw(4px) solid #5884f1;

		&.expanded {
			background-color: #d4e9fc;
			border-bottom-left-radius: 0;
			border-bottom-right-radius: 0;
		}

		.order-header-left {
			display: flex;
			align-items: center;
			gap: px2vw(8px);

			.order-expand-icon {
				font-size: px2vw(20px);
				color: #5884f1;
			}

			.order-code {
				font-size: px2vw(26px);
				color: #333;
				font-weight: bold;
			}
		}

		.order-header-right {
			.order-product-count {
				font-size: px2vw(22px);
				color: #2755f1;
			}
		}
	}

	// 产品列表
	.order-products {
		background-color: #f9f9f9;
		border-bottom-left-radius: px2vw(10px);
		border-bottom-right-radius: px2vw(10px);
		padding: px2vw(8px);
	}

	// 产品选择项
	.product-select-item {
		background-color: #fff;
		border-radius: px2vw(8px);
		margin-bottom: px2vw(6px);

		&:last-child {
			margin-bottom: 0;
		}

		&.selected {
			background-color: #e8f4fc;
			box-shadow: inset 0 0 0 px2vw(2px) rgba(88, 132, 241, 0.5);
		}

		.product-main {
			display: flex;
			align-items: center;
			padding: px2vw(14px) px2vw(16px);
		}

		.product-checkbox {
			width: px2vw(32px);
			height: px2vw(32px);
			border: px2vw(2px) solid #ccc;
			border-radius: px2vw(6px);
			display: flex;
			align-items: center;
			justify-content: center;
			margin-right: px2vw(12px);
			flex-shrink: 0;

			.checkbox-icon {
				font-size: px2vw(20px);
				color: #5884f1;
			}
		}

		&.selected .product-checkbox {
			background-color: #e8f4fc;
			border-color: #5884f1;
		}

		.product-content {
			flex: 1;
			min-width: 0;
			display: flex;
			flex-direction: column;
			gap: px2vw(4px);
		}

		.product-info {
			flex: none;
			width: 100%;
			min-width: 0;
			display: flex;
			align-items: center;
			justify-content: space-between;
			// 统一 gap 作为最小间距；剩余空间由 space-between 均分，保证各元素间距一致
			gap: px2vw(16px);


			.product-name {
				font-size: px2vw(26px);
				color: #333;
				font-weight: bold;
				// 产品名允许收缩，数量与操作按钮保持完整展示
				flex: 0 1 auto;
				min-width: 0;
				overflow: hidden;
				text-overflow: ellipsis;
				white-space: nowrap;
			}


			.product-order-count {
				font-size: px2vw(26px);
				color: #666;
				flex-shrink: 0;
				white-space: nowrap;
			}

			.product-rework-count {
				font-size: px2vw(26px);
				color: #e6a23c; // 返工-黄
				flex-shrink: 0;
				white-space: nowrap;
			}

			.product-delivery {
				font-size: px2vw(26px);
				color: #e67e22;
				flex-shrink: 0;
				white-space: nowrap;
			}

			.product-spec-btn {
				padding: px2vw(4px) px2vw(12px);
				background-color: #e8eefc;
				border: px2vw(1px) solid #b8c8f5;
				border-radius: px2vw(4px);
				font-size: px2vw(20px);
				color: #2755f1;
				flex-shrink: 0;
			}

			.product-rework-entry-btn {
				padding: px2vw(4px) px2vw(12px);
				background-color: #e6a23c;
				border-radius: px2vw(4px);
				font-size: px2vw(20px);
				color: #fff;
				flex-shrink: 0;

				&.loading {
					background-color: #c0c4cc;
				}
			}

		}

		.product-suite-name {
			font-size: px2vw(22px);
			color: #666;
			font-weight: normal;
			line-height: 1.35;
			min-width: 0;
			// 套装产品名称完整换行展示，不截断；卡片高度随内容自动撑高
			word-break: break-all;
			white-space: normal;
		}

		.product-spec-container {
			padding: px2vw(8px) px2vw(12px);
			margin: 0 px2vw(16px) px2vw(12px) px2vw(68px);
			background-color: #f5f5f5;
			border-radius: px2vw(8px);

			.spec-row {
				display: flex;
				flex-direction: row;
				padding: px2vw(3px) 0;
				border-bottom: 1px solid #e0e0e0;

				&:last-child {
					border-bottom: none;
				}

				.spec-value {
					flex: 1;
					min-width: 0;
					word-break: break-all;
					color: #333;
					font-size: px2vw(22px);
				}
			}
		}
	}

	.add-product-footer {
		height: px2vw(80px);
		display: flex;
		align-items: center;
		justify-content: flex-end;
		padding: 0 px2vw(24px);
		border-top: 1px solid #eee;
		flex-shrink: 0;
		gap: px2vw(16px);

		.selected-count {
			flex: 1;
			font-size: px2vw(24px);
			color: #666;
		}

		.add-product-btn-cancel,
		.add-product-btn-confirm {
			min-width: px2vw(160px);
			height: px2vw(56px);
			line-height: px2vw(56px);
			text-align: center;
			border-radius: px2vw(8px);
			font-size: px2vw(26px);
			background-color: #ccc;
			color: #fff;
			transition: all 0.2s;

			&.btn-active {
				background-color: #28a745;
			}

			&.btn-active:active {
				opacity: 0.8;
				transform: scale(0.98);
			}
		}

		.add-product-btn-cancel {
			background-color: #f5f7fa;
			color: #666;
		}
	}
}

.rework-plan-modal {
	position: fixed;
	top: 0;
	left: 0;
	right: 0;
	bottom: 0;
	background-color: rgba(0, 0, 0, 0.5);
	display: flex;
	align-items: center;
	justify-content: center;
	z-index: 1002;

	.rework-plan-content {
		width: px2vw(1040px);
		max-width: 96vw;
		background-color: #fff;
		border-radius: px2vw(16px);
		overflow: hidden;
	}

	.rework-plan-header {
		height: px2vw(80px);
		padding: 0 px2vw(24px);
		display: flex;
		align-items: center;
		justify-content: space-between;
		border-bottom: 1px solid #e5e5e5;

		.rework-plan-title {
			font-size: px2vw(30px);
			font-weight: bold;
			color: #333;
		}

		.rework-plan-close {
			font-size: px2vw(40px);
			color: #999;
			line-height: 1;
			padding: px2vw(8px);
		}
	}

	.rework-plan-list {
		width: 100%;
		height: px2vw(520px);
		background-color: #f7f8fa;
	}

	.rework-plan-table {
		min-width: px2vw(1000px);
	}

	.rework-plan-row {
		display: flex;
		align-items: stretch;
		background-color: #fff;
		border-bottom: 1px solid #e5e5e5;

		&.rework-plan-head {
			background-color: #f2f6fc;
			color: #333;
			font-weight: bold;
		}

		.rework-plan-cell {
			padding: px2vw(16px) px2vw(12px);
			font-size: px2vw(22px);
			color: #333;
			word-break: break-all;
			display: flex;
			align-items: center;

			&.order {
				width: px2vw(150px);
				flex-shrink: 0;
			}

			&.product {
				width: px2vw(180px);
				flex-shrink: 0;
			}

			&.qty {
				width: px2vw(110px);
				flex-shrink: 0;
				justify-content: flex-end;
			}

			&.problem {
				width: px2vw(310px);
				flex: 1;
			}

			&.progress {
				width: px2vw(110px);
				flex-shrink: 0;
			}

			&.merge {
				width: px2vw(100px);
				flex-shrink: 0;
				justify-content: center;
			}
		}
	}

	.rework-plan-footer {
		padding: px2vw(20px) px2vw(24px);
		display: flex;
		align-items: center;
		justify-content: space-between;
		border-top: 1px solid #e5e5e5;

		.rework-plan-tip {
			font-size: px2vw(22px);
			color: #888;
		}

		.rework-plan-cancel {
			padding: px2vw(10px) px2vw(28px);
			border-radius: px2vw(8px);
			background-color: #f5f7fa;
			color: #666;
			font-size: px2vw(24px);
		}
	}
}

.employee-modal {
	position: fixed;
	top: 0;
	right: 0;
	bottom: 0;
	width: px2vw(440px);
	background-color: #fff;
	box-shadow: -2px 0 10px rgba(0, 0, 0, 0.1);
	z-index: 1003;
	transform: translateX(100%);
	transition: transform 0.3s ease;

	&.show {
		transform: translateX(0);
	}

	.employee-modal-content {
		height: 100%;
		display: flex;
		flex-direction: column;
	}

	.employee-modal-header {
		display: flex;
		align-items: center;
		justify-content: space-between;
		padding: px2vw(20px);
		border-bottom: 1px solid #eee;
		flex-shrink: 0;

		.employee-modal-title {
			font-size: px2vw(22px);
			font-weight: bold;
			color: #333;
		}

		.header-controls {
			display: flex;
			align-items: center;
			gap: px2vw(16px);
		}

		.employee-type-switch {
			display: flex;
			background-color: #f0f0f0;
			border-radius: px2vw(8px);
			overflow: hidden;
			gap: px2vw(4px);
			padding: px2vw(4px);

			.switch-btn {
				padding: px2vw(5px) px2vw(13px);
				font-size: px2vw(24px);
				color: #666;
				background-color: transparent;
				border-radius: px2vw(6px);

				&.active {
					color: #fff;
					background-color: #1890ff;
				}
			}
		}

		.employee-modal-close {
			font-size: px2vw(40px);
			color: #999;
			line-height: 1;
		}

		.workshop-picker-wrap {
			position: relative;
		}

		.workshop-picker {
			display: flex;
			align-items: center;
			padding: px2vw(8px) px2vw(16px);
			background-color: #f5f5f5;
			border-radius: px2vw(8px);
			font-size: px2vw(24px);
			color: #666;

			.picker-arrow {
				margin-left: px2vw(8px);
				font-size: px2vw(20px);
				color: #999;
			}
		}

		.workshop-dropdown {
			position: absolute;
			top: 100%;
			left: 0;
			margin-top: px2vw(8px);
			background-color: #fff;
			border: 1px solid #eee;
			border-radius: px2vw(8px);
			box-shadow: 0 px2vw(8px) px2vw(16px) rgba(0, 0, 0, 0.1);
			z-index: 1010;

			.workshop-dropdown-item {
				padding: px2vw(16px) px2vw(24px);
				font-size: px2vw(24px);
				color: #666;
				white-space: nowrap;

				&.active {
					color: #007aff;
					background-color: #f0f8ff;
				}

				&:active {
					background-color: #f5f5f5;
				}
			}
		}
	}

	// 员工姓名搜索栏（顶部栏下方）：跨车间检索
	.employee-modal-search {
		display: flex;
		align-items: center;
		margin: px2vw(16px);
		padding: px2vw(10px) px2vw(16px);
		background-color: #f5f5f5;
		border-radius: px2vw(8px);
		flex-shrink: 0;

		.employee-search-input {
			flex: 1;
			min-width: 0;
			font-size: px2vw(24px);
			color: #333;
			background-color: transparent;
		}

		.employee-search-placeholder {
			color: #999;
		}

		.employee-search-clear {
			margin-left: px2vw(8px);
			font-size: px2vw(32px);
			color: #999;
			line-height: 1;
		}
	}

	.employee-modal-list {
		flex: 1;
		overflow-y: auto;
		padding: px2vw(16px);

		.employee-modal-item {
			display: flex;
			flex-direction: row;
			align-items: flex-start;
			flex-wrap: wrap;
			padding: px2vw(16px) px2vw(16px);
			border-bottom: 1px solid #d9d9d9;
			cursor: pointer;

			&.active {
				background-color: #e8f4ff;
			}
		}

		.employee-modal-check {
			width: px2vw(34px);
			height: px2vw(34px);
			border: 2px solid #ddd;
			border-radius: px2vw(6px);
			display: flex;
			align-items: center;
			justify-content: center;
			flex-shrink: 0;
			margin-right: px2vw(12px);
			margin-top: px2vw(2px);

			.check-icon {
				font-size: px2vw(22px);
				color: #3498db;
				font-weight: bold;
			}
		}

		&.active .employee-modal-check {
			border-color: #3498db;
			background-color: #3498db;

			.check-icon {
				color: #fff;
			}
		}

		.employee-modal-info {
			flex: 1;
			display: flex;
			flex-direction: row;
			align-items: center;
			justify-content: space-between;
			overflow: hidden;
			min-width: 0;
		}

		.employee-modal-info-main {
			display: flex;
			flex-direction: row;
			align-items: center;
			flex: 1;
			min-width: 0;
			margin-right: px2vw(16px);
		}

		.employee-modal-info-extra {
			display: flex;
			flex-direction: row;
			align-items: center;
			flex-shrink: 0;
		}

		.employee-modal-name {
			font-size: px2vw(38px);
			line-height: 1.2;
			color: #333;
			margin-right: px2vw(12px);
			white-space: nowrap;
			overflow: hidden;
			text-overflow: ellipsis;
			flex-shrink: 0;
		}

		.employee-type-tag {
			font-size: px2vw(16px);
			padding: px2vw(2px) px2vw(8px);
			border-radius: px2vw(4px);
			flex-shrink: 0;
			margin-right: px2vw(10px);

			&.is-new {
				color: #fff;
				background-color: #52c41a;
			}

			&.is-old {
				color: #fff;
				background-color: #1890ff;
			}

			&.is-temp {
				color: #fff;
				background-color: #fa8c16;
			}
		}

		.employee-section-title {
			font-size: px2vw(24px);
			font-weight: bold;
			color: #333;
			padding: px2vw(16px) px2vw(16px) px2vw(8px);
			background-color: #fafafa;
		}

		.employee-modal-item-temp {
			background-color: #fffbf0;
		}

		.employee-modal-hours {
			font-size: px2vw(28px);
			color: #f1c40f;
			margin-right: px2vw(16px);
		}

		.employee-modal-wage {
			font-size: px2vw(28px);
			color: #27ae60;
		}

		.employee-modal-empty {
			padding: px2vw(80px) 0;
			text-align: center;

			text {
				font-size: px2vw(24px);
				color: #999;
			}

			// 加载中：旋转加载圈 + 文案
			.empty-loading-text {
				display: inline-flex;
				align-items: center;

				.empty-spinner {
					width: px2vw(28px);
					height: px2vw(28px);
					border: px2vw(3px) solid #e6e6e6;
					border-top-color: #3498db;
					border-radius: 50%;
					margin-right: px2vw(12px);
					animation: empty-spin 0.8s linear infinite;
				}
			}
		}

		@keyframes empty-spin {
			to {
				transform: rotate(360deg);
			}
		}
	}

	.employee-modal-footer {
		display: flex;
		flex-direction: row;
		align-items: center;
		justify-content: space-between;
		gap: px2vw(20px);
		padding: px2vw(20px);
		border-top: 1px solid #eee;
		flex-shrink: 0;

		.employee-modal-btn-cancel,
		.employee-modal-btn-confirm {
			flex: 1;
			height: px2vw(70px);
			display: flex;
			align-items: center;
			justify-content: center;
			border-radius: px2vw(8px);
			font-size: px2vw(28px);
		}

		.employee-modal-btn-cancel {
			background-color: #f5f5f5;
			color: #666;
		}

		.employee-modal-btn-confirm {
			background-color: #5884f1;
			color: #fff;
		}
	}
}

.process-action-modal {
	position: fixed;
	top: 0;
	left: 0;
	right: 0;
	bottom: 0;
	background-color: rgba(0, 0, 0, 0.5);
	display: flex;
	align-items: center;
	justify-content: center;
	z-index: 300;
	padding: px2vw(30px);

	.process-action-content {
		width: 90%;
		max-width: px2vw(1000px);
		max-height: 70vh;
		background-color: #fff;
		border-radius: px2vw(16px);
		box-shadow: 0 px2vw(8px) px2vw(32px) rgba(0, 0, 0, 0.2);
		display: flex;
		flex-direction: column;
		overflow: hidden;
	}

	.process-action-header {
		position: relative;
		height: px2vw(84px);
		display: flex;
		align-items: center;
		justify-content: space-between;
		padding: 0 px2vw(24px);
		background-color: #5884f1;
		flex-shrink: 0;

		.process-action-title {
			font-size: px2vw(30px);
			color: #fff;
			font-weight: bold;
		}

		.process-action-source-switch {
			position: absolute;
			left: 50%;
			top: 50%;
			transform: translate(-50%, -50%);
			display: flex;
			align-items: center;
			gap: px2vw(10px);
			padding: px2vw(8px) px2vw(14px);
			border-radius: px2vw(999px);
			background-color: rgba(255, 255, 255, 0.18);
			font-size: px2vw(28px);
			color: #fff;

			switch {
				transform: scale(1.1);
				transform-origin: right center;
			}
		}

		.process-action-close {
			font-size: px2vw(40px);
			color: #fff;
			line-height: 1;
			padding: px2vw(8px);
		}
	}

	.process-action-body {
		flex: 1;
		min-height: 0;
		display: flex;
		flex-direction: column;
		overflow: hidden;
		padding: px2vw(16px);

		.process-action-filter {
			display: flex;
			flex-direction: column;
			gap: px2vw(12px);
			margin-bottom: px2vw(12px);
			flex-shrink: 0;


			.process-action-search {
				flex: 1;
				display: flex;
				align-items: center;
				background-color: #fff;
				border: 1px solid #e0e0e0;
				border-radius: px2vw(10px);
				padding: 0 px2vw(16px);
				height: px2vw(64px);
				min-width: 0;

				input {
					width: 100%;
					height: px2vw(64px);
					border: none;
					outline: none;
					font-size: px2vw(26px);
					background: transparent;
				}
			}
		}

		.process-action-main {
			display: flex;
			flex: 1;
			overflow: hidden;
			gap: px2vw(15px);

			.process-action-list-section {
				flex: 1;
				min-width: 0;
				overflow: hidden;
				display: flex;
				flex-direction: column;
				border: 1px solid #e0e0e0;
				border-radius: px2vw(12px);

				.process-action-list {
					height: 100%;

					.process-action-list-header {
						display: flex;
						align-items: center;
						justify-content: center;
						min-height: px2vw(64px);
						background-color: #5884f1;
						font-weight: bold;
						font-size: px2vw(24px);
						color: #fff;
					}

					.process-action-list-item {
						display: flex;
						align-items: center;
						justify-content: center;
						min-height: px2vw(64px);
						font-size: px2vw(24px);
						border-bottom: 1px solid #e8e8e8;
						transition: background-color 0.15s ease;

						&:nth-of-type(odd) {
							background-color: #f8f9ff;
						}

						&:nth-of-type(even) {
							background-color: #fff;
						}

						&:active {
							background-color: #e3e9fb;
						}

						&.selected {
							background-color: #5884f1 !important;
							color: #fff !important;
						}
					}

					.process-action-empty {
						padding: px2vw(48px) 0;
						text-align: center;
						font-size: px2vw(22px);
						color: #999;
					}
				}
			}

			.process-action-form {
				flex: 0 0 px2vw(350px);
				display: flex;
				flex-direction: column;
				gap: px2vw(12px);
				padding: px2vw(16px);
				background-color: #f8f9ff;
				border: 1px solid #e3e9fb;
				border-radius: px2vw(12px);

				.process-action-form-group {
					display: flex;
					flex-direction: column;
					gap: px2vw(8px);

					.process-action-form-label {
						font-size: px2vw(24px);
						font-weight: bold;
						color: #333;
					}

					.process-action-mode-buttons {
						display: flex;
						gap: px2vw(12px);
					}

					.process-action-mode-btn {
						flex: 1;
						height: px2vw(64px);
						display: flex;
						align-items: center;
						justify-content: center;
						border: 1px solid #d0d8f0;
						border-radius: px2vw(10px);
						font-size: px2vw(24px);
						background-color: #fff;
						color: #333;
						transition: all 0.2s;

						&.active {
							background-color: #5884f1;
							color: #fff;
							border-color: #5884f1;
						}
					}

					.process-action-input {
						height: px2vw(64px);
						padding: 0 px2vw(16px);
						border: 1px solid #d0d8f0;
						border-radius: px2vw(10px);
						font-size: px2vw(24px);
						background-color: #fff;
						color: #333;
						box-shadow: 0 1px 3px rgba(88, 132, 241, 0.08);
					}
				}
			}
		}
	}

	.process-action-footer {
		height: px2vw(96px);
		display: flex;
		align-items: center;
		justify-content: flex-end;
		gap: px2vw(16px);
		padding: 0 px2vw(24px);
		border-top: 1px solid #e8e8e8;
		flex-shrink: 0;

		.process-action-btn-cancel,
		.process-action-btn-confirm {
			height: px2vw(64px);
			padding: 0 px2vw(40px);
			border-radius: px2vw(10px);
			font-size: px2vw(26px);
			display: flex;
			align-items: center;
			justify-content: center;
			border: none;
			box-shadow: 0 px2vw(3px) px2vw(8px) rgba(0, 0, 0, 0.1);
			transition: all 0.15s ease;

			&:active {
				opacity: 0.9;
				transform: translateY(px2vw(2px));
				box-shadow: 0 px2vw(1px) px2vw(4px) rgba(0, 0, 0, 0.1);
			}
		}

		.process-action-btn-cancel {
			background-color: #f1f3f5;
			color: #555;
		}

		.process-action-btn-confirm {
			background-color: #5884f1;
			color: #fff;
		}
	}
}
</style>
