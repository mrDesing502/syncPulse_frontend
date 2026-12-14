import { describe, expect, it } from "vitest";
import { makeStats } from "../../test/supervisor-fixtures";
import { minuteSeries } from "./chart";

const at = (iso: string) => Date.parse(iso);

describe("minuteSeries", () => {
  it("suma puertas por minuto y rellena huecos con ceros", () => {
    expect(minuteSeries(makeStats().gates)).toEqual([
      { at: at("2026-12-14T10:00:00Z"), count: 5 },
      { at: at("2026-12-14T10:01:00Z"), count: 0 },
      { at: at("2026-12-14T10:02:00Z"), count: 7 },
    ]);
  });

  it("sin datos devuelve vacío", () => {
    expect(minuteSeries([])).toEqual([]);
  });

  it("recorta a los últimos N minutos", () => {
    const bars = minuteSeries(makeStats().gates, 2);
    expect(bars.map((b) => b.count)).toEqual([0, 7]);
  });
});
