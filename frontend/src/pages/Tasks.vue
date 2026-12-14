<template>
  <LayoutHeader>
    <template #left-header>
      <ViewBreadcrumbs v-model="viewControls" routeName="Tasks" />
    </template>
    <template #right-header>
      <CustomActions
        v-if="tasksListViews?.[0]?.customListActions"
        :actions="tasksListViews[0].customListActions"
      />
      <Button
        variant="solid"
        :label="__('Create')"
        iconLeft="lucide-plus"
        @click="createTask"
      />
    </template>
  </LayoutHeader>
  <ViewControls
    v-if="briefReady"
    ref="viewControls"
    v-model="tasks"
    v-model:loadMore="loadMore"
    v-model:resizeColumn="triggerResize"
    v-model:updatedPageCount="updatedPageCount"
    doctype="CRM Task"
    :filters="briefFilters"
    :filtersLabel="briefFiltersLabel"
    :options="{
      allowedViews: ['list', 'kanban'],
      allTaskStatusesByDefault: true,
    }"
    @clearFilters="clearBriefFilters"
  />
  <KanbanView
    v-if="$route.params.viewType == 'kanban' && rows.length"
    v-model="tasks"
    :options="{
      onClick: (row) => showTask(row.name),
      onNewClick: (column) => createTask(column),
    }"
    @update="(data) => viewControls.updateKanbanSettings(data)"
    @loadMore="(columnName) => viewControls.loadMoreKanban(columnName)"
  >
    <template #title="{ titleField, itemName }">
      <div class="flex items-center gap-2">
        <div v-if="titleField === 'status'">
          <TaskStatusIcon :status="getRow(itemName, titleField).label" />
        </div>
        <div v-else-if="titleField === 'priority'">
          <TaskPriorityIcon :priority="getRow(itemName, titleField).label" />
        </div>
        <div v-else-if="titleField === 'assigned_to'">
          <UserAvatar
            v-if="getRow(itemName, titleField).full_name"
            class="flex items-center"
            :user="getRow(itemName, titleField).name"
            size="sm"
          />
        </div>
        <div
          v-if="['modified', 'creation'].includes(titleField)"
          class="truncate text-base"
        >
          <Tooltip :text="getRow(itemName, titleField).label">
            <div>{{ getRow(itemName, titleField).timeAgo }}</div>
          </Tooltip>
        </div>
        <div
          v-else-if="getRow(itemName, titleField).label"
          class="truncate text-base"
        >
          {{ getRow(itemName, titleField).label }}
        </div>
        <div v-else class="text-ink-gray-4">{{ __('No Title') }}</div>
      </div>
    </template>
    <template #fields="{ fieldName, itemName }">
      <div
        v-if="getRow(itemName, fieldName).label"
        class="truncate flex items-center gap-2"
      >
        <div v-if="fieldName === 'status'">
          <TaskStatusIcon
            class="size-3"
            :status="getRow(itemName, fieldName).label"
          />
        </div>
        <div v-else-if="fieldName === 'priority'">
          <TaskPriorityIcon :priority="getRow(itemName, fieldName).label" />
        </div>
        <div v-else-if="fieldName === 'assigned_to'">
          <UserAvatar
            v-if="getRow(itemName, fieldName).full_name"
            class="flex items-center"
            :user="getRow(itemName, fieldName).name"
            size="sm"
          />
        </div>
        <div
          v-if="['modified', 'creation'].includes(fieldName)"
          class="truncate text-base"
        >
          <Tooltip :text="getRow(itemName, fieldName).label">
            <div>{{ getRow(itemName, fieldName).timeAgo }}</div>
          </Tooltip>
        </div>
        <div
          v-else-if="fieldName == 'description'"
          class="truncate text-base max-h-44"
        >
          <!-- content is passed through sanitizeHTML() (DOMPurify) before rendering, so v-html is safe here -->
          <!-- eslint-disable vue/no-v-html -->
          <div
            v-if="getRow(itemName, fieldName).label"
            class="prose-f prose-sm max-w-none flex-1 overflow-hidden"
            v-html="sanitizeHTML(getRow(itemName, fieldName).label)"
          />
          <!-- eslint-enable vue/no-v-html -->
        </div>
        <div v-else class="truncate text-base">
          {{ getRow(itemName, fieldName).label }}
        </div>
      </div>
    </template>
    <template #actions="{ itemName }">
      <div class="flex gap-2 items-center justify-between">
        <div>
          <Button
            v-if="getRow(itemName, 'reference_docname').label"
            class="-ml-2"
            variant="ghost"
            size="sm"
            :label="
              referenceLabel(getRow(itemName, 'reference_doctype').label)
            "
            :iconRight="ArrowUpRightIcon"
            @click.stop="
              redirect(
                getRow(itemName, 'reference_doctype').label,
                getRow(itemName, 'reference_docname').label,
              )
            "
          />
        </div>
        <Dropdown
          class="flex items-center gap-2"
          :options="actions(itemName)"
          variant="ghost"
        >
          <Button
            icon="lucide-more-horizontal"
            variant="ghost"
            @click.stop.prevent
          />
        </Dropdown>
      </div>
    </template>
  </KanbanView>
  <div
    v-else-if="tasks.data && rows.length && tasks.data.view_type !== 'kanban'"
    class="space-y-5 px-3 pb-4 sm:px-5"
  >
    <p v-if="referenceTitleError" role="alert" class="text-ink-red-4">
      {{ referenceTitleError }}
    </p>
    <section
      v-for="group in taskGroups"
      :id="group.doctype ? `task-group-${group.key}` : 'task-group-unsorted'"
      :key="group.key"
    >
      <div class="mb-3 flex items-center justify-between gap-2">
        <h2 class="text-lg font-semibold text-ink-gray-9">
          {{ group.doctype ? referenceGroupTitle(group) : __('Unsorted tasks') }}
        </h2>
        <Button
          v-if="group.doctype"
          variant="outline"
          :label="group.doctype === 'CRM Deal' ? __('Open deal') : __('Open lead')"
          iconLeft="lucide-external-link"
          @click="redirect(group.doctype, group.name)"
        />
      </div>
      <TasksListView
        ref="tasksListViews"
        v-model:list="tasks"
        :rows="group.items"
        :columns="columns"
        :options="{
          showTooltip: false,
          resizeColumn: true,
          showFooter: false,
          rowCount: tasks.data.row_count,
          totalCount: tasks.data.total_count,
        }"
        @columnWidthUpdated="() => triggerResize++"
        @showTask="showTask"
        @applyFilter="(data) => viewControls.applyFilter(data)"
        @applyLikeFilter="(data) => viewControls.applyLikeFilter(data)"
        @likeDoc="(data) => viewControls.likeDoc(data)"
        @selectionsChanged="(selections) => updateGroupSelections(group.key, selections)"
      />
    </section>
    <ListFooter
      v-model="pageLengthCount"
      class="border-t px-3 py-2"
      :options="{
        rowCount: tasks.data.row_count,
        totalCount: tasks.data.total_count,
      }"
      @loadMore="() => loadMore++"
    />
  </div>
  <EmptyState
    v-else-if="tasks.data && !rows.length"
    name="Tasks"
    :icon="TaskIcon"
    :title="__('No tasks yet')"
    :description="
      __(
        'Tasks are to-dos for you and your team, like a follow-up call or sending a quote. Add them here or from a lead or deal.',
      )
    "
    :filtered="!!Object.keys(tasks.params?.filters || {}).length"
    docsLink="https://docs.frappe.io/crm/task"
    @create="createTask()"
  />
  <DeleteLinkedDocModal
    v-if="showDeleteTaskModal"
    v-model="showDeleteTaskModal"
    name="Tasks"
    doctype="CRM Task"
    :docname="taskToDelete"
    :reload="() => tasks.reload()"
  />
</template>

<script setup>
import UserAvatar from '@/components/UserAvatar.vue'
import ViewBreadcrumbs from '@/components/ViewBreadcrumbs.vue'
import CustomActions from '@/components/CustomActions.vue'
import ArrowUpRightIcon from '@/components/Icons/ArrowUpRightIcon.vue'
import TaskStatusIcon from '@/components/Icons/TaskStatusIcon.vue'
import TaskPriorityIcon from '@/components/Icons/TaskPriorityIcon.vue'
import TaskIcon from '@/components/Icons/TaskIcon.vue'
import LayoutHeader from '@/components/LayoutHeader.vue'
import ViewControls from '@/components/ViewControls.vue'
import { useBriefFilter } from '@/composables/briefFilter'
import TasksListView from '@/components/ListViews/TasksListView.vue'
import { groupTasksByReference } from '@/utils/taskReferenceGroups'
import EmptyState from '@/components/ListViews/EmptyState.vue'
import KanbanView from '@/components/Kanban/KanbanView.vue'
import DeleteLinkedDocModal from '@/components/DeleteLinkedDocModal.vue'
import { useDoctypeModal } from '@/composables/doctypeModal'
import { getMeta } from '@/stores/meta'
import { usersStore } from '@/stores/users'
import { formatDate, sanitizeHTML } from '@/utils'
import { formatTaskDue } from '@/utils/task'
import { timestampCell } from '@/composables/useTimelinePreferences'
import { useTelemetry } from '@framework/ui/telemetry'
import { useCrmOnboarding } from '@/composables/onboarding'
import { Tooltip, Dropdown, call, toast } from 'frappe-ui'
import { getMeetingRoute } from '@/utils/meetingNavigation'
import { computed, nextTick, ref, watch } from 'vue'
import { ListFooter } from 'frappe-ui/experimental'
import { useRoute, useRouter } from 'vue-router'

const { getFormattedPercent, getFormattedFloat, getFormattedCurrency } =
  getMeta('CRM Task')
const { getUser } = usersStore()
const { completeStep } = useCrmOnboarding()
const { capture } = useTelemetry()

const router = useRouter()
const route = useRoute()

const tasksListViews = ref([])
const {
  filters: briefFilters,
  label: briefFiltersLabel,
  ready: briefReady,
  clear: clearBriefFilters,
} = useBriefFilter()

// tasks data is loaded in the ViewControls component
const tasks = ref({})
const loadMore = ref(1)
const triggerResize = ref(1)
const updatedPageCount = ref(20)
const viewControls = ref(null)
const referenceTitles = ref({})
const referenceTitleError = ref('')
let referenceTitleRequestId = 0
const groupSelections = new Map()

const showDeleteTaskModal = ref(false)
const taskToDelete = ref(null)

function getRow(name, field) {
  function getValue(value) {
    if (value && typeof value === 'object') {
      return value
    }
    return { label: value }
  }
  return getValue(rows.value?.find((row) => row.name == name)[field])
}

const rows = computed(() => {
  if (!tasks.value?.data?.data) return []

  if (tasks.value.data.view_type === 'kanban') {
    return getKanbanRows(tasks.value.data.data, tasks.value.data.fields)
  }

  return parseRows(tasks.value?.data.data, tasks.value?.data.columns)
})

const taskGroups = computed(() => {
  const { groups, unsorted } = groupTasksByReference(rows.value)
  return [
    ...groups,
    ...(unsorted.length ? [{ key: 'unsorted', items: unsorted }] : []),
  ]
})

const referenceGroups = computed(() =>
  taskGroups.value.filter((group) => group.doctype),
)

function updateGroupSelections(key, selections) {
  if (selections.size) groupSelections.set(key, new Set(selections))
  else groupSelections.delete(key)
  syncSelections()
}

function syncSelections() {
  viewControls.value?.updateSelections(
    new Set([...groupSelections.values()].flatMap((selection) => [...selection])),
  )
}

watch(taskGroups, (groups) => {
  const available = new Map(groups.map((group) => [group.key, new Set(group.items.map((item) => item.name))]))
  for (const [key, selection] of groupSelections) {
    const remaining = new Set([...selection].filter((name) => available.get(key)?.has(name)))
    if (remaining.size) groupSelections.set(key, remaining)
    else groupSelections.delete(key)
  }
  syncSelections()
})

watch(
  () => [route.query.meeting, taskGroups.value],
  async ([meeting]) => {
    if (typeof meeting !== 'string' || !meeting) return
    await nextTick()
    document
      .getElementById('task-group-unsorted')
      ?.scrollIntoView({ block: 'start' })
  },
  { immediate: true },
)

function referenceGroupTitle(group) {
  const label = group.doctype === 'CRM Deal' ? __('Deal') : __('Lead')
  const title = referenceTitles.value[group.key]
  return title && title !== group.name
    ? `${label}: ${title} (${group.name})`
    : `${label}: ${group.name}`
}

watch(
  referenceGroups,
  async (groups) => {
    const requestId = ++referenceTitleRequestId
    referenceTitles.value = {}
    referenceTitleError.value = ''
    if (!groups.length) return

    try {
      const results = await Promise.all(['CRM Deal', 'CRM Lead'].map(async (doctype) => {
        const names = groups.filter((group) => group.doctype === doctype).map((group) => group.name)
        if (!names.length) return []
        const records = await call('frappe.client.get_list', {
          doctype,
          fields: doctype === 'CRM Deal' ? ['name', 'organization', 'lead_name'] : ['name', 'lead_name'],
          filters: { name: ['in', names] },
          limit_page_length: names.length,
        })
        return records.map((record) => [
          `${doctype}:${record.name}`,
          record.organization || record.lead_name || record.name,
        ])
      }))
      if (requestId !== referenceTitleRequestId) return
      referenceTitles.value = Object.fromEntries(results.flat())
    } catch (error) {
      if (requestId === referenceTitleRequestId) {
        referenceTitleError.value =
          error.messages?.[0] || __('Could not load deal or lead names')
      }
    }
  },
  { immediate: true },
)

const pageLengthCount = computed({
  get: () => tasks.value?.data?.page_length_count ?? 20,
  set: (value) => {
    if (tasks.value?.data) tasks.value.data.page_length_count = value
    updatedPageCount.value = value
  },
})

const columns = computed(() => {
  let _columns = tasks.value?.data?.columns || []

  // Set align right for last column
  if (_columns.length) {
    _columns = _columns.map((col, index) => {
      if (index === _columns.length - 1) {
        return { ...col, align: 'right' }
      }
      return col
    })
  }

  return _columns
})

function getKanbanRows(data, columns) {
  let _rows = []
  data.forEach((column) => {
    column.data?.forEach((row) => {
      _rows.push(row)
    })
  })
  return parseRows(_rows, columns)
}

function parseRows(rows, columns = []) {
  let view_type = tasks.value.data.view_type
  let key = view_type === 'kanban' ? 'fieldname' : 'key'
  let type = view_type === 'kanban' ? 'fieldtype' : 'type'

  return rows.map((task) => {
    let _rows = {}
    tasks.value?.data.rows.forEach((row) => {
      _rows[row] = task[row]

      let fieldType = columns?.find((col) => (col[key] || col.value) == row)?.[
        type
      ]

      if (
        fieldType &&
        ['Date', 'Datetime'].includes(fieldType) &&
        !['modified', 'creation', 'due_date'].includes(row)
      ) {
        _rows[row] = formatDate(task[row], '', true, fieldType == 'Datetime')
      }

      if (fieldType && fieldType == 'Currency') {
        _rows[row] = getFormattedCurrency(row, task)
      }

      if (fieldType && fieldType == 'Float') {
        _rows[row] = getFormattedFloat(row, task)
      }

      if (fieldType && fieldType == 'Percent') {
        _rows[row] = getFormattedPercent(row, task)
      }

      if (row == 'due_date' && view_type === 'kanban') {
        _rows[row] = formatTaskDue(task)
      }

      if (['modified', 'creation'].includes(row)) {
        _rows[row] = timestampCell(task[row])
      } else if (row == 'assigned_to') {
        _rows[row] = {
          label: task.assigned_to && getUser(task.assigned_to).full_name,
          ...(task.assigned_to && getUser(task.assigned_to)),
        }
      }
    })
    return _rows
  })
}

const { showModal } = useDoctypeModal()

const taskCallbacks = {
  afterInsert: () => {
    tasks.value.reload()
    completeStep('create_first_task')
    capture('task_created')
  },
  afterUpdate: () => {
    tasks.value.reload()
    capture('task_updated')
  },
}

function showTask(name) {
  showModal({
    name,
    doctype: 'CRM Task',
    title: 'Task',
    callbacks: taskCallbacks,
  })
}

function createTask(column) {
  const defaults = { status: 'Backlog', priority: 'Low' }

  if (column?.column?.name) {
    let column_field = tasks.value.params.column_field
    if (column_field) {
      defaults[column_field] = column.column.name
    }
  }

  showModal({
    doctype: 'CRM Task',
    title: 'Task',
    defaults: defaults,
    callbacks: taskCallbacks,
  })
}

function actions(name) {
  return [
    {
      label: __('Edit'),
      icon: 'lucide-edit-2',
      onClick: () => showTask(name),
    },
    {
      label: __('Delete'),
      icon: 'lucide-trash-2',
      onClick: () => {
        taskToDelete.value = name
        showDeleteTaskModal.value = true
      },
    },
  ]
}

async function redirect(doctype, docname) {
  if (!docname) return
  if (doctype === 'CRM Meeting Minutes') {
    try {
      router.push(await getMeetingRoute(docname))
    } catch (error) {
      toast.error(error.messages?.[0] || __('Could not open meeting'))
    }
    return
  }
  const targets = {
    'CRM Deal': { name: 'Deal', params: { dealId: docname } },
    'CRM Lead': { name: 'Lead', params: { leadId: docname } },
    'CRM Organization': { name: 'Organization', params: { organizationId: docname } },
  }
  if (targets[doctype]) router.push(targets[doctype])
}

function referenceLabel(doctype) {
  const labels = {
    'CRM Deal': __('Deal'),
    'CRM Lead': __('Lead'),
    'CRM Organization': __('Organization'),
    'CRM Meeting Minutes': __('Meeting'),
  }
  return labels[doctype] || doctype
}

watch(
  () => route.query.open,
  (taskName) => {
    if (typeof taskName !== 'string' || !taskName) return
    showTask(taskName)
    const query = { ...route.query }
    delete query.open
    router.replace({ query })
  },
  { immediate: true },
)
</script>
