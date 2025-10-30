import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { CSSProperties } from "react";

import {
  DndContext,
  type DragEndEvent,
  type DragStartEvent,
  PointerSensor,
  useDroppable,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import { arrayMove, SortableContext, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";

import type { ModelEvaluationRecord, SpanScoreEntry, TieGroup } from "../api/types";
import type { ImportPayload } from "../utils/rankingImport";

interface RankingBoardProps {
  spanId: string;
  models: string[];
  outputs: Record<string, string | null>;
  evaluations: ModelEvaluationRecord[];
  tieGroups: TieGroup[];
  statsByModel: Record<string, SpanScoreEntry>;
  onApplyPayload: (payload: ImportPayload) => Promise<void>;
  disabled?: boolean;
  onRankingChange?: (payload: ImportPayload) => void;
}

type ContainerType = "good" | "okay" | "broken" | "unassigned";

interface RankingGroup {
  id: string;
  modelIds: string[];
}

interface BoardState {
  goodGroups: RankingGroup[];
  okay: string[];
  broken: string[];
  unassigned: string[];
}

interface ItemDragData {
  type: "item";
  container: ContainerType;
  index: number;
  groupId?: string;
  groupIndex?: number;
}

interface ContainerDragData {
  type: "container";
  container: ContainerType;
  groupId?: string;
  groupIndex?: number;
}

interface GapDragData {
  type: "gap";
  insertIndex: number;
}

type DragData = ItemDragData | ContainerDragData | GapDragData;

const GOOD_SECTION_ID = "ranking-good";
const OKAY_SECTION_ID = "ranking-okay";
const BROKEN_SECTION_ID = "ranking-broken";
const UNASSIGNED_SECTION_ID = "ranking-unassigned";

export function RankingBoard({
  spanId,
  models,
  outputs,
  evaluations,
  tieGroups,
  statsByModel,
  onApplyPayload,
  disabled,
  onRankingChange,
}: RankingBoardProps) {
  const ratingByModel = useMemo(() => {
    const map = new Map<string, ModelEvaluationRecord["rating"]>();
    evaluations.forEach((entry) => {
      map.set(entry.modelId, entry.rating);
    });
    return map;
  }, [evaluations]);

  const modelIndexMap = useMemo(() => {
    const map = new Map<string, number>();
    models.forEach((modelId, index) => {
      map.set(modelId, index);
    });
    return map;
  }, [models]);

  const [boardState, setBoardState] = useState<BoardState>(() =>
    buildBoardState({ models, evaluations, tieGroups, statsByModel }),
  );
  const [isApplying, setIsApplying] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const newGroupCounter = useRef(0);

  useEffect(() => {
    setBoardState(buildBoardState({ models, evaluations, tieGroups, statsByModel }));
    setError(null);
  }, [spanId, models, evaluations, tieGroups, statsByModel]);

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 6,
      },
    }),
  );

  const generateGroupId = useCallback(() => {
    newGroupCounter.current += 1;
    return `local-group-${Date.now()}-${newGroupCounter.current}`;
  }, []);

  const boardToPayload = useCallback(
    (state: BoardState): ImportPayload => {
      const goodEntries: ImportPayload["good"] = [];
      state.goodGroups.forEach((group) => {
        if (group.modelIds.length === 0) {
          return;
        }
        const tieGroup = group.modelIds.length > 1 ? group.id : undefined;
        group.modelIds.forEach((modelId) => {
          const index = modelIndexMap.get(modelId);
          if (index === undefined) {
            throw new Error(`Model ${modelId} not found in span models`);
          }
          goodEntries.push(tieGroup ? { index, tieGroup } : { index });
        });
      });

      const convert = (ids: string[]): number[] =>
        ids.map((modelId) => {
          const index = modelIndexMap.get(modelId);
          if (index === undefined) {
            throw new Error(`Model ${modelId} not found in span models`);
          }
          return index;
        });

      return {
        good: goodEntries,
        okay: convert(state.okay),
        broken: convert(state.broken),
      };
    },
    [modelIndexMap],
  );

  const applyBoardState = useCallback(
    async (nextState: BoardState, previousState: BoardState) => {
      setBoardState(nextState);
      setIsApplying(true);
      setError(null);
      try {
        const payload = boardToPayload(nextState);
        await onApplyPayload(payload);
      } catch (err) {
        setBoardState(previousState);
        setError(err instanceof Error ? err.message : "Failed to apply ranking");
        throw err;
      } finally {
        setIsApplying(false);
      }
    },
    [boardToPayload, onApplyPayload],
  );

  const handleDragStart = useCallback(
    (_event: DragStartEvent) => {
      if (disabled || isApplying) {
        return;
      }
    },
    [disabled, isApplying],
  );

  const handleDragEnd = useCallback(
    async (event: DragEndEvent) => {
      if (disabled || isApplying) {
        return;
      }
      const { active, over } = event;
      if (!over) {
        return;
      }
      const activeIdValue = String(active.id);
      const activeData = active.data.current as ItemDragData | undefined;
      const overData = over.data?.current as DragData | undefined;
      if (!activeData || activeData.type !== "item" || !overData) {
        return;
      }

      const result = moveModel(boardState, activeIdValue, activeData, overData, generateGroupId);
      if (!result || result.noop) {
        return;
      }

      try {
        await applyBoardState(result.state, boardState);
      } catch {
        // error state already handled in applyBoardState
      }
    },
    [applyBoardState, boardState, disabled, generateGroupId, isApplying],
  );

  const sensorsDisabled = disabled || isApplying;

  useEffect(() => {
    if (onRankingChange) {
      onRankingChange(boardToPayload(boardState));
    }
  }, [boardState, boardToPayload, onRankingChange]);

  return (
    <div className="ranking-board">
      <div className="ranking-board-header">
        <h3>Ranking Board</h3>
        {isApplying && <span className="ranking-status">Saving…</span>}
        {!isApplying && error && <span className="ranking-status error">{error}</span>}
      </div>
      <DndContext sensors={sensors} onDragStart={handleDragStart} onDragEnd={handleDragEnd}>
        <div className={`ranking-rows${sensorsDisabled ? " disabled" : ""}`}>
          <SimpleRow
            title="Unassigned"
            sectionId={UNASSIGNED_SECTION_ID}
            containerType="unassigned"
            modelIds={boardState.unassigned}
            outputs={outputs}
            ratingByModel={ratingByModel}
            sensorsDisabled={sensorsDisabled}
            hint="Drag models here to clear their rating."
          />
          <GoodSection
            boardState={boardState}
            outputs={outputs}
            ratingByModel={ratingByModel}
            sensorsDisabled={sensorsDisabled}
          />
          <SimpleRow
            title="Okay"
            sectionId={OKAY_SECTION_ID}
            containerType="okay"
            modelIds={boardState.okay}
            outputs={outputs}
            ratingByModel={ratingByModel}
            sensorsDisabled={sensorsDisabled}
          />
          <SimpleRow
            title="Broken"
            sectionId={BROKEN_SECTION_ID}
            containerType="broken"
            modelIds={boardState.broken}
            outputs={outputs}
            ratingByModel={ratingByModel}
            sensorsDisabled={sensorsDisabled}
          />
        </div>
      </DndContext>
    </div>
  );
}

interface GoodSectionProps {
  boardState: BoardState;
  outputs: Record<string, string | null>;
  ratingByModel: Map<string, ModelEvaluationRecord["rating"]>;
  sensorsDisabled: boolean;
}

function GoodSection({ boardState, outputs, ratingByModel, sensorsDisabled }: GoodSectionProps) {
  const gapCount = boardState.goodGroups.length + 1;

  return (
    <>
      {Array.from({ length: gapCount }).map((_, index) => {
        const group = boardState.goodGroups[index];
        return (
          <Fragment key={`good-slot-${index}`}>
            <GoodGap position={index} />
            {group && (
              <GoodGroup
                key={group.id}
                group={group}
                groupIndex={index}
                outputs={outputs}
                ratingByModel={ratingByModel}
                sensorsDisabled={sensorsDisabled}
              />
            )}
          </Fragment>
        );
      })}
    </>
  );
}

function GoodGap({ position }: { position: number }) {
  const { setNodeRef, isOver } = useDroppable({
    id: `${GOOD_SECTION_ID}-gap-${position}`,
    data: {
      type: "gap",
      insertIndex: position,
    } satisfies GapDragData,
  });

  return (
    <div ref={setNodeRef} className={`ranking-row gap-row${isOver ? " over" : ""}`}>
      <div className="ranking-row-label" aria-hidden="true">
        &nbsp;
      </div>
      <div className="ranking-row-content">
        <div className="gap-placeholder">Drop to create a new good group</div>
      </div>
    </div>
  );
}

interface GoodGroupProps {
  group: RankingGroup;
  groupIndex: number;
  outputs: Record<string, string | null>;
  ratingByModel: Map<string, ModelEvaluationRecord["rating"]>;
  sensorsDisabled: boolean;
}

function GoodGroup({ group, groupIndex, outputs, ratingByModel, sensorsDisabled }: GoodGroupProps) {
  const { setNodeRef, isOver } = useDroppable({
    id: `${GOOD_SECTION_ID}-container-${group.id}`,
    data: {
      type: "container",
      container: "good",
      groupId: group.id,
      groupIndex,
    } satisfies ContainerDragData,
  });

  return (
    <div ref={setNodeRef} className={`ranking-row good-row${isOver ? " over" : ""}`}>
      <div className="ranking-row-label">
        {group.modelIds.length > 1 ? "Good (draw)" : groupIndex === 0 ? "Top" : "Good"}
      </div>
      <SortableContext id={`${GOOD_SECTION_ID}-sortable-${group.id}`} items={group.modelIds} strategy={verticalListSortingStrategy}>
        <div className="ranking-row-content good-row-content">
          {group.modelIds.map((modelId, index) => (
            <RankingCard
              key={modelId}
              modelId={modelId}
              container="good"
              groupId={group.id}
              groupIndex={groupIndex}
              index={index}
              output={outputs[modelId] ?? null}
              rating={ratingByModel.get(modelId)}
              disabled={sensorsDisabled}
            />
          ))}
        </div>
      </SortableContext>
    </div>
  );
}

interface SimpleRowProps {
  title: string;
  sectionId: string;
  containerType: ContainerType;
  modelIds: string[];
  outputs: Record<string, string | null>;
  ratingByModel: Map<string, ModelEvaluationRecord["rating"]>;
  sensorsDisabled: boolean;
  hint?: string;
}

function SimpleRow({
  title,
  sectionId,
  containerType,
  modelIds,
  outputs,
  ratingByModel,
  sensorsDisabled,
  hint,
}: SimpleRowProps) {
  const { setNodeRef, isOver } = useDroppable({
    id: `${sectionId}-container`,
    data: {
      type: "container",
      container: containerType,
    } satisfies ContainerDragData,
  });

  return (
    <div ref={setNodeRef} className={`ranking-row simple-row container-${containerType}${isOver ? " over" : ""}`}>
      <div className="ranking-row-label">
        {title}
        {hint && <span className="ranking-hint">{hint}</span>}
      </div>
      <SortableContext id={`${sectionId}-sortable`} items={modelIds} strategy={verticalListSortingStrategy}>
        <div className={`ranking-row-content ranking-list-${containerType}`}>
          {modelIds.map((modelId, index) => (
            <RankingCard
              key={modelId}
              modelId={modelId}
              container={containerType}
              index={index}
              output={outputs[modelId] ?? null}
              rating={ratingByModel.get(modelId)}
              disabled={sensorsDisabled}
            />
          ))}
          {modelIds.length === 0 && <div className="ranking-placeholder">Drop models here</div>}
        </div>
      </SortableContext>
    </div>
  );
}

interface RankingCardProps {
  modelId: string;
  container: ContainerType;
  index: number;
  output: string | null;
  rating: ModelEvaluationRecord["rating"] | undefined;
  disabled: boolean;
  groupId?: string;
  groupIndex?: number;
}

function RankingCard({
  modelId,
  container,
  index,
  output,
  rating,
  disabled,
  groupId,
  groupIndex,
}: RankingCardProps) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging: sortableDragging,
  } = useSortable({
    id: modelId,
    data: {
      type: "item",
      container,
      index,
      groupId,
      groupIndex,
    } satisfies ItemDragData,
    disabled,
  });

  const style: CSSProperties = {
    transform: transform
      ? `translate3d(${transform.x}px, ${transform.y}px, 0) scaleX(${transform.scaleX ?? 1}) scaleY(${transform.scaleY ?? 1})`
      : undefined,
    transition,
  };

  const label = rating === undefined ? "Unknown model" : modelId;

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`model-card ranking-card container-${container}${sortableDragging ? " dragging" : ""}`}
      {...attributes}
      {...listeners}
    >
      <div className="model-card-header">
        <span className="model-card-header-model">{label}</span>
        <span className={`rating-pill rating-${rating ?? "unset"}`}>
          {container === "good" ? "Good" : container === "okay" ? "Okay" : container === "broken" ? "Broken" : "Unassigned"}
        </span>
      </div>
      <div className="model-card-body">
        {output ? <p className="model-output">{output}</p> : <p className="model-output empty">No output available.</p>}
      </div>
    </div>
  );
}

interface BuildBoardStateParams {
  models: string[];
  evaluations: ModelEvaluationRecord[];
  tieGroups: TieGroup[];
  statsByModel: Record<string, SpanScoreEntry>;
}

function buildBoardState({ models, evaluations, tieGroups, statsByModel }: BuildBoardStateParams): BoardState {
  const modelOrder = new Map<string, number>();
  models.forEach((modelId, index) => {
    modelOrder.set(modelId, index);
  });

  const ratingByModel = new Map<string, ModelEvaluationRecord["rating"]>();
  evaluations.forEach((entry) => {
    ratingByModel.set(entry.modelId, entry.rating);
  });

  const tieGroupByModel = new Map<string, string>();
  tieGroups.forEach((group) => {
    group.models.forEach((modelId) => {
      tieGroupByModel.set(modelId, group.groupId);
    });
  });

  const goodGroups: RankingGroup[] = [];
  const processedGroups = new Set<string>();

  tieGroups.forEach((group) => {
    const members = group.models.filter((modelId) => ratingByModel.get(modelId) === 2);
    if (members.length > 0) {
      goodGroups.push({
        id: group.groupId,
        modelIds: members,
      });
      processedGroups.add(group.groupId);
    }
  });

  models.forEach((modelId) => {
    if (ratingByModel.get(modelId) === 2 && !tieGroupByModel.has(modelId)) {
      goodGroups.push({
        id: `single-${modelId}`,
        modelIds: [modelId],
      });
    }
  });

  goodGroups.sort((a, b) => compareGroups(a, b, statsByModel, modelOrder));

  const okay: string[] = [];
  const broken: string[] = [];
  const assigned = new Set<string>();

  goodGroups.forEach((group) => {
    group.modelIds.forEach((modelId) => assigned.add(modelId));
  });

  models.forEach((modelId) => {
    const rating = ratingByModel.get(modelId);
    if (rating === 1) {
      okay.push(modelId);
      assigned.add(modelId);
    } else if (rating === 0) {
      broken.push(modelId);
      assigned.add(modelId);
    }
  });

  const unassigned = models.filter((modelId) => !assigned.has(modelId));

  return {
    goodGroups,
    okay,
    broken,
    unassigned,
  };
}

function compareGroups(
  a: RankingGroup,
  b: RankingGroup,
  statsByModel: Record<string, SpanScoreEntry>,
  modelOrder: Map<string, number>,
): number {
  const statsA = aggregateGroupStats(a, statsByModel);
  const statsB = aggregateGroupStats(b, statsByModel);

  if (statsA.wins !== statsB.wins) {
    return statsB.wins - statsA.wins;
  }
  if (statsA.losses !== statsB.losses) {
    return statsA.losses - statsB.losses;
  }
  if (statsA.draws !== statsB.draws) {
    return statsB.draws - statsA.draws;
  }

  const firstIndexA = modelOrder.get(a.modelIds[0] ?? "") ?? 0;
  const firstIndexB = modelOrder.get(b.modelIds[0] ?? "") ?? 0;

  return firstIndexA - firstIndexB;
}

function aggregateGroupStats(group: RankingGroup, statsByModel: Record<string, SpanScoreEntry>) {
  const representative = group.modelIds[0];
  const stats = representative ? statsByModel[representative] : undefined;
  if (!stats) {
    return { wins: 0, losses: 0, draws: 0 };
  }
  return {
    wins: stats.wins,
    losses: stats.losses,
    draws: stats.draws,
  };
}

interface MoveResult {
  state: BoardState;
  noop?: boolean;
}

function moveModel(
  state: BoardState,
  modelId: string,
  _active: ItemDragData,
  target: DragData,
  createGroupId: () => string,
): MoveResult | null {
  const from = findLocation(state, modelId);
  if (!from) {
    return null;
  }

  const next = cloneBoardState(state);

  if (target.type === "gap") {
    return moveIntoGap(next, modelId, from, target, createGroupId);
  }

  if (target.type === "container") {
    return moveIntoContainer(next, modelId, from, target, createGroupId);
  }

  if (target.type === "item") {
    return moveIntoItem(next, modelId, from, target);
  }

  return null;
}

type Location =
  | { section: "good"; groupId: string; groupIndex: number; index: number }
  | { section: "okay"; index: number }
  | { section: "broken"; index: number }
  | { section: "unassigned"; index: number };

function findLocation(state: BoardState, modelId: string): Location | null {
  for (let i = 0; i < state.goodGroups.length; i += 1) {
    const group = state.goodGroups[i];
    const index = group.modelIds.indexOf(modelId);
    if (index !== -1) {
      return { section: "good", groupId: group.id, groupIndex: i, index };
    }
  }

  const okayIndex = state.okay.indexOf(modelId);
  if (okayIndex !== -1) {
    return { section: "okay", index: okayIndex };
  }

  const brokenIndex = state.broken.indexOf(modelId);
  if (brokenIndex !== -1) {
    return { section: "broken", index: brokenIndex };
  }

  const unassignedIndex = state.unassigned.indexOf(modelId);
  if (unassignedIndex !== -1) {
    return { section: "unassigned", index: unassignedIndex };
  }

  return null;
}

function moveIntoItem(state: BoardState, modelId: string, from: Location, target: ItemDragData): MoveResult {
  if (target.container === "good") {
    if (!target.groupId) {
      return { state, noop: true };
    }
    const targetGroupIndex = state.goodGroups.findIndex((group) => group.id === target.groupId);
    if (targetGroupIndex === -1) {
      return { state, noop: true };
    }
    const targetGroup = state.goodGroups[targetGroupIndex];

    if (from.section === "good" && from.groupId === target.groupId) {
      if (from.index === target.index) {
        return { state, noop: true };
      }
      targetGroup.modelIds = arrayMove(targetGroup.modelIds, from.index, target.index);
      return { state };
    }

    if (!removeFromLocation(state, from, modelId)) {
      return { state, noop: true };
    }

    const insertionIndex = clampIndex(target.index, targetGroup.modelIds.length);
    targetGroup.modelIds.splice(insertionIndex, 0, modelId);
    cleanupGoodGroups(state);
    return { state };
  }

  const container = target.container;
  if (from.section === container) {
    if (from.index === target.index) {
      return { state, noop: true };
    }
    const moved = arrayMove(getContainerArray(state, container), from.index, target.index);
    setContainerArray(state, container, moved);
    return { state };
  }

  if (!removeFromLocation(state, from, modelId)) {
    return { state, noop: true };
  }

  const array = getContainerArray(state, container);
  const insertionIndex = clampIndex(target.index, array.length);
  array.splice(insertionIndex, 0, modelId);
  cleanupGoodGroups(state);
  return { state };
}

function moveIntoContainer(
  state: BoardState,
  modelId: string,
  from: Location,
  target: ContainerDragData,
  createGroupId: () => string,
): MoveResult {
  if (target.container === "good") {
    if (target.groupId) {
      const targetGroupIndex = state.goodGroups.findIndex((group) => group.id === target.groupId);
      if (targetGroupIndex === -1) {
        return { state, noop: true };
      }
      const targetGroup = state.goodGroups[targetGroupIndex];
      if (from.section === "good" && from.groupId === target.groupId) {
        if (from.index === targetGroup.modelIds.length - 1) {
          return { state, noop: true };
        }
        const [item] = targetGroup.modelIds.splice(from.index, 1);
        targetGroup.modelIds.push(item);
        return { state };
      }
      if (!removeFromLocation(state, from, modelId)) {
        return { state, noop: true };
      }
      targetGroup.modelIds.push(modelId);
      cleanupGoodGroups(state);
      return { state };
    }

    if (!removeFromLocation(state, from, modelId)) {
      return { state, noop: true };
    }
    state.goodGroups.push({ id: createGroupId(), modelIds: [modelId] });
    return { state };
  }

  const container = target.container;
  if (from.section === container) {
    const array = getContainerArray(state, container);
    if (from.index === array.length - 1) {
      return { state, noop: true };
    }
    const [item] = array.splice(from.index, 1);
    array.push(item);
    return { state };
  }

  if (!removeFromLocation(state, from, modelId)) {
    return { state, noop: true };
  }

  const array = getContainerArray(state, container);
  array.push(modelId);
  cleanupGoodGroups(state);
  return { state };
}

function moveIntoGap(
  state: BoardState,
  modelId: string,
  from: Location,
  target: GapDragData,
  createGroupId: () => string,
): MoveResult {
  const willRemoveGroup =
    from.section === "good" && state.goodGroups[from.groupIndex]?.modelIds.length === 1;

  if (!removeFromLocation(state, from, modelId)) {
    return { state, noop: true };
  }

  let insertIndex = target.insertIndex;
  if (from.section === "good" && willRemoveGroup && from.groupIndex < insertIndex) {
    insertIndex -= 1;
  }

  const clampedIndex = clampIndex(insertIndex, state.goodGroups.length);
  state.goodGroups.splice(clampedIndex, 0, { id: createGroupId(), modelIds: [modelId] });
  cleanupGoodGroups(state);
  return { state };
}

function cloneBoardState(state: BoardState): BoardState {
  return {
    goodGroups: state.goodGroups.map((group) => ({ id: group.id, modelIds: [...group.modelIds] })),
    okay: [...state.okay],
    broken: [...state.broken],
    unassigned: [...state.unassigned],
  };
}

function removeFromLocation(state: BoardState, from: Location, modelId: string): boolean {
  if (from.section === "good") {
    const group = state.goodGroups[from.groupIndex];
    if (!group || group.modelIds[from.index] !== modelId) {
      return false;
    }
    group.modelIds.splice(from.index, 1);
    if (group.modelIds.length === 0) {
      state.goodGroups.splice(from.groupIndex, 1);
    }
    return true;
  }

  const array = getContainerArray(state, from.section);
  if (array[from.index] !== modelId) {
    return false;
  }
  array.splice(from.index, 1);
  return true;
}

function getContainerArray(state: BoardState, container: Exclude<ContainerType, "good">): string[] {
  if (container === "okay") {
    return state.okay;
  }
  if (container === "broken") {
    return state.broken;
  }
  return state.unassigned;
}

function setContainerArray(state: BoardState, container: Exclude<ContainerType, "good">, values: string[]) {
  if (container === "okay") {
    state.okay = values;
  } else if (container === "broken") {
    state.broken = values;
  } else {
    state.unassigned = values;
  }
}

function cleanupGoodGroups(state: BoardState) {
  state.goodGroups = state.goodGroups.filter((group) => group.modelIds.length > 0);
}

function clampIndex(index: number, length: number) {
  if (index < 0) {
    return 0;
  }
  if (index > length) {
    return length;
  }
  return index;
}
