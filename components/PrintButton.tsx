"use client";

export default function PrintButton({ label = "Print / PDF" }: { label?: string }) {
  return (
    <button type="button" className="pb-btn print-hide" onClick={() => window.print()}>
      {label}
    </button>
  );
}
