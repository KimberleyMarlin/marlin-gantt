// Just enough of the Office Scripts API for `tsc` to type-check BookletToJson.ts locally (scripts/booklet/test.mjs).
// Excel on the web supplies the real ExcelScript namespace; this file is not pasted anywhere.
declare namespace ExcelScript {
  enum SheetVisibility { visible = "Visible", hidden = "Hidden", veryHidden = "VeryHidden" }
  interface Range {
    getTexts(): string[][];
    getRowIndex(): number;
    getRowCount(): number;
  }
  interface Worksheet {
    getName(): string;
    getPosition(): number;
    getVisibility(): SheetVisibility;
    getUsedRange(valuesOnly?: boolean): Range | undefined;
    getRange(address?: string): Range;
  }
  interface Workbook {
    getWorksheets(): Worksheet[];
  }
}
