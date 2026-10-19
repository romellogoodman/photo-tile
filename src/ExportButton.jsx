import { useState } from "react";
import { Button } from "@/components/ui/button";
import { exportSheetPng } from "@/exportPng";

// Downloads whatever `options` describes as one PNG (see exportSheetPng)
export default function ExportButton({
  options,
  children = "Export PNG",
  size,
}) {
  const [isExporting, setIsExporting] = useState(false);

  async function handleExport() {
    setIsExporting(true);
    try {
      await exportSheetPng(options);
    } catch (error) {
      console.error(error);
    } finally {
      setIsExporting(false);
    }
  }

  return (
    <Button
      size={size}
      variant="outline"
      onClick={handleExport}
      disabled={isExporting}
    >
      {isExporting ? "Exporting…" : children}
    </Button>
  );
}
