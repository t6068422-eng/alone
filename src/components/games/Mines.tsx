'use client';

import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Coins, Bomb, Diamond, TrendingUp, Wallet } from 'lucide-react';

interface MinesProps {
  onWin: (reward: number) => void;
  balance: number;
  showNotification: (message: string, type?: 'success' | 'error') => void;
  userId: string;
}

const Mines: React.FC<MinesProps> = ({ onWin, balance, showNotification, userId }) => {
  const [bet, setBet] = useState(10);
  const [minesCount, setMinesCount] = useState(3);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [revealed, setRevealed] = useState<number[]>([]);
  const [multiplier, setMultiplier] = useState(1);
  const [isGameOver, setIsGameOver] = useState(false);
  const [isCashedOut, setIsCashedOut] = useState(false);
  const [board, setBoard] = useState<boolean[] | null>(null);
  const [loading, setLoading] = useState(false);

  const startGame = async () => {
    if (balance < bet) return;
    setLoading(true);
    try {
      const res = await fetch('/api/games/mines/start', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          userId,
          bet,
          minesCount
        }),
      });
      const data = await res.json();
      if (data.success) {
        setSessionId(data.sessionId);
        setRevealed([]);
        setMultiplier(1);
        setIsGameOver(false);
        setIsCashedOut(false);
        setBoard(null);
        onWin(0); // Refresh balance (bet deducted)
      } else {
        showNotification(data.error || 'Failed to start game', 'error');
      }
    } catch (err) {
      console.error('Failed to start mines', err);
      showNotification('Connection error', 'error');
    } finally {
      setLoading(false);
    }
  };

  const revealTile = async (index: number) => {
    if (!sessionId || isGameOver || isCashedOut || revealed.includes(index) || loading) return;
    setLoading(true);
    try {
      const res = await fetch('/api/games/mines/reveal', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sessionId, index }),
      });
      const data = await res.json();
      if (data.success) {
        if (data.isGameOver) {
          setIsGameOver(true);
          setBoard(data.board);
        } else {
          setRevealed(data.revealed);
          setMultiplier(data.multiplier);
        }
      } else {
        showNotification(data.error || 'Failed to reveal tile', 'error');
      }
    } catch (err) {
      console.error('Failed to reveal tile', err);
      showNotification('Connection error', 'error');
    } finally {
      setLoading(false);
    }
  };

  const cashout = async () => {
    if (!sessionId || isGameOver || isCashedOut || revealed.length === 0 || loading) return;
    setLoading(true);
    try {
      const res = await fetch('/api/games/mines/cashout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sessionId }),
      });
      const data = await res.json();
      if (data.success) {
        setIsCashedOut(true);
        setBoard(data.board);
        onWin(data.winAmount);
        showNotification(`Cashed out ${data.winAmount} TLX!`, 'success');
      } else {
        showNotification(data.error || 'Failed to cashout', 'error');
      }
    } catch (err) {
      console.error('Failed to cashout', err);
      showNotification('Connection error', 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex flex-col lg:flex-row gap-6 p-4 md:p-8 glass rounded-3xl border border-white/10 w-full max-w-4xl mx-auto">
      {/* Controls */}
      <div className="w-full lg:w-72 space-y-6 order-2 lg:order-1">
        <div className="space-y-2">
          <h2 className="text-2xl md:text-3xl font-display font-bold">Mines</h2>
          <p className="text-white/60 text-xs md:text-sm">Pick tiles to find diamonds. Avoid the mines!</p>
        </div>

        <div className="space-y-4">
          <div className="space-y-2">
            <label className="text-xs font-bold text-white/40 uppercase">Bet Amount</label>
            <div className="relative">
              <input 
                type="number" 
                value={bet}
                onChange={(e) => setBet(Math.max(10, parseInt(e.target.value) || 0))}
                disabled={!!sessionId && !isGameOver && !isCashedOut}
                className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 focus:outline-none focus:border-primary transition-colors"
              />
              <Coins className="absolute right-4 top-1/2 -translate-y-1/2 text-warning" size={18} />
            </div>
          </div>

          <div className="space-y-2">
            <label className="text-xs font-bold text-white/40 uppercase">Mines Count ({minesCount})</label>
            <input 
              type="range" 
              min="1" 
              max="24" 
              value={minesCount}
              onChange={(e) => setMinesCount(parseInt(e.target.value))}
              disabled={!!sessionId && !isGameOver && !isCashedOut}
              className="w-full accent-primary"
            />
          </div>
        </div>

        {(!sessionId || isGameOver || isCashedOut) ? (
          <div className="space-y-4">
            {isGameOver && (
              <div className="p-4 bg-red-500/20 border border-red-500/30 rounded-xl text-center">
                <p className="text-red-400 font-bold">BOOM! You hit a mine.</p>
              </div>
            )}
            {isCashedOut && (
              <div className="p-4 bg-accent/20 border border-accent/30 rounded-xl text-center">
                <p className="text-accent font-bold">Cashed Out Successfully!</p>
              </div>
            )}
            <button 
              onClick={startGame}
              disabled={loading || balance < bet}
              className="w-full py-4 rounded-xl gradient-bg font-bold text-lg shadow-lg shadow-primary/20 hover:scale-[1.02] active:scale-[0.98] transition-all disabled:opacity-50"
            >
              {loading ? 'Starting...' : 'Start Game'}
            </button>
          </div>
        ) : (
          <button 
            onClick={cashout}
            disabled={loading || revealed.length === 0}
            className="w-full py-4 rounded-xl bg-accent hover:bg-accent/80 font-bold text-lg shadow-lg shadow-accent/20 hover:scale-[1.02] active:scale-[0.98] transition-all disabled:opacity-50"
          >
            {loading ? 'Processing...' : `Cashout (${Math.floor(bet * multiplier)} TLX)`}
          </button>
        )}

        <AnimatePresence>
          {multiplier > 1 && !isGameOver && (
            <motion.div 
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="p-6 bg-accent/10 rounded-2xl border border-accent/20 flex flex-col items-center justify-center gap-2 relative overflow-hidden group"
            >
              <div className="absolute inset-0 bg-gradient-to-br from-accent/5 to-transparent opacity-50" />
              <div className="flex items-center gap-2 text-accent relative z-10">
                <TrendingUp size={20} className="animate-pulse" />
                <span className="font-bold uppercase tracking-wider text-xs">Current Multiplier</span>
              </div>
              <motion.span 
                key={multiplier}
                initial={{ scale: 1.5, color: '#10b981' }}
                animate={{ scale: 1, color: '#ffffff' }}
                className="text-4xl md:text-5xl font-display font-black relative z-10 drop-shadow-[0_0_15px_rgba(16,185,129,0.3)]"
              >
                {multiplier.toFixed(2)}<span className="text-2xl text-accent">x</span>
              </motion.span>
              <div className="text-xs font-bold text-white/40 relative z-10">
                Potential Win: {Math.floor(bet * multiplier).toLocaleString()} TLX
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Board */}
      <div className="flex-1 grid grid-cols-5 gap-2 md:gap-3 aspect-square w-full max-w-[500px] order-1 lg:order-2 mx-auto">
        {new Array(25).fill(null).map((_, i) => {
          const isRevealed = revealed.includes(i);
          const isMine = board ? board[i] : false;
          const showResult = isGameOver || isCashedOut;

          return (
            <motion.button
              key={i}
              whileHover={!isRevealed && !showResult ? { scale: 1.05, backgroundColor: 'rgba(255,255,255,0.1)' } : {}}
              whileTap={!isRevealed && !showResult ? { scale: 0.95 } : {}}
              onClick={() => revealTile(i)}
              disabled={isRevealed || showResult || loading}
              className={`rounded-2xl flex items-center justify-center text-2xl transition-all relative overflow-hidden border-2 ${
                isRevealed 
                  ? isMine 
                    ? 'bg-red-500/20 border-red-500 shadow-[0_0_20px_rgba(239,68,68,0.3)]' 
                    : 'bg-accent/20 border-accent shadow-[0_0_20px_rgba(16,185,129,0.3)]'
                  : showResult && isMine 
                    ? 'bg-red-500/40 border-red-500/50 opacity-60' 
                    : 'bg-white/5 border-white/10 hover:border-white/20'
              }`}
            >
              <AnimatePresence mode="wait">
                {(isRevealed || (showResult && isMine)) ? (
                  <motion.div
                    key="icon"
                    initial={{ scale: 0, rotate: -180, y: 20 }}
                    animate={{ scale: 1, rotate: 0, y: 0 }}
                    transition={{ type: 'spring', damping: 12, stiffness: 200 }}
                    className={isMine ? 'text-red-500' : 'text-white'}
                  >
                    {isMine ? (
                      <motion.div animate={{ rotate: [0, -10, 10, -10, 10, 0] }} transition={{ repeat: Infinity, duration: 2 }}>
                        <Bomb className="w-5 h-5 md:w-7 md:h-7" />
                      </motion.div>
                    ) : (
                      <motion.div animate={{ y: [0, -4, 0] }} transition={{ repeat: Infinity, duration: 2 }}>
                        <Diamond className="w-5 h-5 md:w-7 md:h-7 text-accent" />
                      </motion.div>
                    )}
                  </motion.div>
                ) : null}
              </AnimatePresence>
              
              {/* Subtle shine effect for unrevealed tiles */}
              {!isRevealed && !showResult && (
                <div className="absolute inset-0 bg-gradient-to-tr from-white/0 via-white/5 to-white/0 opacity-0 group-hover:opacity-100 transition-opacity" />
              )}
            </motion.button>
          );
        })}
      </div>
    </div>
  );
};

export default Mines;
