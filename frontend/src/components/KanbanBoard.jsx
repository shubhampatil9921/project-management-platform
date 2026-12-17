import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  DndContext, DragOverlay, MouseSensor, TouchSensor, useDraggable, useDroppable, useSensor, useSensors,
} from '@dnd-kit/core';
import { STATUSES, formatDay, isOverdue } from '../utils/format';
import { Avatar, PriorityBadge, cx } from './ui';

const COLUMN_ACCENT = { todo: 'bg-slate-400', in_progress: 'bg-amber-500', completed: 'bg-teal-600' };

function TaskCard({ task, dragging = false, overlay = false }) {
  const overdue = isOverdue(task.due_date, task.status);
  return (
    <div
      className={cx(
        'rounded-lg border bg-white p-3 text-left shadow-sm',
        overlay ? 'rotate-1 border-teal-500 shadow-lg' : 'border-slate-200',
        dragging && 'opacity-40'
      )}
    >
      <Link to={`/tasks/${task.id}`} className="block text-sm font-medium text-slate-900 hover:text-teal-700 hover:underline">
        {task.title}
      </Link>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <PriorityBadge priority={task.priority} />
        {task.due_date && (
          <span className={cx('text-xs', overdue ? 'font-semibold text-red-600' : 'text-slate-500')}>
            {overdue ? 'Overdue · ' : 'Due '}{formatDay(task.due_date)}
          </span>
        )}
        <span className="ml-auto">{task.assignee ? <Avatar name={task.assignee.full_name} className="h-6 w-6 text-[10px]" /> : <span className="text-xs text-slate-400">Unassigned</span>}</span>
      </div>
    </div>
  );
}

function DraggableCard({ task }) {
  // Only people the policy engine lets update the task can drag it.
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: task.id,
    disabled: !task.permissions.can_update,
  });
  return (
    <div
      ref={setNodeRef}
      {...attributes}
      {...listeners}
      className={cx(task.permissions.can_update ? 'cursor-grab active:cursor-grabbing' : 'cursor-default')}
      title={task.permissions.can_update ? 'Drag to change status' : 'You can’t change this task'}
    >
      <TaskCard task={task} dragging={isDragging} />
    </div>
  );
}

function Column({ status, label, tasks }) {
  const { setNodeRef, isOver } = useDroppable({ id: status });
  return (
    <section
      ref={setNodeRef}
      aria-label={`${label} column`}
      className={cx('flex min-h-48 flex-col rounded-xl border bg-slate-100/70 p-3 transition-colors', isOver ? 'border-teal-500 bg-teal-50' : 'border-slate-200')}
    >
      <header className="mb-3 flex items-center gap-2">
        <span className={cx('h-2.5 w-2.5 rounded-full', COLUMN_ACCENT[status])} />
        <h3 className="text-sm font-semibold">{label}</h3>
        <span className="ml-auto rounded-full bg-white px-2 py-0.5 text-xs font-medium text-slate-600">{tasks.length}</span>
      </header>
      <div className="flex flex-1 flex-col gap-2">
        {tasks.map((t) => <DraggableCard key={t.id} task={t} />)}
        {tasks.length === 0 && <p className="rounded-lg border border-dashed border-slate-300 p-4 text-center text-xs text-slate-400">Drop tasks here</p>}
      </div>
    </section>
  );
}

/** Drag a card to another column to change its status. `onMove(task, newStatus)` does the API call. */
export default function KanbanBoard({ tasks, onMove }) {
  const [activeId, setActiveId] = useState(null);
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }), // a plain click still opens the task
    useSensor(TouchSensor, { activationConstraint: { delay: 200, tolerance: 8 } }) // long-press so touch scrolling works
  );
  const active = tasks.find((t) => t.id === activeId);

  const onDragEnd = ({ active: a, over }) => {
    setActiveId(null);
    const task = tasks.find((t) => t.id === a.id);
    if (task && over && over.id !== task.status) onMove(task, over.id);
  };

  return (
    <DndContext sensors={sensors} onDragStart={(e) => setActiveId(e.active.id)} onDragEnd={onDragEnd} onDragCancel={() => setActiveId(null)}>
      <div className="grid gap-4 md:grid-cols-3">
        {STATUSES.map((s) => (
          <Column key={s.value} status={s.value} label={s.label} tasks={tasks.filter((t) => t.status === s.value)} />
        ))}
      </div>
      <DragOverlay>{active ? <TaskCard task={active} overlay /> : null}</DragOverlay>
    </DndContext>
  );
}
