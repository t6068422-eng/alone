'use client';

import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Coins, RefreshCw, Trophy } from 'lucide-react';

interface MemoryMatchProps {
  onWin: (reward: number) => void;
  onPlay: () => Promise<boolean>;
  balance: number;
}

const ICONS = ['🔥', '💎', '🚀', '🌟', '🍀', '⚡', '🌙', '🌈'];

const MemoryMatch: React.FC<MemoryMatchProps> = ({ onWin, onPlay, balance }) => {
  const [cards, setCards] = useState<{ id: number; icon: string; isFlipped: boolean; isMatched: boolean }[]>([]);
  const [flippedCards, setFlippedCards] = useState<number[]>([]);
  const [moves, setMoves] = useState(0);
  const [gameStatus, setGameStatus] = useState<'idle' | 'playing' | 'won'>('idle');

  const initGame = async () => {
    if (balance < 20 && gameStatus === 'idle') return;
    
    if (gameStatus === 'idle') {
      const canPlay = await onPlay();
      if (!canPlay) return;
    }

    const shuffled = [...ICONS, ...ICONS]
      .sort(() => Math.random() - 0.5)
      .map((icon, index) => ({ id: index, icon, isFlipped: false, isMatched: false }));
    setCards(shuffled);
    setFlippedCards([]);
    setMoves(0);
    setGameStatus('playing');
  };

  const handleCardClick = (id: number) => {
    if (gameStatus !== 'playing' || flippedCards.length === 2 || cards[id].isFlipped || cards[id].isMatched) return;

    const newFlipped = [...flippedCards, id];
    setFlippedCards(newFlipped);
    
    const newCards = [...cards];
    newCards[id].isFlipped = true;
    setCards(newCards);

    if (newFlipped.length === 2) {
      setMoves(m => m + 1);
      const [first, second] = newFlipped;
      if (cards[first].icon === cards[second].icon) {
        newCards[first].isMatched = true;
        newCards[second].isMatched = true;
        setCards(newCards);
        setFlippedCards([]);
        
        if (newCards.every(c => c.isMatched)) {
          setGameStatus('won');
          const reward = Math.max(10, 50 - moves * 2);
          onWin(reward); // Parent handles cost
        }
      } else {
        setTimeout(() => {
          newCards[first].isFlipped = false;
          newCards[second].isFlipped = false;
          setCards(newCards);
          setFlippedCards([]);
        }, 1000);
      }
    }
  };

  return (
    <div className="flex flex-col items-center gap-6 p-6 glass rounded-3xl border border-white/10 max-w-lg mx-auto">
      <div className="text-center">
        <h2 className="text-3xl font-display font-bold mb-2">Memory Match</h2>
        <p className="text-white/60">Cost: 20 TLX | Moves: {moves}</p>
      </div>

      {gameStatus === 'idle' ? (
        <div className="flex flex-col items-center gap-4 py-12">
          <Trophy className="text-warning animate-float" size={64} />
          <button
            onClick={initGame}
            disabled={balance < 20}
            className={`px-8 py-4 rounded-xl font-bold text-lg flex items-center gap-2 transition-all ${
              balance < 20 ? 'bg-white/5 text-white/20 cursor-not-allowed' : 'gradient-bg shadow-lg shadow-primary/20 hover:scale-105'
            }`}
          >
            <RefreshCw size={20} />
            Start Game for 20 TLX
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-4 gap-3 w-full">
          {cards.map((card) => (
            <motion.div
              key={card.id}
              onClick={() => handleCardClick(card.id)}
              className={`aspect-square rounded-xl cursor-pointer flex items-center justify-center text-3xl transition-all ${
                card.isFlipped || card.isMatched ? 'bg-primary/20 border-primary shadow-lg shadow-primary/20' : 'bg-white/5 border border-white/10 hover:bg-white/10'
              }`}
              whileHover={{ scale: card.isFlipped || card.isMatched ? 1 : 1.05 }}
              whileTap={{ scale: 0.95 }}
            >
              <AnimatePresence mode="wait">
                {(card.isFlipped || card.isMatched) ? (
                  <motion.span
                    key="icon"
                    initial={{ rotateY: 90, opacity: 0 }}
                    animate={{ rotateY: 0, opacity: 1 }}
                    exit={{ rotateY: 90, opacity: 0 }}
                  >
                    {card.icon}
                  </motion.span>
                ) : (
                  <motion.div
                    key="back"
                    initial={{ rotateY: -90, opacity: 0 }}
                    animate={{ rotateY: 0, opacity: 1 }}
                    exit={{ rotateY: -90, opacity: 0 }}
                    className="w-full h-full flex items-center justify-center text-white/20"
                  >
                    ?
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.div>
          ))}
        </div>
      )}

      {gameStatus === 'won' && (
        <motion.div
          initial={{ scale: 0.5, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          className="flex flex-col items-center gap-2"
        >
          <div className="flex items-center gap-2 font-bold text-2xl text-accent">
            <Coins size={24} />
            <span>Won {Math.max(10, 50 - moves * 2)} TLX!</span>
          </div>
          <button
            onClick={() => setGameStatus('idle')}
            className="text-sm font-bold text-white/40 hover:text-white transition-colors"
          >
            Play Again
          </button>
        </motion.div>
      )}
    </div>
  );
};

export default MemoryMatch;
