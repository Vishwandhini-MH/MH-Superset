# ECharts Bar Tooltip Columns

This document explains the Tooltip Columns feature added to the ECharts Bar chart code path in this Superset checkout. It is focused on the relevant chart-control, query-building, and tooltip-rendering pieces rather than the full Superset repository.

## Scope

The current ECharts Bar chart is registered through the timeseries Bar plugin:

- `superset-frontend/plugins/plugin-chart-echarts/src/Timeseries/Regular/Bar/index.ts`
- `superset-frontend/plugins/plugin-chart-echarts/src/Timeseries/Regular/Bar/controlPanel.tsx`
- `superset-frontend/plugins/plugin-chart-echarts/src/Timeseries/buildQuery.ts`
- `superset-frontend/plugins/plugin-chart-echarts/src/Timeseries/transformProps.ts`

There is no separate `superset-frontend/plugins/plugin-chart-echarts/src/Bar` directory in this checkout. Legacy `dist_bar` references exist only in migration and NVD3 legacy code paths. The active ECharts Bar chart uses the shared timeseries query and transform pipeline.

## Goal

Tooltip Columns lets users select extra dataset columns to display in the hover tooltip without changing:

- the number of rendered bars,
- the x-axis,
- the groupby dimensions,
- the metric aggregation,
- the series split,
- chart sorting or post-processing.

The selected tooltip columns are fetched with a secondary raw query and appended to the existing Superset tooltip rows at render time.

## Relevant Files

### Shared Control Registration

File:

`superset-frontend/packages/superset-ui-chart-controls/src/sections/echartsTimeSeriesQuery.tsx`

This file defines the common Query section for ECharts timeseries charts. The feature adds a `tooltip_columns` control to `controlsWithoutXAxis`:

```ts
const tooltipColumnsControl: ControlSetRow = [
  {
    name: 'tooltip_columns',
    config: {
      ...sharedControls.columns,
      label: t('Tooltip Columns'),
      multi: true,
    },
  },
];
```

Because Bar uses `sections.echartsTimeSeriesQueryWithXAxisSort`, adding the control to the shared section makes it appear in the Bar chart Query panel without adding a Bar-only override.

### Bar Control Panel

File:

`superset-frontend/plugins/plugin-chart-echarts/src/Timeseries/Regular/Bar/controlPanel.tsx`

The Bar control panel uses the shared query section directly:

```ts
sections.echartsTimeSeriesQueryWithXAxisSort
```

This is important because the Tooltip Columns control is owned by the shared query section. Keeping Bar on the shared section avoids duplicated controls and keeps other ECharts timeseries charts consistent.

### Query Builder

File:

`superset-frontend/plugins/plugin-chart-echarts/src/Timeseries/buildQuery.ts`

The query builder reads `tooltip_columns` from `formData`:

```ts
const { groupby, tooltip_columns: tooltipColumns } = formData;
```

When no tooltip columns are selected, it returns the existing single primary query.

When tooltip columns are selected, it returns two queries:

1. Primary chart query
   - Uses the original metrics.
   - Uses the original x-axis and groupby dimensions.
   - Keeps the existing pivot, rolling, resample, contribution, sort, flatten, forecast, and time-comparison post-processing.
   - Drives the visible bars.

2. Tooltip raw query
   - Uses `metrics: []`.
   - Uses `query_mode: QueryMode.Raw`.
   - Uses `is_timeseries: false`.
   - Uses `post_processing: []`.
   - Includes the chart dimensions plus the selected tooltip columns.
   - Does not affect the rendered bars.

The tooltip query columns are built from:

```ts
const tooltipQueryColumns = Array.from(
  new Set([...columns, ...tooltipColumnsArray]),
);
```

The `columns` array contains the chart identity dimensions:

- x-axis column, when set,
- all groupby columns.

This gives the frontend enough information to match each tooltip row back to the correct bar.

### Transform Props

File:

`superset-frontend/plugins/plugin-chart-echarts/src/Timeseries/transformProps.ts`

The transform layer reads the primary query from `queriesData[0]` and the tooltip raw query from `queriesData[1]`.

The implementation creates a lookup map:

```ts
const tooltipLookup = new Map<string, Map<string, Set<string>>>();
```

Each lookup key is a JSON string built from the bar identity dimensions:

- x-axis value,
- groupby values.

This matters because multiple series can exist at the same timestamp. A key based only on x-axis or time would collide for grouped or stacked bars. Including groupby values keeps the tooltip data scoped to the bar being hovered.

Temporal x-axis values are normalized before key creation so that raw query values and ECharts bar values can match even when one side uses a timestamp string and the other uses a numeric timestamp.

## Data Flow

1. User opens the ECharts Bar chart Explore view.
2. The Query section shows `Tooltip Columns`.
3. User selects one or more dataset columns.
4. `buildQuery` emits two API queries.
5. Query A returns the existing aggregated, pivoted chart data.
6. Query B returns raw row-level data for the x-axis, groupby columns, and tooltip columns.
7. `transformProps` builds normal ECharts series from Query A.
8. `transformProps` builds `tooltipLookup` from Query B.
9. ECharts calls `tooltip.formatter` on hover.
10. The formatter extracts the hovered x-axis value and series/groupby identity.
11. The formatter looks up matching tooltip-column values.
12. Extra rows are appended to the existing tooltip rows.
13. The final tooltip is rendered with Superset's `tooltipHtml` utility.

## Tooltip Matching Details

The lookup key is generated by:

```ts
buildTooltipLookupKey([xValue, ...groupByValues], xAxisDataType)
```

For the raw tooltip query, the key is generated from each raw row:

```ts
tooltipDimensionLabels.map(label => getRecordValue(row, label, verboseMap))
```

`getRecordValue` checks both the raw column label and the verbose label. This is needed because chart data can be rebased through Superset verbose names while raw query data may still use physical column names.

Tooltip values are stored as sets:

```ts
Map<string, Set<string>>
```

This avoids duplicate values when multiple raw rows match the same bar. During rendering, values are joined with `, `.

## Rich Tooltip Behavior

The ECharts timeseries chart supports item tooltips and rich axis tooltips.

For item tooltips, the hovered series is unambiguous.

For rich axis tooltips, multiple series may appear at the same x-axis value. The implementation appends tooltip columns when the focused or single series can be identified. This avoids attaching extra raw-row values to the wrong series in ambiguous multi-series tooltips.

## Why A Secondary Query Is Used

Adding tooltip columns to the primary query would change the aggregation grain. That would change the number of rows returned by the backend and could change the number of bars rendered.

The secondary query prevents that:

- primary query remains aggregated for visualization,
- secondary query fetches raw tooltip-only fields,
- frontend joins tooltip-only values by chart dimensions.

This keeps the visual chart stable while enriching hover content.

## Expected Behavior

With no Tooltip Columns selected:

- one query is sent,
- chart behavior is unchanged,
- tooltip behavior is unchanged.

With Tooltip Columns selected:

- two queries are sent,
- bars and grouping stay unchanged,
- selected extra column values appear as additional tooltip rows.

## Manual Verification Checklist

1. Open a Bar chart using `echarts_timeseries_bar`.
2. In the Query section, confirm `Tooltip Columns` appears after `Group by`.
3. Select one or more tooltip columns that are not part of the x-axis or groupby.
4. Run the chart.
5. Confirm the chart has the same number of bars as before.
6. Hover a bar.
7. Confirm the tooltip includes the selected extra columns.
8. Test with grouped or stacked bars where multiple series share the same timestamp.
9. Confirm tooltip values match the hovered series, not just the timestamp.
10. Clear Tooltip Columns and rerun.
11. Confirm only one query is sent and the tooltip returns to the previous behavior.

## Suggested Automated Tests

Recommended tests for future hardening:

- `Timeseries/buildQuery.test.ts`
  - no tooltip columns returns one query,
  - tooltip columns returns two queries,
  - secondary query has `metrics: []`,
  - secondary query includes x-axis, groupby, and tooltip columns,
  - primary query does not include tooltip columns.

- `Timeseries/Bar/controlPanel.test.ts`
  - Query section contains `tooltip_columns`,
  - label is `Tooltip Columns`,
  - control supports multiple selections.

- `Timeseries/transformProps.test.ts`
  - `queriesData[1]` creates tooltip rows,
  - lookup key includes x-axis and groupby values,
  - same timestamp with different series resolves to different tooltip data,
  - no `queriesData[1]` preserves previous tooltip behavior.

## Known Constraints

- The implementation is attached to the shared timeseries transform, so any ECharts timeseries chart using `tooltip_columns` can pass data through the same logic.
- The active ECharts Bar plugin in this checkout is timeseries-based. A separate future `src/Bar` plugin would need its own control panel, query builder, and transform wiring.
- If a rich tooltip contains multiple series and no focused series is available, tooltip columns are not appended to avoid displaying mismatched values.

## Files Modified For The Feature

- `superset-frontend/packages/superset-ui-chart-controls/src/sections/echartsTimeSeriesQuery.tsx`
- `superset-frontend/plugins/plugin-chart-echarts/src/Timeseries/buildQuery.ts`
- `superset-frontend/plugins/plugin-chart-echarts/src/Timeseries/transformProps.ts`

