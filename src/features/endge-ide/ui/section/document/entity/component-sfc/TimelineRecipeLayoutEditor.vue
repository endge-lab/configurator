<script setup lang="ts">
import type {
  ResolvedTimelineRecipeStyle,
  TimelineRecipeBoundary,
  TimelineRecipeBounds,
  TimelineRecipeContent,
  TimelineRecipeElement,
  TimelineRecipeElementX,
  TimelineRecipeFlow,
  TimelineRecipeGeometry,
  TimelineRecipeLayout,
  TimelineRecipeNode,
  TimelineRecipeOverlay,
  TimelineRecipeRect,
  TimelineRecipeShape,
  TimelineRecipeSplit,
  TimelineRecipeStyleField,
  TimelineRecipeStyleRule,
  TimelineRecipeStyleValues,
  TimelineTooltipFrame,
} from '@endge/core'
import type { Component, CSSProperties } from 'vue'
import type { TimelineVisualFields } from './timeline-visual-field'
import { applyTimelineRecipeStyle, isTimelineRecipeContentOnly, isTimelineRecipeContentVisible, measureTimelineRecipe, readTimelineRecipeText, resolveTimelineRecipeStyle, timelineRecipeBlockTimeEdges, timelineRecipeIconSvg, timelineRecipeRects, timelineRecipeWithFlowContent } from '@endge/core'
import { timelineRecipeElementAsset, timelineRecipeTextAsset, timelineRecipeTextBaseline, timelineTooltipInset } from '@endge/ui-vue'
import { useElementSize } from '@vueuse/core'
import { AlignCenter, AlignLeft, AlignRight, Anchor, Check, Columns2, Eye, EyeOff, Hash, Image, Link2, ListTree, Rows2, Scan, Scissors, SeparatorHorizontal, SeparatorVertical, Smile, Trash2 } from 'lucide-vue-next'
import { ContextMenuContent, ContextMenuItem, ContextMenuPortal, ContextMenuRoot, ContextMenuTrigger, PopoverClose, PopoverRoot, PopoverTrigger } from 'reka-ui'
import { computed, nextTick, ref, shallowRef, toRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { TooltipProvider } from '@/components/ui/tooltip'
import LucideAppearancePicker from '@/features/endge-ide/ui/components/LucideAppearancePicker.vue'
import { colorInputValue, DEFAULT_TIMELINE_FONT_FAMILY, readTimelineLucideShapes, timelineRecipeFillStyle } from './timeline-recipe-appearance'
import TimelineColorField from './TimelineColorField.vue'
import TimelineNumberField from './TimelineNumberField.vue'
import TimelineRecipeAppearance from './TimelineRecipeAppearance.vue'
import TimelineRecipeBooleanControl from './TimelineRecipeBooleanControl.vue'
import TimelineRecipeBoundaryEditor from './TimelineRecipeBoundaryEditor.vue'
import TimelineRecipeCoordinateField from './TimelineRecipeCoordinateField.vue'
import TimelineRecipeElementConditions from './TimelineRecipeElementConditions.vue'
import TimelineRecipeElementPosition from './TimelineRecipeElementPosition.vue'
import TimelineRecipeFlowEditor from './TimelineRecipeFlowEditor.vue'
import TimelineRecipePopover from './TimelineRecipePopover.vue'
import TimelineRecipePrimitiveTools from './TimelineRecipePrimitiveTools.vue'
import TimelineRecipeStructure from './TimelineRecipeStructure.vue'
import TimelineRecipeTextEditor from './TimelineRecipeTextEditor.vue'
import TimelineRecipeToolButton from './TimelineRecipeToolButton.vue'
import TimelineSegmented from './TimelineSegmented.vue'
import TimelineVisualValueInput from './TimelineVisualValueInput.vue'

const props = defineProps<{
  layout: TimelineRecipeLayout
  disabled?: boolean
  bindings: Readonly<Record<string, unknown>>
  instants: string[]
  task?: { startTime: number, endTime: number }
  cell?: object
  height: number
  width?: number
  evaluate: (source: string) => unknown
  commit: (layout: TimelineRecipeLayout) => boolean
  measure?: (layout: TimelineRecipeLayout, styles?: Readonly<Record<string, ResolvedTimelineRecipeStyle>>) => { geometry: TimelineRecipeGeometry, height: number }
  backdrop?: CSSProperties
  padding?: number
  frames?: Record<string, TimelineTooltipFrame>
}>()
const emit = defineEmits<{ error: [message: string] }>()
const { t } = useI18n()
const layout = shallowRef(timelineRecipeWithFlowContent(props.layout, props.frames))
const jsonDirty = toRef(() => props.disabled)
const conditionBindings = toRef(() => props.bindings)
const evaluateSampleExpression = (source: string) => props.evaluate(source)
const sample = toRef(() => props.cell ?? props.task ?? {})
const timeBound = computed(() => !props.backdrop && !props.cell)
const canvas = ref<HTMLElement>()
const canvasFrame = ref<HTMLElement>()
const pointerOnBackdrop = ref(false)
const { width: canvasWidth, height: canvasHeight } = useElementSize(canvas)

const defaultFlow: TimelineRecipeFlow = { direction: 'row', alignX: 'center', alignY: 'center' }
const blockPalette = ['#478acf', '#297e6f', '#a3652e', '#7254a1']
const splitDirections = computed(() => [
  { axis: 'x', icon: Columns2, label: t('timelineEditor.recipes.splitX') },
  { axis: 'y', icon: Rows2, label: t('timelineEditor.recipes.splitY') },
] as const)
const sides = [
  { id: 'left', axis: 'x', before: true },
  { id: 'right', axis: 'x', before: false },
  { id: 'top', axis: 'y', before: true },
  { id: 'bottom', axis: 'y', before: false },
] as const
type Side = typeof sides[number]
interface BlockDrop {
  id: string
  side?: Side
}
const alignments = computed(() => [
  { value: 'left', icon: AlignLeft, label: t('timelineEditor.recipes.left') },
  { value: 'center', icon: AlignCenter, label: t('timelineEditor.recipes.center') },
  { value: 'right', icon: AlignRight, label: t('timelineEditor.recipes.right') },
] as const)
const iconSources = computed(() => [
  { value: 'lucide', label: t('timelineEditor.recipes.iconLucide') },
  { value: 'asset', label: t('timelineEditor.recipes.iconCustom') },
] as const)
const selection = ref('')
const start = computed(() => props.task?.startTime ?? 0)
const end = computed(() => props.task?.endTime ?? 3_600_000)
const domain = computed(() => Math.max(1, end.value - start.value))
const positionDraft = ref<{ id: string, position: TimelineRecipeElement['position'] }>()
const orderDraft = ref<{ id: string, sibling: string, after: boolean }>()
const backdropBlock = computed<TimelineRecipeRect>(() => layout.value.backdrop ?? {
  id: nextId('backdrop', blockIds()),
  type: 'rect',
  fill: 'transparent',
})
const previewRecipe = computed(() => {
  const recipe = layout.value
  const draft = positionDraft.value
  if (orderDraft.value) {
    return { ...recipe, elements: reorderFlow(recipe.elements ?? [], orderDraft.value) }
  }
  return draft
    ? {
        ...recipe,
        ...(draft.position.blockId === backdropBlock.value.id && !recipe.backdrop ? { backdrop: backdropBlock.value } : {}),
        elements: recipe.elements?.map(item => item.id === draft.id ? { ...item, position: draft.position } : item),
      }
    : recipe
})
const selectedBackdrop = computed(() => selection.value === '')
const emptyContentRoot = computed(() => {
  const recipe = layout.value
  const root = recipe?.layout
  if (root?.type === 'rect' && root.fill === 'transparent' && !root.content && !root.border
    && !root.appearance && !root.flow && root.visible === undefined
    && !props.frames?.[root.id] && !recipe?.elements?.some(item => item.position.blockId === root.id)) {
    return root.id
  }
  return undefined
})
const rectangles = computed(() => {
  const rects = layout.value ? timelineRecipeRects(layout.value) : []
  return emptyContentRoot.value ? rects.filter(rect => rect.id !== emptyContentRoot.value) : rects
})
const overlay = computed(() => layout.value?.overlays?.find(item => item.id === selection.value))
const elementsById = computed(() => new Map(layout.value?.elements?.map(item => [item.id, item])))
const element = computed(() => selection.value ? elementsById.value.get(selection.value) : undefined)
const layoutRectangles = computed(() => timelineRecipeRects({ layout: layout.value.layout }))
const layoutBlocks = computed(() => layoutRectangles.value.map(item => item.id))
const selectedNode = computed(() => selectedBackdrop.value
  ? backdropBlock.value
  : element.value ?? overlay.value ?? (layout.value ? findNode(layout.value.layout, selection.value) : undefined))
const selectedRect = computed(() => selectedNode.value?.type === 'rect' ? selectedNode.value : undefined)
const structureOpen = ref(false)
const blockIdOpen = ref(false)
const blockIdDraft = ref('')
const blockIdError = ref('')
let openBlockIdAfterMenu = false
watch(() => selectedRect.value?.id, () => blockIdOpen.value = false)
watch(blockIdOpen, (open) => {
  const rect = selectedRect.value
  if (!open || !rect) {
    return
  }
  blockIdError.value = ''
  if (rect.blockId) {
    blockIdDraft.value = rect.blockId
    return
  }
  const used = new Set(timelineRecipeRects(layout.value).map(item => item.blockId))
  let candidate = rect.id
  let suffix = 2
  while (used.has(candidate)) {
    candidate = `${rect.id}-${suffix++}`
  }
  blockIdDraft.value = candidate
})
const activeCondition = ref(-1)
const conditionRules = computed(() => selectedRect.value?.appearance?.rules ?? [])
const activeRule = computed(() => conditionRules.value[activeCondition.value])
const selectedPreviewStyles = computed(() => {
  const rect = selectedRect.value
  const rule = activeRule.value
  if (!rect || !conditionRules.value.length) {
    return
  }
  return {
    [rect.id]: resolveTimelineRecipeStyle(
      { expressions: rect.appearance?.expressions, rules: rule ? [{ ...rule, when: 'true' }] : [] },
      source => source === 'true' || evaluateSampleExpression(source),
    ),
  }
})
const measuredPreview = computed(() => props.measure?.(previewRecipe.value, selectedPreviewStyles.value))
const geometry = computed(() => measuredPreview.value?.geometry ?? measureLayout(previewRecipe.value))
const taskHeight = computed(() => measuredPreview.value ? Math.max(24, measuredPreview.value.height) : Math.max(1, props.height))
// Both axes are projected from recipe pixels with the same zoom to keep shapes proportional.
const stageScale = computed(() => {
  if (props.width) {
    return canvasWidth.value / props.width || 1
  }
  return canvasHeight.value > 0 ? canvasHeight.value / taskHeight.value : 1
})
const stageBounds = computed<TimelineRecipeBounds>(() => ({
  x: 0,
  y: 0,
  width: props.width ?? canvasWidth.value / stageScale.value,
  height: taskHeight.value,
}))
const sampleStyles = computed<Record<string, ResolvedTimelineRecipeStyle>>(() => {
  const values = Object.create(null)
  for (const rect of rectangles.value) {
    const previewStyle = selectedPreviewStyles.value?.[rect.id]
    if (previewStyle || rect.appearance) {
      values[rect.id] = previewStyle ?? resolveTimelineRecipeStyle(rect.appearance!, evaluateSampleExpression)
    }
  }
  return values
})
const sampleRectangles = computed(() => rectangles.value.map((rect) => {
  const appearance = sampleStyles.value[rect.id]
  return appearance ? applyTimelineRecipeStyle(rect, appearance) : rect
}))
const sampleRectanglesById = computed(() => new Map(sampleRectangles.value.map(rect => [rect.id, rect])))
const unavailableTimeElements = computed(() => new Set((layout.value?.elements ?? [])
  .filter(item => item.position.x.mode === 'time-offset' && !geometry.value?.rectangles[item.id])
  .map(item => item.id)))
const contentRectangles = computed(() => sampleRectangles.value.filter(rect => rect.id !== backdropBlock.value.id))
const blocksOutsidePreview = computed(() => contentRectangles.value.filter((rect) => {
  const bounds = displayBounds(rect.id)
  return rect.visible === false || !bounds?.width || !bounds.height
}))
const backdropPaint = computed(() => sampleRectanglesById.value.get(backdropBlock.value.id) ?? backdropBlock.value)
const editRect = computed(() => selectedRect.value && (activeRule.value
  ? applyTimelineRecipeStyle(selectedRect.value, ruleStyle(activeRule.value))
  : selectedRect.value))
function ruleStyle(rule: TimelineRecipeStyleRule) {
  return { ...rule.values, texture: rule.texture, solidOverride: rule.values.fill !== undefined && Boolean(rule.name) }
}

const visualField: TimelineVisualFields<TimelineRecipeStyleField> = (key) => {
  const id = selectedRect.value?.id
  const condition = activeCondition.value
  return {
    resolved: id ? sampleStyles.value[id]?.[key] : undefined,
    source: (activeRule.value ?? selectedRect.value?.appearance)?.expressions?.[key],
    bindings: conditionBindings.value,
    scope: props.cell ? 'timeline-column' : props.backdrop ? 'timeline-tooltip' : 'timeline-recipe',
    evaluate: evaluateSampleExpression,
    update(source) {
      const rect = selectedRect.value
      if (!rect || rect.id !== id || activeCondition.value !== condition) {
        return
      }
      const rule = activeRule.value
      const appearance = rect.appearance
      const expressions = { ...(rule ?? appearance)?.expressions }
      if (source) {
        expressions[key] = source
      }
      else { delete expressions[key] }
      const next = Object.keys(expressions).length ? expressions : undefined
      if (rule) {
        updateRules(conditionRules.value.map((item, index) => index === activeCondition.value ? { ...item, expressions: next } : item))
      }
      else {
        const updated = { ...appearance, expressions: next }
        replaceBlock(rect.id, { ...rect, appearance: Object.values(updated).some(value => value !== undefined) ? updated : undefined })
      }
    },
  }
}

function updateRules(rules: TimelineRecipeStyleRule[]) {
  const rect = selectedRect.value
  if (rect) {
    replaceBlock(rect.id, { ...rect, appearance: { ...rect.appearance, rules: rules.length ? rules : undefined } })
  }
}

function updateRule(patch: Partial<TimelineRecipeStyleValues>, texture = activeRule.value?.texture, node = selectedRect.value) {
  if (!node || !activeRule.value) {
    return
  }
  const rules = conditionRules.value.map((rule, index) => index === activeCondition.value
    ? { ...rule, values: { ...rule.values, ...patch }, texture }
    : rule)
  replaceBlock(node.id, { ...node, appearance: { ...node.appearance, rules } })
}

function toggleVisibility() {
  const node = selectedRect.value
  if (!node) {
    return
  }
  const visible = (editRect.value?.visible ?? true) === false
  if (activeRule.value) {
    updateRule({ visible })
  }
  else { replaceBlock(node.id, { ...node, visible: visible ? undefined : false }) }
}

function editAppearance(block: TimelineRecipeRect) {
  const current = editRect.value
  if (!current || !activeRule.value) {
    replaceBlock(block.id, block)
    return
  }
  const changes: Partial<TimelineRecipeStyleValues> = {}
  const values = { ...activeRule.value.values }
  if (block.radius !== current.radius) {
    changes.radius = block.radius ?? 0
  }
  if (block.opacity !== current.opacity) {
    changes.opacity = block.opacity ?? 1
  }
  if (Boolean(block.border) !== Boolean(current.border)) {
    changes.borderVisible = Boolean(block.border)
  }
  if (block.border && block.border !== current.border) {
    if (block.border.color !== current.border?.color) {
      changes.borderColor = block.border.color
    }
    if (block.border.width !== current.border?.width) {
      changes.borderWidth = block.border.width
    }
    if (block.border.style !== current.border?.style) {
      changes.borderStyle = block.border.style
    }
  }
  if (block.fill === current.fill) {
    updateRule(changes)
    return
  }
  delete values.fill
  const next = conditionRules.value.map((rule, index) => index === activeCondition.value
    ? { ...rule, name: rule.name ?? t('timelineEditor.recipes.conditionName', { index: index + 1 }), values: { ...values, ...changes, ...(typeof block.fill === 'string' && { fill: block.fill }) }, texture: typeof block.fill === 'string' ? undefined : block.fill }
    : rule)
  updateRules(next)
}

function editContent(patch: Partial<TimelineRecipeContent>) {
  const node = selectedRect.value
  if (!node) {
    return
  }
  if (!activeRule.value) {
    setContent(node, patch)
    return
  }
  const before = editRect.value?.content?.textStyle
  const after = patch.textStyle
  const changes: Partial<TimelineRecipeStyleValues> = {}
  if (patch.align !== undefined) {
    changes.align = patch.align
  }
  if (patch.iconColor !== undefined) {
    changes.iconColor = patch.iconColor
  }
  if (patch.value !== undefined && node.content?.iconSource === 'asset') {
    changes.assetId = patch.value
  }
  if (after) {
    const { family, size, color, ...style } = after
    if (family !== before?.family) {
      changes.fontFamily = family ?? DEFAULT_TIMELINE_FONT_FAMILY
    }
    if (size !== before?.size) {
      changes.fontSize = size ?? 11
    }
    if (color !== before?.color) {
      changes.textColor = color ?? '#ffffff'
    }
    for (const key of Object.keys(style) as (keyof typeof style)[]) {
      if (style[key] !== before?.[key]) {
        const fallback = key === 'lineHeight' ? 14 : key === 'minWidth' ? 12 : key === 'paddingX' ? 3 : 0
        Object.assign(changes, { [key]: style[key] ?? fallback })
      }
    }
  }
  updateRule(changes)
}
// Existing painted or structural rectangles can still carry embedded content.
const standaloneContentIds = computed(() => {
  const elements = layout.value?.elements ?? []
  const parents = new Set(elements.map(item => item.position.blockId))
  return new Set([...layoutRectangles.value, ...elements].filter((item) => {
    const primitive = elementsById.value.get(item.id)
    return (!primitive || primitive.shape === 'rect') && !props.frames?.[item.id]
      && !parents.has(item.id) && isTimelineRecipeContentOnly(item)
  }).map(item => item.id))
})
const standaloneContent = computed(() => Boolean(selectedRect.value && standaloneContentIds.value.has(selectedRect.value.id)))
const canArrangeChildren = computed(() => selectedRect.value && !overlay.value && !standaloneContent.value
  && (!element.value || element.value.shape === 'rect'))
const elementParent = computed(() => rectangles.value.find(rect => rect.id === element.value?.position.blockId))
const positionTimeEdges = computed(() => {
  const recipe = layout.value
  if (!timeBound.value || !recipe) {
    return
  }
  const parentId = element.value?.position.blockId
  return parentId && parentId !== recipe.backdrop?.id
    ? timelineRecipeBlockTimeEdges(recipe.layout, parentId)
    : { start: true, end: true }
})
const removableBlock = computed(() => Boolean(selectedRect.value && !selectedBackdrop.value))
const movableIds = computed(() => new Set(layout.value?.layout.type === 'split' ? layoutBlocks.value : []))
const movingBlock = ref('')
const placingElement = ref('')
const backdropHovered = computed(() => pointerOnBackdrop.value && !placingElement.value && !movingBlock.value && !jsonDirty.value)
const positionBindings = computed(() => [
  { value: 'absolute', icon: Scan, description: t('timelineEditor.recipes.positionBinding.absolute') },
  { value: 'relative', icon: Link2, description: t('timelineEditor.recipes.positionBinding.relative') },
] as const)
const positionBinding = computed(() => element.value?.position.blockId ? 'relative' : 'absolute')
const dropTarget = ref<BlockDrop>()
const dropBounds = computed(() => {
  const target = dropTarget.value
  return target && (target.id === backdropBlock.value.id ? stageBounds.value : nodeBounds(target.id, geometry.value))
})
let blockPointer: {
  id: string
  pointer: number
  x: number
  y: number
  bounds?: TimelineRecipeBounds
  geometry?: TimelineRecipeGeometry
} | undefined
let drag: { pointer: number, id: string } | undefined

watch([() => element.value?.id, jsonDirty], ([id, dirty]) => {
  if (placingElement.value && (dirty || placingElement.value !== id)) {
    cancelPlacement()
  }
})

function selectStructureItem(id: string, condition?: number) {
  cancelPlacement()
  selection.value = id
  if (condition !== undefined) {
    activeCondition.value = condition
  }
}

watch(selection, () => {
  activeCondition.value = -1
}, { flush: 'sync' })
watch([() => props.layout, () => props.frames], ([value, frames]) => {
  layout.value = timelineRecipeWithFlowContent(value, frames)
  if (selection.value && !selectedNode.value) {
    selection.value = ''
    cancelPlacement()
  }
})

function apply(next = layout.value): boolean {
  if (!props.commit(next)) {
    layout.value = timelineRecipeWithFlowContent(props.layout, props.frames)
    return false
  }
  return true
}

function selectBackdrop(): void {
  if (!placingElement.value && !jsonDirty.value) {
    selection.value = ''
  }
}

function updateBackdropHover(event: PointerEvent): void {
  const { target, currentTarget, pointerType } = event
  pointerOnBackdrop.value = pointerType !== 'touch'
    && (target === currentTarget || target === canvasFrame.value || target === canvas.value)
}

function handleBackspace(event: KeyboardEvent): void {
  if (event.repeat || event.isComposing || event.altKey || event.ctrlKey || event.metaKey || props.disabled || placingElement.value
    || !selectedRect.value || !removableBlock.value || activeRule.value) {
    return
  }
  event.preventDefault()
  event.stopPropagation()
  removeBlock(selectedRect.value)
}

function parseAsset(value: string): string | undefined {
  return value.includes('$') || value.startsWith('"') || value.startsWith('\'') ? undefined : value
}

function message(cause: unknown): string {
  return cause instanceof Error ? cause.message : String(cause)
}

function nextId(prefix: string, existing: ReadonlySet<string>): string {
  let index = 1
  while (existing.has(`${prefix}-${index}`)) {
    index++
  }
  return `${prefix}-${index}`
}

function findNode(node: TimelineRecipeNode, id: string): TimelineRecipeNode | undefined {
  if (node.id === id) {
    return node
  }
  if (node.type === 'split') {
    return findNode(node.first, id) ?? findNode(node.second, id)
  }
}

function replaceNodes(node: TimelineRecipeNode, replacements: ReadonlyMap<string, TimelineRecipeNode>): TimelineRecipeNode {
  const replacement = replacements.get(node.id)
  if (replacement) {
    return replacement
  }
  if (node.type === 'rect') {
    return node
  }
  return { ...node, first: replaceNodes(node.first, replacements), second: replaceNodes(node.second, replacements) }
}

function replaceNode(node: TimelineRecipeNode, id: string, replacement: TimelineRecipeNode): TimelineRecipeNode {
  return replaceNodes(node, new Map([[id, replacement]]))
}

function pruneElements(root: TimelineRecipeNode, elements?: TimelineRecipeElement[], backdropId?: string) {
  if (!elements) {
    return
  }
  const parents = new Map(elements.map(item => [item.id, item.position.blockId]))
  const leaves = new Set(timelineRecipeRects({ layout: root }).map(item => item.id))
  if (backdropId) {
    leaves.add(backdropId)
  }
  return elements.filter((item) => {
    let parent = item.position.blockId
    while (parent && parents.has(parent)) {
      parent = parents.get(parent)
    }
    return !parent || leaves.has(parent)
  })
}

function blockIds(): Set<string> {
  const ids = new Set<string>()
  const visit = (node: TimelineRecipeNode) => {
    ids.add(node.id)
    if (node.type === 'split') {
      visit(node.first)
      visit(node.second)
    }
  }
  if (layout.value) {
    visit(layout.value.layout)
    if (layout.value.backdrop) {
      ids.add(layout.value.backdrop.id)
    }
  }
  for (const item of [...(layout.value?.overlays ?? []), ...(layout.value?.elements ?? [])]) {
    ids.add(item.id)
  }
  return ids
}

function replaceRecipeBlock(recipe: TimelineRecipeLayout, id: string, node: TimelineRecipeNode): TimelineRecipeLayout {
  if (id === backdropBlock.value.id && node.type === 'rect') {
    return { ...recipe, backdrop: node }
  }
  const root = replaceNode(recipe.layout, id, node)
  const overlays = recipe.overlays?.map(item => item.id === id && node.type === 'rect' ? { ...item, ...node } : item)
  const elements = pruneElements(root, recipe.elements?.map(item => item.id === id && node.type === 'rect' ? { ...item, ...node } : item), recipe.backdrop?.id)
  return { ...recipe, layout: root, overlays, elements }
}

function saveBlockId(value: string): boolean {
  const rect = selectedRect.value
  if (!rect || jsonDirty.value || props.backdrop) {
    return false
  }
  const blockId = value.trim()
  if (blockId && timelineRecipeRects(layout.value).some(item => item.id !== rect.id && item.blockId === blockId)) {
    blockIdError.value = t('timelineEditor.recipes.duplicateBlockId')
    return false
  }
  const next = replaceRecipeBlock(layout.value, rect.id, { ...rect, blockId: blockId || undefined })
  if (!apply(next)) {
    return false
  }
  layout.value = next
  blockIdOpen.value = false
  return true
}

function editBlockId(): void {
  openBlockIdAfterMenu = Boolean(selectedRect.value)
}

function restoreBlockIdFocus(event: Event): void {
  if (openBlockIdAfterMenu) {
    event.preventDefault()
    openBlockIdAfterMenu = false
    void nextTick(() => {
      blockIdOpen.value = true
    })
  }
}

function replaceBlock(id: string, node: TimelineRecipeNode | TimelineRecipeElement, commit = true) {
  const recipe = layout.value
  if (!recipe || jsonDirty.value) {
    return
  }
  layout.value = replaceRecipeBlock(recipe, id, node)
  if (commit && !apply()) {
    layout.value = recipe
  }
}

function split(rect: TimelineRecipeRect, axis: TimelineRecipeSplit['axis']) {
  const splitBackdrop = rect.id === backdropBlock.value.id
  const bounds = splitBackdrop ? stageBounds.value : geometry.value?.rectangles[rect.id]
  if (!bounds || !layout.value || jsonDirty.value) {
    return
  }
  const ids = blockIds()
  const id = nextId('split', ids)
  const second = { id: nextId('block', ids), type: 'rect' as const, fill: blockPalette[rectangles.value.length % blockPalette.length] ?? '#297e6f' }
  const at: TimelineRecipeBoundary = axis === 'x' || !timeBound.value
    ? { mode: 'ratio', offset: 0.5 }
    : { mode: 'px', edge: 'start', offset: bounds.height / 2 }
  const recipe = layout.value
  if (splitBackdrop) {
    const tree = recipe.layout
    const first = tree.type === 'rect' && !tree.flow ? { ...tree, flow: rect.flow } : tree
    const draft = first.type === 'rect'
      ? {
          ...recipe,
          elements: recipe.elements?.map(item => item.position.blockId === rect.id
            ? { ...item, position: { ...item.position, blockId: first.id } }
            : item),
        }
      : recipe
    commitTree({ id, type: 'split', axis, at, first, second }, id, draft)
  }
  else {
    commitTree(replaceNode(recipe.layout, rect.id, { id, type: 'split', axis, at, first: rect, second }), id)
  }
}

function measureLayout(recipe: TimelineRecipeLayout): TimelineRecipeGeometry {
  if (props.measure) {
    return props.measure(recipe, selectedPreviewStyles.value).geometry
  }
  return measureTimelineRecipe(recipe, {
    bounds: stageBounds.value,
    task: sample.value,
    timeToPx: time => timeBound.value ? (time - start.value) / domain.value * stageBounds.value.width : Number.NaN,
    pxPerMs: timeBound.value ? stageBounds.value.width / domain.value : undefined,
    measureBaseline: (element, width, height) => {
      const content = sampleRectanglesById.value.get(element.id)?.content ?? element.content
      if (content?.type !== 'text' || !isTimelineRecipeContentVisible(content, evaluateSampleExpression)) {
        return
      }
      const value = readTimelineRecipeText(content, sample.value, evaluateSampleExpression)
      if (value.trim()) {
        const wrapped = content.format === 'markdown'
        return timelineRecipeTextBaseline(content, width, height, wrapped ? value : undefined, wrapped ? undefined : stageScale.value)
      }
    },
    evaluate: evaluateSampleExpression,
    styles: sampleStyles.value,
  })
}

function nodeBounds(id: string, measured?: TimelineRecipeGeometry): TimelineRecipeBounds | undefined {
  return measured?.rectangles[id] ?? measured?.dividers[id]?.bounds
}

function withAdjacentBlock(
  target: TimelineRecipeNode,
  block: TimelineRecipeRect,
  side: Side,
  bounds: TimelineRecipeBounds,
): TimelineRecipeSplit {
  const rowHeight = Math.min(bounds.height / 2, Math.max(1, Math.round(bounds.height / 4)))
  return {
    id: nextId('split', blockIds()),
    type: 'split',
    axis: side.axis,
    at: side.axis === 'x'
      ? { mode: 'ratio', offset: side.before ? 0.25 : 0.75 }
      : { mode: 'px', edge: side.before ? 'start' : 'end', offset: rowHeight },
    first: side.before ? block : target,
    second: side.before ? target : block,
  }
}

function commitTree(root: TimelineRecipeNode, blockId: string, recipe = layout.value) {
  if (!recipe || jsonDirty.value) {
    return
  }
  const backdrop = recipe.backdrop ?? backdropBlock.value
  const next = { ...recipe, backdrop, layout: root, elements: pruneElements(root, recipe.elements, backdrop.id) }
  if (apply(next)) {
    layout.value = next
    selection.value = blockId === emptyContentRoot.value ? '' : blockId
  }
}

function addPrimitive(type: TimelineRecipeShape | 'icon' | 'text', keepToolFocus = false) {
  const recipe = layout.value
  if (!recipe || jsonDirty.value || standaloneContent.value) {
    return
  }
  const id = nextId('primitive', blockIds())
  const textHeight = props.backdrop ? 20 : 14
  const currentContainer = elementParent.value?.flow && element.value?.position.mode === 'flow' ? elementParent.value : undefined
  const parent = canArrangeChildren.value && selectedRect.value?.flow ? selectedRect.value : currentContainer
  const item: TimelineRecipeElement = {
    id,
    type: 'rect',
    shape: type === 'icon' || type === 'text' ? 'rect' : type,
    fill: type === 'icon' || type === 'text' ? 'transparent' : '#facc15',
    position: {
      ...(parent
        ? { blockId: parent.id, mode: 'flow', x: { mode: 'ratio', offset: 0.5 }, y: { mode: 'ratio', offset: 0.5 } } as const
        : { x: pixelAnchor(stageBounds.value.width / 2), y: pixelAnchor(stageBounds.value.height / 2) }),
      width: type === 'text' ? 72 : type === 'rect' ? 24 : 14,
      height: type === 'text' ? textHeight : 14,
    },
    content: type === 'icon'
      ? { type, align: 'center', value: 'Smile', iconSource: 'lucide', iconShapes: readTimelineLucideShapes(Smile) }
      : type === 'text'
        ? { type, align: 'center', value: t('timelineEditor.recipes.text'), textStyle: { clip: true, ellipsis: false } }
        : undefined,
  }
  const next = { ...recipe, elements: [...(recipe.elements ?? []), item] }
  if (apply(next)) {
    layout.value = next
    selection.value = id
    if (!keepToolFocus) {
      canvas.value?.focus({ preventScroll: true })
    }
  }
}

const toolElement = computed(() => {
  const node = element.value
  const values = activeRule.value?.values
  return node && values ? { ...node, position: { ...node.position, width: values.layerWidth ?? node.position.width, height: values.layerHeight ?? node.position.height } } : node
})

function editElementSize(position: TimelineRecipeElement['position']) {
  if (!activeRule.value || !toolElement.value) {
    setElementPosition(position)
    return
  }
  const before = toolElement.value.position
  updateRule({
    ...(position.width !== before.width && { layerWidth: position.width }),
    ...(position.height !== before.height && { layerHeight: position.height }),
  })
}

function setElementPosition(
  position: TimelineRecipeElement['position'],
  id = element.value?.id,
  recipe = layout.value,
): boolean {
  if (!recipe || !id || !elementsById.value.has(id) || jsonDirty.value) {
    return false
  }
  const next = {
    ...recipe,
    ...(position.blockId === backdropBlock.value.id && !recipe.backdrop ? { backdrop: backdropBlock.value } : {}),
    elements: recipe.elements?.map(item => item.id === id ? { ...item, position } : item),
  }
  if (!apply(next)) {
    return false
  }
  layout.value = next
  return true
}

function withContainerFlow(recipe: TimelineRecipeLayout, container: TimelineRecipeRect, flow: TimelineRecipeFlow): TimelineRecipeLayout {
  const next = replaceRecipeBlock(recipe, container.id, { ...container, flow })
  if (!container.flow) {
    // Older recipes may still store flow mode for children drawn at their saved coordinates.
    next.elements = next.elements?.map(item => item.position.blockId === container.id && item.position.mode === 'flow'
      ? { ...item, position: { ...item.position, mode: 'free' } }
      : item)
  }
  return timelineRecipeWithFlowContent(next, props.frames)
}

function setElementMode(mode: 'flow' | 'free') {
  const recipe = layout.value
  const item = element.value
  const parent = elementParent.value
  if (recipe && item && parent && !jsonDirty.value) {
    const bounds = geometry.value?.rectangles[item.id]
    const container = geometry.value?.rectangles[parent.id]
    if (mode === 'free' && item.position.mode === 'flow' && bounds && container) {
      const { x, y } = item.position
      setElementPosition({
        ...item.position,
        mode,
        x: x.mode === 'time' || x.mode === 'time-offset' || x.offsetExpression
          ? x
          : pixelAnchor(bounds.x + bounds.width / 2 - container.x),
        y: y.offsetExpression ? y : pixelAnchor(bounds.y + bounds.height / 2 - container.y),
        width: item.position.flowFill ? bounds.width : item.position.width,
      })
      return
    }
    const next = mode === 'flow' && !parent.flow ? withContainerFlow(recipe, parent, defaultFlow) : recipe
    setElementPosition({ ...item.position, mode }, item.id, next)
  }
}

function setFlow(flow: TimelineRecipeFlow) {
  const recipe = layout.value
  const rect = selectedRect.value
  if (recipe && rect && canArrangeChildren.value && !jsonDirty.value) {
    const next = withContainerFlow(recipe, rect, flow)
    if (apply(next)) {
      layout.value = next
    }
  }
}

function placementTargets(id: string): string[] {
  const candidates = [...elementsById.value.values()].filter((item) => {
    if (item.shape !== 'rect' || standaloneContentIds.value.has(item.id)) {
      return false
    }
    let ancestor: string | undefined = item.id
    while (ancestor) {
      if (ancestor === id) {
        return false
      }
      ancestor = elementsById.value.get(ancestor)?.position.blockId
    }
    return true
  })
  const containers = layoutBlocks.value.filter(id => id !== emptyContentRoot.value && !standaloneContentIds.value.has(id))
  return [backdropBlock.value.id, ...containers, ...candidates.map(candidate => candidate.id)]
}

function setPositionBinding(binding: 'absolute' | 'relative') {
  const item = element.value
  if (!item) {
    return
  }
  if (binding === 'relative') {
    if (!item.position.blockId) {
      placingElement.value = item.id
    }
    return
  }
  if (!item.position.blockId) {
    if (placingElement.value) {
      cancelPlacement()
    }
    return
  }
  const bounds = geometry.value?.rectangles[item.id]
  const anchor = { mode: 'ratio', offset: 0.5 } as const
  const position = bounds
    ? positionInBlock(item, undefined, stageBounds.value, bounds, bounds.x + bounds.width / 2, bounds.y + bounds.height / 2)
    : { ...item.position, blockId: undefined, mode: undefined, x: anchor, y: anchor }
  if (setElementPosition({ ...position, width: item.position.flowFill && bounds ? bounds.width : position.width })) {
    cancelPlacement()
  }
}

function cancelPlacement() {
  placingElement.value = ''
  clearBlockDrag()
}

function moveBlock(id: string, drop: BlockDrop) {
  const recipe = layout.value
  if (!recipe || id === drop.id) {
    return
  }
  const root = recipe.layout
  const block = findNode(root, id)
  const parent = parentSplit(root, id)
  const destination = findNode(root, drop.id)
  if (block?.type !== 'rect' || !parent || !destination) {
    return
  }
  if (!drop.side) {
    if (destination.type === 'rect') {
      commitTree(replaceNodes(root, new Map([[id, destination], [drop.id, block]])), id)
    }
    return
  }

  const sourceIsFirst = parent.first.id === id
  const sibling = sourceIsFirst ? parent.second : parent.first
  if ((destination === sibling || (destination === root && parent === root))
    && drop.side.axis === parent.axis && drop.side.before === sourceIsFirst) {
    return
  }
  const rest = replaceNode(root, parent.id, sibling)
  const target = destination === root ? rest : findNode(rest, drop.id)
  const bounds = target && nodeBounds(target.id, measureLayout({ ...recipe, layout: rest }))
  if (target && bounds) {
    commitTree(replaceNode(rest, target.id, withAdjacentBlock(target, block, drop.side, bounds)), id)
  }
}

function parentSplit(node: TimelineRecipeNode, id: string): TimelineRecipeSplit | undefined {
  if (node.type === 'split') {
    if (node.first.id === id || node.second.id === id) {
      return node
    }
    return parentSplit(node.first, id) ?? parentSplit(node.second, id)
  }
}

function removeBlock(rect: TimelineRecipeRect) {
  if (!layout.value || rect.id === backdropBlock.value.id) {
    return
  }
  if (element.value?.id === rect.id) {
    const blockId = element.value.position.blockId
    const elements = layout.value.elements?.filter(item => item.id !== rect.id)
    const next = { ...layout.value, elements: pruneElements(layout.value.layout, elements, layout.value.backdrop?.id) }
    if (apply(next)) {
      layout.value = next
      selection.value = blockId === backdropBlock.value.id ? '' : blockId ?? ''
    }
    return
  }
  if (overlay.value?.id === rect.id) {
    removeOverlay(rect.id)
    return
  }
  const parent = parentSplit(layout.value.layout, rect.id)
  if (parent) {
    const remaining = parent.first.id === rect.id ? parent.second : parent.first
    commitTree(replaceNode(layout.value.layout, parent.id, remaining), remaining.id)
  }
  else if (layout.value.layout.id === rect.id) {
    const emptyRoot = { id: nextId('block', blockIds()), type: 'rect' as const, fill: 'transparent' }
    commitTree(emptyRoot, '')
    if (layout.value.layout.id === emptyRoot.id) {
      selectBackdrop()
      canvas.value?.focus({ preventScroll: true })
    }
  }
}

function selectLucideIcon(name: string, icon: Component, rect = selectedRect.value) {
  if (!rect) {
    return
  }
  try {
    const iconShapes = readTimelineLucideShapes(icon)
    if (!iconShapes.length) {
      throw new Error(t('timelineEditor.recipes.iconUnavailable'))
    }
    timelineRecipeIconSvg(iconShapes)
    const variants = rect.content?.iconVariants ?? []
    if (activeRule.value && rect.content?.iconSource === 'lucide') {
      const attached = [rect.content.value, ...variants.map(item => item.name)]
      if (!attached.includes(name) && variants.length >= 32) {
        return
      }
      const content = attached.includes(name) ? rect.content : { ...rect.content, iconVariants: [...variants, { name, shapes: iconShapes }] }
      updateRule({ iconName: name }, activeRule.value.texture, { ...rect, content })
      return
    }
    setContent(rect, {
      type: 'icon',
      value: name,
      field: undefined,
      expression: undefined,
      format: undefined,
      textStyle: undefined,
      iconSource: 'lucide',
      iconShapes,
      iconVariants: variants.length ? variants.filter(item => item.name !== name) : undefined,
    })
  }
  catch (cause) {
    emit('error', message(cause))
  }
}

function setIconSource(rect: TimelineRecipeRect, source: string) {
  if (source === 'lucide') {
    selectLucideIcon('Check', Check, rect)
  }
  else if (source === 'asset') {
    setContent(rect, { iconSource: 'asset', value: '', iconShapes: undefined, iconVariants: undefined, iconColor: undefined })
  }
}

function removeOverlay(id: string) {
  if (!layout.value || jsonDirty.value) {
    return
  }
  layout.value = { ...layout.value, overlays: layout.value.overlays?.filter(item => item.id !== id) }
  selection.value = ''
  apply()
}

function setContent(node: TimelineRecipeRect, update?: Partial<TimelineRecipeContent>) {
  replaceBlock(node.id, {
    ...node,
    content: update
      ? {
          type: 'text',
          align: 'center',
          value: '',
          ...node.content,
          ...update,
        }
      : undefined,
  })
}

function updateLayer(item: TimelineRecipeOverlay, key: 'top' | 'height', value: number | null) {
  if (value === null) {
    return
  }
  const size = Math.max(key === 'height' ? 1 : 0, value)
  if (activeRule.value) {
    updateRule(key === 'height' ? { layerHeight: size } : { layerTop: size })
  }
  else {
    replaceBlock(item.id, { ...item, [key]: size })
  }
}

function setLayerBoundary(item: TimelineRecipeOverlay, key: 'from' | 'to', value?: TimelineRecipeBoundary) {
  replaceBlock(item.id, { ...item, [key]: value })
}

function style(bounds: TimelineRecipeBounds) {
  const scale = stageScale.value
  return {
    left: `${bounds.x * scale}px`,
    top: `${bounds.y * scale}px`,
    width: `${bounds.width * scale}px`,
    height: `${bounds.height * scale}px`,
  }
}

function dividerStyle(item: NonNullable<typeof geometry.value>['dividers'][string]) {
  if (item.axis === 'x') {
    return style({ ...item.bounds, x: item.position, width: 0 })
  }
  return style({ ...item.bounds, y: item.position, height: 0 })
}

function locateBlockDrop(event: PointerEvent): BlockDrop | undefined {
  const area = canvas.value?.getBoundingClientRect()
  const root = layout.value?.layout
  if (!area?.height || !area.width || !root || !geometry.value) {
    return
  }
  const x = event.clientX - area.left
  const y = event.clientY - area.top
  const outside = [-x, x - area.width, -y, y - area.height]
  const overflow = Math.max(...outside)
  if (overflow > 0) {
    const side = sides[outside.indexOf(overflow)]
    return overflow <= 10 && side ? { id: root.id, side } : undefined
  }

  const localX = x / area.width * stageBounds.value.width
  const localY = y / area.height * stageBounds.value.height
  const id = [...movableIds.value].find((id) => {
    const box = geometry.value?.rectangles[id]
    return box && containsPoint(box, localX, localY)
  })
  if (!id || id === movingBlock.value) {
    return
  }
  const bounds = geometry.value.rectangles[id]!
  const column = (localX - bounds.x) / bounds.width
  const row = (localY - bounds.y) / bounds.height
  const edges = [column, 1 - column, row, 1 - row]
  const nearest = Math.min(...edges)
  return { id, side: nearest <= 0.23 ? sides[edges.indexOf(nearest)] : undefined }
}

function containsPoint(bounds: TimelineRecipeBounds, x: number, y: number): boolean {
  return x >= bounds.x && x < bounds.x + bounds.width && y >= bounds.y && y < bounds.y + bounds.height
}

function placementBlock(id: string): TimelineRecipeBounds | undefined {
  const bounds = id === backdropBlock.value.id ? stageBounds.value : geometry.value?.rectangles[id]
  if (bounds && bounds.width > 0 && bounds.height > 0 && sampleStyles.value[id]?.visible !== false) {
    return bounds
  }
}

function pixelAnchor(offset: number): TimelineRecipeBoundary & { mode: 'px' } {
  return { mode: 'px', edge: 'start', offset: Math.round(offset * 1000) / 1000 }
}

function clampCenter(point: number, size: number, start: number, extent: number): number {
  const inset = Math.min(size, extent) / 2
  return Math.min(start + extent - inset, Math.max(start + inset, point))
}

function flowModeForParent(id?: string): 'flow' | undefined {
  return rectangles.value.find(rect => rect.id === id)?.flow ? 'flow' : undefined
}

function positionInBlock(
  item: TimelineRecipeElement,
  id: string | undefined,
  block: TimelineRecipeBounds,
  bounds: TimelineRecipeBounds,
  x: number,
  y: number,
): TimelineRecipeElement['position'] {
  return {
    ...item.position,
    blockId: id,
    mode: flowModeForParent(id),
    x: pixelAnchor(clampCenter(x, bounds.width, block.x, block.width) - block.x),
    y: pixelAnchor(clampCenter(y, bounds.height, block.y, block.height) - block.y),
  }
}

function selectRectangle(event: UIEvent, id: string) {
  if (jsonDirty.value) {
    return
  }
  if (!placingElement.value) {
    selection.value = id === backdropBlock.value.id ? '' : id
    return
  }
  // Keyboard activation of a container places the primitive at its center.
  const item = element.value
  const block = item && placementTargets(item.id).includes(id) ? placementBlock(id) : undefined
  const bounds = item && geometry.value?.rectangles[item.id]
  if (event.detail === 0 && item && bounds && block
    && setElementPosition(positionInBlock(item, id, block, bounds, block.x + block.width / 2, block.y + block.height / 2))) {
    cancelPlacement()
  }
}

function startBlockDrag(event: PointerEvent, id: string) {
  if (!event.isPrimary || event.button !== 0 || jsonDirty.value || activeRule.value || (placingElement.value && placingElement.value !== id)) {
    return
  }
  const bounds = elementsById.value.has(id) ? geometry.value?.rectangles[id] : undefined
  if (!bounds && !movableIds.value.has(id)) {
    return
  }
  blockPointer = { id, pointer: event.pointerId, x: event.clientX, y: event.clientY, bounds, geometry: geometry.value }
  const button = event.currentTarget as HTMLButtonElement
  button.setPointerCapture(event.pointerId)
}

function dragBlock(event: PointerEvent) {
  const pointer = blockPointer
  if (!pointer || event.pointerId !== pointer.pointer) {
    return
  }
  if (!movingBlock.value && Math.hypot(event.clientX - pointer.x, event.clientY - pointer.y) < 5) {
    return
  }
  movingBlock.value = pointer.id
  const item = elementsById.value.get(pointer.id)
  if (item && pointer.bounds) {
    const rect = canvas.value?.getBoundingClientRect()
    const stage = stageBounds.value
    if (!rect?.width || !rect.height || !stage.width) {
      return
    }
    const scaleX = stage.width / rect.width
    const scaleY = stage.height / rect.height
    const { bounds } = pointer
    const startX = bounds.x + bounds.width / 2
    const startY = bounds.y + bounds.height / 2
    const x = startX + (event.clientX - pointer.x) * scaleX
    const y = startY + (event.clientY - pointer.y) * scaleY
    if (placingElement.value === item.id) {
      const localX = (event.clientX - rect.left) * scaleX
      const localY = (event.clientY - rect.top) * scaleY
      const target = placementTargets(item.id).reverse().find((id) => {
        const block = placementBlock(id)
        return block && containsPoint(block, localX, localY)
      })
      const block = target && placementBlock(target)
      dropTarget.value = target && block ? { id: target } : undefined
      positionDraft.value = target && block
        ? { id: item.id, position: positionInBlock(item, target, block, bounds, x, y) }
        : undefined
      return
    }
    const parent = rectangles.value.find(rect => rect.id === item.position.blockId)
    if (item.position.mode === 'flow' && parent?.flow) {
      const horizontal = parent.flow.direction === 'row'
      const coordinate = horizontal ? x : y
      const siblings = (layout.value?.elements ?? []).filter(sibling => sibling.id !== item.id
        && sibling.position.blockId === parent.id && sibling.position.mode === 'flow'
        && pointer.geometry?.rectangles[sibling.id])
      const next = siblings.find((sibling) => {
        const box = pointer.geometry?.rectangles[sibling.id]
        return box && coordinate < (horizontal ? box.x + box.width / 2 : box.y + box.height / 2)
      })
      const target = next ?? siblings.at(-1)
      orderDraft.value = target ? { id: item.id, sibling: target.id, after: !next } : undefined
      return
    }
    const base = item.position.blockId ? geometry.value?.rectangles[item.position.blockId] : stage
    if (base) {
      positionDraft.value = {
        id: item.id,
        position: {
          ...item.position,
          x: shiftAnchor(item.position.x, clampCenter(x, bounds.width, base.x, base.width) - startX, base.width, domain.value / stage.width),
          y: shiftAnchor(item.position.y, clampCenter(y, bounds.height, base.y, base.height) - startY, base.height, 0),
        },
      }
    }
    return
  }
  dropTarget.value = locateBlockDrop(event)
}

function shiftAnchor<T extends TimelineRecipeElementX>(anchor: T, delta: number, size: number, msPerPixel: number): T {
  if (anchor.offsetExpression || size <= 0) {
    return anchor
  }
  const inward = anchor.mode !== 'time' && anchor.edge === 'end' ? -delta : delta
  if (anchor.mode === 'ratio') {
    return { ...anchor, offset: Math.min(1, Math.max(0, anchor.offset + inward / size)) }
  }
  if (anchor.mode === 'time' || anchor.mode === 'time-offset') {
    return { ...anchor, offset: anchor.offset + Math.round(inward * msPerPixel) }
  }
  const offset = anchor.offset + inward
  return { ...anchor, offset: Math.round(offset * 1000) / 1000 }
}

function clearBlockDrag() {
  blockPointer = undefined
  movingBlock.value = ''
  dropTarget.value = undefined
  positionDraft.value = undefined
  orderDraft.value = undefined
}

function reorderFlow(elements: TimelineRecipeElement[], order: NonNullable<typeof orderDraft.value>) {
  const item = elements.find(element => element.id === order.id)
  const remainder = elements.filter(element => element.id !== order.id)
  const index = remainder.findIndex(element => element.id === order.sibling)
  if (!item || index === -1) {
    return elements
  }
  remainder.splice(index + Number(order.after), 0, item)
  return remainder
}

function finishBlockDrag(event: PointerEvent) {
  if (blockPointer?.pointer !== event.pointerId) {
    return
  }
  if (movingBlock.value && blockPointer.bounds) {
    dragBlock(event)
  }
  const id = movingBlock.value
  const draft = positionDraft.value
  const order = orderDraft.value
  if (blockPointer.bounds) {
    clearBlockDrag()
    if (order && layout.value) {
      const next = { ...layout.value, elements: reorderFlow(layout.value.elements ?? [], order) }
      if (apply(next)) {
        layout.value = next
        selection.value = order.id
      }
    }
    else if (draft && setElementPosition(draft.position, draft.id)) {
      selection.value = draft.id
      placingElement.value = ''
    }
    return
  }
  const drop = id ? locateBlockDrop(event) : undefined
  clearBlockDrag()
  if (drop) {
    moveBlock(id, drop)
  }
}

function startDrag(event: PointerEvent, id: string) {
  if (event.button !== 0 || jsonDirty.value || placingElement.value || dividerUsesExpression(id)) {
    return
  }
  selection.value = id
  drag = { pointer: event.pointerId, id }
  const boundary = event.currentTarget as HTMLElement
  boundary.setPointerCapture(event.pointerId)
}

function dividerUsesExpression(id: string): boolean {
  const node = layout.value && findNode(layout.value.layout, id)
  return node?.type === 'split' && Boolean(node.at.offsetExpression || (node.at.mode === 'time' && node.at.offsetField))
}

function moveDivider(id: string, point: number, commit: boolean) {
  if (!layout.value) {
    return
  }
  const divider = geometry.value?.dividers[id]
  const node = findNode(layout.value.layout, id)
  if (!divider || node?.type !== 'split' || dividerUsesExpression(id)) {
    return
  }
  const { bounds } = divider
  const origin = node.axis === 'x' ? bounds.x : bounds.y
  const extent = node.axis === 'x' ? bounds.width : bounds.height
  const position = Math.min(origin + extent, Math.max(origin, point))
  const at = node.at
  if (extent <= 0 || stageBounds.value.width <= 0) {
    return
  }
  const inward = at.mode !== 'time' && at.edge === 'end' ? origin + extent - position : position - origin
  const offset = at.mode === 'ratio'
    ? Math.round(inward / extent * 1_000) / 1_000
    : Math.round(at.mode === 'time'
        ? at.offset + (position - divider.position) / stageBounds.value.width * domain.value
        : inward)
  replaceBlock(id, { ...node, at: { ...at, offset } }, commit)
}

function dragDivider(event: PointerEvent) {
  if (drag?.pointer !== event.pointerId || !canvas.value) {
    return
  }
  const divider = geometry.value?.dividers[drag.id]
  if (!divider) {
    return
  }
  const area = canvas.value.getBoundingClientRect()
  if (!area.width || !area.height) {
    return
  }
  const point = divider.axis === 'x'
    ? (event.clientX - area.left) / area.width * stageBounds.value.width
    : (event.clientY - area.top) / area.height * stageBounds.value.height
  moveDivider(drag.id, point, false)
}

function stopDrag(event: PointerEvent) {
  if (drag?.pointer !== event.pointerId) {
    return
  }
  drag = undefined
  if (layout.value !== props.layout) {
    apply()
  }
}

function moveWithKey(event: KeyboardEvent, id: string) {
  const divider = geometry.value?.dividers[id]
  if (!divider || jsonDirty.value || placingElement.value) {
    return
  }
  const decrease = divider.axis === 'x' ? 'ArrowLeft' : 'ArrowUp'
  const increase = divider.axis === 'x' ? 'ArrowRight' : 'ArrowDown'
  if (event.key !== decrease && event.key !== increase) {
    return
  }
  event.preventDefault()
  moveDivider(id, divider.position + (event.key === decrease ? -1 : 1) * (event.shiftKey ? 10 : 1), true)
}

function previewContent(item: TimelineRecipeRect): string {
  const content = item.content
  if (!content) {
    return ''
  }
  return content.type === 'text' ? readTimelineRecipeText(content, sample.value, evaluateSampleExpression) : content.value
}

function rectanglePaint(rect: TimelineRecipeRect): CSSProperties {
  const { border, fill, opacity, radius } = rect
  return {
    ...timelineRecipeFillStyle(fill),
    opacity,
    borderRadius: `${radius ?? 0}px`,
    border: border && `${border.width}px ${border.style} ${border.color}`,
  }
}

function textFaceStyle(item: TimelineRecipeRect): CSSProperties {
  const content = item.content
  if (content?.type !== 'text') {
    return { textAlign: content?.align ?? 'left', color: content?.iconColor ?? '#fff' }
  }
  const style = content.textStyle
  return {
    textAlign: content.align,
    display: 'flex',
    flexDirection: 'column',
    justifyContent: style?.vertical === 'top' ? 'flex-start' : style?.vertical === 'bottom' ? 'flex-end' : 'center',
    paddingInline: `${style?.paddingX ?? 3}px`,
    overflow: style?.clip === false ? 'visible' : 'hidden',
    fontFamily: style?.family ?? DEFAULT_TIMELINE_FONT_FAMILY,
    fontSize: `${style?.size ?? 11}px`,
    fontWeight: style?.bold ? 'bold' : 'normal',
    fontStyle: style?.italic ? 'italic' : 'normal',
    color: style?.color ?? (props.cell ? 'var(--foreground)' : '#fff'),
    lineHeight: style?.lineHeight === undefined ? undefined : `${style.lineHeight}px`,
  }
}

function textFits(item: TimelineRecipeRect): boolean {
  const bounds = displayBounds(item.id)
  const style = item.content?.textStyle
  return Boolean(bounds && bounds.width >= (style?.minWidth ?? 12) && bounds.height >= (style?.minHeight ?? 0))
}

function displayBounds(id: string): TimelineRecipeBounds | undefined {
  return geometry.value?.elementClips?.[id] ?? geometry.value?.rectangles[id]
}

function displayStyle(id: string): CSSProperties {
  const bounds = displayBounds(id)
  return bounds ? style(bounds) : {}
}

const shapeImages = new WeakMap<HTMLCanvasElement, string>()
function previewText(item: TimelineRecipeRect): { source: string, style: CSSProperties } | undefined {
  const bounds = displayBounds(item.id)
  const content = item.content
  if (!bounds || content?.type !== 'text') {
    return
  }
  const inset = props.frames?.[item.id]?.padding ?? 0
  const px = timelineTooltipInset(inset, bounds.width)
  const py = Math.min(inset, bounds.height / 2)
  const width = bounds.width - 2 * px
  const height = bounds.height - 2 * py
  const image = timelineRecipeTextAsset(content, previewContent(item), width, height)
  if (!image) {
    return
  }
  const source = shapeImages.get(image) ?? image.toDataURL()
  shapeImages.set(image, source)
  return { source, style: style({ x: px, y: py, width, height }) }
}

const sampleTextImages = computed(() => Object.fromEntries(sampleRectangles.value.flatMap((item) => {
  const content = item.content
  if (content?.type !== 'text' || (!props.backdrop && content.format !== 'markdown')
    || sampleStyles.value[item.id]?.visible === false || !isTimelineRecipeContentVisible(content, evaluateSampleExpression)) {
    return []
  }
  const image = previewText(item)
  return image ? [[item.id, image]] : []
})))

function previewPrimitive(item: TimelineRecipeRect): string | undefined {
  const primitive = elementsById.value.get(item.id)
  const bounds = geometry.value?.rectangles[item.id]
  const clip = geometry.value?.elementClips?.[item.id]
  if (primitive && bounds && clip) {
    const canvas = timelineRecipeElementAsset(primitive.shape, item, bounds, clip)
    if (canvas) {
      const source = shapeImages.get(canvas) ?? canvas.toDataURL()
      shapeImages.set(canvas, source)
      return source
    }
  }
}

function iconStyle(item: TimelineRecipeRect): CSSProperties {
  const clip = displayBounds(item.id)
  if (!clip) {
    return { display: 'none' }
  }
  const element = elementsById.value.has(item.id)
  const bounds = timeBound.value && element ? geometry.value?.rectangles[item.id] : undefined
  if (bounds) {
    const size = Math.max(0, Math.min(bounds.width - 2, bounds.height - 2))
    const align = item.content?.align
    const inset = align === 'left' ? 1 : align === 'right' ? bounds.width - size - 1 : (bounds.width - size) / 2
    return {
      position: 'absolute',
      maxWidth: 'none',
      maxHeight: 'none',
      ...style({ x: bounds.x - clip.x + inset, y: bounds.y - clip.y + (bounds.height - size) / 2, width: size, height: size }),
    }
  }
  const size = Math.max(0, Math.min(element ? Infinity : 12, clip.width - 2, clip.height - 2)) * stageScale.value * 0.8
  return { width: `${size}px`, height: `${size}px` }
}

function previewIcon(item: TimelineRecipeRect): string | undefined {
  const shapes = item.content?.iconShapes
  if (item.content?.iconSource === 'lucide' && shapes) {
    return `data:image/svg+xml,${encodeURIComponent(timelineRecipeIconSvg(shapes, item.content.iconColor))}`
  }
}
</script>

<template>
  <TooltipProvider disable-hoverable-content>
    <fieldset :disabled="jsonDirty" class="grid min-w-0 gap-3">
      <div
        class="recipe-stage"
        @click.self="selectBackdrop()"
        @pointermove="updateBackdropHover"
        @pointerleave="pointerOnBackdrop = false"
        @keydown.esc.stop="placingElement ? cancelPlacement() : clearBlockDrag()"
      >
        <div class="recipe-tools" role="group" :aria-label="$t('timelineEditor.recipes.blockActions')">
          <div class="recipe-tool-groups">
            <div v-if="selectedRect && !(selectedBackdrop && $slots['backdrop-tools'])" class="recipe-tool-group">
              <TimelineRecipeElementConditions
                :key="selectedRect.id" v-model:active="activeCondition" :rules="conditionRules" :bindings="conditionBindings"
                :cell="Boolean(cell)"
                @update="updateRules"
              />
              <TimelineRecipeBooleanControl
                v-slot="{ checked, activate, expanded }" :label="$t('timelineEditor.recipes.blockVisibility')"
                :value="editRect?.visible !== false" :binding="visualField('visible')" @change="toggleVisibility"
              >
                <TimelineRecipeToolButton
                  :label="checked ? $t('timelineEditor.recipes.hideBlock') : $t('timelineEditor.recipes.showBlock')"
                  :aria-pressed="!checked" :aria-expanded="expanded" @click="activate"
                >
                  <component :is="checked ? Eye : EyeOff" class="size-4" aria-hidden="true" />
                </TimelineRecipeToolButton>
              </TimelineRecipeBooleanControl>
            </div>
            <TimelineRecipePrimitiveTools v-if="!standaloneContent && !activeRule" @choose="addPrimitive">
              <template #after-text>
                <PopoverRoot v-if="selectedRect && !overlay && !element">
                  <PopoverTrigger as-child>
                    <TimelineRecipeToolButton :label="$t('timelineEditor.recipes.splitBlock')">
                      <Scissors class="size-4" aria-hidden="true" />
                    </TimelineRecipeToolButton>
                  </PopoverTrigger>
                  <TimelineRecipePopover
                    side="top" :side-flip="false" :aria-label="$t('timelineEditor.recipes.splitBlock')"
                    class="gap-0.5 p-1"
                  >
                    <PopoverClose
                      v-for="{ axis, icon, label } in splitDirections" :key="axis" type="button"
                      class="flex h-8 items-center gap-2 rounded-md px-2 text-left text-xs outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring"
                      @click="split(selectedRect, axis)"
                    >
                      <component :is="icon" class="size-4" aria-hidden="true" />
                      {{ label }}
                    </PopoverClose>
                  </TimelineRecipePopover>
                </PopoverRoot>
              </template>
            </TimelineRecipePrimitiveTools>
            <div v-if="selectedNode?.type === 'split' && !jsonDirty" class="recipe-tool-group">
              <PopoverRoot :key="selectedNode.id">
                <PopoverTrigger as-child>
                  <TimelineRecipeToolButton
                    :label="$t('timelineEditor.recipes.dividerSettings')"
                    class="text-muted-foreground aria-expanded:bg-primary/10 aria-expanded:text-primary"
                  >
                    <component :is="selectedNode.axis === 'x' ? SeparatorVertical : SeparatorHorizontal" class="size-4" aria-hidden="true" />
                  </TimelineRecipeToolButton>
                </PopoverTrigger>
                <TimelineRecipePopover :aria-label="$t('timelineEditor.recipes.dividerSettings')" class="w-[20rem] gap-2.5">
                  <span class="text-xs font-semibold">{{ $t('timelineEditor.recipes.dividerSettings') }}</span>
                  <TimelineRecipeCoordinateField
                    :axis="selectedNode.axis === 'x' ? 'X' : 'Y'" :coordinate="selectedNode.at" :instants="instants"
                    :bindings="conditionBindings" :task-time="timeBound && selectedNode.axis === 'x'"
                    :pixel-only="selectedNode.axis === 'y' && timeBound"
                    @coordinate="value => { if (value.mode !== 'time-offset' && selectedNode?.type === 'split') replaceBlock(selectedNode.id, { ...selectedNode, at: value }) }"
                  />
                </TimelineRecipePopover>
              </PopoverRoot>
            </div>
            <template v-if="selectedRect && editRect">
              <div v-if="!standaloneContent" class="recipe-tool-group">
                <slot v-if="selectedBackdrop && $slots['backdrop-tools']" name="backdrop-tools" />
                <TimelineRecipeAppearance
                  v-else :key="selectedRect.id" :block="editRect" :rendered-fill="activeRule ? editRect.fill : sampleRectanglesById.get(selectedRect.id)?.fill"
                  :overlay="Boolean(overlay)" :shape="element?.shape" :fields="visualField" @update="editAppearance"
                />
              </div>
              <TimelineRecipeFlowEditor
                v-if="canArrangeChildren && !activeRule" :key="selectedRect.id" :flow="selectedRect.flow ?? defaultFlow"
                :configured="Boolean(selectedRect.flow)" :fields="visualField" class="recipe-tool-group" @update="setFlow"
              />
              <div v-if="editRect.content?.type === 'text'" class="recipe-tool-group min-w-0 shrink">
                <TimelineRecipeTextEditor
                  :key="selectedRect.id" :content="editRect.content" :bindings="conditionBindings"
                  :cell="Boolean(cell)" :tooltip="Boolean(backdrop)" :fields="visualField" :formatting-only="Boolean(activeRule)"
                  @update="editContent"
                />
              </div>
              <div v-else-if="editRect.content?.type === 'icon'" class="recipe-tool-group">
                <LucideAppearancePicker
                  :key="selectedRect.id"
                  compact icon-only open-above color="currentColor"
                  :hide-catalog="editRect.content.iconSource === 'asset'"
                  :icon="editRect.content.value"
                  :trigger-label="$t('timelineEditor.recipes.chooseIcon')"
                  @choose="selectLucideIcon"
                >
                  <template #preview>
                    <img
                      v-if="editRect.content.iconSource === 'lucide' && editRect.content.iconShapes?.length"
                      :src="previewIcon(editRect)"
                      alt="" draggable="false"
                      class="pointer-events-none size-4 object-contain drop-shadow-[0_0_1px_#64748b]"
                    >
                    <Image v-else-if="editRect.content.iconSource === 'asset'" class="size-4" aria-hidden="true" />
                    <Smile v-else class="size-4" aria-hidden="true" />
                  </template>

                  <template #header>
                    <TimelineSegmented
                      v-if="!activeRule" class="grid w-full grid-cols-2"
                      :model-value="editRect.content.iconSource ?? 'lucide'"
                      :options="iconSources"
                      :label="$t('timelineEditor.recipes.iconSource')"
                      @update:model-value="value => { if (selectedRect) setIconSource(selectedRect, value) }"
                    />
                    <label v-if="editRect.content.iconSource === 'asset'" class="grid min-w-0 gap-1 text-xs">
                      {{ $t('timelineEditor.recipes.iconAsset') }}
                      <TimelineVisualValueInput
                        :value="editRect.content.value" :binding="visualField('assetId')" :parse="parseAsset"
                        :label="$t('timelineEditor.recipes.iconAsset')" placeholder="my-preset/icons/warning"
                        input-class="h-8 font-mono text-xs"
                        @commit="typeof $event === 'string' && editContent({ value: $event })"
                      />
                    </label>
                  </template>

                  <template #footer>
                    <div v-if="editRect.content.iconSource !== 'asset'" class="flex items-center justify-between gap-2">
                      <span class="text-xs text-muted-foreground">{{ $t('timelineEditor.recipes.iconColor') }}</span>
                      <TimelineColorField
                        :binding="visualField('iconColor')" :model-value="colorInputValue(editRect.content.iconColor ?? '#ffffff')"
                        :label="$t('timelineEditor.recipes.iconColor')"
                        class="w-28"
                        @change="value => editContent({ iconColor: value })"
                      />
                    </div>
                    <div class="flex items-center justify-between gap-2">
                      <span class="text-xs text-muted-foreground">{{ $t('timelineEditor.recipes.align') }}</span>
                      <TimelineSegmented
                        icon-only :model-value="editRect.content.align" :options="alignments"
                        :label="$t('timelineEditor.recipes.align')"
                        @update:model-value="value => editContent({ align: value })"
                      />
                    </div>
                    <button
                      v-if="!standaloneContent && !activeRule" type="button" class="justify-self-start rounded px-1.5 py-1 text-xs text-destructive hover:bg-accent"
                      @click="setContent(selectedRect)"
                    >
                      {{ $t('timelineEditor.recipes.removeEmbeddedContent') }}
                    </button>
                  </template>
                </LucideAppearancePicker>
              </div>
              <TimelineRecipeElementPosition
                v-if="toolElement" :key="toolElement.id" :element="toolElement" :size-only="Boolean(activeRule)" :fields="visualField" :instants="instants" :bindings="conditionBindings"
                :disabled="jsonDirty" :surface="cell ? 'cell' : backdrop ? 'tooltip' : undefined" :time-edges="positionTimeEdges"
                :missing-time-position="unavailableTimeElements.has(toolElement.id)"
                :has-parent="Boolean(elementParent)" :in-flow="Boolean(elementParent?.flow && toolElement.position.mode === 'flow')"
                :placing="placingElement === toolElement.id"
                class="recipe-tool-group" @position="editElementSize" @mode="setElementMode"
              >
                <template v-if="!activeRule" #binding>
                  <PopoverRoot>
                    <PopoverTrigger as-child>
                      <TimelineRecipeToolButton
                        :label="$t('timelineEditor.recipes.anchor')" :disabled="jsonDirty"
                        :class="{ 'bg-primary/10 text-primary': placingElement === toolElement.id }"
                      >
                        <Anchor class="size-4" aria-hidden="true" />
                      </TimelineRecipeToolButton>
                    </PopoverTrigger>
                    <TimelineRecipePopover :aria-label="$t('timelineEditor.recipes.anchor')" class="gap-0.5 p-1">
                      <PopoverClose
                        v-for="{ value, icon, description } in positionBindings" :key="value" type="button" :aria-pressed="positionBinding === value"
                        class="flex h-8 items-center gap-2 rounded-md px-2 text-left text-xs outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring aria-pressed:bg-primary/10"
                        @click="setPositionBinding(value)"
                      >
                        <component :is="icon" class="size-4 text-muted-foreground" aria-hidden="true" />
                        <span class="font-medium">{{ value }}</span>
                        <span class="ml-auto pl-2 text-muted-foreground">{{ description }}</span>
                        <Check class="size-3.5 text-primary" :class="{ invisible: positionBinding !== value }" aria-hidden="true" />
                      </PopoverClose>
                    </TimelineRecipePopover>
                  </PopoverRoot>
                </template>
              </TimelineRecipeElementPosition>
            </template>
          </div>
          <div v-if="selectedRect && removableBlock && !activeRule" class="recipe-tool-group">
            <TimelineRecipeToolButton :label="$t('timelineEditor.recipes.removeBlock')" @click="removeBlock(selectedRect)">
              <Trash2 class="size-4" />
            </TimelineRecipeToolButton>
          </div>
        </div>
        <ContextMenuRoot>
          <ContextMenuTrigger as-child :disabled="Boolean(jsonDirty || backdrop)">
            <div
              ref="canvasFrame" class="relative mx-auto"
              :class="{
                'outline outline-1 outline-ring/60': selectedBackdrop && !backdropHovered,
                'outline outline-2 outline-blue-500': backdropHovered,
              }"
              :style="(backdrop || cell) && width ? { width: `${width + 2 * (padding ?? 0)}px`, maxWidth: '100%', padding: `${padding ?? 0}px` } : undefined"
              @click.self="selectBackdrop()"
              @contextmenu.self="selectBackdrop()"
            >
              <span v-if="backdrop" class="pointer-events-none absolute inset-0" :style="backdrop" aria-hidden="true" />
              <div
                ref="canvas" class="recipe-canvas"
                :class="{ 'recipe-canvas-moving': movingBlock, 'recipe-canvas-tooltip': backdrop }"
                :style="width ? { height: 'auto', aspectRatio: `${width} / ${taskHeight}` } : undefined"
                role="group" :aria-label="$t('timelineEditor.recipes.layoutBackdrop')" aria-keyshortcuts="Enter Space"
                :tabindex="jsonDirty ? -1 : 0"
                @keydown.backspace="handleBackspace"
                @keydown.enter.self.prevent="selectRectangle($event, backdropBlock.id)"
                @keydown.space.self.prevent="selectRectangle($event, backdropBlock.id)"
                @click.self="selectBackdrop()"
                @contextmenu.self="selectBackdrop()"
              >
                <span
                  v-if="backdropPaint.visible !== false && (backdropPaint.fill !== 'transparent' || backdropPaint.border)"
                  class="pointer-events-none absolute inset-0"
                  :style="rectanglePaint(backdropPaint)"
                  aria-hidden="true"
                />
                <template v-for="(bounds, id) in geometry?.frames" :key="id">
                  <div
                    v-if="frames?.[id]?.fill" class="pointer-events-none absolute"
                    :style="{ ...style(bounds), ...timelineRecipeFillStyle(frames[id].fill), opacity: frames[id].opacity, borderRadius: `${frames[id].radius ?? 0}px` }"
                  />
                </template>
                <template v-for="rect in contentRectangles" :key="rect.id">
                  <div
                    v-if="displayBounds(rect.id)?.width && displayBounds(rect.id)?.height"
                    class="recipe-rect" :class="{ 'recipe-selected': selection === rect.id, 'recipe-moving': movingBlock === rect.id, 'recipe-primitive': elementsById.has(rect.id) }"
                    :style="displayStyle(rect.id)"
                  >
                    <img
                      v-if="elementsById.has(rect.id) && rect.visible !== false"
                      :src="previewPrimitive(rect)" alt="" class="pointer-events-none absolute inset-0 size-full object-contain"
                      :class="{ invisible: rect.fill === 'transparent' && !rect.border }"
                    >
                    <div v-else-if="!elementsById.has(rect.id) && rect.visible !== false" class="pointer-events-none absolute inset-0" :style="rectanglePaint(rect)" />
                    <button
                      type="button" class="recipe-face" :style="textFaceStyle(rect)"
                      :class="{ 'recipe-movable': movableIds.has(rect.id) || elementsById.has(rect.id) }"
                      :aria-label="$t('timelineEditor.recipes.selectBlock', { id: rect.id })"
                      :aria-pressed="selection === rect.id"
                      @click="selectRectangle($event, rect.id)"
                      @contextmenu="selectRectangle($event, rect.id)"
                      @pointerdown="startBlockDrag($event, rect.id)"
                      @pointermove="dragBlock"
                      @pointerup="finishBlockDrag"
                      @pointercancel="clearBlockDrag"
                      @lostpointercapture="clearBlockDrag"
                    >
                      <template v-if="rect.visible === false || (rect.content && !isTimelineRecipeContentVisible(rect.content, evaluateSampleExpression))" />
                      <img
                        v-else-if="rect.content?.iconSource === 'lucide' && rect.content.iconShapes?.length"
                        :src="previewIcon(rect)" alt="" draggable="false"
                        class="pointer-events-none inline-block max-h-full max-w-full object-contain"
                        :style="iconStyle(rect)"
                      >
                      <Image v-else-if="rect.content?.iconSource === 'asset'" class="pointer-events-none inline-block" :style="iconStyle(rect)" aria-hidden="true" />
                      <img
                        v-else-if="sampleTextImages[rect.id]" :src="sampleTextImages[rect.id]?.source" :style="sampleTextImages[rect.id]?.style"
                        :alt="previewContent(rect)" class="pointer-events-none absolute max-w-none"
                      >
                      <span v-else-if="rect.content?.type === 'text' && !backdrop && rect.content.format !== 'markdown' && textFits(rect)" class="pointer-events-none block w-full" :class="{ truncate: rect.content.textStyle?.ellipsis !== false }">
                        {{ previewContent(rect) }}
                      </span>
                      <template v-else-if="rect.content?.type !== 'text'">
                        {{ previewContent(rect) }}
                      </template>
                    </button>
                    <div v-if="!elementsById.has(rect.id) && rect.border && rect.visible !== false" class="pointer-events-none absolute inset-0" :style="{ border: `${rect.border.width}px ${rect.border.style} ${rect.border.color}`, borderRadius: `${rect.radius ?? 0}px` }" />
                  </div>
                </template>
                <button
                  v-for="(divider, id) in geometry?.dividers" :key="id" type="button"
                  class="recipe-divider" :class="[`recipe-divider-${divider.axis}`, { 'recipe-divider-active': id === selection, 'recipe-divider-invalid': divider.invalid, 'recipe-divider-expression': dividerUsesExpression(id) }]"
                  :style="dividerStyle(divider)" :aria-label="$t('timelineEditor.recipes.selectDivider', { id })"
                  :disabled="Boolean(placingElement)"
                  @click="selection = id" @pointerdown="startDrag($event, id)" @pointermove="dragDivider"
                  @lostpointercapture="stopDrag" @keydown="moveWithKey($event, id)"
                  @contextmenu.prevent.stop
                >
                  <span />
                </button>
                <div
                  v-if="dropTarget && dropBounds"
                  class="recipe-drop" :class="`recipe-drop-${dropTarget.side?.id ?? 'center'}`"
                  :data-placement="Boolean(placingElement)"
                  :style="style(dropBounds)" aria-hidden="true"
                />
              </div>
            </div>
          </ContextMenuTrigger>
          <ContextMenuPortal>
            <ContextMenuContent class="z-[10002] min-w-36 rounded-md border bg-popover p-1 text-popover-foreground shadow-md" @close-auto-focus="restoreBlockIdFocus">
              <ContextMenuItem
                :disabled="!selectedRect" class="flex cursor-pointer items-center gap-2 rounded-sm px-2 py-1.5 text-sm outline-none data-[highlighted]:bg-accent"
                @select="editBlockId"
              >
                <Hash class="size-4" aria-hidden="true" />
                {{ selectedRect?.blockId ? $t('timelineEditor.recipes.blockId') : $t('timelineEditor.recipes.addBlockId') }}
              </ContextMenuItem>
            </ContextMenuContent>
          </ContextMenuPortal>
        </ContextMenuRoot>
        <div class="mt-2 flex min-w-0 flex-wrap items-center justify-between gap-2">
          <PopoverRoot v-if="selectedRect && !backdrop" v-model:open="blockIdOpen">
            <PopoverTrigger as-child>
              <Button type="button" variant="outline" size="sm" class="h-7 max-w-full gap-1.5 px-2 text-xs">
                <Hash class="size-3.5 shrink-0" aria-hidden="true" />
                <template v-if="selectedRect.blockId">
                  <span class="shrink-0 text-muted-foreground">{{ $t('timelineEditor.recipes.blockId') }}</span>
                  <code class="min-w-0 truncate" :title="selectedRect.blockId">{{ selectedRect.blockId }}</code>
                </template>
                <span v-else>{{ $t('timelineEditor.recipes.addBlockId') }}</span>
              </Button>
            </PopoverTrigger>
            <TimelineRecipePopover :aria-label="$t('timelineEditor.recipes.blockId')">
              <form class="grid gap-2" @submit.prevent="saveBlockId(blockIdDraft)">
                <Input
                  v-model="blockIdDraft" class="h-8 font-mono text-sm" :aria-label="$t('timelineEditor.recipes.blockId')"
                  @keydown.enter.stop
                />
                <p v-if="blockIdError" role="alert" class="text-xs text-destructive">
                  {{ blockIdError }}
                </p>
                <div class="flex justify-end gap-1">
                  <Button v-if="selectedRect.blockId" type="button" size="sm" variant="ghost" @click="saveBlockId('')">
                    {{ $t('timelineEditor.recipes.removeBlockId') }}
                  </Button>
                  <Button type="submit" size="sm">
                    {{ $t('timelineEditor.recipes.saveBlockId') }}
                  </Button>
                </div>
              </form>
            </TimelineRecipePopover>
          </PopoverRoot>
          <Button
            type="button" variant="outline" size="sm" class="ml-auto h-7 gap-1.5 px-2 text-xs"
            :aria-expanded="structureOpen" @click="structureOpen = !structureOpen"
          >
            <ListTree class="size-3.5" aria-hidden="true" />
            {{ structureOpen ? $t('timelineEditor.recipes.hideStructure') : $t('timelineEditor.recipes.showStructure') }}
          </Button>
        </div>
        <TimelineRecipeStructure
          v-if="structureOpen" :layout="layout" :selection="selection" :empty-root="emptyContentRoot"
          :active-condition="activeCondition" @select="selectStructureItem"
        />
        <div v-if="blocksOutsidePreview.length" class="mt-1 flex flex-wrap items-center gap-1">
          <span class="px-1 text-xs text-muted-foreground">{{ $t('timelineEditor.recipes.blocksOutsidePreview') }}</span>
          <Button
            v-for="rect in blocksOutsidePreview" :key="rect.id"
            type="button" variant="ghost" size="sm" class="h-6 max-w-full min-w-0 gap-1 text-xs text-muted-foreground"
            :aria-pressed="selection === rect.id" @click="selection = rect.id"
          >
            <EyeOff class="size-3 shrink-0" aria-hidden="true" />
            <span class="truncate" :title="rect.blockId || rect.id">{{ rect.blockId || rect.id }}</span>
          </Button>
        </div>
        <div v-if="placingElement" class="mt-2 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-sm text-destructive">
          <span role="status">{{ $t('timelineEditor.recipes.placeInContainer') }}</span>
          <Button type="button" size="sm" variant="ghost" class="h-7 px-2 text-destructive" @click="cancelPlacement">
            {{ $t('timelineEditor.recipes.cancelPlacement') }}
          </Button>
        </div>
      </div>
      <p v-if="Object.values(geometry?.dividers ?? {}).some(item => item.invalid)" class="text-xs text-muted-foreground">
        {{ $t('timelineEditor.recipes.unresolvedBoundary') }}
      </p>
      <div v-if="overlay" class="grid gap-3 rounded-lg border bg-card/50 p-3">
        <div class="grid gap-2 sm:grid-cols-2">
          <div class="grid min-w-0 gap-1">
            <label class="grid min-w-0 gap-1 text-xs">{{ $t('timelineEditor.recipes.layerTop') }}
              <TimelineNumberField class="@md/settings:w-full" min="0" :label="$t('timelineEditor.recipes.layerTop')" :model-value="activeRule?.values.layerTop ?? overlay.top" :binding="visualField('layerTop')" @commit="updateLayer(overlay, 'top', $event)" />
            </label>
          </div>
          <div class="grid min-w-0 gap-1">
            <label class="grid min-w-0 gap-1 text-xs">{{ $t('timelineEditor.recipes.layerHeight') }}
              <TimelineNumberField class="@md/settings:w-full" min="1" :label="$t('timelineEditor.recipes.layerHeight')" :model-value="activeRule?.values.layerHeight ?? overlay.height" :binding="visualField('layerHeight')" @commit="updateLayer(overlay, 'height', $event)" />
            </label>
          </div>
        </div>
        <fieldset v-if="!activeRule" class="min-w-0 rounded-lg border p-2.5">
          <legend class="px-1 text-xs text-muted-foreground">
            {{ $t('timelineEditor.recipes.layerStart') }}
          </legend>
          <TimelineRecipeBoundaryEditor :boundary="overlay.from" :instants="instants" :bindings="conditionBindings" optional relative :time="timeBound" @update:boundary="setLayerBoundary(overlay, 'from', $event)" />
        </fieldset>
        <fieldset v-if="!activeRule" class="min-w-0 rounded-lg border p-2.5">
          <legend class="px-1 text-xs text-muted-foreground">
            {{ $t('timelineEditor.recipes.layerEnd') }}
          </legend>
          <TimelineRecipeBoundaryEditor :boundary="overlay.to" :instants="instants" :bindings="conditionBindings" optional relative :time="timeBound" default-edge="end" @update:boundary="setLayerBoundary(overlay, 'to', $event)" />
        </fieldset>
      </div>
    </fieldset>
  </TooltipProvider>
</template>

<style scoped>
.recipe-stage {
  position: relative;
  min-width: 0;
  padding: .5rem 12px 12px;
  border: 1px solid var(--border);
  border-radius: .625rem;
  background: color-mix(in srgb, var(--muted) 70%, transparent);
  background-image: radial-gradient(color-mix(in srgb, var(--muted-foreground) 18%, transparent) 1px, transparent 1px);
  background-size: 12px 12px;
}

.recipe-canvas {
  position: relative;
  isolation: isolate;
  width: 100%;
  height: 6rem;
  background: var(--background);
}

.recipe-canvas-tooltip { background: transparent; }

.recipe-rect { position: absolute; }
.recipe-face {
  position: absolute;
  inset: 0;
  z-index: 1;
  width: 100%;
  height: 100%;
  padding-inline: 3px;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
  color: white;
  font-size: .6875rem;
  cursor: pointer;
}
.recipe-primitive .recipe-face { z-index: 3; }

.recipe-face:hover,
.recipe-face:focus-visible,
.recipe-selected .recipe-face {
  outline: 1px solid var(--ring);
  outline-offset: 1px;
  box-shadow: 0 0 0 1px var(--background);
}

.recipe-tools {
  display: flex;
  min-width: 0;
  width: 100%;
  margin-bottom: .625rem;
  align-items: flex-start;
  padding: 2px;
  gap: 4px;
  border: 1px solid var(--border);
  border-radius: .5rem;
  background: var(--background);
  box-shadow: 0 2px 6px color-mix(in srgb, var(--foreground) 8%, transparent);
}

.recipe-tool-groups {
  display: flex;
  min-width: 0;
  flex: 1;
  flex-wrap: wrap;
  align-items: center;
  gap: 2px 4px;
}

.recipe-tool-group {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  gap: 2px;
  border-inline-start: 1px solid var(--border);
  padding-inline-start: 4px;
}

.recipe-tools :deep(button) {
  display: grid;
  flex-shrink: 0;
  width: 26px;
  height: 26px;
  place-items: center;
  border-radius: .3rem;
}

.recipe-movable {
  cursor: grab;
  touch-action: none;
}
.recipe-canvas-moving .recipe-face { cursor: grabbing; }
.recipe-moving { opacity: .55; }
.recipe-drop {
  position: absolute;
  z-index: 2;
  pointer-events: none;
}
.recipe-drop-center {
  outline: 2px solid var(--primary);
  outline-offset: -2px;
  background: color-mix(in srgb, var(--primary) 18%, transparent);
}
.recipe-drop[data-placement='true'] {
  z-index: 4;
  outline: 2px solid var(--ring);
  outline-offset: -2px;
  background: transparent;
}
.recipe-drop:not(.recipe-drop-center)::after {
  position: absolute;
  inset: var(--drop-inset);
  border-radius: 2px;
  background: var(--primary);
  box-shadow: 0 0 0 1px var(--background);
  content: '';
}
.recipe-drop-left { --drop-inset: 0 auto 0 0; }
.recipe-drop-right { --drop-inset: 0 0 0 auto; }
.recipe-drop-left::after, .recipe-drop-right::after { width: 3px; }
.recipe-drop-top { --drop-inset: 0 0 auto; }
.recipe-drop-bottom { --drop-inset: auto 0 0; }
.recipe-drop-top::after, .recipe-drop-bottom::after { height: 3px; }

.recipe-tools :deep(button:hover),
.recipe-tools :deep(button[aria-pressed='true']) { background: var(--accent); }

.recipe-divider {
  position: absolute;
  z-index: 2;
  touch-action: none;
}
.recipe-divider-x { padding: 0 5px; transform: translateX(-5px); cursor: col-resize; }
.recipe-divider-y { padding: 5px 0; transform: translateY(-5px); cursor: row-resize; }
.recipe-divider-expression { cursor: pointer; }
.recipe-divider span { display: block; background: white; opacity: .65; }
.recipe-divider-x span { width: 1px; height: 100%; }
.recipe-divider-y span { width: 100%; height: 1px; }
.recipe-divider:hover span, .recipe-divider-active span { opacity: 1; box-shadow: 0 0 0 1px var(--foreground); }
.recipe-divider-invalid span { background: #facc15; opacity: 1; }
</style>
