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
import { USER } from "../GameInitMenu";

let engine: DominoEngine;
let initialized = false;

async function init() {
  // TODO: get a global worker lock and replace the throw new Errors in use-domino-ai.ts with Atomics.waitAsync of it
  engine = await createEngine();
  if (engine.selfPlayer !== USER) {
    throw new Error(
      `Expected engine.selfPlayer (${engine.selfPlayer}) to match USER (${USER})`,
    );
  }
  initialized = true;
}

function isInitialized() {
  return initialized;
}

// shared memory surface for cross-thread AI search cancellation
function getSharedArrayBuffer(): SharedArrayBuffer {
  return engine.sharedMemory;
}

function getFallbackPtr(): number {
  return engine.fallbackFlagAddress;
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
  console.log(`playing [${left}|${right}] on the ${side}`);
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
    console.log(
      `JS: found this move with score = ${result.score} and number of explored nodes = ${result.numberOfExploredNodes}`,
    );
  }
  return result;
}

async function doIterativeDeepening(
  onProgress: (progressInfo: IterativeDeepeningProgressInfo) => Promise<void>,
) {
  await engine.iterativeDeepening(onProgress);
}

const workerFunctions = {
  // this is not the same as initialize below, this initializes the worker and its environment,
  // the one below is just a 'reducer' of the initialize action of dominoSlice.ts
  init,
  isInitialized,
  // shared memory stuff to allow AI search to be cancellable
  getSharedArrayBuffer,
  getFallbackPtr,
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
