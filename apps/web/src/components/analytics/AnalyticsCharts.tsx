import {
  TASK_FILTER_TOKENS,
  type SprintBurndown,
  type SprintVelocityItem,
  type TaskAnalyticsKpis,
  type TaskAnalyticsResponse,
  type TaskCategory,
  type TaskPriority,
  type TaskStatus,
} from '@cadence/shared-types';
import { useState, type ReactNode } from 'react';
import { Link } from 'react-router';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  TASK_CATEGORY_LABELS,
  TASK_PRIORITY_LABELS,
  TASK_STATUS_LABELS,
} from '../../lib/task-schemas';
import { formatShortDate } from '../tasks/task-badge-styles';

type ChartMetricMode = 'tasks' | 'hours';

const STATUS_COLORS: Record<TaskStatus, string> = {
  backlog: '#94A3B8',
  todo: '#0EA5E9',
  in_progress: '#4F46E5',
  in_review: '#F59E0B',
  completed: '#10B981',
  cancelled: '#F43F5E',
};

const PRIORITY_COLORS: Record<TaskPriority, string> = {
  low: '#94A3B8',
  medium: '#0EA5E9',
  high: '#F59E0B',
  critical: '#F43F5E',
};

const CATEGORY_COLORS: Record<TaskCategory, string> = {
  feature: '#4F46E5',
  bug: '#F43F5E',
  improvement: '#10B981',
  chore: '#64748B',
  docs: '#8B5CF6',
};

interface ChartCardProps {
  title: string;
  subtitle?: string;
  headerAction?: ReactNode;
  children: ReactNode;
}

function ChartCard({ title, subtitle, headerAction, children }: ChartCardProps) {
  return (
    <section
      aria-label={title}
      className="flex flex-col rounded-xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900"
    >
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold tracking-tight text-slate-900 dark:text-slate-100">
            {title}
          </h2>
          {subtitle ? (
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">{subtitle}</p>
          ) : null}
        </div>
        {headerAction}
      </div>
      <div className="flex-1">{children}</div>
    </section>
  );
}

interface MetricToggleProps {
  label: string;
  value: ChartMetricMode;
  onChange: (next: ChartMetricMode) => void;
}

function MetricToggle({ label, value, onChange }: MetricToggleProps) {
  return (
    <div
      role="group"
      aria-label={label}
      className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 dark:border-slate-800 dark:bg-slate-950"
    >
      {(['tasks', 'hours'] as const).map((mode) => (
        <button
          key={mode}
          type="button"
          onClick={() => onChange(mode)}
          className={`rounded-md px-2.5 py-1 text-xs font-medium capitalize transition-colors ${
            value === mode
              ? 'bg-white text-indigo-700 shadow-xs dark:bg-slate-800 dark:text-indigo-300'
              : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
          }`}
        >
          {mode}
        </button>
      ))}
    </div>
  );
}

interface TooltipEntry {
  name?: string;
  value?: number | string | null;
  color?: string;
}

function AnalyticsTooltip({
  active,
  payload,
  label,
}: {
  active?: boolean;
  payload?: readonly TooltipEntry[];
  label?: string | number;
}) {
  if (!active || !payload || payload.length === 0) return null;

  return (
    <div className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs shadow-md dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100">
      {label !== undefined && label !== '' ? (
        <p className="mb-1 font-semibold text-slate-900 dark:text-slate-100">{label}</p>
      ) : null}
      <div className="space-y-1">
        {payload.map((entry, idx) => (
          <div key={idx} className="flex items-center justify-between gap-4">
            <span className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
              <span
                className="h-2 w-2 rounded-full"
                style={{ backgroundColor: entry.color ?? '#4F46E5' }}
              />
              {entry.name}
            </span>
            <span className="font-semibold text-slate-900 dark:text-slate-100">
              {entry.value ?? '—'}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function KpiSummaryGrid({ kpis }: { kpis: TaskAnalyticsKpis }) {
  return (
    <div
      aria-label="Analytics KPIs"
      className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4"
    >
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Total Tasks</p>
        <p className="mt-2 text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
          {kpis.totalTasks}
        </p>
        <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
          <span>{kpis.inProgressTasks} in progress</span>
          {' · '}
          <span
            className={
              kpis.overdueTasks > 0
                ? 'font-medium text-amber-600 dark:text-amber-400'
                : 'text-slate-500 dark:text-slate-400'
            }
          >
            {kpis.overdueTasks} overdue
          </span>
        </p>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Completion Rate</p>
        <p className="mt-2 text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
          {kpis.completionRate}%
        </p>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          {kpis.completedTasks} of {kpis.totalTasks} tasks completed
        </p>
        <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
          <div
            className="h-full rounded-full bg-emerald-500 transition-all"
            style={{ width: `${Math.min(100, Math.max(0, kpis.completionRate))}%` }}
          />
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
          Estimated vs. Actual Hours
        </p>
        <p className="mt-2 text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
          {kpis.totalActualHours}h / {kpis.totalEstimatedHours}h
        </p>
        <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
          {kpis.completedActualHours}h logged on completed tasks
        </p>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Overdue Open Tasks</p>
        <div className="mt-2 flex items-center gap-2.5">
          <p className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
            {kpis.overdueTasks}
          </p>
          {kpis.overdueTasks > 0 ? (
            <span className="rounded-full border border-rose-200 bg-rose-50 px-2 py-0.5 text-[11px] font-medium text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300">
              Action needed
            </span>
          ) : (
            <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-700 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300">
              On schedule
            </span>
          )}
        </div>
        <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
          Active tasks past due date
        </p>
      </div>
    </div>
  );
}

export function SprintBurndownCard({
  burndown,
  scopedSprintId,
}: {
  burndown: SprintBurndown | null;
  scopedSprintId: string | null;
}) {
  const [metric, setMetric] = useState<ChartMetricMode>('tasks');

  const subtitle = burndown
    ? `${burndown.sprintName} · ${formatShortDate(burndown.startDate)} – ${formatShortDate(burndown.endDate)}`
    : 'Remaining scope over sprint duration';

  const chartData =
    burndown?.points.map((point) => ({
      date: point.date.slice(5),
      ideal: metric === 'tasks' ? point.idealRemainingTasks : point.idealRemainingHours,
      actual: metric === 'tasks' ? point.actualRemainingTasks : point.actualRemainingHours,
    })) ?? [];

  return (
    <ChartCard
      title="Sprint Burndown"
      subtitle={subtitle}
      headerAction={
        burndown ? (
          <MetricToggle label="Burndown metric" value={metric} onChange={setMetric} />
        ) : undefined
      }
    >
      {!burndown ? (
        <div className="flex h-60 flex-col items-center justify-center rounded-lg border border-dashed border-slate-200 bg-slate-50/60 px-6 text-center dark:border-slate-800 dark:bg-slate-950/40">
          <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
            {scopedSprintId === TASK_FILTER_TOKENS.BACKLOG_SPRINT
              ? 'Burndown is unavailable for Backlog scope'
              : 'No dated sprint selected for burndown'}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {scopedSprintId === TASK_FILTER_TOKENS.BACKLOG_SPRINT
              ? 'Select a scheduled sprint above to view daily burndown progress.'
              : 'Set start and end dates on a sprint to generate its burndown chart.'}
          </p>
          <Link
            to="/sprints"
            className="mt-3 inline-flex h-8 items-center rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            Manage sprints
          </Link>
        </div>
      ) : (
        <div className="space-y-3">
          <div className="h-60 w-full">
            <ResponsiveContainer
              width="100%"
              height={240}
              initialDimension={{ width: 480, height: 240 }}
            >
              <AreaChart data={chartData} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                <defs>
                  <linearGradient id="burndownActualGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#4F46E5" stopOpacity={0.18} />
                    <stop offset="95%" stopColor="#4F46E5" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#64748B' }} tickLine={false} />
                <YAxis
                  tick={{ fontSize: 11, fill: '#64748B' }}
                  tickLine={false}
                  axisLine={false}
                  allowDecimals={metric === 'hours'}
                />
                <Tooltip content={<AnalyticsTooltip />} />
                <Area
                  type="monotone"
                  dataKey="ideal"
                  name={`Ideal Remaining (${metric === 'tasks' ? 'tasks' : 'hrs'})`}
                  stroke="#94A3B8"
                  strokeDasharray="4 4"
                  strokeWidth={2}
                  fill="none"
                  dot={false}
                />
                <Area
                  type="monotone"
                  dataKey="actual"
                  name={`Actual Remaining (${metric === 'tasks' ? 'tasks' : 'hrs'})`}
                  stroke="#4F46E5"
                  strokeWidth={2.5}
                  fill="url(#burndownActualGradient)"
                  connectNulls={false}
                  dot={{ r: 2.5, fill: '#4F46E5' }}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
          <div className="flex items-center justify-center gap-5 text-xs text-slate-600 dark:text-slate-400">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-0.5 w-4 border-t-2 border-dashed border-slate-400" />
              Ideal Remaining
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-0.5 w-4 bg-indigo-600" />
              Actual Remaining
            </span>
          </div>
        </div>
      )}
    </ChartCard>
  );
}

export function SprintVelocityCard({
  sprintVelocity,
}: {
  sprintVelocity: readonly SprintVelocityItem[];
}) {
  const [metric, setMetric] = useState<ChartMetricMode>('tasks');

  const chartData = sprintVelocity.map((item) => ({
    name: item.name,
    planned: metric === 'tasks' ? item.totalTasks : item.estimatedHours,
    completed: metric === 'tasks' ? item.completedTasks : item.actualHours,
  }));

  return (
    <ChartCard
      title="Sprint Velocity & Delivery"
      subtitle={
        metric === 'tasks'
          ? 'Completed vs. total planned tasks across sprints'
          : 'Actual vs. estimated hours across sprints'
      }
      headerAction={
        sprintVelocity.length > 0 ? (
          <MetricToggle label="Velocity metric" value={metric} onChange={setMetric} />
        ) : undefined
      }
    >
      {sprintVelocity.length === 0 ? (
        <div className="flex h-60 flex-col items-center justify-center rounded-lg border border-dashed border-slate-200 bg-slate-50/60 px-6 text-center dark:border-slate-800 dark:bg-slate-950/40">
          <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
            No sprints created yet
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Create sprints and assign tasks to track delivery velocity over time.
          </p>
          <Link
            to="/sprints"
            className="mt-3 inline-flex h-8 items-center rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            Go to Sprints
          </Link>
        </div>
      ) : (
        <div className="space-y-3">
          <div className="h-60 w-full">
            <ResponsiveContainer
              width="100%"
              height={240}
              initialDimension={{ width: 480, height: 240 }}
            >
              <BarChart data={chartData} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#64748B' }} tickLine={false} />
                <YAxis
                  tick={{ fontSize: 11, fill: '#64748B' }}
                  tickLine={false}
                  axisLine={false}
                  allowDecimals={metric === 'hours'}
                />
                <Tooltip content={<AnalyticsTooltip />} />
                <Bar
                  dataKey="planned"
                  name={metric === 'tasks' ? 'Total Planned' : 'Estimated Hours'}
                  fill="#CBD5E1"
                  radius={[6, 6, 0, 0]}
                  maxBarSize={32}
                />
                <Bar
                  dataKey="completed"
                  name={metric === 'tasks' ? 'Completed Tasks' : 'Actual Hours'}
                  fill="#4F46E5"
                  radius={[6, 6, 0, 0]}
                  maxBarSize={32}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div className="flex items-center justify-center gap-5 text-xs text-slate-600 dark:text-slate-400">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-slate-300" />
              {metric === 'tasks' ? 'Total Planned' : 'Estimated Hours'}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-indigo-600" />
              {metric === 'tasks' ? 'Completed Tasks' : 'Actual Hours'}
            </span>
          </div>
        </div>
      )}
    </ChartCard>
  );
}

export function BreakdownChartsGrid({ analytics }: { analytics: TaskAnalyticsResponse }) {
  const statusData = analytics.byStatus.map((item) => ({
    key: item.status,
    name: TASK_STATUS_LABELS[item.status],
    count: item.count,
    color: STATUS_COLORS[item.status],
  }));
  const activeStatusSlices = statusData.filter((item) => item.count > 0);

  const priorityData = analytics.byPriority.map((item) => ({
    key: item.priority,
    name: TASK_PRIORITY_LABELS[item.priority],
    count: item.count,
    color: PRIORITY_COLORS[item.priority],
  }));

  const categoryData = analytics.byCategory.map((item) => ({
    key: item.category,
    name: TASK_CATEGORY_LABELS[item.category],
    count: item.count,
    color: CATEGORY_COLORS[item.category],
  }));

  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
      <ChartCard title="Tasks by Status">
        <div className="flex flex-col items-center gap-4 sm:flex-row">
          <div className="relative h-48 w-48 shrink-0">
            <ResponsiveContainer
              width="100%"
              height={192}
              initialDimension={{ width: 192, height: 192 }}
            >
              <PieChart>
                <Pie
                  data={
                    activeStatusSlices.length > 0
                      ? activeStatusSlices
                      : [{ key: 'empty', name: 'No tasks', count: 1, color: '#E2E8F0' }]
                  }
                  dataKey="count"
                  nameKey="name"
                  innerRadius={52}
                  outerRadius={76}
                  paddingAngle={activeStatusSlices.length > 1 ? 2 : 0}
                  stroke="none"
                >
                  {(activeStatusSlices.length > 0
                    ? activeStatusSlices
                    : [{ key: 'empty', color: '#E2E8F0' }]
                  ).map((entry) => (
                    <Cell key={entry.key} fill={entry.color} />
                  ))}
                </Pie>
                {activeStatusSlices.length > 0 ? <Tooltip content={<AnalyticsTooltip />} /> : null}
              </PieChart>
            </ResponsiveContainer>
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-xl font-semibold text-slate-900 dark:text-slate-100">
                {analytics.kpis.totalTasks}
              </span>
              <span className="text-[11px] text-slate-500 dark:text-slate-400">Tasks</span>
            </div>
          </div>

          <ul className="grid flex-1 grid-cols-1 gap-2 text-xs">
            {statusData.map((entry) => (
              <li key={entry.key} className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-2 text-slate-600 dark:text-slate-300">
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-full"
                    style={{ backgroundColor: entry.color }}
                  />
                  {entry.name}
                </span>
                <span className="font-semibold text-slate-900 dark:text-slate-100">
                  {entry.count}
                </span>
              </li>
            ))}
          </ul>
        </div>
      </ChartCard>

      <ChartCard title="Tasks by Priority">
        <div className="h-48 w-full">
          <ResponsiveContainer
            width="100%"
            height={192}
            initialDimension={{ width: 320, height: 192 }}
          >
            <BarChart data={priorityData} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
              <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#64748B' }} tickLine={false} />
              <YAxis
                tick={{ fontSize: 11, fill: '#64748B' }}
                tickLine={false}
                axisLine={false}
                allowDecimals={false}
              />
              <Tooltip content={<AnalyticsTooltip />} />
              <Bar dataKey="count" name="Tasks" radius={[6, 6, 0, 0]} maxBarSize={36}>
                {priorityData.map((entry) => (
                  <Cell key={entry.key} fill={entry.color} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </ChartCard>

      <ChartCard title="Tasks by Category">
        <div className="h-48 w-full">
          <ResponsiveContainer
            width="100%"
            height={192}
            initialDimension={{ width: 320, height: 192 }}
          >
            <BarChart data={categoryData} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
              <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#64748B' }} tickLine={false} />
              <YAxis
                tick={{ fontSize: 11, fill: '#64748B' }}
                tickLine={false}
                axisLine={false}
                allowDecimals={false}
              />
              <Tooltip content={<AnalyticsTooltip />} />
              <Bar dataKey="count" name="Tasks" radius={[6, 6, 0, 0]} maxBarSize={32}>
                {categoryData.map((entry) => (
                  <Cell key={entry.key} fill={entry.color} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </ChartCard>
    </div>
  );
}
