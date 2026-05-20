import { useEffect } from 'react';
import { supabase } from '../../lib/supabase';

const CARDS_DATA = ['🎮', '🎲', '🧩', '👾', '🎨', '🚀', '👑', '💎', '🎮', '🎲', '🧩', '👾', '🎨', '🚀', '👑', '💎'];

export default function Memory({ match, user }) {
  const isPlayer1 = match.player1_id === user.id;
  const isMyTurn = match.current_turn === user.id && match.status === 'playing';
  const state = match.board_state || {};

  useEffect(() => {
    if (isPlayer1 && match.status === 'playing' && !state.cards) {
      // Mescola le carte all'avvio
      const shuffled = [...CARDS_DATA].sort(() => Math.random() - 0.5);
      supabase.from('matches').update({
        board_state: {
          cards: shuffled,
          flipped: [],
          matched: [],
          score: { p1: 0, p2: 0 }
        }
      }).eq('id', match.id).then();
    }
  }, [match.status]);

  const cards = state.cards || [];
  const flipped = state.flipped || [];
  const matched = state.matched || [];
  const score = state.score || { p1: 0, p2: 0 };

  const handleCardClick = async (index) => {
    if (!isMyTurn || flipped.length >= 2 || flipped.includes(index) || matched.includes(index)) return;

    const newFlipped = [...flipped, index];
    const newBoardState = { ...state, flipped: newFlipped };

    if (newFlipped.length === 2) {
      const [firstIdx, secondIdx] = newFlipped;
      const opponentId = isPlayer1 ? match.player2_id : match.player1_id;

      if (cards[firstIdx] === cards[secondIdx]) {
        // C'è un Match!
        newBoardState.matched = [...matched, firstIdx, secondIdx];
        newBoardState.flipped = [];
        if (isPlayer1) newBoardState.score.p1 += 1; else newBoardState.score.p2 += 1;

        const hasWon = newBoardState.matched.length === cards.length;
        const updateData = { board_state: newBoardState };

        if (hasWon) {
          updateData.status = 'finished';
          // Chi ha più punti vince
          updateData.winner_id = newBoardState.score.p1 > newBoardState.score.p2 ? match.player1_id : match.player2_id;
        }

        await supabase.from('matches').update(updateData).eq('id', match.id);
      } else {
        // Nessun match: salva lo stato girato temporaneamente per permettere la visione
        await supabase.from('matches').update({ board_state: newBoardState }).eq('id', match.id);
        
        // Aspetta 1.5 secondi prima di rigirarle e cambiare turno
        setTimeout(async () => {
          const resetState = { ...newBoardState, flipped: [] };
          await supabase.from('matches').update({
            board_state: resetState,
            current_turn: opponentId
          }).eq('id', match.id);
        }, 1500);
      }
    } else {
      // Girata solo la prima carta
      await supabase.from('matches').update({ board_state: newBoardState }).eq('id', match.id);
    }
  };

  if (!state.cards) return <div className="text-purple-400">Generazione del mazzo in corso...</div>;

  return (
    <div className="flex flex-col items-center gap-6">
      <div className="flex gap-8 text-xl font-bold bg-gray-800 p-4 rounded-lg">
        <span className="text-blue-400">P1 Punti: {score.p1}</span>
        <span className="text-yellow-400">P2 Punti: {score.score?.p2 || score.p2}</span>
      </div>

      <div className="grid grid-cols-4 gap-3 bg-gray-950 p-4 rounded-xl max-w-md">
        {cards.map((card, index) => {
          const isFlipped = flipped.includes(index);
          const isMatched = matched.includes(index);
          const showContent = isFlipped || isMatched;

          return (
            <button
              key={index}
              onClick={() => handleCardClick(index)}
              className={`w-16 h-16 md:w-20 md:h-20 text-3xl font-bold rounded-lg transition-all duration-300 flex items-center justify-center
                ${showContent ? 'bg-purple-600 rotate-0' : 'bg-gray-700 hover:bg-gray-600 [transform:rotateY(180deg)]'}`}
            >
              <span className={showContent ? 'block' : 'hidden'}>{card}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}