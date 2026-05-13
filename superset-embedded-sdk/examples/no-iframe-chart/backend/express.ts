import type { Express } from 'express';
import { Router } from 'express';

const SUPERSET_URL = process.env.SUPERSET_URL ?? 'http://localhost:8088';
const SUPERSET_SERVICE_USERNAME = process.env.SUPERSET_SERVICE_USERNAME;
const SUPERSET_SERVICE_PASSWORD = process.env.SUPERSET_SERVICE_PASSWORD;

type SupersetLoginResponse = {
  access_token: string;
};

type SupersetChartResponse = {
  result: {
    id: number;
    form_data: Record<string, unknown>;
    slice_name: string;
    viz_type: string;
  };
};

type SupersetChartDataResponse = {
  result: unknown[];
};

function assertSupersetServiceConfig() {
  if (!SUPERSET_SERVICE_USERNAME || !SUPERSET_SERVICE_PASSWORD) {
    throw new Error(
      'Missing SUPERSET_SERVICE_USERNAME or SUPERSET_SERVICE_PASSWORD',
    );
  }
}

async function supersetLogin(): Promise<string> {
  assertSupersetServiceConfig();

  const response = await fetch(`${SUPERSET_URL}/api/v1/security/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      username: SUPERSET_SERVICE_USERNAME,
      password: SUPERSET_SERVICE_PASSWORD,
      provider: 'db',
      refresh: true,
    }),
  });

  if (!response.ok) {
    throw new Error(`Superset login failed with status ${response.status}`);
  }

  const body = (await response.json()) as SupersetLoginResponse;
  return body.access_token;
}

async function supersetGet<T>(path: string, accessToken: string): Promise<T> {
  const response = await fetch(`${SUPERSET_URL}${path}`, {
    headers: {
      Authorization: `Bearer ${accessToken}`,
      Accept: 'application/json',
    },
  });

  if (!response.ok) {
    throw new Error(
      `Superset GET ${path} failed with status ${response.status}`,
    );
  }

  return (await response.json()) as T;
}

function normalizeFormData(
  chartId: number,
  chart: SupersetChartResponse['result'],
) {
  return {
    ...chart.form_data,
    slice_id: chartId,
    viz_type: chart.viz_type || chart.form_data.viz_type,
  };
}

export function createSupersetChartRouter() {
  const router = Router();

  router.get('/charts/:chartId', async (req, res, next) => {
    try {
      const chartId = Number(req.params.chartId);
      if (!Number.isInteger(chartId)) {
        res.status(400).json({ message: 'Invalid chart id' });
        return;
      }

      // Replace this with your app's authz check. Example:
      // await requireChartAccess(req.user, chartId);

      const accessToken = await supersetLogin();
      const chart = await supersetGet<SupersetChartResponse>(
        `/api/v1/chart/${chartId}`,
        accessToken,
      );
      const data = await supersetGet<SupersetChartDataResponse>(
        `/api/v1/chart/${chartId}/data/?format=json&type=full`,
        accessToken,
      );
      const formData = normalizeFormData(chartId, chart.result);

      res.json({
        chartId,
        chartType: formData.viz_type,
        chartName: chart.result.slice_name,
        formData,
        queriesData: data.result,
      });
    } catch (error) {
      next(error);
    }
  });

  return router;
}

export function mountSupersetChartRoutes(app: Express) {
  app.use('/api/superset', createSupersetChartRouter());
}
