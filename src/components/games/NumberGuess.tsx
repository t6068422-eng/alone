'use client';

import React, { useState } from 'react';
import { motion } from 'motion/react';
import { Coins, HelpCircle, CheckCircle2, XCircle } from 'lucide-react';

interface NumberGuessProps {
  onWin: (reward: number) => void;
  onPlay: () => Promise<boolean>;
  balance: number;
}

const NumberGuess: React.FC<NumberGuessProps> = ({ onWin, onPlay, balance }) => {
  const [target, setTarget] = useState<number | null>(null);
  const [guess, setGuess] = useState('');
  const [attempts, setAttempts] = useState(0);
  const [message, setMessage] = useState('Guess a number between 1 and 50');
  const [gameStatus, setGameStatus] = useState<'idle' | 'playing' | 'won' | 'lost'>('idle');

  const startNewGame = async () => {
    if (balance < 15) return;
    
    const canPlay = await onPlay();
    if (!canPlay) return;

    setTarget(Math.floor(Math.random() * 50) + 1);
    setAttempts(0);
    setGuess('');
    setMessage('Guess a number between 1 and 50');
    setGameStatus('playing');
  };

  const handleGuess = (e: React.FormEvent) => {
    e.preventDefault();
    if (gameStatus !== 'playing' || !target) return;

    const numGuess = parseInt(guess);
    if (isNaN(numGuess)) return;

    const newAttempts = attempts + 1;
    setAttempts(newAttempts);

    if (numGuess === target) {
      setGameStatus('won');
      const reward = Math.max(5, 40 - newAttempts * 5);
      onWin(reward); // Parent handles cost
      setMessage(`Correct! You found it in ${newAttempts} attempts.`);
    } else if (newAttempts >= 5) {
      setGameStatus('lost');
      setMessage(`Game Over! The number was ${target}.`);
    } else if (numGuess < target) {
      setMessage('Too low! Try again.');
    } else {
      setMessage('Too high! Try again.');
    }
    setGuess('');
  };

  return (
    <div className="flex flex-col items-center gap-6 p-8 glass rounded-3xl border border-white/10 max-w-md mx-auto">
      <div className="text-center">
        <h2 className="text-3xl font-display font-bold mb-2">Number Guess</h2>
        <p className="text-white/60">Cost: 15 TLX | Max 5 Attempts</p>
      </div>

      {gameStatus === 'idle' ? (
        <div className="flex flex-col items-center gap-4 py-8">
          <HelpCircle className="text-primary animate-float" size={64} />
          <button
            onClick={startNewGame}
            disabled={balance < 15}
            className={`px-8 py-4 rounded-xl font-bold text-lg flex items-center gap-2 transition-all ${
              balance < 15 ? 'bg-white/5 text-white/20 cursor-not-allowed' : 'gradient-bg shadow-lg shadow-primary/20 hover:scale-105'
            }`}
          >
            Play for 15 TLX
          </button>
        </div>
      ) : (
        <div className="w-full space-y-6">
          <div className="flex justify-center gap-2">
            {[1, 2, 3, 4, 5].map((i) => (
              <div
                key={i}
                className={`w-10 h-10 rounded-lg flex items-center justify-center border ${
                  i <= attempts ? 'bg-white/10 border-white/20' : 'bg-white/5 border-white/5'
                }`}
              >
                {i <= attempts ? (i === attempts && gameStatus === 'won' ? <CheckCircle2 className="text-accent" size={20} /> : i) : ''}
              </div>
            ))}
          </div>

          <p className={`text-center font-medium ${gameStatus === 'won' ? 'text-accent' : gameStatus === 'lost' ? 'text-red-400' : 'text-white'}`}>
            {message}
          </p>

          <form onSubmit={handleGuess} className="flex gap-2">
            <input
              type="number"
              value={guess}
              onChange={(e) => setGuess(e.target.value)}
              disabled={gameStatus !== 'playing'}
              className="flex-1 bg-white/5 border border-white/10 rounded-xl px-4 py-3 focus:outline-none focus:border-primary text-center text-xl font-bold"
              placeholder="?"
              min="1"
              max="50"
              required
            />
            <button
              type="submit"
              disabled={gameStatus !== 'playing'}
              className="bg-primary hover:bg-primary/80 px-6 rounded-xl font-bold transition-colors disabled:opacity-50"
            >
              Guess
            </button>
          </form>
        </div>
      )}

      {(gameStatus === 'won' || gameStatus === 'lost') && (
        <motion.div
          initial={{ scale: 0.5, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          className="flex flex-col items-center gap-4"
        >
          {gameStatus === 'won' && (
            <div className="flex items-center gap-2 font-bold text-2xl text-accent">
              <Coins size={24} />
              <span>Won {Math.max(5, 40 - attempts * 5)} TLX!</span>
            </div>
          )}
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

export default NumberGuess;
