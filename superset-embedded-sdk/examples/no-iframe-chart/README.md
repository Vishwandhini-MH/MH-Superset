# No-Iframe Chart Embedding

This example shows the supported shape for rendering an individual Superset chart in
your own React application without an iframe.

This is not the official Embedded SDK flow. The official SDK embeds dashboards with
an iframe. For no-iframe chart rendering, your app should:

1. Authenticate the current user in your app.
2. Ask your app backend for a chart payload.
3. Let your backend call Superset APIs with a Superset service account.
4. Render the returned `formData` and `queriesData` with `SuperChart`.

Keep Superset credentials on the backend. Do not expose a Superset admin token,
service account token, or username/password in browser code.

## Backend

See [backend/express.ts](backend/express.ts) for an Express route:

```text
GET /api/superset/charts/:chartId
```

The route returns:

```ts
{
  chartId: number;
  chartType: string;
  formData: Record<string, unknown>;
  queriesData: unknown[];
}
```

Required environment variables:

```text
SUPERSET_URL=http://localhost:8088
SUPERSET_SERVICE_USERNAME=admin
SUPERSET_SERVICE_PASSWORD=admin
```

Mount the route in your app:

```ts
import express from 'express';
import { mountSupersetChartRoutes } from './backend/express';

const app = express();

mountSupersetChartRoutes(app);
```

The service account must have access to the charts and datasets you expose.
Your backend route must enforce your own app's authorization before it calls
Superset.

## Frontend

Install the chart runtime packages in your host React app:

```sh
npm install @superset-ui/core @superset-ui/plugin-chart-echarts echarts
```

Register the chart plugins once when your app starts:

```ts
import { registerSupersetCharts } from './registerSupersetCharts';

registerSupersetCharts();
```

Render a chart:

```tsx
import { SupersetChart } from './SupersetChart';

export function Page() {
  return <SupersetChart chartId={42} width={800} height={420} />;
}
```

The example frontend files are:

- [frontend/registerSupersetCharts.ts](frontend/registerSupersetCharts.ts)
- [frontend/SupersetChart.tsx](frontend/SupersetChart.tsx)

## Notes

- For ECharts time-series bar charts, the Superset viz type is
  `echarts_timeseries_bar`.
- If your chart uses other viz types, register the matching plugin before
  rendering `SuperChart`.
- If you need per-tenant or per-user row-level security, enforce it in your
  backend before calling Superset, or add a backend-side policy that maps app
  users to allowed charts/datasets and filters.
