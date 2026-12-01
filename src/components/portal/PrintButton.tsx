"use client";

export function PrintButton() {
  return (
    <button onClick={() => window.print()} className="min-h-11 rounded-[3px] bg-ebony px-4 font-bold lowercase text-paint hover:bg-clay">
      print all
    </button>
  );
}
