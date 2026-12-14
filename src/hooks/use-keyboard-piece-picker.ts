import * as React from "react";
import { DominoPiece } from "@/lib/features/domino/dominoUtils";

interface keyboardPiecePickerParams {
  onPick: (piece: DominoPiece) => void;
}

export default function useKeyboardPiecePicker({
  onPick,
}: keyboardPiecePickerParams) {
  const firstPipRef = React.useRef<number | undefined>(undefined);
  const secondPipRef = React.useRef<number | undefined>(undefined);

  React.useEffect(() => {
    function handlePipKeyDown(event: KeyboardEvent) {
      if (!["0", "1", "2", "3", "4", "5", "6"].includes(event.key)) return;
      // initially, first pip and second pip are undefined, on a pip keystroke,
      // we move the old value of firstPipRef to secondPipRef and put the keystroke as firstPipRef
      // and each time they constitute a piece we call onPick
      // and flush below will reset them to undefined
      // for example:
      // firstPipRef.current === undefined, secondPipRef.current === undefined (no pip number clicked yet)
      // firstPipRef.current === 3, secondPipRef.current === undefined (user clicked 3)
      // firstPipRef.current === 6, secondPipRef.current === 3 (user clicked 6), onPick called with piece [6|3]
      // firstPipRef.current === undefined, secondPipRef.current === undefined (consuming code calls flush (when a user selects the piece in the game init menu for example))
      if (typeof firstPipRef.current !== "undefined") {
        secondPipRef.current = firstPipRef.current;
        firstPipRef.current = parseInt(event.key);
        if (typeof secondPipRef.current !== "undefined") {
          onPick({ left: firstPipRef.current, right: secondPipRef.current });
        }
      } else {
        firstPipRef.current = parseInt(event.key);
      }
    }

    window.addEventListener("keydown", handlePipKeyDown);

    return () => {
      window.removeEventListener("keydown", handlePipKeyDown);
    };
  });

  function flush() {
    firstPipRef.current = undefined;
    secondPipRef.current = undefined;
  }

  return { flush };
}
