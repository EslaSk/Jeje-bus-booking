"use client";

export function PrintButton() {
  return (
    <button type="button" onClick={() => window.print()} className="btn-ghost w-full">
      Print tickets
    </button>
  );
}
