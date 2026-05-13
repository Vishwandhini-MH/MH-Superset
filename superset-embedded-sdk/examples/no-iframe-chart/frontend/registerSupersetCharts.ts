import { VizType } from '@superset-ui/core';
import {
  EchartsAreaChartPlugin,
  EchartsTimeseriesBarChartPlugin,
  EchartsTimeseriesChartPlugin,
  EchartsTimeseriesLineChartPlugin,
} from '@superset-ui/plugin-chart-echarts';

let registered = false;

export function registerSupersetCharts() {
  if (registered) {
    return;
  }

  new EchartsAreaChartPlugin().configure({ key: VizType.Area }).register();
  new EchartsTimeseriesChartPlugin()
    .configure({ key: VizType.Timeseries })
    .register();
  new EchartsTimeseriesBarChartPlugin()
    .configure({ key: VizType.Bar })
    .register();
  new EchartsTimeseriesLineChartPlugin()
    .configure({ key: VizType.Line })
    .register();

  registered = true;
}
