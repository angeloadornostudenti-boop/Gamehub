import { supabase } from '../../lib/supabase';

const ROWS = 6;
const COLS = 7;

// Genera board vuoto o prende quello esistente
const getInitialBoard = (state) => {
  if (state && state.grid) return state.grid;
  return Array(ROWS).fill(null).map(() => Array(COLS).fill(null));
};

export default function Connect4({ match, user }) {
  const board = getInitialBoard(match.board_state);
  const isPlayer1 = match.player1_id === user.id;
  const myPiece = isPlayer1 ? 1 : 2;
  const isMyTurn = match.current_turn === user.id && match.status === 'playing';

  const checkWin = (grid, player) => {
    // Controllo Orizzontale, Verticale, Diagonale (Logica base)
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        if (c <= COLS - 4 && grid[r][c] === player && grid[r][c+1] === player && grid[r][c+2] === player && grid[r][c+3] === player) return true;
        if (r <= ROWS - 4 && grid[r][c] === player && grid[r+1][c] === player && grid[r+2][c] === player && grid[r+3][c] === player) return true;
        if (r <= ROWS - 4 && c <= COLS - 4 && grid[r][c] === player && grid[r+1][c+1] === player && grid[r+2][c+2] === player && grid[r+3][c+3] === player) return true;
        if (r <= ROWS - 4 && c >= 3 && grid[r][c] === player && grid[r+1][c-1] === player && grid[r+2][c-2] === player && grid[r+3][c-3] === player) return true;
      }
    }
    return false;
  };

  const handleColumnClick = async (colIndex) => {
    if (!isMyTurn) return;

    // Trova la prima riga vuota dal basso
    let rowIndex = -1;
    for (let r = ROWS - 1; r >= 0; r--) {
      if (!board[r][colIndex]) {
        rowIndex = r;
        break;
      }
    }
    if (rowIndex === -1) return; // Colonna piena

    const newBoard = board.map(row => [...row]);
    newBoard[rowIndex][colIndex] = myPiece;

    const hasWon = checkWin(newBoard, myPiece);
    const opponentId = isPlayer1 ? match.player2_id : match.player1_id;

    const updateData = {
      board_state: { grid: newBoard },
      current_turn: opponentId
    };

    if (hasWon) {
      updateData.status = 'finished';
      updateData.winner_id = user.id;
    }

    await supabase.from('matches').update(updateData).eq('id', match.id);
  };

  return (
    <div className="bg-blue-800 p-4 rounded-lg shadow-2xl">
      <div className="grid grid-cols-7 gap-2">
        {board.map((row, rIndex) =>
          row.map((cell, cIndex) => (
            <div 
              key={`${rIndex}-${cIndex}`} 
              onClick={() => handleColumnClick(cIndex)}
              className="w-12 h-12 md:w-16 md:h-16 bg-gray-900 rounded-full cursor-pointer flex items-center justify-center p-1"
            >
              {cell === 1 && <div className="w-full h-full bg-red-500 rounded-full" />}
              {cell === 2 && <div className="w-full h-full bg-yellow-400 rounded-full" />}
            </div>
          ))
        )}
      </div>
    </div>
  );
}