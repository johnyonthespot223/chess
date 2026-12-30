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

// Built-in ECO Opening Book keyed by board FEN (first 4 fields for transposition matching)
const OPENING_BOOK = {
  // Starting Position
  "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq -": [
    { lan: "e2e4", weight: 45, eco: "B00", name: "King's Pawn Opening", reason: "Claims central space and opens lines for the queen and light-squared bishop." },
    { lan: "d2d4", weight: 40, eco: "D00", name: "Queen's Pawn Opening", reason: "Controls the center immediately with a protected pawn." },
    { lan: "c2c4", weight: 10, eco: "A10", name: "English Opening", reason: "Fights for the d5 square from the flank in hypermodern style." },
    { lan: "g1f3", weight: 5, eco: "A04", name: "Réti Opening", reason: "Develops a knight toward the center while keeping pawn structure flexible." },
  ],
  // Responses to 1. e4
  "rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq -": [
    { lan: "c7c5", weight: 40, eco: "B20", name: "Sicilian Defense", reason: "Asymmetrically fights for the d4 square and creates rich counterattacking chances." },
    { lan: "e7e5", weight: 35, eco: "C20", name: "Open Game (King's Pawn)", reason: "Meets White's central claim head-on and opens diagonals for development." },
    { lan: "e7e6", weight: 15, eco: "C00", name: "French Defense", reason: "Prepares a solid ...d5 counterstrike in the center." },
    { lan: "c7c6", weight: 10, eco: "B10", name: "Caro-Kann Defense", reason: "Supports ...d5 without blocking the light-squared bishop." },
  ],
  // 1. e4 e5 -> 2. Nf3
  "rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq -": [
    { lan: "g1f3", weight: 85, eco: "C40", name: "King's Knight Opening", reason: "Develops a minor piece and immediately attacks Black's e5 pawn." },
    { lan: "f1c4", weight: 15, eco: "C23", name: "Bishop's Opening", reason: "Targets the vulnerable f7 square while keeping the f-pawn free." },
  ],
  // 1. e4 e5 2. Nf3 -> 2... Nc6
  "rnbqkbnr/pppp1ppp/8/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R b KQkq -": [
    { lan: "b8c6", weight: 80, eco: "C44", name: "King's Knight Game", reason: "Defends the e5 pawn cleanly while developing toward the center." },
    { lan: "g8f6", weight: 20, eco: "C42", name: "Petrov's Defense", reason: "Counterattacks White's e4 pawn immediately for solid symmetry." },
  ],
  // 1. e4 e5 2. Nf3 Nc6 -> Ruy Lopez / Italian / Scotch
  "r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq -": [
    { lan: "f1b5", weight: 50, eco: "C60", name: "Ruy Lopez (Spanish Game)", reason: "Pressures the defender of e5 and prepares rapid kingside castling." },
    { lan: "f1c4", weight: 35, eco: "C50", name: "Italian Game", reason: "Aims directly at f7 and builds classical central control." },
    { lan: "d2d4", weight: 15, eco: "C45", name: "Scotch Game", reason: "Immediately challenges Black's center and opens lines for piece play." },
  ],
  // Ruy Lopez: 3. Bb5 a6 / Nf6
  "r1bqkbnr/pppp1ppp/2n5/1B2p3/4P3/5N2/PPPP1PPP/RNBQK2R b KQkq -": [
    { lan: "a7a6", weight: 70, eco: "C68", name: "Ruy Lopez: Morphy Defense", reason: "Questions the bishop immediately and prepares ...b5 to break any pin." },
    { lan: "g8f6", weight: 30, eco: "C65", name: "Ruy Lopez: Berlin Defense", reason: "Develops a piece with tempo against White's e4 pawn." },
  ],
  // Ruy Lopez Morphy Defense: 3... a6 4. Ba4
  "r1bqkbnr/1ppp1ppp/p1n5/1B2p3/4P3/5N2/PPPP1PPP/RNBQK2R w KQkq -": [
    { lan: "b5a4", weight: 90, eco: "C70", name: "Ruy Lopez: Morphy Defense", reason: "Maintains the diagonal pin pressure on the c6 knight." },
  ],
  // Ruy Lopez: 4. Ba4 Nf6 5. O-O
  "r1bqkbnr/1ppp1ppp/p1n5/4p3/B3P3/5N2/PPPP1PPP/RNBQK2R b KQkq -": [
    { lan: "g8f6", weight: 85, eco: "C78", name: "Ruy Lopez: Closed/Open Mainline", reason: "Develops the kingside knight and attacks e4." },
  ],
  "r1bqkb1r/1ppp1ppp/p1n2n2/4p3/B3P3/5N2/PPPP1PPP/RNBQK2R w KQkq -": [
    { lan: "e1g1", weight: 90, eco: "C84", name: "Ruy Lopez: Closed Defense", reason: "Tucks the king to safety and prepares Re1 to reinforce e4." },
  ],
  // Italian Game: 3. Bc4 Bc5 / Nf6
  "r1bqkbnr/pppp1ppp/2n5/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R b KQkq -": [
    { lan: "f8c5", weight: 60, eco: "C50", name: "Italian Game: Giuoco Piano", reason: "Develops the dark-squared bishop actively and eyes f2." },
    { lan: "g8f6", weight: 40, eco: "C55", name: "Two Knights Defense", reason: "Counterattacks e4 immediately instead of playing passively." },
  ],
  // Sicilian Defense: 1. e4 c5 -> 2. Nf3
  "rnbqkbnr/pp1ppppp/8/2p5/4P3/8/PPPP1PPP/RNBQKBNR w KQkq -": [
    { lan: "g1f3", weight: 80, eco: "B27", name: "Open Sicilian", reason: "Prepares d4 to open the center with a lead in development." },
    { lan: "c2c3", weight: 20, eco: "B22", name: "Sicilian: Alapin Variation", reason: "Supports a full d4 pawn center without allowing doubled pawns." },
  ],
  // Sicilian: 2. Nf3 d6 / Nc6 / e6
  "rnbqkbnr/pp1ppppp/8/2p5/4P3/5N2/PPPP1PPP/RNBQKB1R b KQkq -": [
    { lan: "d7d6", weight: 45, eco: "B50", name: "Sicilian Defense (Najdorf/Dragon Setup)", reason: "Controls e5 and prepares kingside fianchetto or ...a6 expansion." },
    { lan: "b8c6", weight: 35, eco: "B30", name: "Sicilian Defense: Old Sicilian", reason: "Develops naturally and reinforces control over d4." },
    { lan: "e7e6", weight: 20, eco: "B40", name: "Sicilian Defense: French Variation", reason: "Prepares ...d5 or ...a6 while keeping the dark-squared bishop active." },
  ],
  // Open Sicilian: 2... d6 3. d4
  "rnbqkbnr/pp2pppp/3p4/2p5/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq -": [
    { lan: "d2d4", weight: 95, eco: "B54", name: "Open Sicilian", reason: "Breaks open the center while White holds superior piece mobility." },
  ],
  // Open Sicilian: 3. d4 cxd4 4. Nxd4 Nf6 5. Nc3 a6 (Najdorf)
  "rnbqkbnr/pp2pppp/3p4/2p5/3PP3/5N2/PPP2PPP/RNBQKB1R b KQkq -": [
    { lan: "c5d4", weight: 100, eco: "B54", name: "Open Sicilian", reason: "Trades a flank pawn for White's central d-pawn, yielding a half-open c-file." },
  ],
  "rnbqkbnr/pp2pppp/3p4/8/3pP3/5N2/PPP2PPP/RNBQKB1R w KQkq -": [
    { lan: "f3d4", weight: 100, eco: "B56", name: "Open Sicilian", reason: "Centralizes the knight on a strong outpost." },
  ],
  "rnbqkbnr/pp2pppp/3p4/8/3NP3/8/PPP2PPP/RNBQKB1R b KQkq -": [
    { lan: "g8f6", weight: 90, eco: "B56", name: "Sicilian: Classical/Najdorf", reason: "Develops a knight and forces White to defend the e4 pawn." },
  ],
  "rnbqkb1r/pp2pppp/3p1n2/8/3NP3/8/PPP2PPP/RNBQKB1R w KQkq -": [
    { lan: "b1c3", weight: 95, eco: "B56", name: "Open Sicilian Mainline", reason: "Defends e4 while bringing another piece into active play." },
  ],
  "rnbqkb1r/pp2pppp/3p1n2/8/3NP3/2N5/PPP2PPP/R1BQKB1R b KQkq -": [
    { lan: "a7a6", weight: 55, eco: "B90", name: "Sicilian Defense: Najdorf Variation", reason: "Prevents Bb5+ and Nb5 while preparing ...e5 and queenside expansion." },
    { lan: "g7g6", weight: 45, eco: "B70", name: "Sicilian Defense: Dragon Variation", reason: "Fianchettoes the dark-squared bishop onto the long a1-h8 diagonal." },
  ],
  // Queen's Gambit: 1. d4 d5 2. c4
  "rnbqkbnr/pppppppp/8/8/3P4/8/PPP1PPPP/RNBQKBNR b KQkq -": [
    { lan: "d7d5", weight: 55, eco: "D06", name: "Queen's Pawn Game", reason: "Establishes an equal foothold in the center." },
    { lan: "g8f6", weight: 45, eco: "A45", name: "Indian Defense", reason: "Controls e4 flexibly without committing central pawns early." },
  ],
  "rnbqkbnr/ppp1pppp/8/3p4/3P4/8/PPP1PPPP/RNBQKBNR w KQkq -": [
    { lan: "c2c4", weight: 85, eco: "D06", name: "Queen's Gambit", reason: "Offers a flank pawn to deflect Black's central d5 pawn." },
    { lan: "c1f4", weight: 15, eco: "D02", name: "London System", reason: "Develops the dark-squared bishop outside the pawn chain before playing e3." },
  ],
  "rnbqkbnr/ppp1pppp/8/3p4/2PP4/8/PP2PPPP/RNBQKBNR b KQkq -": [
    { lan: "e7e6", weight: 60, eco: "D30", name: "Queen's Gambit Declined", reason: "Reinforces d5 solidly with a pawn." },
    { lan: "c7c6", weight: 40, eco: "D10", name: "Slav Defense", reason: "Supports d5 while keeping the light-squared bishop's diagonal open." },
  ],
};

// Complete Piece-Square Tables (a8=0 .. h1=63 from White's perspective)
const PST = {
  p: [
     0,  0,  0,  0,  0,  0,  0,  0,
    50, 50, 50, 50, 50, 50, 50, 50,
    10, 10, 20, 30, 30, 20, 10, 10,
     5,  5, 10, 25, 25, 10,  5,  5,
     0,  0,  0, 20, 20,  0,  0,  0,
     5, -5,-10,  0,  0,-10, -5,  5,
     5, 10, 10,-20,-20, 10, 10,  5,
     0,  0,  0,  0,  0,  0,  0,  0,
  ],
  n: [
    -50,-40,-30,-30,-30,-30,-40,-50,
    -40,-20,  0,  0,  0,  0,-20,-40,
    -30,  0, 10, 15, 15, 10,  0,-30,
    -30,  5, 15, 20, 20, 15,  5,-30,
    -30,  0, 15, 20, 20, 15,  0,-30,
    -30,  5, 10, 15, 15, 10,  5,-30,
    -40,-20,  0,  5,  5,  0,-20,-40,
    -50,-40,-30,-30,-30,-30,-40,-50,
  ],
  b: [
    -20,-10,-10,-10,-10,-10,-10,-20,
    -10,  0,  0,  0,  0,  0,  0,-10,
    -10,  0,  5, 10, 10,  5,  0,-10,
    -10,  5,  5, 10, 10,  5,  5,-10,
    -10,  0, 10, 10, 10, 10,  0,-10,
    -10, 10, 10, 10, 10, 10, 10,-10,
    -10,  5,  0,  0,  0,  0,  5,-10,
    -20,-10,-10,-10,-10,-10,-10,-20,
  ],
  r: [
      0,  0,  0,  0,  0,  0,  0,  0,
      5, 10, 10, 10, 10, 10, 10,  5,
     -5,  0,  0,  0,  0,  0,  0, -5,
     -5,  0,  0,  0,  0,  0,  0, -5,
     -5,  0,  0,  0,  0,  0,  0, -5,
     -5,  0,  0,  0,  0,  0,  0, -5,
     -5,  0,  0,  0,  0,  0,  0, -5,
      0,  0,  0,  5,  5,  0,  0,  0,
  ],
  q: [
    -20,-10,-10, -5, -5,-10,-10,-20,
    -10,  0,  0,  0,  0,  0,  0,-10,
    -10,  0,  5,  5,  5,  5,  0,-10,
     -5,  0,  5,  5,  5,  5,  0, -5,
      0,  0,  5,  5,  5,  5,  0, -5,
    -10,  5,  5,  5,  5,  5,  0,-10,
    -10,  0,  5,  0,  0,  0,  0,-10,
    -20,-10,-10, -5, -5,-10,-10,-20,
  ],
  k: [
    -30,-40,-40,-50,-50,-40,-40,-30,
    -30,-40,-40,-50,-50,-40,-40,-30,
    -30,-40,-40,-50,-50,-40,-40,-30,
    -30,-40,-40,-50,-50,-40,-40,-30,
    -20,-30,-30,-40,-40,-30,-30,-20,
    -10,-20,-20,-20,-20,-20,-20,-10,
     20, 20,  0,  0,  0,  0, 20, 20,
     20, 30, 10,  0,  0, 10, 30, 20,
  ],
};

// Transposition Table flags
const TT_EXACT = 0;
const TT_ALPHA = 1;
const TT_BETA = 2;
const transpositionTable = new Map();
const MAX_TT_SIZE = 100000;

/**
 * Normalizes FEN to the first 4 fields (board, turn, castling, en-passant).
 */
function getPositionKey(chess) {
  return chess.fen().split(" ").slice(0, 4).join(" ");
}

/**
 * Weighted random lookup in the Polyglot/ECO opening book.
 */
function lookupOpeningBook(chess) {
  const key = getPositionKey(chess);
  const candidates = OPENING_BOOK[key];
  if (!candidates || candidates.length === 0) return null;

  const legalMoves = chess.moves({ verbose: true });
  const validEntries = candidates
    .map((entry) => {
      const moveObj = legalMoves.find((m) => m.lan === entry.lan);
      return moveObj ? { ...entry, moveObj } : null;
    })
    .filter(Boolean);

  if (validEntries.length === 0) return null;

  const totalWeight = validEntries.reduce((sum, e) => sum + e.weight, 0);
  let roll = Math.random() * totalWeight;
  let chosen = validEntries[0];

  for (const entry of validEntries) {
    roll -= entry.weight;
    if (roll <= 0) {
      chosen = entry;
      break;
    }
  }

  return {
    bestMove: chosen.moveObj.lan,
    san: chosen.moveObj.san,
    depth: 0,
    nodes: 1,
    scoreCp: 25,
    pv: [chosen.moveObj.lan],
    bookHit: true,
    eco: chosen.eco,
    openingName: chosen.name,
    reasons: [
      `Opening Book [${chosen.eco} ${chosen.name}]: ${chosen.reason}`,
    ],
  };
}

function evaluateDetailed(chess) {
  if (chess.isCheckmate()) {
    return { total: -99999, material: -99999, positional: 0 };
  }
  if (chess.isDraw()) {
    return { total: 0, material: 0, positional: 0 };
  }

  let material = 0;
  let positional = 0;
  let whiteBishops = 0;
  let blackBishops = 0;
  const board = chess.board();

  for (let row = 0; row < 8; row++) {
    for (let col = 0; col < 8; col++) {
      const piece = board[row][col];
      if (!piece) continue;

      const value = PIECE_VALUES[piece.type] || 0;
      const table = PST[piece.type];

      if (piece.color === "w") {
        const idx = row * 8 + col;
        material += value;
        positional += table ? table[idx] : 0;
        if (piece.type === "b") whiteBishops++;
      } else {
        const mirroredIdx = (7 - row) * 8 + col;
        material -= value;
        positional -= table ? table[mirroredIdx] : 0;
        if (piece.type === "b") blackBishops++;
      }
    }
  }

  if (whiteBishops >= 2) positional += 30;
  if (blackBishops >= 2) positional -= 30;

  const sign = chess.turn() === "w" ? 1 : -1;
  return {
    total: (material + positional) * sign,
    material: material * sign,
    positional: positional * sign,
  };
}

function scoreMove(move, pvMoveLan) {
  if (pvMoveLan && move.lan === pvMoveLan) return 100000;
  let score = 0;
  if (move.captured) {
    score += 10 * PIECE_VALUES[move.captured] - PIECE_VALUES[move.piece];
  }
  if (move.promotion) {
    score += PIECE_VALUES[move.promotion];
  }
  if (move.san.includes("+")) {
    score += 50;
  }
  return score;
}

function getOrderedMoves(chess, pvMoveLan = null, capturesOnly = false) {
  let moves = chess.moves({ verbose: true });
  if (capturesOnly) {
    moves = moves.filter((m) => m.captured || m.promotion);
  }
  moves.sort((a, b) => scoreMove(b, pvMoveLan) - scoreMove(a, pvMoveLan));
  return moves;
}

function quiesce(chess, alpha, beta, ctx) {
  ctx.nodes++;
  if ((ctx.nodes & 2047) === 0 && performance.now() >= ctx.deadline) {
    ctx.aborted = true;
    return 0;
  }

  const standPat = evaluateDetailed(chess).total;
  if (standPat >= beta) return beta;
  if (standPat > alpha) alpha = standPat;

  const noisyMoves = getOrderedMoves(chess, null, true);
  for (const move of noisyMoves) {
    chess.move(move);
    const score = -quiesce(chess, -beta, -alpha, ctx);
    chess.undo();

    if (ctx.aborted) return 0;
    if (score >= beta) return beta;
    if (score > alpha) alpha = score;
  }

  return alpha;
}

function negamax(chess, depth, alpha, beta, ply, ctx) {
  ctx.nodes++;
  if ((ctx.nodes & 2047) === 0 && performance.now() >= ctx.deadline) {
    ctx.aborted = true;
    return { score: 0, pv: [] };
  }

  if (ply > 0 && (chess.isDraw() || chess.isThreefoldRepetition())) {
    return { score: 0, pv: [] };
  }

  const alphaOrig = alpha;
  const posKey = getPositionKey(chess);
  const ttEntry = transpositionTable.get(posKey);
  let ttMoveLan = null;

  if (ttEntry && ttEntry.depth >= depth && ply > 0) {
    ttMoveLan = ttEntry.bestMoveLan;
    if (ttEntry.flag === TT_EXACT) {
      return { score: ttEntry.score, pv: ttEntry.pv };
    } else if (ttEntry.flag === TT_ALPHA && ttEntry.score <= alpha) {
      return { score: alpha, pv: [] };
    } else if (ttEntry.flag === TT_BETA && ttEntry.score >= beta) {
      return { score: beta, pv: [] };
    }
  } else if (ttEntry) {
    ttMoveLan = ttEntry.bestMoveLan;
  }

  if (depth <= 0 || chess.isGameOver()) {
    if (chess.isCheckmate()) {
      return { score: -99999 + ply, pv: [] };
    }
    if (chess.isDraw()) {
      return { score: 0, pv: [] };
    }
    return { score: quiesce(chess, alpha, beta, ctx), pv: [] };
  }

  let maxEval = -100000;
  let bestPv = [];
  let bestMoveLan = null;

  for (const move of getOrderedMoves(chess, ttMoveLan, false)) {
    chess.move(move);
    const child = negamax(chess, depth - 1, -beta, -alpha, ply + 1, ctx);
    const evalScore = -child.score;
    chess.undo();

    if (ctx.aborted) return { score: 0, pv: [] };

    if (evalScore > maxEval) {
      maxEval = evalScore;
      bestPv = [move, ...child.pv];
      bestMoveLan = move.lan;
    }
    if (evalScore > alpha) {
      alpha = evalScore;
    }
    if (alpha >= beta) {
      break;
    }
  }

  let flag = TT_EXACT;
  if (maxEval <= alphaOrig) flag = TT_ALPHA;
  else if (maxEval >= beta) flag = TT_BETA;

  if (transpositionTable.size >= MAX_TT_SIZE) {
    transpositionTable.clear();
  }
  transpositionTable.set(posKey, {
    depth,
    score: maxEval,
    flag,
    pv: bestPv,
    bestMoveLan,
  });

  return { score: maxEval, pv: bestPv };
}

/**
 * Checks the Polyglot/ECO Opening Book first; falls back to Iterative Deepening search.
 */
export function analyzePosition(chess, maxDepth = 5, timeLimitMs = 1500, useBook = true) {
  if (useBook) {
    const bookResult = lookupOpeningBook(chess);
    if (bookResult) return bookResult;
  }

  const baseline = evaluateDetailed(chess);
  const ctx = {
    nodes: 0,
    deadline: performance.now() + timeLimitMs,
    aborted: false,
  };

  let completedDepth = 1;
  let bestResult = null;

  for (let depth = 1; depth <= maxDepth; depth++) {
    const res = negamax(chess, depth, -100000, 100000, 0, ctx);
    if (ctx.aborted && bestResult) {
      break;
    }
    if (res.pv.length > 0) {
      bestResult = res;
      completedDepth = depth;
    }
    if (Math.abs(res.score) >= 90000) break;
    if (performance.now() >= ctx.deadline) break;
  }

  if (!bestResult || bestResult.pv.length === 0) return null;

  const bestMove = bestResult.pv[0];
  const bestPv = bestResult.pv;
  const scoreCp = bestResult.score;

  const sim = new Chess(chess.fen());
  const rootColor = chess.turn();
  for (const m of bestPv) {
    sim.move(m);
  }

  const endEval = evaluateDetailed(sim);
  const perspectiveSign = sim.turn() === rootColor ? 1 : -1;
  const materialDelta = endEval.material * perspectiveSign - baseline.material;
  const positionalDelta = endEval.positional * perspectiveSign - baseline.positional;

  const afterMove = new Chess(chess.fen());
  afterMove.move(bestMove);
  const oppTurn = afterMove.turn();
  let attackedValuableTargets = 0;
  for (const row of afterMove.board()) {
    for (const sq of row) {
      if (sq && sq.color === oppTurn && sq.type !== "p") {
        if (afterMove.isAttacked(sq.square, rootColor)) {
          attackedValuableTargets++;
        }
      }
    }
  }

  const reasons = [];
  const pieceName = PIECE_NAMES[bestMove.piece];
  const centerSquares = new Set(["d4", "e4", "d5", "e5"]);

  if (scoreCp >= 90000) {
    const movesToMate = Math.ceil(bestPv.length / 2);
    reasons.push(`Forces checkmate in ${movesToMate} move(s).`);
  } else {
    if (bestMove.captured) {
      reasons.push(
        `Captures opponent's ${PIECE_NAMES[bestMove.captured]} on ${bestMove.to}.`
      );
    }
    if (bestMove.san.includes("+")) {
      reasons.push(`Delivers check, forcing the opponent onto the defensive.`);
    }
    if (bestMove.san === "O-O" || bestMove.san === "O-O-O") {
      reasons.push(`Castles the king to safety and connects the rooks.`);
    }
    if (attackedValuableTargets >= 2 && !bestMove.captured) {
      reasons.push(
        `Creates dual threats, simultaneously pressuring ${attackedValuableTargets} opponent pieces.`
      );
    }
    if (materialDelta > 0) {
      reasons.push(
        `Wins +${(materialDelta / 100).toFixed(2)} pawns of net material over the predicted line.`
      );
    } else if (materialDelta < 0) {
      reasons.push(`Limits material damage better than any alternative.`);
    }
    if (centerSquares.has(bestMove.to)) {
      reasons.push(`Claims key central control on ${bestMove.to}.`);
    } else if (positionalDelta > 0) {
      reasons.push(
        `Improves ${pieceName} mobility and piece coordination (+${positionalDelta} positional pts).`
      );
    }
    if (bestMove.promotion) {
      reasons.push(`Promotes pawn to a ${PIECE_NAMES[bestMove.promotion]}.`);
    }
  }

  if (reasons.length === 0) {
    reasons.push(`Maintains balanced development and denies opponent counterplay.`);
  }

  return {
    bestMove: bestMove.lan,
    san: bestMove.san,
    depth: completedDepth,
    nodes: ctx.nodes,
    scoreCp,
    pv: bestPv.map((m) => m.lan),
    bookHit: false,
    reasons,
  };
}

export function getBestMove(chess, depth = 4, useBook = true) {
  const analysis = analyzePosition(chess, depth, 2000, useBook);
  return analysis ? analysis.bestMove : null;
}

function startUciLoop() {
  const chess = new Chess();
  let ownBook = true;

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
      console.log("id name JSNegamax-Pro");
      console.log("id author johnyonthespot223");
      console.log("option name OwnBook type check default true");
      console.log("uciok");
    } else if (command === "setoption") {
      if (tokens.includes("OwnBook") && tokens.includes("value")) {
        ownBook = tokens[tokens.indexOf("value") + 1].toLowerCase() === "true";
      }
    } else if (command === "isready") {
      console.log("readyok");
    } else if (command === "ucinewgame") {
      chess.reset();
      transpositionTable.clear();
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
      let maxDepth = 5;
      let moveTime = 1500;

      if (tokens.includes("depth")) {
        maxDepth = parseInt(tokens[tokens.indexOf("depth") + 1], 10) || 5;
        moveTime = 10000;
      }
      if (tokens.includes("movetime")) {
        moveTime = parseInt(tokens[tokens.indexOf("movetime") + 1], 10) || 1500;
        maxDepth = 12;
      }

      const analysis = analyzePosition(chess, maxDepth, moveTime, ownBook);
      if (analysis) {
        console.log(
          `info depth ${analysis.depth} nodes ${analysis.nodes} score cp ${analysis.scoreCp} pv ${analysis.pv.join(" ")}`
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
