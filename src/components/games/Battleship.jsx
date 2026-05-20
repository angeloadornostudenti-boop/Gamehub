import { useState, useEffect } from 'react';
import { supabase } from '../../lib/supabase';

const GRID_SIZE = 7; // Dimensione mappa aumentata a 7x7
const SHIP_TYPES = [4, 3, 3, 2, 2]; // Le 5 navi reali del gioco
const SHIP_NAMES = [
  "Portaerei (4 caselle)",
  "Incrociatore A (3 caselle)",
  "Incrociatore B (3 caselle)",
  "Cacciatorpediniere A (2 caselle)",
  "Cacciatorpediniere B (2 caselle)"
];

export default function Battleship({ match, user }) {
  const isPlayer1 = match.player1_id === user.id;
  const isMyTurn = match.current_turn === user.id && match.status === 'playing';
  const state = match.board_state || {};

  // Stati locali per la logica avanzata di posizionamento
  const [localShips, setLocalShips] = useState([]); // Elenco piatto di tutte le coordinate occupate "r-c"
  const [currentShipIdx, setCurrentShipIdx] = useState(0); // Quale nave stiamo piazzando
  const [orientation, setOrientation] = useState('H'); // 'H' = Orizzontale, 'V' = Verticale
  const [hoveredCells, setHoveredCells] = useState([]); // Per l'anteprima grafica al passaggio del mouse
  const [hasConfirmed, setHasConfirmed] = useState(false);

  const dbMyShips = isPlayer1 ? state.p1_ships : state.p2_ships;
  const p1Ready = !!state.p1_ships;
  const p2Ready = !!state.p2_ships;
  const isBattlePhase = p1Ready && p2Ready;

  useEffect(() => {
    if (dbMyShips) {
      setHasConfirmed(true);
    }
  }, [dbMyShips]);

  // Calcola le caselle occupate da una nave partendo da una coordinata di origine
  const getShipCells = (r, c, length, orient) => {
    const cells = [];
    for (let i = 0; i < length; i++) {
      const row = orient === 'V' ? r + i : r;
      const col = orient === 'H' ? c + i : c;
      if (row < GRID_SIZE && col < GRID_SIZE) {
        cells.push(`${row}-${col}`);
      } else {
        return null; // Fuori dai confini della mappa
      }
    }
    return cells;
  };

  // Controlla se le caselle calcolate sono libere da sovrapposizioni
  const isValidPlacement = (cells) => {
    if (!cells) return false;
    return cells.every(cell => !localShips.includes(cell));
  };

  // Gestione dell'anteprima grafica (Hover)
  const handleMouseEnter = (r, c) => {
    if (currentShipIdx >= SHIP_TYPES.length || hasConfirmed) return;
    const length = SHIP_TYPES[currentShipIdx];
    const cells = getShipCells(r, c, length, orientation);
    setHoveredCells(cells || []);
  };

  // Click sulla cella per bloccare la posizione della nave corrente
  const handleCellClick = (r, c) => {
    if (currentShipIdx >= SHIP_TYPES.length || hasConfirmed) return;
    const length = SHIP_TYPES[currentShipIdx];
    const cells = getShipCells(r, c, length, orientation);

    if (isValidPlacement(cells)) {
      setLocalShips([...localShips, ...cells]);
      setCurrentShipIdx(currentShipIdx + 1);
      setHoveredCells([]);
    }
  };

  // Reset del posizionamento in caso di errore tattico
  const handleResetPlacement = () => {
    setLocalShips([]);
    setCurrentShipIdx(0);
    setHoveredCells([]);
  };

  // Invio della flotta pronta al database Supabase Realtime
  const confirmFleet = async () => {
    if (currentShipIdx < SHIP_TYPES.length) return;

    const updatedState = { ...state };
    if (isPlayer1) {
      updatedState.p1_ships = localShips;
      updatedState.p1_shots = [];
    } else {
      updatedState.p2_ships = localShips;
      updatedState.p2_shots = [];
    }

    await supabase.from('matches').update({ board_state: updatedState }).eq('id', match.id);
    setHasConfirmed(true);
  };

  // --- LOGICA DI BATTAGLIA (FASE 2) ---
  const myShots = isPlayer1 ? (state.p1_shots || []) : (state.p2_shots || []);
  const enemyShots = isPlayer1 ? (state.p2_shots || []) : (state.p1_shots || []);
  const myShips = isPlayer1 ? (state.p1_ships || []) : (state.p2_ships || []);
  const enemyShips = isPlayer1 ? (state.p2_ships || []) : (state.p1_ships || []);

  const fireShot = async (r, c) => {
    if (!isBattlePhase || !isMyTurn || match.status !== 'playing') return;
    const pos = `${r}-${c}`;
    if (myShots.includes(pos)) return;

    const updatedShots = [...myShots, pos];
    const opponentId = isPlayer1 ? match.player2_id : match.player1_id;
    
    // Condizione di vittoria reale: tutte le caselle occupate dalle navi nemiche sono state colpite
    const hasWon = enemyShips.every(shipCell => updatedShots.includes(shipCell));

    const newBoardState = { ...state };
    if (isPlayer1) {
      newBoardState.p1_shots = updatedShots;
    } else {
      newBoardState.p2_shots = updatedShots;
    }

    const updateData = {
      board_state: newBoardState,
      current_turn: opponentId
    };

    if (hasWon) {
      updateData.status = 'finished';
      updateData.winner_id = user.id;
    }

    await supabase.from('matches').update(updateData).eq('id', match.id);
  };

  // --- INTERFACCIA FASE 1: POSIZIONAMENTO AVANZATO ---
  if (!isBattlePhase) {
    const allShipsPlaced = currentShipIdx >= SHIP_TYPES.length;
    
    return (
      <div className="flex flex-col items-center bg-gray-800 p-6 rounded-2xl border border-gray-700 max-w-xl w-full shadow-2xl">
        <h3 className="text-2xl font-extrabold text-center text-emerald-400 mb-1">Cantiere Navale (7x7)</h3>
        
        {!hasConfirmed ? (
          <>
            <p className="text-xs text-gray-400 text-center mb-4">
              {allShipsPlaced 
                ? "Tutte le navi sono pronte! Clicca su Conferma per andare in battaglia." 
                : `Stai posizionando: s ${SHIP_NAMES[currentShipIdx]}`}
            </p>

            {/* Controlli di Rotazione e Reset */}
            {!allShipsPlaced && (
              <div className="flex gap-4 mb-4 justify-center w-full">
                <button
                  onClick={() => setOrientation(orientation === 'H' ? 'V' : 'H')}
                  className="bg-indigo-600 hover:bg-indigo-500 text-xs font-bold px-4 py-2 rounded-lg transition flex items-center gap-1"
                >
                  🔄 Ruota: {orientation === 'H' ? 'Orizzontale' : 'Verticale'}
                </button>
                <button
                  onClick={handleResetPlacement}
                  disabled={localShips.length === 0}
                  className="bg-gray-700 hover:bg-gray-600 disabled:opacity-40 text-xs font-bold px-4 py-2 rounded-lg transition"
                >
                  🧹 Svuota Mappa
                </button>
              </div>
            )}

            {/* Griglia di Posizionamento */}
            <div className="grid grid-cols-7 gap-1 bg-slate-900 p-3 rounded-xl mb-5 border border-slate-800">
              {Array(GRID_SIZE).fill(null).map((_, r) =>
                Array(GRID_SIZE).fill(null).map((_, c) => {
                  const pos = `${r}-${c}`;
                  const isLocked = localShips.includes(pos);
                  const isHovered = hoveredCells.includes(pos);
                  const isValid = isValidPlacement(hoveredCells);

                  let bgClass = 'bg-slate-800 hover:bg-slate-700/80';
                  if (isLocked) bgClass = 'bg-emerald-600 border-emerald-400';
                  else if (isHovered) bgClass = isValid ? 'bg-emerald-500/60 border-emerald-400 animate-pulse' : 'bg-red-500/60 border-red-400';

                  return (
                    <button
                      key={`setup-${pos}`}
                      onMouseEnter={() => handleMouseEnter(r, c)}
                      onMouseLeave={() => setHoveredCells([])}
                      onClick={() => handleCellClick(r, c)}
                      disabled={allShipsPlaced}
                      className={`w-10 h-10 md:w-12 md:h-12 border border-slate-700/60 rounded-md text-xl flex items-center justify-center transition-all ${bgClass}`}
                    >
                      {isLocked ? '🚢' : ''}
                    </button>
                  );
                })
              )}
            </div>

            <button
              onClick={confirmFleet}
              disabled={!allShipsPlaced}
              className={`w-full py-3 rounded-xl font-bold transition text-sm tracking-wider ${allShipsPlaced ? 'bg-emerald-500 hover:bg-emerald-600 text-white shadow-lg shadow-emerald-500/20' : 'bg-gray-700 text-gray-500 cursor-not-allowed'}`}
            >
              ⚓ Trasmetti Coordinate Flotta
            </button>
          </>
        ) : (
          <div className="text-center py-10">
            <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-emerald-400 mx-auto mb-4"></div>
            <p className="text-amber-400 font-bold text-lg">Flotta Schierata e Invisibile al Radar!</p>
            <p className="text-gray-400 text-xs mt-2">In attesa che l'avversario completi il posizionamento tattico...</p>
          </div>
        )}
      </div>
    );
  }

  // --- INTERFACCIA FASE 2: BATTAGLIA REALE (7x7) ---
  return (
    <div className="flex flex-col xl:flex-row gap-8 w-full justify-center items-stretch max-w-5xl">
      {/* Radar di Attacco (Mappa Nemica) */}
      <div className="bg-gray-800 p-5 rounded-2xl border border-red-500/20 shadow-xl flex-1 flex flex-col items-center">
        <h3 className="font-bold mb-3 text-red-400 flex items-center gap-2 text-lg">🚀 Radar di Fuoco (Griglia Nemica)</h3>
        <div className="grid grid-cols-7 gap-1 bg-blue-950/50 p-2 rounded-xl w-full max-w-[340px] md:max-w-[380px]">
          {Array(GRID_SIZE).fill(null).map((_, r) =>
            Array(GRID_SIZE).fill(null).map((_, c) => {
              const pos = `${r}-${c}`;
              const isShot = myShots.includes(pos);
              const isHit = isShot && enemyShips.includes(pos);
              return (
                <button
                  key={`attack-${pos}`}
                  disabled={!isMyTurn || match.status !== 'playing'}
                  onClick={() => fireShot(r, c)}
                  className={`aspect-square border border-blue-900/40 rounded flex items-center justify-center text-lg font-bold transition-all
                    ${isHit ? 'bg-red-600 shadow-md shadow-red-500/50 text-white' : isShot ? 'bg-slate-700 text-gray-400' : 'bg-blue-900/20 hover:bg-blue-600/40 cursor-pointer'}`}
                >
                  {isHit ? '💥' : isShot ? '🌊' : ''}
                </button>
              );
            })
          )}
        </div>
      </div>

      {/* Griglia di Difesa (La tua flotta reale) */}
      <div className="bg-gray-800 p-5 rounded-2xl border border-emerald-500/20 shadow-xl flex-1 flex flex-col items-center">
        <h3 className="font-bold mb-3 text-emerald-400 flex items-center gap-2 text-lg">🛡️ Stato della tua Flotta</h3>
        <div className="grid grid-cols-7 gap-1 bg-slate-900/50 p-2 rounded-xl w-full max-w-[340px] md:max-w-[380px]">
          {Array(GRID_SIZE).fill(null).map((_, r) =>
            Array(GRID_SIZE).fill(null).map((_, c) => {
              const pos = `${r}-${c}`;
              const hasShip = myShips.includes(pos);
              const isHit = enemyShots.includes(pos);
              return (
                <div
                  key={`defense-${pos}`}
                  className={`aspect-square border border-slate-800 rounded flex items-center justify-center text-lg
                    ${isHit && hasShip ? 'bg-red-950 border-red-700' : hasShip ? 'bg-emerald-950 border-emerald-800' : 'bg-slate-800/30'}`}
                >
                  {isHit && hasShip ? '💥' : hasShip ? '🚢' : isHit ? '🌊' : ''}
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}