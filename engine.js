import readline from "node:readline";
import { Chess } from "chess.js";

const PIECE_VALUES = {
  p: 100,
  n: 320,
  b: 330,
  r: 500,
  q: 900,
  k: 20000,
};

const PIECE_NAMES = {
  p: "pawn",
  n: "knight",
  b: "bishop",
  r: "rook",
  q: "queen",
  k: "king",
};

const PAWN_PST = [
   0,  0,  0,  0,  0,  0,  0,  0,
  50, 50, 50, 50, 50, 50, 50, 50,
  10, 10, 20, 30, 30, 20, 10, 10,
   5,  5, 10, 25, 25, 10,  5,  5,
   0,  0,  0, 20, 20,  0,  0,  0,
   5, -5,-10,  0,  0,-10, -5,  5,
   5, 10, 10,-20,-20, 10, 10,  5,
   0,  0,  0,  0,  0,  0,  0,  0,
];

const KNIGHT_PST = [
  -50,-40,-30,-30,-30,-30,-40,-50,
  -40,-20,  0,  0,  0,  0,-20,-40,
  -30,  0, 10, 15, 15, 10,  0,-30,
  -30,  5, 15, 20, 20, 15,  5,-30,
  -30,  0, 15, 20, 20, 15,  0,-30,
  -30,  5, 10, 15, 15, 10,  5,-30,
  -40,-20,  0,  5,  5,  0,-20,-40,
  -50,-40,-30,-30,-30,-30,-40,-50,
];

const PST_MAP = {
  p: PAWN_PST,
  n: KNIGHT_PST,
};

/**
 * Returns separate material and positional scores from the side-to-move's perspective.
 */
function evaluateDetailed(chess) {
  if (chess.isCheckmate()) {
    return { total: -99999, material: -99999, positional: 0 };
  }
  if (chess.isDraw()) {
    return { total: 0, material: 0, positional: 0 };
  }

  let material = 0;
  let positional = 0;
  const board = chess.board();

  for (let row = 0; row < 8; row++) {
    for (let col = 0; col < 8; col++) {
      const piece = board[row][col];
      if (!piece) continue;

      const value = PIECE_VALUES[piece.type] || 0;
      const pst = PST_MAP[piece.type];

      if (piece.color === "w") {
        const idx = row * 8 + col;
        material += value;
        positional += pst ? pst[idx] : 0;
      } else {
        const mirroredIdx = (7 - row) * 8 + col;
        material -= value;
        positional -= pst ? pst[mirroredIdx] : 0;
      }
    }
  }

  const sign = chess.turn() === "w" ? 1 : -1;
  return {
    total: (material + positional) * sign,
    material: material * sign,
    positional: positional * sign,
  };
}

function getOrderedMoves(chess) {
  const moves = chess.moves({ verbose: true });
  moves.sort((a, b) => (b.captured ? 1 : 0) - (a.captured ? 1 : 0));
  return moves;
}

/**
 * Negamax returning both score and Principal Variation (best continuation line).
 */
function negamax(chess, depth, alpha, beta) {
  if (depth === 0 || chess.isGameOver()) {
    return { score: evaluateDetailed(chess).total, pv: [] };
  }

  let maxEval = -100000;
  let bestPv = [];

  for (const move of getOrderedMoves(chess)) {
    chess.move(move);
    const child = negamax(chess, depth - 1, -beta, -alpha);
    const evalScore = -child.score;
    chess.undo();

    if (evalScore > maxEval) {
      maxEval = evalScore;
      bestPv = [move, ...child.pv];
    }
    if (evalScore > alpha) {
      alpha = evalScore;
    }
    if (alpha >= beta) {
      break;
    }
  }

  return { score: maxEval, pv: bestPv };
}

/**
 * Analyzes the position and builds human-readable reasons for the top move.
 */
export function analyzePosition(chess, depth = 3) {
  const baseline = evaluateDetailed(chess);
  let bestMove = null;
  let bestPv = [];
  let alpha = -100000;
  const beta = 100000;

  for (const move of getOrderedMoves(chess)) {
    chess.move(move);
    const result = negamax(chess, depth - 1, -beta, -alpha);
    const score = -result.score;
    chess.undo();

    if (score > alpha) {
      alpha = score;
      bestMove = move;
      bestPv = [move, ...result.pv];
    }
  }

  if (!bestMove) return null;

  // Replay the Principal Variation on a clone to measure end-of-line gains
  const sim = new Chess(chess.fen());
  const rootColor = chess.turn();
  for (const m of bestPv) {
    sim.move(m);
  }

  const endEval = evaluateDetailed(sim);
  // Flip endEval back to rootColor's perspective if sim's turn is the opponent
  const perspectiveSign = sim.turn() === rootColor ? 1 : -1;
  const endMaterial = endEval.material * perspectiveSign;
  const endPositional = endEval.positional * perspectiveSign;

  const materialDelta = endMaterial - baseline.material;
  const positionalDelta = endPositional - baseline.positional;

  const reasons = [];
  const pieceName = PIECE_NAMES[bestMove.piece];

  if (alpha >= 90000) {
    const movesToMate = Math.ceil(bestPv.length / 2);
    reasons.push(`Forces checkmate in ${movesToMate} move(s).`);
  } else {
    if (bestMove.captured) {
      reasons.push(`Immediately captures opponent's ${PIECE_NAMES[bestMove.captured]} on ${bestMove.to}.`);
    }
    if (bestMove.san.includes("+")) {
      reasons.push(`Puts the opponent's king in check, forcing a response.`);
    }
    if (materialDelta > 0) {
      reasons.push(`Wins +${(materialDelta / 100).toFixed(2)} pawns of net material over the line.`);
    } else if (materialDelta < 0) {
      reasons.push(`Minimizes material loss compared to alternatives.`);
    }
    if (positionalDelta > 0) {
      reasons.push(`Improves ${pieceName} activity and board control (+${positionalDelta} positional pts).`);
    }
    if (bestMove.promotion) {
      reasons.push(`Promotes pawn to a ${PIECE_NAMES[bestMove.promotion]}.`);
    }
  }

  if (reasons.length === 0) {
    reasons.push(`Maintains solid piece coordination and avoids tactical weaknesses.`);
  }

  return {
    bestMove: bestMove.lan,
    san: bestMove.san,
    scoreCp: alpha,
    pv: bestPv.map((m) => m.lan),
    reasons,
  };
}

export function getBestMove(chess, depth = 3) {
  const analysis = analyzePosition(chess, depth);
  return analysis ? analysis.bestMove : null;
}

function startUciLoop() {
  const chess = new Chess();
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
    terminal: false,
  });

  rl.on("line", (line) => {
    const tokens = line.trim().split(/\s+/);
    const command = tokens[0];
    if (!command) return;

    if (command === "uci") {
      console.log("id name JSNegamax-Explainer");
      console.log("id author YourGitHubHandle");
      console.log("uciok");
    } else if (command === "isready") {
      console.log("readyok");
    } else if (command === "ucinewgame") {
      chess.reset();
    } else if (command === "position") {
      let movesIdx = tokens.length;

      if (tokens.includes("startpos")) {
        chess.reset();
        if (tokens.includes("moves")) {
          movesIdx = tokens.indexOf("moves") + 1;
        }
      } else if (tokens.includes("fen")) {
        const fenIdx = tokens.indexOf("fen") + 1;
        const endFenIdx = tokens.includes("moves")
          ? tokens.indexOf("moves")
          : tokens.length;
        chess.load(tokens.slice(fenIdx, endFenIdx).join(" "));
        if (tokens.includes("moves")) {
          movesIdx = endFenIdx + 1;
        }
      }

      for (let i = movesIdx; i < tokens.length; i++) {
        chess.move(tokens[i]);
      }
    } else if (command === "go") {
      const analysis = analyzePosition(chess, 3);
      if (analysis) {
        console.log(
          `info depth 3 score cp ${analysis.scoreCp} pv ${analysis.pv.join(" ")}`
        );
        for (const reason of analysis.reasons) {
          console.log(`info string Why: ${reason}`);
        }
        console.log(`bestmove ${analysis.bestMove}`);
      }
    } else if (command === "quit") {
      process.exit(0);
    }
  });
}

if (import.meta.url === `file://${process.argv[1]}`) {
  startUciLoop();
}
