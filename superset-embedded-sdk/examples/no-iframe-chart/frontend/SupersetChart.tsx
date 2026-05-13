import { useEffect, useState } from 'react';
import { SuperChart } from '@superset-ui/core';

type SupersetChartPayload = {
  chartId: number;
  chartType: string;
  chartName: string;
  formData: Record<string, unknown>;
  queriesData: unknown[];
};

type SupersetChartProps = {
  chartId: number;
  width: number;
  height: number;
};

export function SupersetChart({ chartId, width, height }: SupersetChartProps) {
  const [payload, setPayload] = useState<SupersetChartPayload | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function loadChart() {
      setError(null);
      setPayload(null);

      const response = await fetch(`/api/superset/charts/${chartId}`);
      if (!response.ok) {
        throw new Error(`Chart request failed with status ${response.status}`);
      }

      const nextPayload = (await response.json()) as SupersetChartPayload;
      if (!cancelled) {
        setPayload(nextPayload);
      }
    }

    loadChart().catch(err => {
      if (!cancelled) {
        setError(err instanceof Error ? err.message : 'Failed to load chart');
      }
    });

    return () => {
      cancelled = true;
    };
  }, [chartId]);

  if (error) {
    return <div role="alert">{error}</div>;
  }

  if (!payload) {
    return <div>Loading chart...</div>;
  }

  return (
    <SuperChart
      chartType={payload.chartType}
      formData={payload.formData}
      height={height}
      queriesData={payload.queriesData}
      width={width}
    />
  );
}
