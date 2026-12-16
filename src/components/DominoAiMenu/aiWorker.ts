import {
  DominoIngameInfo,
  DominoPiece,
  Move,
} from "@/lib/features/domino/dominoUtils";
import * as Comlink from "comlink";
import { createEngine } from "domino-ai";
import type {
  AiSearchResult,
  DominoEngine,
  IterativeDeepeningProgressInfo,
} from "domino-ai";

let engine: DominoEngine;
let initialized = false;

async function init() {
  // TODO: get a global worker lock and replace the throw new Errors in use-domino-ai.ts with Atomics.waitAsync of it
  engine = await createEngine();
  initialized = true;
}

function isInitialized() {
  return initialized;
}

// 1-element Int32Array view for cross-thread AI search cancellation
function getCancelFlag(): Int32Array {
  return engine.cancelFlag;
}

function initialize(initialGameInfo: DominoIngameInfo) {
  engine.initialize({
    turn: initialGameInfo.turn,
    hands: initialGameInfo.hands.map(({ count, pieces }) => ({
      count,
      knownPieces: pieces
        .filter(({ presence }) => presence === "certain")
        .map(({ piece: { left, right } }) => ({ left, right })),
    })),
    boneyard: {
      count: initialGameInfo.boneyard.count,
      knownPieces: initialGameInfo.boneyard.pieces
        .filter(({ presence }) => presence === "certain")
        .map(({ piece: { left, right } }) => ({ left, right })),
    },
  });
}

function playMove(normalizedMove: Move) {
  const { piece, side } = normalizedMove;
  const { left, right } = piece;
  engine.playMove({ piece: { left, right }, side });
}

function pass() {
  engine.pass();
}

function perfectPick(piece: DominoPiece) {
  engine.perfectPick({ left: piece.left, right: piece.right });
}

function imperfectPick(amount: number) {
  engine.imperfectPick(amount);
}

export type { AiSearchResult, IterativeDeepeningProgressInfo };

function getAiMove(depth: number): AiSearchResult {
  const result = engine.bestMove(depth);
  if (result.status === "success") {
    const {
      bestMove: {
        side,
        piece: { left, right },
      },
      score,
      numberOfExploredNodes,
    } = result;
    console.debug(
      `[domino-ai] depth=${depth} move=${side} [${left}|${right}] score=${score.toFixed(2)} nodes=${numberOfExploredNodes}`,
    );
  }
  return result;
}

async function doIterativeDeepening(
  onProgress: (progressInfo: IterativeDeepeningProgressInfo) => Promise<void>,
) {
  await engine.iterativeDeepening(async (progressInfo) => {
    if (progressInfo.status === "ongoing") {
      const {
        depth,
        searchResult: {
          bestMove: {
            side,
            piece: { left, right },
          },
          score,
          numberOfExploredNodes,
        },
      } = progressInfo;
      console.debug(
        `[domino-ai] depth=${depth} move=${side} [${left}|${right}] score=${score.toFixed(2)} nodes=${numberOfExploredNodes}`,
      );
    } else {
      console.debug(`[domino-ai] search ${progressInfo.status}`);
    }
    await onProgress(progressInfo);
  });
}

const workerFunctions = {
  // this is not the same as initialize below, this initializes the worker and its environment,
  // the one below is just a 'reducer' of the initialize action of dominoSlice.ts
  init,
  isInitialized,
  // shared memory flag to allow AI search to be cancellable
  getCancelFlag,
  // these are just equivalents of the reducers of dominoSlice.ts to synchronize the UI state with the AI engine state
  initialize,
  playMove,
  pass,
  perfectPick,
  imperfectPick,
  // this is the AI search
  getAiMove,
  doIterativeDeepening,
};

Comlink.expose(workerFunctions);

export type WorkerType = typeof workerFunctions;
