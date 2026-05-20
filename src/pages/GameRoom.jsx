import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { useAuth } from '../components/AuthContext';
import Connect4 from '../components/games/Connect4';
import Battleship from '../components/games/Battleship';
import Memory from '../components/games/Memory';

export default function GameRoom() {
  const { matchId } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [match, setMatch] = useState(null);
  const [showSurrenderModal, setShowSurrenderModal] = useState(false);

  useEffect(() => {
    fetchMatch();

    const channel = supabase.channel(`match_${matchId}`)
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'matches', filter: `id=eq.${matchId}` }, (payload) => {
        setMatch(payload.new);
        if (payload.new.status === 'finished') {
          alert(payload.new.winner_id === user.id ? 'Hai vinto!' : 'Hai perso!');
          navigate('/');
        }
      }).subscribe();

    return () => { supabase.removeChannel(channel); };
  }, [matchId]);

  const fetchMatch = async () => {
    const { data } = await supabase.from('matches').select('*').eq('id', matchId).single();
    setMatch(data);
    if (data.status === 'finished') navigate('/');
  };

  const handleSurrender = async () => {
    const opponentId = match.player1_id === user.id ? match.player2_id : match.player1_id;
    await supabase.from('matches').update({
      status: 'finished',
      winner_id: opponentId
    }).eq('id', matchId);
    setShowSurrenderModal(false);
  };

  if (!match) return <div className="text-white p-8">Caricamento...</div>;

  const isMyTurn = match.current_turn === user.id;

  return (
    <div className="min-h-screen bg-gray-900 text-white p-8 flex flex-col items-center">
      <div className="w-full max-w-4xl flex justify-between items-center mb-8">
        <div>
          <h2 className="text-2xl font-bold capitalize">Gioco: {match.game_type}</h2>
          {match.status === 'playing' && (
             <p className={`text-xl font-semibold ${isMyTurn ? 'text-green-400' : 'text-red-400'}`}>
               {isMyTurn ? 'È il tuo turno' : "Turno dell'avversario"}
             </p>
          )}
          {match.status === 'waiting' && <p className="text-yellow-400 animate-pulse">In attesa di un avversario...</p>}
        </div>
        <button onClick={() => setShowSurrenderModal(true)} className="bg-red-600 hover:bg-red-700 px-4 py-2 rounded font-bold transition">
          Arrenditi
        </button>
      </div>

      <div className="w-full max-w-4xl flex justify-center dynamic-game-container">
        {match.game_type === 'connect4' && <Connect4 match={match} user={user} />}
        {match.game_type === 'battleship' && <Battleship match={match} user={user} />}
        {match.game_type === 'memory' && <Memory match={match} user={user} />}
      </div>

      {showSurrenderModal && (
        <div className="fixed inset-0 bg-black/80 flex items-center justify-center z-50">
          <div className="bg-gray-800 p-8 rounded-lg text-center max-w-sm border border-gray-700">
            <h3 className="text-2xl mb-4 font-bold">Sei sicuro?</h3>
            <p className="mb-6 text-gray-400">La vittoria verrà assegnata al tuo avversario.</p>
            <div className="flex justify-center gap-4">
              <button onClick={() => setShowSurrenderModal(false)} className="bg-gray-600 px-6 py-2 rounded">Annulla</button>
              <button onClick={handleSurrender} className="bg-red-600 px-6 py-2 rounded font-bold">Conferma Resa</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}