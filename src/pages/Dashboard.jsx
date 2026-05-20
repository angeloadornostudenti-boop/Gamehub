import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../components/AuthContext';
import { useNavigate } from 'react-router-dom';

export default function Dashboard() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [waitingMatches, setWaitingMatches] = useState([]);
  const [leaderboard, setLeaderboard] = useState([]);

  useEffect(() => {
    const checkActiveMatch = async () => {
      const { data } = await supabase.from('matches')
        .select('id')
        .eq('status', 'playing')
        .or(`player1_id.eq.${user.id},player2_id.eq.${user.id}`)
        .maybeSingle();
      
      if (data) navigate(`/game/${data.id}`);
    };
    checkActiveMatch();

    fetchLobby();
    fetchLeaderboard();

    const channel = supabase.channel('lobby_updates')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'matches' }, () => {
        fetchLobby();
      }).subscribe();

    return () => { supabase.removeChannel(channel); };
  }, [user, navigate]);

  const fetchLobby = async () => {
    const { data } = await supabase.from('matches').select('*, player1:profiles!player1_id(username)').eq('status', 'waiting');
    setWaitingMatches(data || []);
  };

  const fetchLeaderboard = async () => {
    const { data } = await supabase.from('leaderboard').select('*');
    setLeaderboard(data || []);
  };

  const createMatch = async (gameType) => {
    const { data, error } = await supabase.from('matches')
      .insert([{ game_type: gameType, player1_id: user.id, current_turn: user.id, board_state: {} }])
      .select().single();
    if (!error) navigate(`/game/${data.id}`);
  };

  const joinMatch = async (matchId) => {
    const { error } = await supabase.from('matches')
      .update({ status: 'playing', player2_id: user.id })
      .eq('id', matchId);
    if (!error) navigate(`/game/${matchId}`);
  };

  // Funzione di supporto per filtrare le classifiche specifiche per gioco
  const getGameLeaderboard = (gameType) => {
    return leaderboard.filter(l => l.game_type === gameType).slice(0, 3);
  };

  // Renderizza le liste di attesa specifiche per gioco
  const renderLobbyForGame = (gameType) => {
    const games = waitingMatches.filter(m => m.game_type === gameType);
    if (games.length === 0) return <p className="text-gray-500 text-xs text-center my-2">Nessuna partita in attesa...</p>;
    return (
      <ul className="space-y-1 max-h-24 overflow-y-auto mb-4">
        {games.map(m => (
          <li key={m.id} className="flex justify-between items-center bg-gray-900/50 p-2 rounded text-xs">
            <span className="truncate max-w-[120px]">{m.player1.username}</span>
            {m.player1_id !== user.id ? (
              <button onClick={() => joinMatch(m.id)} className="bg-emerald-500 hover:bg-emerald-600 px-2 py-0.5 rounded text-white font-bold transition">Entra</button>
            ) : (
              <span className="text-amber-400 font-medium animate-pulse">Tua</span>
            )}
          </li>
        ))}
      </ul>
    );
  };

  // Renderizza la tabella di classifica specifica
  const renderLeaderboardTable = (gameType) => {
    const top3 = getGameLeaderboard(gameType);
    return (
      <div className="bg-gray-900/40 p-2 rounded mt-2">
        <h4 className="text-xs font-bold text-amber-400 mb-1 uppercase tracking-wider text-center">🏆 Top 3 Classifica</h4>
        {top3.length === 0 ? <p className="text-gray-500 text-[10px] text-center">Ancora nessuna vittoria.</p> : (
          <table className="w-full text-[11px] text-left">
            <tbody>
              {top3.map((l, i) => (
                <tr key={i} className="border-b border-gray-700/30 last:border-0">
                  <td className="py-1 font-medium text-gray-300">{i+1}. {l.username}</td>
                  <td className="py-1 text-right text-amber-300 font-bold">{l.wins} V</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    );
  };

  return (
    <div className="p-6 md:p-10 bg-gray-950 min-h-screen text-white">
      <div className="max-w-6xl mx-auto flex justify-between items-center mb-10 border-b border-gray-800 pb-5">
        <div>
          <h1 className="text-4xl font-extrabold tracking-tight bg-gradient-to-r from-blue-400 to-purple-500 bg-clip-text text-transparent">GameHub Multiplayer</h1>
          <p className="text-gray-400 text-sm mt-1">Seleziona un'isola di gioco e sfida i tuoi avversari</p>
        </div>
        <button onClick={() => supabase.auth.signOut()} className="bg-red-600/80 hover:bg-red-600 px-4 py-2 rounded-lg font-medium transition text-sm">Logout</button>
      </div>

      <div className="max-w-6xl mx-auto grid grid-cols-1 md:grid-cols-3 gap-8">
        
        {/* ISOLA FORZA 4 */}
        <div className="bg-gray-800/60 border border-blue-500/20 rounded-2xl p-5 flex flex-col justify-between shadow-xl backdrop-blur-sm">
          <div>
            <h2 className="text-2xl font-bold text-center border-b border-gray-700 pb-2 text-blue-400">Forza 4</h2>
            <div className="my-4 flex justify-center bg-blue-950/40 p-4 rounded-xl">
              <svg className="w-24 h-20 text-blue-500" viewBox="0 0 24 24" fill="currentColor">
                <path d="M19 3H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zm-12 4c1.1 0 2-.9 2-2s-.9-2-2-2-2 .9-2 2 .9 2 2 2zm0 5c1.1 0 2-.9 2-2s-.9-2-2-2-2 .9-2 2 .9 2 2 2zm0 5c1.1 0 2-.9 2-2s-.9-2-2-2-2 .9-2 2 .9 2 2 2zm5-10c1.1 0 2-.9 2-2s-.9-2-2-2-2 .9-2 2 .9 2 2 2zm0 5c1.1 0 2-.9 2-2s-.9-2-2-2-2 .9-2 2 .9 2 2 2zm0 5c1.1 0 2-.9 2-2s-.9-2-2-2-2 .9-2 2 .9 2 2 2zm5-10c1.1 0 2-.9 2-2s-.9-2-2-2-2 .9-2 2 .9 2 2 2zm0 5c1.1 0 2-.9 2-2s-.9-2-2-2-2 .9-2 2 .9 2 2 2zm0 5c1.1 0 2-.9 2-2s-.9-2-2-2-2 .9-2 2 .9 2 2 2z"/>
              </svg>
            </div>
            <button onClick={() => createMatch('connect4')} className="w-full bg-blue-600 hover:bg-blue-500 py-2.5 rounded-xl font-bold text-sm tracking-wide transition shadow-lg shadow-blue-600/20 mb-4">
              ➕ Crea Nuova Partita
            </button>
            <h3 className="text-xs font-semibold uppercase text-gray-400 tracking-wider mb-2">Partite Disponibili</h3>
            {renderLobbyForGame('connect4')}
          </div>
          {renderLeaderboardTable('connect4')}
        </div>

        {/* ISOLA BATTAGLIA NAVALE */}
        <div className="bg-gray-800/60 border border-emerald-500/20 rounded-2xl p-5 flex flex-col justify-between shadow-xl backdrop-blur-sm">
          <div>
            <h2 className="text-2xl font-bold text-center border-b border-gray-700 pb-2 text-emerald-400">Battaglia Navale</h2>
            <div className="my-4 flex justify-center bg-emerald-950/40 p-4 rounded-xl">
              <svg className="w-24 h-20 text-emerald-500" viewBox="0 0 24 24" fill="currentColor">
                <path d="M20 16h-1v-4c0-.55-.45-1-1-1h-2c-.55 0-1 .45-1 1v4h-2v-6c0-.55-.45-1-1-1h-2c-.55 0-1 .45-1 1v6H7v-8c0-.55-.45-1-1-1H4c-.55 0-1 .45-1 1v8H2c-.55 0-1 .45-1 1v1c0 .55.45 1 1 1h18c.55 0 1-.45 1-1v-1c0-.55-.45-1-1-1zM4 16v-3h1v3H4zm6 0v-5h1v5h-1zm6 0v-3h1v3h-1z"/>
              </svg>
            </div>
            <button onClick={() => createMatch('battleship')} className="w-full bg-emerald-600 hover:bg-emerald-500 py-2.5 rounded-xl font-bold text-sm tracking-wide transition shadow-lg shadow-emerald-600/20 mb-4">
              ➕ Crea Nuova Partita
            </button>
            <h3 className="text-xs font-semibold uppercase text-gray-400 tracking-wider mb-2">Partite Disponibili</h3>
            {renderLobbyForGame('battleship')}
          </div>
          {renderLeaderboardTable('battleship')}
        </div>

        {/* ISOLA MEMORY */}
        <div className="bg-gray-800/60 border border-purple-500/20 rounded-2xl p-5 flex flex-col justify-between shadow-xl backdrop-blur-sm">
          <div>
            <h2 className="text-2xl font-bold text-center border-b border-gray-700 pb-2 text-purple-400">Memory</h2>
            <div className="my-4 flex justify-center bg-purple-950/40 p-4 rounded-xl">
              <svg className="w-24 h-20 text-purple-500" viewBox="0 0 24 24" fill="currentColor">
                <path d="M12 22c5.523 0 10-4.477 10-10S17.523 2 12 2 2 6.477 2 12 s4.477 10 10 10zm1-13h-2v2H9v2h2v2h2v-2h2v-2h-2V9z"/>
              </svg>
            </div>
            <button onClick={() => createMatch('memory')} className="w-full bg-purple-600 hover:bg-purple-500 py-2.5 rounded-xl font-bold text-sm tracking-wide transition shadow-lg shadow-purple-600/20 mb-4">
              ➕ Crea Nuova Partita
            </button>
            <h3 className="text-xs font-semibold uppercase text-gray-400 tracking-wider mb-2">Partite Disponibili</h3>
            {renderLobbyForGame('memory')}
          </div>
          {renderLeaderboardTable('memory')}
        </div>

      </div>
    </div>
  );
}