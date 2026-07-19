"use client";

import { useState } from "react";

const STICKERS = ["🔥", "🚀", "👍", "❤️", "😂", "🎉", "💯", "👏", "🐛", "☕", "🤖", "💎", "✅", "🙌", "😎", "🤝"];

export default function StickerPicker({ onPick }: { onPick: (sticker: string) => void }) {
  const [open, setOpen] = useState(false);

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="btn-secondary shrink-0 px-3"
        aria-label="Send a sticker"
      >
        😊
      </button>
      {open && (
        <div className="absolute bottom-12 right-0 z-10 grid w-56 grid-cols-4 gap-1 rounded-xl border border-qwin-border bg-qwin-surface p-2 shadow-lg">
          {STICKERS.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => {
                onPick(s);
                setOpen(false);
              }}
              className="rounded-lg p-2 text-2xl hover:bg-qwin-surface2"
              aria-label={`Send ${s} sticker`}
            >
              {s}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
